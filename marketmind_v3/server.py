"""Loopback-only HTTP application. Stdlib, no external web assets."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from shutil import copyfileobj
from tempfile import TemporaryFile
from urllib.parse import parse_qs,urlsplit
import argparse,json,uuid,threading,webbrowser,re,traceback,mimetypes,time,sys,sqlite3
from . import VERSION,MODEL
from .config import Config,MAX_SESSION_TURNS,integer
from .engine import session
from . import experiment as exp
from . import visual
from . import analytics, merge, research_presets
from .simulations import SimulationHistory
ROOT=Path(__file__).resolve().parent.parent
STATIC=Path(__file__).parent/'static'
VISUAL_ASSETS = {'app.css', 'app.js', 'market.js', 'research.js', 'history.js', 'ui.js', 'analytics.js'}
SIMULATION_STREAM = 'application/x-ndjson'
MAX_SIMULATION_EXPORTS = 50
class Jobs:
    def __init__(self,root):self.root=Path(root);self.root.mkdir(parents=True,exist_ok=True);self.lock=threading.RLock();self.active=None;self.stop=threading.Event()
    def path(self,id):
        if not re.fullmatch(r'[0-9a-f]{32}',id):raise ValueError('invalid job id')
        p=self.root/(id+'.sqlite')
        if not p.is_file():raise FileNotFoundError('Job not found')
        return p
    def launch(self,id):
        p=self.path(id)
        with self.lock:
            if self.active is not None:raise ValueError('Another job is active; pause or wait for completion')
            info=exp.progress(p)
            if info['status']=='completed':raise ValueError('Job already completed')
            if info['plan']['code_hash']!=exp.code_hash():raise ValueError('Checkpoint incompatible with current engine')
            self.active=id;self.stop.clear()
            def work():
                try:exp.run(p,self.stop.is_set)
                except Exception as e:print('Job failed:',e,file=sys.stderr)
                finally:
                    with self.lock:self.active=None
            threading.Thread(target=work,daemon=True).start()
    def create(self,req,question=None):
        p=exp.plan(req);id=uuid.uuid4().hex
        if question is not None:
            if not isinstance(question,str) or len(question)>300:raise ValueError('Câu hỏi nghiên cứu không hợp lệ.')
            if question.strip():p['question']=question.strip()
        with self.lock:
            if self.active is not None:raise ValueError('Another job is active')
            exp.create(self.root/(id+'.sqlite'),p)
            self.launch(id)
        return id
    def pause(self,id):
        with self.lock:
            if id!=self.active:raise ValueError('Job not active')
            self.stop.set()
    def mark_interrupted(self,info,id):
        with self.lock:
            if info['status'] in ('queued','running') and self.active!=id:info['status']='interrupted'
        return info
    def listing(self,offset=0,limit=100):
        out=[]
        for p in sorted(self.root.glob('*.sqlite'),key=lambda x:(x.stat().st_mtime,x.name),reverse=True)[offset:offset+limit]:
            try:
                r=exp.progress(p);plan=r.pop('plan');r['id']=p.stem;r['question']=plan.get('question')
                r['merge']=plan.get('merge',False)
                out.append(self.mark_interrupted(r,p.stem))
            except Exception:continue
        return out

def handler(jobs):
    simulations=SimulationHistory(jobs.root/'simulations'/'history.sqlite')

    def history_page(query):
        params=parse_qs(query)
        offset=integer(int(params.get('offset',['0'])[0]),0,2**31-1,'offset')
        limit=integer(int(params.get('limit',['100'])[0]),1,100,'limit')
        return offset,limit

    class H(BaseHTTPRequestHandler):
        server_version='MarketMind/3';protocol_version='HTTP/1.0'
        def log_message(self,*a):pass
        def response_headers(self,status,ctype,headers=None):
            self.send_response(status);self.send_header('Content-Type',ctype);self.send_header('X-Content-Type-Options','nosniff');self.send_header('Cache-Control','no-store');self.send_header('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
            for k,v in (headers or {}).items():self.send_header(k,v)
            self.end_headers()
        def respond(self,data,status=200,ctype='application/json; charset=utf-8',headers=None):
            if not isinstance(data,bytes):data=json.dumps(data,ensure_ascii=False,allow_nan=False).encode()
            self.response_headers(status,ctype,{**(headers or {}),'Content-Length':str(len(data))})
            self.wfile.write(data)
        def visual_simulation(self,request):
            started=time.monotonic()
            config=Config.parse(request['config'])
            seed=integer(request.get('seed',10000),0,2**64-1,'seed')
            compare=request.get('compare',False)
            save=request.get('save',False)
            scenario=request.get('scenario')
            if type(save) is not bool:raise ValueError('save must be a boolean')
            if scenario is not None and (not isinstance(scenario,str) or len(scenario)>80):raise ValueError('Kịch bản không hợp lệ.')

            def store(result):
                if not save:return result
                try:return simulations.save(result,scenario,time.monotonic()-started)
                except sqlite3.Error as e:raise RuntimeError('Không thể lưu phiên mô phỏng vào lịch sử.') from e

            if self.headers.get('Accept')!=SIMULATION_STREAM:
                self.respond(store(visual.simulate(config,seed,compare)))
                return
            self.response_headers(200,SIMULATION_STREAM+'; charset=utf-8',{'Connection':'close'})
            self.close_connection=True
            phases=('simulation','analysis','baseline','baseline_analysis') if compare else ('simulation','analysis')
            total=len(phases)*config.T+1
            connected=True
            sent_at=0.0

            def send(message):
                nonlocal connected
                if not connected:return
                if not isinstance(message,bytes):message=json.dumps(message,ensure_ascii=False,allow_nan=False).encode()
                try:
                    self.wfile.write(message+b'\n')
                    self.wfile.flush()
                except OSError:
                    # A closed tab must not interrupt saving a run already in progress.
                    connected=False

            def progress(phase,turns_done):
                nonlocal sent_at
                if not connected:return
                now=time.monotonic()
                if turns_done not in (0,config.T) and now-sent_at<0.2:return
                sent_at=now
                send({'type':'progress','phase':phase,'done':turns_done,'turns':config.T,
                      'completed':phases.index(phase)*config.T+turns_done,'total':total})

            try:
                result=visual.simulate(config,seed,compare,progress=progress)
                send({'type':'progress','phase':'finalizing','completed':total-1,'total':total})
                result=store(result)
                if isinstance(result,bytes):send(b'{"type":"result","result":'+result+b'}')
                else:send({'type':'result','result':result})
            except Exception as e:
                send({'type':'error','error':str(e)})
        def access(self):
            # Binding to loopback; reject DNS rebinding Host and cross-site writes.
            host=self.headers.get('Host','').split(':')[0]
            if host not in ('127.0.0.1','localhost'):raise PermissionError('Loopback Host required')
            origin=self.headers.get('Origin')
            if origin and origin not in ('http://'+self.headers.get('Host',''),):raise PermissionError('Cross-origin access denied')
        def body(self):
            if self.headers.get('Content-Type','').split(';')[0]!='application/json':raise ValueError('JSON content type required')
            length=int(self.headers.get('Content-Length','0'))
            if not 0<length<=500000:raise ValueError('Request size invalid')
            return json.loads(self.rfile.read(length))
        def error(self,e):
            self.respond({'error':str(e)},403 if isinstance(e,PermissionError) else 404 if isinstance(e,FileNotFoundError) else 400 if isinstance(e,(ValueError,KeyError,TypeError,OverflowError)) else 500)
        def do_GET(self):
            try:
                self.access();url=urlsplit(self.path);p=url.path
                if p in ('/','/studio','/index.html') or p[1:] in VISUAL_ASSETS or p in ('/classic','/classic/','/classic/app.css','/classic/app.js'):
                    if p.rstrip('/') == '/classic':
                        f = STATIC/'classic'/'index.html'
                    else:
                        f = STATIC/('index.html' if p in ('/','/studio') else p[1:])
                    self.respond(f.read_bytes(),ctype=mimetypes.guess_type(f.name)[0]+'; charset=utf-8');return
                if p=='/api/meta':self.respond({'version':VERSION,'model':MODEL,'default':Config().data(),'presets':exp.PRESETS,'research_presets':research_presets.CATALOG,'policies':exp.POLICIES,'guards':exp.GUARDS,'limits':{'sessions':exp.LIMIT_SESSIONS,'turns':exp.LIMIT_TURNS,'turns_per_session':MAX_SESSION_TURNS}});return
                if p=='/api/visual/version':self.respond({'engine_hash':exp.code_hash()});return
                if p=='/api/visual/scenarios':self.respond(json.loads((ROOT/'configs'/'visual_scenarios.json').read_text(encoding='utf8')));return
                visual_job=re.fullmatch(r'/api/visual/jobs/([0-9a-f]{32})',p)
                if visual_job:
                    id=visual_job[1]; r=visual.job_view(jobs.path(id))
                    self.respond(jobs.mark_interrupted(r,id));return
                if p=='/api/jobs':self.respond(jobs.listing(*history_page(url.query)));return
                if p=='/api/simulations':self.respond(simulations.listing(*history_page(url.query)));return
                if p=='/api/simulations/export':
                    ids=parse_qs(url.query,keep_blank_values=True).get('id',[])
                    if (not 1<=len(ids)<=MAX_SIMULATION_EXPORTS or len(set(ids))!=len(ids)
                            or not all(re.fullmatch(r'[0-9a-f]{32}',item) for item in ids)):
                        raise ValueError(f'Chọn từ 1 đến {MAX_SIMULATION_EXPORTS} phiên mô phỏng khác nhau.')
                    with TemporaryFile() as archive:
                        simulations.export_zip(ids,archive)
                        length=archive.tell()
                        archive.seek(0)
                        self.response_headers(200,'application/zip',{
                            'Content-Length':str(length),
                            'Content-Disposition':'attachment; filename="marketmind-lich-su-mo-phong.zip"',
                        })
                        copyfileobj(archive,self.wfile)
                    return
                export_run=re.fullmatch(r'/api/simulations/([0-9a-f]{32})/export',p)
                if export_run:
                    filename,result=simulations.export_run(export_run[1])
                    self.respond(result,headers={'Content-Disposition':f'attachment; filename="{filename}"'})
                    return
                saved_run=re.fullmatch(r'/api/simulations/([0-9a-f]{32})',p)
                if saved_run:self.respond(simulations.read(saved_run[1]));return
                if p=='/api/example':self.respond(json.loads((ROOT/'results'/'representative'/'study.json').read_text(encoding='utf8')));return
                if p=='/api/witness':
                    import csv
                    with (ROOT/'verification'/'results'/'witness.csv').open() as f:self.respond(list(csv.DictReader(f)));return
                if p=='/api/exact':
                    import csv
                    with (ROOT/'verification'/'results'/'exact_study.csv').open() as f:self.respond(list(csv.DictReader(f)));return
                if p.startswith('/api/docs/'):
                    name=p.split('/')[-1]
                    if not re.fullmatch(r'[A-Za-z0-9_.-]+\.md',name):raise ValueError('Invalid document')
                    f=ROOT/'docs'/name
                    if not f.is_file():f=ROOT/'docs'/'framework'/name
                    if not f.is_file():raise FileNotFoundError('Document not found')
                    self.respond({'name':name,'text':f.read_text(encoding='utf8')});return
                research=re.fullmatch(r'/api/jobs/([0-9a-f]{32})/(research|bootstrap)',p)
                if research:
                    job_id,action=research.groups()
                    query={k:v[0] for k,v in parse_qs(url.query).items()}
                    plan,rows=exp.read_rows(jobs.path(job_id))
                    state=query.get('state','all')
                    if action=='bootstrap':
                        self.respond(analytics.contrasts(rows,plan,state,query.get('environment'),
                            query.get('metric','path_mse'),int(query.get('repetitions',2000)),int(query.get('seed',33001))))
                    else:
                        self.respond(analytics.state_view(rows,plan,state,int(query.get('epsilon',5)),query.get('environment')))
                    return
                m=re.fullmatch(r'/api/jobs/([0-9a-f]{32})(?:/(report|export))?',p)
                if m:
                    id,action=m.groups();path=jobs.path(id)
                    if action=='report':self.respond(exp.report(path));return
                    if action=='export':
                        import io
                        buf=io.BytesIO();exp.export(path,buf);self.respond(buf.getvalue(),ctype='application/zip',headers={'Content-Disposition':f'attachment; filename="marketmind-{id}.zip"'});return
                    self.respond(jobs.mark_interrupted(exp.progress(path),id));return
                raise FileNotFoundError('Not found')
            except (BrokenPipeError,ConnectionResetError):pass
            except Exception as e:self.error(e)
        def do_POST(self):
            try:
                self.access();p=urlsplit(self.path).path;d=self.body()
                if p=='/api/simulate':
                    c=Config.parse(d['config']);seed=d.get('seed',10000);r=session(c,seed,True);r['baseline']=session(Config.parse({**c.data(),'policy':'none'}),seed,True) if d.get('compare',False) else None;self.respond(r);return
                if p=='/api/visual/simulate':
                    self.visual_simulation(d);return
                if p=='/api/visual/plan':
                    self.respond(visual.plan_view(exp.plan(d)));return
                if p=='/api/research/preset':
                    options={k:d[k] for k in ('pilot','seed','workers','long','extended') if k in d}
                    self.respond(research_presets.preset(d['code'],**options));return
                if p in ('/api/jobs/merge/preview','/api/jobs/merge'):
                    ids=d.get('ids')
                    if not isinstance(ids,list) or not 2<=len(ids)<=30 or not all(isinstance(i,str) for i in ids):
                        raise ValueError('Chọn 2–30 batch khác nhau.')
                    paths=[jobs.path(i) for i in ids]
                    if p.endswith('/preview'):
                        self.respond(merge.inspect(paths)[1])
                    else:
                        self.respond(merge.merge(paths,jobs.root),201)
                    return
                if p=='/api/exact-run':
                    from .exact import exact
                    self.respond(exact(Config.parse(d['config'])));return
                if p=='/api/plan':self.respond(exp.plan(d));return
                if p=='/api/jobs':
                    if not isinstance(d,dict):raise ValueError('request object')
                    question=d.pop('question',None)
                    self.respond({'id':jobs.create(d,question)},201);return
                m=re.fullmatch(r'/api/jobs/([0-9a-f]{32})/(pause|resume)',p)
                if m:
                    id,action=m.groups();(jobs.pause if action=='pause' else jobs.launch)(id);self.respond({'id':id,'action':action});return
                raise FileNotFoundError('Not found')
            except (BrokenPipeError,ConnectionResetError):pass
            except Exception as e:self.error(e)
    return H

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--port',type=int,default=8765);ap.add_argument('--open',action='store_true');ap.add_argument('--jobs',default=str(ROOT/'results'/'jobs'));a=ap.parse_args();jobs=Jobs(a.jobs);srv=ThreadingHTTPServer(('127.0.0.1',a.port),handler(jobs));url=f'http://127.0.0.1:{srv.server_port}';print('MarketMind Research & Analytics · Engine',VERSION,url,flush=True)
    if a.open:webbrowser.open(url)
    try:srv.serve_forever()
    except KeyboardInterrupt:pass
    finally:
        jobs.stop.set();srv.server_close()
if __name__=='__main__':main()
