"""Finite grid, paired analysis, SQLite transactional checkpoints.
Results are session-level; conditional ratios are pooled counts, not average-of-ratios."""
import csv,io,json,math,statistics as st,sqlite3,itertools,time,zipfile,hashlib
from contextlib import closing
from collections import defaultdict
from dataclasses import replace
from fractions import Fraction as F
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor,wait,FIRST_COMPLETED
from multiprocessing import get_context
from .config import Config,integer,frac,code_hash,POLICIES
from .engine import session
from .research_metrics import RESEARCH_METRICS, SCHEMA
from . import VERSION,MODEL
LIMIT_SESSIONS=60000
LIMIT_TURNS=1200000
GUARDS={'trade_rate':('min',.03),'liquidity_fulfillment':('min',.03),'capacity_rate':('min',.03),'path_mse':('max',.005),'wrong_herd_rate':('max',.005),'surplus_per_turn':('min',.02)}
PRESETS={'uncertain':{},'known_event':{'event':1},'rare_event':{'event':.03,'mu':.5,'qs':[.6]},'correlated':{'rho':.75},'composition':{'qs':[.6,.9],'regime':[.5,.5],'mix':[[.9,.1],[.1,.9]]},'capacity':{'cap':3},'stress':{'event':.35,'mu':.65,'qs':[.55],'rho':.5,'cap':2}}
POLICY_FIELDS={'policy','tick','budget','activation','pool_threshold'}
RATIOS={'pool_given_informed':('pool','informed'),'hold_pool_given_informed':('hold_pool','informed'),'herd_given_informed':('herd','informed'),'wrong_herd_given_informed':('wrong_herd','informed'),'wrong_trade_given_trade':('wrong_trade','trades'),'wrong_informed_given_trade':('wrong_informed_trade','informed_trades'),'liquidity_fulfillment':('fulfilled','demand'),'two_sided_spread':('spread_sum','open2'),'private_value_info_loss':('private_value_info_loss_sum','informed')}
RATIOS['wrong_price_rate']=('wrong_price_turns','wrong_price_den')
METRICS=['trade_rate','liquidity_fulfillment','capacity_rate','pool_given_informed','hold_pool_given_informed','herd_rate','herd_given_informed','wrong_herd_rate','wrong_trade_rate','wrong_herd_given_informed','wrong_trade_given_trade','wrong_informed_given_trade','path_mse','expected_path_risk','terminal_mse','price_mae','brier','log_loss','I_V_A','I_E_A','I_direction_weighted','private_value_info_loss','cost','surplus_per_turn','score','dealer_gross','two_sided_spread','inventory_util','terminal_mid','interventions','surplus','investor_pnl',*RESEARCH_METRICS]

def dump(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,allow_nan=False,separators=(',',':'))
def values(spec):
    if isinstance(spec,list):
        if not 1<=len(spec)<=30:raise ValueError('sweep list 1..30')
        return spec
    if isinstance(spec,dict) and set(spec)=={'start','stop','step'}:
        a,b,s=map(frac,(spec['start'],spec['stop'],spec['step']))
        if s<=0 or b<a:raise ValueError('invalid range')
        n=(b-a)//s+1
        if n>30:raise ValueError('sweep range max 30 values')
        return [int(v) if v.denominator==1 else str(v) for i in range(n) for v in [a+i*s]]
    raise ValueError('sweep list or start/stop/step')
def grid_items(grid,limit=100):
    if not isinstance(grid,dict):raise ValueError('grid object')
    ks=sorted(grid);vs=[values(grid[k]) for k in ks]
    if math.prod(map(len,vs))>limit:raise ValueError('too many grid combinations')
    return [dict(zip(ks,x)) for x in itertools.product(*vs)]

