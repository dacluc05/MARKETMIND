"""Historical V3.0 classic UI test; HTTP bridge and real local Python server.
Requires Playwright + Chromium only for UI testing, not app runtime.
"""
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
import os,json,time,sys,subprocess,tempfile,re,base64
from playwright.sync_api import sync_playwright
BASE=os.environ.get('MM_TEST_BASE','http://127.0.0.1:8767')
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'docs'/'previews';OUT.mkdir(exist_ok=True)
errors=[]
def bridge(route):
    r=route.request;path=r.url.removeprefix('https://example.com');headers={}
    if r.method=='POST':headers['Content-Type']='application/json';headers['Origin']=BASE
    try:
        resp=urlopen(Request(BASE+path,data=r.post_data_buffer if r.method=='POST' else None,headers=headers,method=r.method),timeout=60)
    except HTTPError as e:resp=e
    route.fulfill(status=resp.status,headers={k:v for k,v in resp.headers.items() if k.lower() in ['content-type','content-disposition','content-security-policy','x-content-type-options']},body=resp.read())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1440,'height':900},accept_downloads=True);ctx.route('https://example.com/**',bridge);page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 def http_bridge(path,options):
  req=Request(BASE+path,data=options.get('body','').encode() if options.get('method')=='POST' else None,headers={'Content-Type':'application/json'},method=options.get('method','GET'))
  try:res=urlopen(req,timeout=60)
  except HTTPError as e:res=e
  with res:return {'status':res.status,'type':res.headers.get('Content-Type'),'body':base64.b64encode(res.read()).decode()}
 page.expose_function('httpBridge',http_bridge)
 classic=ROOT/'marketmind_v3/static/classic'
 html=(classic/'index.html').read_text(encoding='utf8');html=re.sub(r'<link[^>]+/app.css[^>]*>|<script[^>]+/app.js[^>]*></script>','',html);page.set_content(html);page.add_style_tag(content=(classic/'app.css').read_text(encoding='utf8'));page.evaluate("() => {window.fetch=async (path,options={})=>{let r=await window.httpBridge(path,options);return new Response(Uint8Array.from(atob(r.body),c=>c.charCodeAt(0)),{status:r.status,headers:{'Content-Type':r.type}})};}");page.add_script_tag(content=(classic/'app.js').read_text(encoding='utf8'));page.wait_for_selector('#simKpis .kpi',timeout=20000)
 page.locator('#reveal').check();page.locator('#next').click();assert page.locator('#turnLabel').inner_text().startswith('2 /');page.locator('#play').click();page.wait_for_timeout(850);page.locator('#play').click();assert int(page.locator('#cursor').input_value())>=3
 page.locator('#policy').select_option('pool_event');page.locator('#runTop').click();page.wait_for_function("!document.getElementById('runTop').disabled");page.locator('#cursor').fill('12');page.locator('#cursor').dispatch_event('input');assert page.locator('#detailTurn').inner_text()=='12'
 page.screenshot(path=str(OUT/'01_simulation.png'),full_page=False);page.locator('#focus').click();assert not page.locator('#settings').is_visible();page.screenshot(path=str(OUT/'02_focus.png'),full_page=False);page.locator('#focus').click()
 page.locator('[data-page=theory]').click();page.wait_for_selector('#witnessChart svg');page.screenshot(path=str(OUT/'03_theory.png'))
 page.locator('[data-page=lab]').click();page.locator('#lT').fill('8');page.locator('#lSeeds').fill('12');page.locator('#workers').fill('2');page.locator('#planBtn').click();page.wait_for_function("document.getElementById('planOut').innerText.includes('phiên')");page.screenshot(path=str(OUT/'04_lab.png'));page.locator('#startJob').click();page.wait_for_function("document.getElementById('jobState').innerText==='Hoàn thành'",timeout=60000);page.locator('#viewJob').click();page.wait_for_selector('#summaryTable table');page.locator('#metricSelect').select_option('trade_rate');page.locator('[data-rt=tradeoff]').click();page.wait_for_selector('#rankTable table');page.screenshot(path=str(OUT/'05_pareto.png'));page.locator('[data-rt=guards]').click();assert page.locator('#guardTable table').is_visible()
 page.locator('[data-page=history]').click();page.wait_for_selector('.jobrow');page.locator('[data-job]').first.click();page.wait_for_function("document.getElementById('jobState').innerText==='Hoàn thành'");
 # Download endpoint via real HTTP; browser link target verified.
 link=page.locator('#downloadJob').get_attribute('href');import zipfile,io
 with zipfile.ZipFile(io.BytesIO(urlopen(BASE+link).read())) as z:assert z.testzip() is None and 'rows.csv' in z.namelist()
 # Pause/resume deterministic via actual API on a larger job; browser uses API endpoints.
 req={'base':{'T':30,'event':.8,'mu':.7,'cap':3},'environments':['uncertain'],'policies':['none','adaptive','pool_event'],'seeds':200,'workers':1,'seed':90000}
 page.locator('#labAdvanced').evaluate("el=>el.closest('details').open=true");page.locator('#labAdvanced').fill(json.dumps(req));page.locator('#startJob').click();page.wait_for_function("document.getElementById('jobState').innerText==='Đang chạy'",timeout=15000);page.locator('#pauseJob').click();page.wait_for_function("document.getElementById('jobState').innerText==='Đã dừng'",timeout=60000);page.locator('#resumeJob').click();page.wait_for_function("document.getElementById('jobState').innerText==='Hoàn thành'",timeout=60000)
 page.locator('[data-page=results]').click();page.locator('#sampleBtn').click();page.wait_for_function("document.getElementById('resultNotice').innerText.includes('nghiên cứu mẫu')",timeout=20000);page.screenshot(path=str(OUT/'06_holdout.png'));page.locator('[data-rt=guards]').click();page.screenshot(path=str(OUT/'07_guards.png'))
 page.locator('[data-page=docs]').click();page.wait_for_function("document.getElementById('docText').innerText.length>50");page.locator('[data-page=simulation]').click()
 for width,height in [(1920,1080),(1280,720),(820,1024),(390,844),(320,700)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(150);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),width
  if width==390:page.screenshot(path=str(OUT/'08_mobile.png'))
 assert not errors,errors
 print('Chromium actual HTTP via bridge: simulation, theory, playback, focus, batch 2 workers, plan, summary, Pareto, guards, history, archive ZIP, pause/resume, sample, docs, 5 viewports passed.')
 ctx.close();b.close()
