// Node 22+ and an installed Chromium browser. No npm dependencies.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const origin=process.env.MM_TEST_BASE||'http://127.0.0.1:8767';
const executable=process.env.CHROMIUM_PATH||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':'/usr/bin/chromium');
const out=resolve(process.env.MM_SCREENSHOTS||'docs/previews-v31');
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
  await wait(()=>check('#preview svg'),'intro responds with Engine arena',15000);
  assert.equal(await ev('document.body.dataset.mode'),'beginner');
  await screen('01_kham_pha');
  await click('#intro-start');
  await click('#intro-next');
  await wait(()=>check('#intro-visual .flow .private-node'),'information boundary intro');
  await click('#explore a[href="#market"]');
  await wait(()=>visible('#live-arena svg'),'market');
  assert.match(await text('#live-workspace output'),/^1 \/ 34$/);
  await click('#live-workspace [data-control="next"]');
  assert.match(await text('#live-workspace output'),/^2 \/ 34$/);
  await click('#live-workspace [data-control="back"]');
  await set('#live-workspace [data-scrub]',11,'input');
  assert.match(await text('#live-workspace output'),/^11 \/ 34$/);
  await click('#live-arena [data-turn="10"]');
  assert.match(await text('#investor h3'),/#10/);
  await set('#live-workspace [data-speed]',130);
  await click('#live-workspace [data-control="play"]');
  await wait(async()=>parseInt(await text('#live-workspace output'))>=12,'play speed');
  await click('#live-workspace [data-control="play"]');
  await set('#mode','research');
  assert.equal(await ev('document.body.dataset.mode'),'research');
  assert.equal(await ev('document.getElementById("live-private").checked'),true);
  await click('#live-workspace [data-control="herd"]');
  await wait(()=>check('#investor .tag.amber'),'herd in live');
  assert.match(await text('#belief-data'),/Riêng của tác nhân/);
  await click('[data-chart="in"]');await click('[data-chart="right"]');await click('[data-chart="out"]');
  await click('#focus-market');
  assert.equal(await visible('#market-controls'),false);
  await click('#focus-market');
  await screen('02_thi_truong_song');
  await screen('11_gia_va_thong_tin','#live-chart');
  await navigate('herd');
  await wait(()=>visible('.signal-pair'),'herd page');
  await click('#load-herd');
  await wait(async()=>/Bầy đàn hợp lý/.test(await text('#herd-data .data-strip')),'actual herd at jump');
  await screen('03_bay_dan');
  await navigate('intervention');
  await wait(()=>visible('#dual-grid .paired-price svg'),'paired comparison',15000);
  assert.match(await text('#dual-theater'),/Đã kích hoạt/);
  await screen('04_can_thiep');
  await set('#paired-scenario','harm');
  await click('#paired-run');
  await wait(async()=>/10.003|10\.003|10003/.test(await text('#dual-status')),'paired adverse sample');
  const adverse=await ev('document.querySelectorAll("#dual-status b")[2].textContent');
  assert.match(adverse,/^\+/);
  await navigate('experiment');
  await wait(()=>visible('#start-job'),'experiment');
  await set('#exp-seeds',5,'input');
  await set('#exp-workers',2,'input');
  await click('#plan-check');
  await wait(async()=>/12 cấu hình/.test(await text('#plan-message')),'server confirmed estimate');
  await screen('05_thuc_nghiem');
  await click('#start-job');
  await wait(async()=>/Hoàn thành/.test(await text('#job-state')),'batch completed',50000);
  assert.match(await text('#job-state'),/60 \/ 60/);
  assert.equal(await ev('document.querySelectorAll(".matrix-cell.done").length'),12);
  const link=await ev('document.querySelector("#job-export").href');
  const originalArchive=await fetch(link);
  assert(originalArchive.ok);
  const zipPath=join(temp,'batch.zip');
  await writeFile(zipPath,Buffer.from(await originalArchive.arrayBuffer()));
  await click('#job-report');
  await wait(()=>visible('#report-tabs'),'job report');
  await click('[data-result-tab="maps"]');
  assert.equal(await ev('document.querySelectorAll(".heat-cell[data-cell]").length'),4);
  await click('.heat-cell[data-cell]');
  await wait(()=>visible('#rerun-cell'),'heatmap detail and reproducibility');
  await set('[data-setting="mapMode"]','delta');
  await set('[data-setting="mapMode"]','success');
  await set('[data-setting="mapMode"]','absolute');
  await set('[data-setting="metric"]','path_mse');
  await screen('06_ban_do_tham_so');
  await click('[data-result-tab="tradeoffs"]');
  await wait(()=>visible('.pareto-point'),'Pareto');
  await click('.point-list button');
  assert(await check('#point-detail .cell-detail'));
  await screen('07_pareto');
  await click('[data-result-tab="confidence"]');
  await wait(()=>visible('#confidence-svg svg'),'uncertainty');
  assert.match(await text('#result-view'),/cận chưa xác định/);
  await screen('08_do_bat_dinh');
  await putFile('#import-zip',zipPath);
  await wait(async()=>await ev('document.querySelector("#result-set").value')==='batch.zip','compressed ZIP import');
  await click('[data-result-tab="data"]');
  await wait(()=>visible('[data-setting="previous"]'),'batch comparison');
  const previous=await ev('document.querySelector("[data-setting=previous]").options[1].value');
  await set('[data-setting="previous"]',previous);
  assert.match(await text('#result-view'),/n trước/);
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:temp});
  for(const [id,filename] of [['result-json','marketmind-report.json'],['result-csv','marketmind-summary.csv'],['result-zip','marketmind-report.zip'],['export-report','marketmind-bao-cao.html']]){
    await click('#'+id);
    const download=await wait(async()=>{try{return await readFile(join(temp,filename));}catch{return false;}},filename+' downloads');
    assert(download.length>100);
  }
  await putFile('#import-zip',join(temp,'marketmind-report.zip'));
  await wait(async()=>await ev('document.querySelector("#result-set").value')==='marketmind-report.zip','generated ZIP roundtrip');
  await click('#load-study');
  await wait(async()=>/Nghiên cứu mẫu/.test(await ev('document.querySelector("#result-set").value')),'open shipped study');
  await click('[data-result-tab="overview"]');
  assert.match(await text('#result-view'),/Chưa đủ bằng chứng/);
  const invalid=join(temp,'wrong.json');
  await writeFile(invalid,JSON.stringify({analysis:{summaries:[]},manifest:{model:'old'}}));
  await putFile('#import-report',invalid);
  await wait(async()=>/không tương thích/.test(await text('#notice')),'data version warning');
  await set('#mode','presentation');
  await wait(()=>visible('#scene-title'),'presentation');
  await ev('document.body.focus();document.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}))');
  assert.match(await text('#scene-index'),/CẢNH 2/);
  await pointerClick('#scene-full');
  const screenMode=await wait(()=>ev('document.fullscreenElement ? "native" : document.body.classList.contains("expanded-view") ? "viewport" : null'),'fullscreen or expanded viewport');
  if(screenMode==='native')await ev('document.exitFullscreen()');
  else await ev('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
  console.log('Presentation fullscreen:',screenMode);
  for(let i=0;i<6;i++)await click('#scene-next');
  await wait(()=>visible('#scene-data .dual-grid'),'presentation paired visualization');
  await screen('09_trinh_bay');
  for(let i=0;i<2;i++)await click('#scene-next');
  await wait(()=>visible('#scene-data .pareto-point'),'interactive presentation Pareto');
  await click('#scene-data .point-list button');
  assert(await visible('#scene-data #point-detail .cell-detail'));
  await click('#scene-exit');
  await navigate('docs');
  await wait(async()=>String(await text('#doc-text')).length>80,'research documentation');
  await click('#run-exact');
  await wait(()=>check('#exact-out pre'),'exact verification API');
  // Invalid simulation leaves the last valid timeline usable.
  await navigate('market');
  await wait(()=>visible('#live-arena svg'),'return to market');
  await set('#live-turns',0,'input');
  await click('#live-run');
  await wait(async()=>/T: integer/.test(await text('#notice')),'API error from invalid turns');
  assert(await visible('#live-arena svg'));
  await set('#mode','beginner');
  await set('#live-scenario','herding');
  await click('#live-run');
  await wait(async()=>/^1 \/ 34$/.test(await text('#live-workspace output')),'reset to beginner illustration');
  if(await ev('document.querySelector("#live-private").checked'))await click('#live-private');
  for(const [w,h] of [[1920,1080],[1440,900],[1366,768],[820,1024],[390,844],[320,720]]){
    await resize(w,h);
    for(const page of ['market','herd','intervention','experiment','results','docs']){
      await navigate(page);
      await wait(()=>visible('#'+page),page+' resized');
      assert(await ev('document.documentElement.scrollWidth <= window.innerWidth + 1'),page+' overflows at '+w);
    }
    if(w===390){
      await set('#mobile-section','market');
      await wait(()=>visible('#market'),'mobile market from navigation');
      await screen('10_mobile','#live-workspace');
    }
  }
  // A run with no informed agents has null conditional pooling.
  const flat=await post('/api/visual/simulate',{config:{T:5,event:0},seed:4,compare:true});
  assert.equal(flat.summary.pool_given_informed,null);
  assert.equal(flat.trace.length,5);
  const pauseRequest={base:{T:24,event:.5,mu:.5},environments:['stress'],policies:['none','adaptive'],seeds:240,workers:1,seed:99001};
  const paused=await post('/api/jobs',pauseRequest);
  await post('/api/jobs/'+paused.id+'/pause',{});
  await wait(async()=>{const p=await (await fetch(origin+'/api/visual/jobs/'+paused.id)).json();return p.status==='paused';},'checkpoint paused',45000);
  await post('/api/jobs/'+paused.id+'/resume',{});
  await wait(async()=>{const p=await (await fetch(origin+'/api/visual/jobs/'+paused.id)).json();return p.status==='completed';},'checkpoint completed after resume',90000);
  assert.deepEqual(errors,[]);
  console.log('PASS Chromium: intro, modes, agent selection, order replay, timeline, speed, Bayes, flow, paired favorable/adverse, real 2-worker sweep, checkpoint pause/resume, heatmap, Pareto, uncertainty, ZIP import and downloads, sample study, data version, exact tree, fullscreen, six viewport sizes, no JavaScript exceptions.');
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