def plan(req):
    if not isinstance(req,dict):raise ValueError('request object')
    allowed={'base','environments','sweep','policies','policy_grid','seed','seeds','workers','phase','guards'}
    if set(req)-allowed:raise ValueError('Unknown request fields '+str(set(req)-allowed))
    base=Config.parse(req.get('base',{})).data();envs=req.get('environments',['uncertain']);pols=req.get('policies',['none','fixed_event','fixed_sign','pool_event','adaptive']);seed=integer(req.get('seed',10000),0,2**64-1,'start seed');ns=integer(req.get('seeds',100),1,10000,'seeds');workers=integer(req.get('workers',2),1,8,'workers')
    if seed+ns-1>=2**64:raise ValueError('seed overflow')
    phase=req.get('phase','exploration')
    if phase not in ('exploration','train','validation','holdout'):raise ValueError('phase')
    if not isinstance(envs,list) or not 1<=len(envs)<=30 or not isinstance(pols,list) or not 1<=len(pols)<=30:raise ValueError('environments/policies list 1..30')
    g=req.get('guards',{});guards={k:[d,float(frac(g.get(k,t)))] for k,(d,t) in GUARDS.items()}
    if set(g)-set(GUARDS) or any(t<0 for _,t in guards.values()):raise ValueError('invalid guardrails')
    ee=[];pp=[]
    for en in envs:
        if isinstance(en,str):
            if en not in PRESETS:raise ValueError('unknown preset '+en)
            name,patch=en,PRESETS[en]
        else:name,patch=en['name'],en['config']
        if set(patch)&POLICY_FIELDS:raise ValueError('Policy field in environment')
        for i,z in enumerate(grid_items(req.get('sweep',{}))):
            if set(z)&POLICY_FIELDS:raise ValueError('Policy fields not environment sweep')
            conf=Config.parse({**base,**patch,**z,'policy':'none'}).data();label=name if not z else name+' / '+','.join(f'{k}={v}' for k,v in z.items());ee.append((label,conf))
    for p in pols:
        if isinstance(p,str):name,patch=p,{'policy':p}
        else:name,patch=p['name'],p['config']
        if set(patch)-POLICY_FIELDS:raise ValueError('Policy cannot alter market/sensor resources')
        pp.append((name,patch))
    if req.get('policy_grid'):
        for i,z in enumerate(grid_items(req['policy_grid'],30)):
            if set(z)-POLICY_FIELDS or 'policy' not in z:raise ValueError('policy_grid needs policy and policy-only fields')
            pp.append(('grid_'+str(i),z))
    if not any(name=='none' and p.get('policy')=='none' for name,p in pp):pp.insert(0,('none',{'policy':'none'}))
    if len({name for name,_ in ee})!=len(ee) or len({name for name,_ in pp})!=len(pp):raise ValueError('duplicate labels')
    if any(not isinstance(name,str) or not 1<=len(name)<=160 for name,_ in ee+pp):raise ValueError('label length')
    combos=[]
    for en,c in ee:
        seen=set()
        for p,patch in pp:
            cfg=Config.parse({**c,**patch});
            if cfg.id() in seen:raise ValueError(f'Duplicate config in {en}: {p}')
            seen.add(cfg.id());combos.append(dict(environment=en,policy=p,config=cfg.data(),config_id=cfg.id()))
    total=len(combos)*ns;turns=sum(c['config']['T'] for c in combos)*ns
    if total>LIMIT_SESSIONS or turns>LIMIT_TURNS:raise ValueError(f'Plan exceeds {LIMIT_SESSIONS} sessions / {LIMIT_TURNS} turns')
    return dict(request=req,phase=phase,seed=seed,seeds=ns,workers=workers,combos=combos,sessions=total,turns=turns,guards=guards,model=MODEL,version=VERSION,schema=SCHEMA,code_hash=code_hash())

def stat(xs):
    a=sorted(x for x in xs if x is not None);n=len(a)
    if not n:return dict(n=0,mean=None,sd=None,se=None,median=None,q05=None,q95=None)
    def q(p):
        i=(n-1)*p;j=int(i);return a[j]+(i-j)*(a[min(j+1,n-1)]-a[j])
    sd=st.stdev(a) if n>1 else None
    return dict(n=n,mean=st.fmean(a),sd=sd,se=sd/math.sqrt(n) if sd is not None else None,median=q(.5),q05=q(.05),q95=q(.95))
def pooled(rows,key):
    if key in RATIOS:
        a,b=RATIOS[key];valid=[r for r in rows if r.get(a) is not None and r.get(b) is not None]
        den=sum(r[b] for r in valid);return sum(r[a] for r in valid)/den if den else None
    values=[r[key] for r in rows if r.get(key) is not None]
    return st.fmean(values) if values else None
