// Node 22+ and an installed Chromium browser. No npm dependencies.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const origin=process.env.MM_TEST_BASE||'http://127.0.0.1:8772';
const executable=process.env.CHROMIUM_PATH||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/chromium');
const out=resolve(process.env.MM_SCREENSHOTS||'docs/previews-v32');
const temp=await mkdtemp(join(tmpdir(),'marketmind-browser-'));
await mkdir(out,{recursive:true});
const launchFlags=['--headless=new','--remote-debugging-port=0','--user-data-dir='+temp,'--no-first-run','--no-default-browser-check','--disable-extensions','--disable-gpu','about:blank'];
if(process.env.MM_CHROMIUM_FLAGS)launchFlags.push(...process.env.MM_CHROMIUM_FLAGS.split(' ').filter(Boolean));
const child=spawn(executable,launchFlags,{stdio:['ignore','ignore','pipe'],windowsHide:true});
let browserLog='';
child.stderr.on('data',part=>{browserLog=(browserLog+part).slice(-4000);});
const browserExit = new Promise(yes=>child.once('exit',yes));
child.on('error',error=>{console.error(error.message);});
let socket;
const errors=[];
let ticks=0;
const promises=new Map();
async function wait(check,label,timeout=8000){
  const end=Date.now()+timeout;
  while(Date.now()<end){
    const result=await check();
    if(result)return result;
    await delay(95);
  }
  throw Error('Timeout: '+label);
}
function send(method,params={}){
  return new Promise((resolve,reject)=>{
    const id=++ticks;
    const timeout=setTimeout(()=>{promises.delete(id);reject(Error('Chromium command timed out: '+method));},15000);
    promises.set(id,{resolve:value=>{clearTimeout(timeout);resolve(value);},reject:error=>{clearTimeout(timeout);reject(error);}});
    socket.send(JSON.stringify({id,method,params}));
  });
}
const ev=async expression=>{
  const response=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
  if(response.exceptionDetails)throw Error(response.exceptionDetails.exception?.description||response.exceptionDetails.text);
  return response.result.value;
};
const $=selector=>'document.querySelector('+JSON.stringify(selector)+')';
const click=selector=>ev(`(() => {const el=${$(selector)};if(!el)throw Error(${JSON.stringify(selector)});if(el.click)el.click();else el.dispatchEvent(new MouseEvent('click',{bubbles:true}));})()`);
const text=selector=>ev($ (selector)+'?.textContent');
const check=selector=>ev('!!'+$(selector));
const visible=selector=>ev('!!'+$(selector)+'?.getClientRects().length');
const navigate=hash=>ev('location.hash='+JSON.stringify(hash));
const set=async(selector,value,event='change')=>{
  const loc=$(selector);
  await ev(`(() => {const el=${loc};el.value=${JSON.stringify(value)};el.dispatchEvent(new Event(${JSON.stringify(event)}, {bubbles:true}));})()`);
};
async function pointerClick(selector){
  const [x,y]=await ev(`(() => {const el=${$(selector)};el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()`);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
}
const resize=(width,height)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
async function screen(name,selector=null){
  await ev(selector?$(selector)+'.scrollIntoView()':'window.scrollTo(0,0)');
  await delay(120);
  const image=await send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
  await writeFile(join(out,name+'.png'),Buffer.from(image.data,'base64'));
}
async function putFile(selector,path){
  const node=(await send('DOM.getDocument')).root.nodeId;
  const id=(await send('DOM.querySelector',{nodeId:node,selector})).nodeId;
  assert(id,selector);
  await send('DOM.setFileInputFiles',{nodeId:id,files:[path]});
}
const post=async(path,body)=>{
  const response=await fetch(origin+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();assert(response.ok,data.error);return data;
};
try{
  const port=await wait(async()=>{try{return (await readFile(join(temp,'DevToolsActivePort'),'utf8')).split('\n')[0];}catch{return false;}},'Chromium debug port',20000);
  const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  socket=new WebSocket(targets.find(x=>x.type==='page').webSocketDebuggerUrl);
  await new Promise((yes,no)=>{socket.addEventListener('open',yes,{once:true});socket.addEventListener('error',no,{once:true});});
  socket.addEventListener('close',event=>{
    for(const p of promises.values())p.reject(Error('Chromium connection closed: '+event.code+' '+event.reason));
    promises.clear();
  });
  socket.addEventListener('message',event=>{
    const m=JSON.parse(event.data);
    if(m.id){
      const p=promises.get(m.id);promises.delete(m.id);
      if(p){if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);}
    }
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    if(m.method==='Log.entryAdded'&&m.params.entry.level==='error'&&!m.params.entry.text.includes('404')&&!m.params.entry.text.includes('400'))errors.push(m.params.entry.text);
  });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await resize(1440,900);
  await send('Page.navigate',{url:origin});
  await wait(()=>visible('#market .arena-desktop'),'direct entry to simulation');
  assert.equal(await ev('location.hash'),'#market');
  assert.equal(await ev('document.body.dataset.mode'),'beginner');
  assert.match(await text('#live-workspace output'),/^1 \/ 34$/);
  const scenarios=await (await fetch(origin+'/api/visual/scenarios')).json();
  const example=scenarios.find(x=>x.id==='herding');
  const source=await post('/api/visual/simulate',{config:example.config,seed:example.seed,compare:false});
  const equalNum=async(selector,value,digits=4)=>{
    const expected=await ev(`(${JSON.stringify(value)}).toLocaleString('vi-VN',{maximumFractionDigits:${digits}})`);
    assert.equal((await text(selector)).trim(),expected);
  };
  await equalNum('#live-metrics dd',source.trace[0].ask);
  await screen('01_mo_phong_1440');
  for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[1280,720]]){
    await resize(width,height);
    assert(await ev('devicePixelRatio === 1 && Math.abs(visualViewport.scale-1)<1e-6'));
    for(const selector of ['#live-arena .arena-desktop','#live-workspace [data-control=play]','.inspector-title h2']){
      assert(await ev(`(() => {const r=${$(selector)}.getBoundingClientRect();return r.top>=0 && r.bottom <= innerHeight;})()`),selector+' is above fold '+width+'x'+height);
    }
  }
  await resize(1366,768);
  await click('#live-workspace [data-control=next]');
  assert.match(await text('#investor h2'),/#2/);
  await equalNum('#investor dd',source.trace[1].price);
  await click('#live-workspace [data-control=back]');
  await set('#live-workspace [data-scrub]',11,'input');
  assert.match(await text('#live-workspace output'),/^11 \/ 34$/);
  await click('.arena-roster [data-turn="10"]');
  assert.match(await text('#investor h2'),/#10/);
  await set('#live-workspace [data-speed]',130);
  await click('#live-workspace [data-control=play]');
  await wait(async()=>parseInt(await text('#live-workspace output'))>=12,'play and speed');
  await click('#live-workspace [data-control=play]');
  await set('#live-workspace [data-jump]','restart');
  assert.match(await text('#live-workspace output'),/^1 \/ 34$/);
  await click('#sidebar-toggle');
  assert.equal(await ev('document.body.classList.contains("nav-collapsed")'),true);
  await click('#sidebar-toggle');
  await click('#focus-market');
  assert.equal(await visible('#market-controls'),false);
  await click('#focus-market');
  await click('#inspect-close');
  assert.equal(await visible('#investor'),false);
  await click('#inspect-open');
  await click('#live-settings');
  assert(await visible('#live-dialog'));
  await set('#live-turns',36,'input');
  await click('#live-dialog [data-close-settings]');
  await click('#live-settings');
  assert.equal(await ev('document.querySelector("#live-turns").value'),'36');
  await set('#live-turns',34,'input');
  await screen('04_thiet_lap');
  await set('#live-turns',0,'input');
  await click('#live-apply');
  await wait(()=>visible('#live-dialog .settings-error'),'inline settings error');
  await set('#live-turns',34,'input');
  await click('#live-apply');
  await wait(async()=>!(await visible('#live-dialog')),'apply new settings');
  await set('#mode','research');
  assert(await ev('document.querySelector("#investor-reveal").checked'));
  await set('#live-workspace [data-jump]','herd');
  const at=source.trace.find(row=>row.herd);
  assert.match(await text('#investor h2'),new RegExp('#'+at.t));
  await equalNum('#investor .inspector-values div:nth-child(2) dd',at.private_value);
  await screen('02_mo_phong_nghien_cuu');
  await click('#market [data-live-view=belief]');
  await wait(()=>visible('#belief-data .prob-stack'),'linked beliefs');
  const values=await ev('[...document.querySelectorAll("#belief-data .prob-row:last-of-type .prob-stack>span")].map(e=>parseFloat(e.style.width))');
  assert(values.every((v,i)=>Math.abs(v-100*at.post[i])<0.001));
  assert.match(await text('#belief-data'),/Riêng của tác nhân/);
  await click('#market [data-live-view=price]');
  assert(await visible('#price-plot svg'));
  assert(await visible('#price-analysis'));
  assert.equal(await text('#price-analysis-title'),'Phân tích lượt '+at.t);
  assert.match(await text('#price-beliefs'),/Riêng của tác nhân/);
  await click('#price-analysis [data-price-section=journal] > summary');
  await wait(()=>visible('#price-analysis .journal-tape'),'journal linked inside price');
  assert.equal(await text('#price-analysis tbody tr:first-child td:first-child'),String(at.t));
  await click('[data-chart=in]');await click('[data-chart=right]');await click('[data-chart=out]');
  await screen('10_dien_bien_gia');
  for(const [tab,selector] of [['info','#info-flow .private-node'],['liquidity','#liquidity-data dl'],['journal','#journal-data table']]){
    await click('#market [data-live-view='+tab+']');
    assert(await visible(selector),tab);
  }
  await click('#market [data-live-view=herd]');
  await wait(()=>visible('#herd .signal-pair'),'herding tab');
  await click('#load-herd');
  await wait(async()=>/Bầy đàn hợp lý/.test(await text('#herd-data .data-strip')),'herd classification');
  await screen('11_bay_dan');
  await navigate('explore');
  await wait(()=>visible('#intro-title'),'overview');
  await click('#intro-next');
  assert(await visible('#intro-visual .private-node'));
  await screen('12_tong_quan');
  await navigate('intervention');
  await wait(()=>visible('#dual-grid .arena-desktop'),'paired view starts');
  assert.equal(await ev('document.querySelectorAll("#dual-workspace [data-timeline]").length'),1);
  assert(await visible('#dual-grid .tag.violet'));
  await screen('05_so_sanh_co_che');
  await click('#dual-technical summary');
  await wait(()=>visible('#dual-detail .paired-price svg'),'same axes chart');
  await click('#dual-mechanism summary');
  await wait(async()=>/Đã kích hoạt/.test(await text('#dual-theater')),'real intervention details');
  await set('#paired-scenario','harm');
  await click('#paired-run');
  await wait(async()=>/10[.\s]?003/.test(await text('#dual-status')),'adverse sample loaded');
  const adverse=await text('#dual-status .live-metric-grid div:nth-child(2) dd');
  assert.match(adverse,/^\+/);
  await navigate('experiment');
  await wait(()=>visible('#start-job'),'experiment builder');
  await set('#exp-seeds',2,'input');
  await set('#exp-workers',1,'input');
  await click('#plan-check');
  await wait(async()=>/12 cấu hình/.test(await text('#plan-message')),'small validated plan');
  assert(await visible('#start-job'));
  await screen('06_thuc_nghiem');
  await click('#start-job');
  await wait(async()=>/Hoàn thành/.test(await text('#job-state')),'24-session smoke sweep',30000);
  assert.match(await text('#job-state'),/24 \/ 24/);
  assert.equal(await ev('document.querySelectorAll(".matrix-cell.done").length'),12);
  await click('#job-matrix-wrap summary');
  assert(await visible('#job-matrix-content .matrix-cell.done'));
  const link=await ev('document.querySelector("#job-export").href');
  const response=await fetch(link);
  assert(response.ok);
  const zipPath=join(temp,'batch.zip');
  await writeFile(zipPath,Buffer.from(await response.arrayBuffer()));
  await click('#job-report');
  await wait(()=>visible('#report-tabs'),'batch results');
  assert.equal(await ev('document.querySelectorAll(".batch-kpis>div").length'),3);
  assert(await visible('.batch-board .batch-bar'));
  await click('[data-result-tab=compare]');
  assert(await visible('.bar-row'));
  await click('[data-result-tab=maps]');
  assert.equal(await ev('document.querySelectorAll(".heat-cell[data-cell]").length'),4);
  assert.match(await text('.heat-wrap'),/Chưa xác định/);
  await click('.heat-cell[data-cell]');
  assert(await visible('#rerun-cell'));
  await set('[data-setting=mapMode]','delta');
  await set('[data-setting=mapMode]','success');
  await set('[data-setting=mapMode]','absolute');
  await set('[data-setting=metric]','path_mse');
  await screen('08_ban_do_tham_so');
  await click('[data-result-tab=tradeoffs]');
  await wait(()=>visible('#pareto-svg svg'),'Pareto');
  await click('.point-list button');
  assert(await visible('#point-detail .cell-detail'));
  await click('[data-result-tab=confidence]');
  assert(await visible('#confidence-svg svg'));
  await putFile('#import-report',zipPath);
  await wait(async()=>await ev('document.querySelector("#result-set").value')==='batch.zip','ZIP import');
  await click('[data-result-tab=data]');
  assert(await visible('[data-setting=previous]'));
  await set('[data-setting=previous]',await ev('document.querySelector("[data-setting=previous]").options[1].value'));
  assert.match(await text('#result-view'),/n trước/);
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:temp});
  await click('.result-export summary');
  for(const [id,filename] of [['result-json','marketmind-report.json'],['result-csv','marketmind-summary.csv'],['result-zip','marketmind-report.zip'],['export-report','marketmind-bao-cao.html']]){
    assert(await visible('#'+id));
    await click('#'+id);
    const saved=await wait(async()=>{try{return await readFile(join(temp,filename));}catch{return false;}},filename+' downloaded');
    assert(saved.length>100);
  }
  await putFile('#import-report',join(temp,'marketmind-report.zip'));
  await wait(async()=>await ev('document.querySelector("#result-set").value')==='marketmind-report.zip','ZIP roundtrip');
  await click('#load-study');
  await wait(async()=>/Nghiên cứu mẫu/.test(await ev('document.querySelector("#result-set").value')),'existing holdout results');
  await click('[data-result-tab=overview]');
  assert.match(await text('.study-status'),/Chưa đủ bằng chứng/);
  await screen('07_ket_qua');
  const invalid=join(temp,'incompatible.json');
  await writeFile(invalid,JSON.stringify({analysis:{summaries:[]},manifest:{model:'old'}}));
  await putFile('#import-report',invalid);
  await wait(async()=>/không tương thích/.test(await text('#notice')),'incompatible report warning');
  await set('#mode','presentation');
  await wait(()=>visible('#scene-title'),'presentation');
  assert.equal(await visible('#sidebar'),false);
  await ev('document.body.focus();document.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}))');
  assert.match(await text('#scene-index'),/Cảnh 2/);
  for(let i=0;i<2;i++)await click('#scene-next');
  await pointerClick('#scene-full');
  const screenMode=await wait(()=>ev('document.fullscreenElement ? "native" : document.body.classList.contains("expanded-view") ? "viewport" : null'),'fullscreen or expanded viewport');
  await wait(async()=>!(await visible('#notice')),'fullscreen notice clears');
  await screen('09_trinh_bay');
  if(screenMode==='native')await ev('document.exitFullscreen()');
  else await ev('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
  for(let i=0;i<4;i++)await click('#scene-next');
  assert(await visible('#scene-data .dual-grid'));
  for(let i=0;i<2;i++)await click('#scene-next');
  assert(await visible('#scene-data .pareto-point'));
  await click('#scene-exit');
  await navigate('docs');
  await wait(async()=>String(await text('#doc-text')).length>80,'documentation loads');
  await click('#run-exact');
  await wait(()=>check('#exact-out pre'),'existing exact view reaches engine');
  await navigate('market');
  await wait(()=>visible('#market'),'market navigation');
  await click('#market [data-live-view=arena]');
  await set('#live-turns',0,'input');
  await click('#live-run');
  await wait(async()=>/T: integer/.test(await text('#notice')),'API error displayed');
  assert(await visible('#live-arena .arena-desktop'));
  await set('#mode','beginner');
  await set('#live-scenario','herding');
  await click('#live-run');
  await wait(async()=>/^1 \/ 34$/.test(await text('#live-workspace output')),'beginner reset');
  if(await ev('document.querySelector("#investor-reveal").checked'))await click('#investor-reveal');
  for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[1280,720],[820,1024],[390,844],[320,720]]){
    await resize(width,height);
    for(const page of ['market','explore','herd','intervention','experiment','results','docs']){
      await navigate(page);
      await wait(()=>visible('#'+page),page+' responsive');
      assert(await ev('document.documentElement.scrollWidth <= window.innerWidth + 1'),page+' horizontal overflow '+width);
    }
    if(width===390){
      await set('#mobile-section','market');
      await wait(()=>visible('#live-arena .arena-mobile'),'readable compact arena');
      await set('#live-scenario','herding');
      await click('#live-run');
      await wait(async()=>/^1 \/ 34$/.test(await text('#live-workspace output')),'default scenario for mobile capture');
      await screen('03_mo_phong_mobile');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS V3.2 Chromium: first-screen arena and playback at all desktop sizes, responsive navigation and no page overflow, inspector/quotes/Bayes compared to Engine, drawer state, market views, pair, 24-session sweep, data import/export, uncertainty, presentation '+screenMode+', no JavaScript exceptions.');

}catch(error){
  console.error(browserLog);
  throw error;
}finally{
  if(socket?.readyState===WebSocket.OPEN){
    try{socket.send(JSON.stringify({id:++ticks,method:'Browser.close'}));}catch{}
    socket.close();
  }
  if(child.exitCode===null)await Promise.race([browserExit,delay(3000)]);
  if(child.exitCode===null)child.kill();
  await rm(temp,{recursive:true,force:true,maxRetries:3,retryDelay:200}).catch(()=>{});
}