def upper(xs,width,alpha):
    if not xs:return None
    return st.fmean(xs)+width*math.sqrt(math.log(1/alpha)/(2*len(xs)))
def paired(base,cand,key,alpha,width=None):
    # All guard/primary endpoints are paired per seed. Conditional ratios use common denominators.
    if len(base)!=len(cand) or [r['seed'] for r in base]!=[r['seed'] for r in cand]:raise ValueError('Unmatched seeds')
    if key in ('pool_given_informed','liquidity_fulfillment'):
        num,den=RATIOS[key]
        if any(a[den]!=b[den] for a,b in zip(base,cand)):raise ArithmeticError('Paired denominator changed')
        ds=[(b[num]-a[num])/a['T'] for a,b in zip(base,cand)];ns=[a[den]/a['T'] for a in base];d=st.fmean(ds);n=st.fmean(ns);m=math.sqrt(math.log(3/alpha)/(2*len(ns)));lo=max(0,n-m);hi=min(1,n+m);dlo=max(-1,d-2*m);dhi=min(1,d+2*m)
        low,high=(max(-1,min(dlo/lo,dlo/hi)),min(1,max(dhi/lo,dhi/hi))) if lo>0 else (None,None)
        return {'delta':d/n if n else None,'lower':low,'upper':high,'n':len(ds),'denominator':n,'denominator_lower':lo,'method':'paired ratio Hoeffding rectangle (3 one-sided components per bound; conservative)'}
    ds=[b[key]-a[key] for a,b in zip(base,cand)];s=stat(ds)
    if width is None:return {**s,'delta':s['mean'],'lower':None,'upper':None,'method':'descriptive only'}
    return {**s,'delta':s['mean'],'lower':-upper([-x for x in ds],width,alpha),'upper':upper(ds,width,alpha),'method':'paired Hoeffding one-sided'}
def analyze(rows,p):
    groups=defaultdict(list)
    for r in rows:groups[r['environment'],r['policy']].append(r)
    for rs in groups.values():rs.sort(key=lambda r:r['seed'])
    summaries=[];comparisons=[]
    for (en,pol),rs in groups.items():
        summaries.append({'environment':en,'policy':pol,'n':len(rs),'metrics':{k:pooled(rs,k) for k in METRICS},'stats':{k:stat([r.get(k) for r in rs]) for k in METRICS},'counts':{k:sum(r[k] for r in rs) for k in ('informed','pool','herd','wrong_herd','trades','demand','fulfilled','interventions','T')}})
    if len(rows)!=p['sessions']:return {'complete':False,'summaries':summaries,'status':'partial','comparisons':[],'ranking':[]}
    enames=sorted({k[0] for k in groups});pnames=sorted({k[1] for k in groups});alpha=.05/max(1,len(enames)*(len(pnames)-1)*7)
    for en in enames:
        base=groups[en,'none']
        for pol in pnames:
            if pol=='none':continue
            rs=groups[en,pol];c=Config.parse(next(v['config'] for v in p['combos'] if v['environment']==en and v['policy']==pol));bounds={k:8 if k=='path_mse' else 2*(float(c.benefit)+max(c.budget,Config.parse(next(v['config'] for v in p['combos'] if v['environment']==en and v['policy']=='none')).budget)*float(c.cost)/c.T) if k=='surplus_per_turn' else 2 for k in GUARDS};metrics={k:paired(base,rs,k,alpha,bounds.get(k)) for k in [*GUARDS,'pool_given_informed']};checks=[]
            for k,(direction,margin) in p['guards'].items():
                a=metrics[k];d=a['delta'];bound=a['upper'] if direction=='max' else -a['lower'] if a['lower'] is not None else None;delta=d if direction=='max' else -d if d is not None else None
                checks.append({'metric':k,'margin':margin,'deterioration':delta,'upper_deterioration':bound,'pass_mean':delta is not None and delta<=margin,'pass_bound':bound is not None and bound<=margin})
            comparisons.append({'environment':en,'policy':pol,'metrics':metrics,'guards':checks})
    ranking=[]
    for pol in pnames:
        if pol=='none':
            ranking.append(dict(policy=pol,mean_pool_delta=0.,worst_pool_delta=0.,worst_mse_delta=0.,worst_cost_per_turn=0.,feasible=True,confirmed=False,violations=[]));continue
        cs=[r for r in comparisons if r['policy']==pol];eligible=[r for r in cs if (lambda c:c.event*c.mu>0)(Config.parse(next(v['config'] for v in p['combos'] if v['environment']==r['environment'] and v['policy']==pol)))];ds=[r['metrics']['pool_given_informed']['delta'] for r in eligible];viol=[r['environment']+': '+g['metric'] for r in cs for g in r['guards'] if not g['pass_mean']]
        # Simultaneous superiority of mean over environments: average upper bounds; only if all eligible ratios estimable.
        ups=[r['metrics']['pool_given_informed']['upper'] for r in eligible]; estimable=bool(ds and all(d is not None for d in ds));
        if not estimable and eligible:viol.append('Pooling denominator unavailable in eligible environment')
        ranking.append(dict(policy=pol,mean_pool_delta=st.fmean(ds) if estimable else None,worst_pool_delta=max(ds) if estimable else None,worst_mse_delta=max(r['metrics']['path_mse']['delta'] for r in cs),worst_cost_per_turn=max(st.fmean(r['cost']/r['T'] for r in groups[en,pol]) for en in enames),feasible=not viol,confirmed=bool(estimable and all(u is not None for u in ups) and st.fmean(ups)<0 and all(g['pass_bound'] for r in cs for g in r['guards'])),violations=viol))
    def obj(r):return (r['worst_pool_delta'] if r['worst_pool_delta'] is not None else math.inf,r['worst_mse_delta'],r['worst_cost_per_turn'])
    for r in ranking:
        o=obj(r);r['pareto']=r['worst_pool_delta'] is not None and not any(all(x<=y for x,y in zip(obj(q),o)) and any(x<y for x,y in zip(obj(q),o)) for q in ranking if q is not r)
    ranking.sort(key=lambda r:(not r['feasible'],r['mean_pool_delta'] if r['mean_pool_delta'] is not None else math.inf,r['worst_mse_delta'],r['worst_cost_per_turn'],r['policy']))
    cand=next((r for r in ranking if r['policy']!='none' and r['feasible'] and r['mean_pool_delta'] is not None and r['mean_pool_delta']<0),None)
    return dict(complete=True,summaries=summaries,comparisons=comparisons,ranking=ranking,winner=cand['policy'] if cand else 'none',status='candidate_on_sample' if cand else 'no_candidate',alpha_per_endpoint=alpha,warning='Exploratory selection, not independent confirmation. Bounds are conservative and per-session; holdout label alone does not prove independence.')

def chunk_task(arg):
    combo,seeds=arg;c=Config.parse(combo['config']);return [{**session(c,s,research=True)['summary'],'environment':combo['environment'],'policy':combo['policy'],'config_id':combo['config_id']} for s in seeds]

def connect(path):
    db=sqlite3.connect(path,timeout=30);db.execute('PRAGMA journal_mode=WAL');db.execute('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY,value TEXT NOT NULL)');db.execute('CREATE TABLE IF NOT EXISTS runs (env TEXT,policy TEXT,seed TEXT,row TEXT, PRIMARY KEY(env,policy,seed))');return db

def setmeta(db,k,v):db.execute('INSERT OR REPLACE INTO meta VALUES (?,?)',(k,dump(v)));db.commit()
def getmeta(db,k,default=None):
    r=db.execute('SELECT value FROM meta WHERE key=?',(k,)).fetchone();return json.loads(r[0]) if r else default

def create(path,p):
    path.parent.mkdir(parents=True,exist_ok=True)
    with closing(connect(path)) as db:
        if getmeta(db,'plan') is not None:raise ValueError('job exists')
        setmeta(db,'plan',p);setmeta(db,'status','queued');setmeta(db,'created',time.time())

def progress(path):
    with closing(connect(path)) as db:
        p=getmeta(db,'plan');n=db.execute('SELECT count(*) FROM runs').fetchone()[0];return {'status':getmeta(db,'status'),'done':n,'total':p['sessions'],'turns':p['turns'],'phase':p['phase'],'created':getmeta(db,'created'),'elapsed':getmeta(db,'elapsed',0),'error':getmeta(db,'error'),'plan':p}

def run(path,stop=lambda:False):
    with closing(connect(path)) as db:
        p=getmeta(db,'plan')
        if p['code_hash']!=code_hash():raise ValueError('Engine code changed; checkpoint incompatible')
        setmeta(db,'status','running');setmeta(db,'error',None);old=getmeta(db,'elapsed',0);start=time.monotonic()
        def tasks():
            for co in p['combos']:
                completed={int(r[0]) for r in db.execute('SELECT seed FROM runs WHERE env=? AND policy=?',(co['environment'],co['policy']))}
                missing=[s for s in range(p['seed'],p['seed']+p['seeds']) if s not in completed]
                size=max(1,min(16,480//co['config']['T']))
                for j in range(0,len(missing),size):yield co,missing[j:j+size]
        def commit(rs):
            db.executemany('INSERT INTO runs VALUES (?,?,?,?)',[(r['environment'],r['policy'],str(r['seed']),dump(r)) for r in rs]);db.commit();setmeta(db,'elapsed',old+time.monotonic()-start)
        try:
            if p['workers']==1:
                for arg in tasks():
                    if stop():break
                    commit(chunk_task(arg))
            else:
                it=iter(tasks());pending=set()
                with ProcessPoolExecutor(max_workers=p['workers'],mp_context=get_context('spawn')) as pool:
                    exhausted=False
                    while True:
                        while not stop() and not exhausted and len(pending)<p['workers']*2:
                            try:pending.add(pool.submit(chunk_task,next(it)))
                            except StopIteration:exhausted=True
                        if not pending:break
                        done,pending=wait(pending,return_when=FIRST_COMPLETED)
                        for f in done:commit(f.result())
            n=db.execute('SELECT count(*) FROM runs').fetchone()[0];setmeta(db,'status','completed' if n==p['sessions'] else 'paused')
        except Exception as e:
            setmeta(db,'status','failed');setmeta(db,'error',f'{type(e).__name__}: {e}');raise
        finally:setmeta(db,'elapsed',old+time.monotonic()-start)

def read_rows(path):
    with closing(connect(path)) as db:
        db.execute('BEGIN')
        return getmeta(db,'plan'),[json.loads(r[0]) for r in db.execute('SELECT row FROM runs ORDER BY env,policy,length(seed),seed')]
def report(path):
    p,rows=read_rows(path);return {'manifest':p,'progress':progress(path),'analysis':analyze(rows,p)}
def export(path,target):
    p,rows=read_rows(path);r={'manifest':p,'progress':progress(path),'analysis':analyze(rows,p)}
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('report.json',json.dumps(r,indent=2,ensure_ascii=False,allow_nan=False));z.writestr('config.json',json.dumps(p['request'],indent=2,ensure_ascii=False))
        if p.get('merge'):
            z.writestr('provenance.json',dump({k:p[k] for k in ('seed_ranges','source_batches','duplicates_removed')}))
        if rows:
            nested={'milestones','intervention_log'}
            csv_rows(z,'rows.csv',[k for k in rows[0] if k not in nested],
                     ({k:v for k,v in row.items() if k not in nested} for row in rows))
            for field in ('milestones','intervention_log'):
                example=next((row[field][0] for row in rows if row.get(field)),None)
                if example is not None:
                    keys=['environment','policy','config_id','seed','truth']
                    csv_rows(z,field+'.csv',keys+sorted(example),
                             ({**{k:row[k] for k in keys},**{k:dump(v) if isinstance(v,(dict,list)) else v for k,v in item.items()}}
                              for row in rows for item in row.get(field,())))
        a=r['analysis']['summaries']
        if a:
            s=io.StringIO();w=csv.DictWriter(s,fieldnames=['environment','policy','n']+METRICS);w.writeheader();w.writerows({**{k:q[k] for k in ('environment','policy','n')},**q['metrics']} for q in a);z.writestr('summary.csv',s.getvalue())
    return r

def csv_rows(archive,name,columns,rows):
    with archive.open(name,'w') as raw, io.TextIOWrapper(raw,encoding='utf-8',newline='') as output:
        writer=csv.DictWriter(output,fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)
