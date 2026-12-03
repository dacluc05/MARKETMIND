import {$, all, esc, num, pct, signed, name, api, notice, empty, optionList, safeSeed, readFile, download, fullscreen, closeExpanded, table, icon, simulateWithProgress, simulationProgressMarkup, showSimulationProgress} from './ui.js';
import {arena, beliefs, flow, flags, orderTape, agentRoster, investor, herdView, theater, timeline, reflectTimeline, PriceChart, probability, pairedPrice, poolingAt} from './market.js';
import {Builder, Results, unzipReport} from './research.js';
import {setupHistory} from './history.js';
import {setupPresets, renderSessionResearch} from './analytics.js';

const sections = ['explore','market','intervention','experiment','results','history','docs','presentation'];
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
const state = {
  meta:null, scenarios:[], run:null, introRun:null, comparisonDemo:null, scenario:'herding',
  page:'market', returnPage:'market', mode:'beginner', reveal:false, liveView:'arena',
  step:1, speed:650, timer:null, busy:false, generation:0, intro:0, scene:0, group:null,
  priceGroup:null, config:null, seed:10039, results:null, refreshHistory:null, focus:false, userMotion:null
};
const intro = [
  ['Biến cố có thể xảy ra','Trước lượt đầu tiên, thị trường gán xác suất cho ba khả năng về giá trị tài sản.'],
  ['Hai phía biết những điều khác nhau','Nhà đầu tư nhìn thấy tín hiệu hoặc nhu cầu riêng. Dealer chỉ thấy thông tin đã công bố.'],
  ['Nhà đầu tư lần lượt hành động','Mỗi lệnh trong dòng thời gian đến từ quyết định của Engine.'],
  ['Báo giá phản ánh lệnh đến','Giá trị kỳ vọng công khai đổi khi lệnh tiết lộ thông tin về trạng thái tài sản.'],
  ['Hai tín hiệu có thể dẫn đến cùng lệnh','Ở cùng báo giá, người có tín hiệu tốt và người có tín hiệu xấu đôi khi cùng mua hoặc cùng bán.'],
  ['Cùng lệnh chưa đủ để nhận ra bầy đàn','Engine ghi nhận bầy đàn khi nhà đầu tư có tin đảo chiến lược ban đầu và đi theo xu hướng giao dịch ròng.'],
  ['Kiểm chứng có thể bổ sung một tín hiệu','Pool + VOI chỉ công bố tín hiệu biến cố nếu đạt điều kiện pooling và lợi ích kỳ vọng vượt phí.'],
  ['Hai thị trường cho thấy giá trị và chi phí','Dùng cùng seed và môi trường. So sánh niềm tin, giao dịch và sai số sau quyết định kiểm chứng.']
];
const scenes = [
  ['Vấn đề nghiên cứu','Khi nào quan sát giao dịch giúp thị trường học được thông tin riêng?','problem'],
  ['Cấu trúc thị trường','Xem ranh giới thông tin giữa nhà đầu tư và dealer.','flow'],
  ['Tín hiệu và định giá','Một tín hiệu riêng có thể làm giá trị kỳ vọng của nhà đầu tư khác giá thị trường.','belief'],
  ['Thị trường học từ giao dịch','Quan sát báo giá và lệnh cùng lúc.','market'],
  ['Bầy đàn hình thành','So sánh hai tín hiệu ở cùng thời điểm và tìm thời điểm đảo chiến lược.','herd'],
  ['Thông tin bị mất','Khi cùng hành động, hai tín hiệu có thể trở nên khó phân biệt qua lệnh.','information'],
  ['Can thiệp có điều kiện','Theo dõi điều kiện, lợi ích kỳ vọng và phí.','theater'],
  ['Hai thị trường song song','Đối chứng và can thiệp chia sẻ seed và các nguồn ngẫu nhiên ngoại sinh.','dual'],
  ['Kết quả thực nghiệm','Đọc bản đồ và so sánh các cơ chế của bộ kết quả đang chọn.','experiment'],
  ['Đánh đổi giữa các mục tiêu','Khảo sát Pareto hữu hạn của bộ kết quả, cùng chi phí và ràng buộc.','pareto'],
  ['Kết luận và giới hạn','Đọc cận bất định và trạng thái kiểm định của dữ liệu đang trình bày.','confidence']
];
function applyMotion(){
  document.body.classList.toggle('reduce-motion',state.userMotion??motionQuery.matches);
  all('[data-motion]').forEach(x=>x.checked=document.body.classList.contains('reduce-motion'));
}
motionQuery.addEventListener('change',applyMotion);
applyMotion();
all('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const pageNames={market:'Mô phỏng',explore:'Tổng quan',intervention:'So sánh cơ chế',experiment:'Thực nghiệm',results:'Kết quả',history:'Lịch sử',docs:'Kiểm định và tài liệu'};
$('sidebar-toggle').onclick=()=>{
  const collapsed=document.body.classList.toggle('nav-collapsed');
  const button=$('sidebar-toggle');
  const label=collapsed?'Mở rộng điều hướng':'Thu gọn điều hướng';
  button.setAttribute('aria-expanded',String(!collapsed));
  button.title=label;button.setAttribute('aria-label',label);
};
function navigate(page, source=false){
  const showHerd=page==='herd';
  if(showHerd){
    page='market';
    state.liveView='price';
    state.reveal=true;
  }
  if(!sections.includes(page))page='market';
  if(state.page!==page){pause();closeExpanded();}
  if(page==='presentation'&&state.page!=='presentation')state.returnPage=state.page;
  if(state.page==='presentation'&&page!=='presentation'&&state.mode==='presentation')state.mode=state.previousMode??'beginner';
  if(page==='presentation'&&state.mode!=='presentation'){
    state.previousMode=state.mode;state.mode='presentation';
  }
  state.page=page;
  document.body.dataset.page=page;
  document.body.dataset.mode=state.mode;
  $('mode').value=state.mode;
  if(page!=='presentation')$('mobile-section').value=page;
  $('top-page').textContent=pageNames[page]||'Trình bày';
  for(const key of sections)$(key).hidden=key!==page;
  for(const n of all('#nav a')){
    if(n.hash==='#'+page)n.setAttribute('aria-current','page');
    else n.removeAttribute('aria-current');
  }
  const pooling=showHerd?$('price-pooling'):null;
  const hash=showHerd&&!pooling?'#herd':'#'+page;
  if(source||location.hash!==hash)history.replaceState(null,'',hash);
  if(page==='results'&&state.results&&!state.results.report&&state.meta)loadStudy();
  if(page==='history')state.refreshHistory?.();
  if(page==='docs'&&state.meta&&!$('docs-workspace').innerHTML)docs();
  if(page==='intervention'&&state.meta&&state.run&&!state.run.baseline&&!state.busy)runScenario('benefit','intervention');
  if(pooling){
    pooling.open=true;
    syncReveal();refreshCharts();
  }
  if(page==='presentation')renderScene(true);else renderStep();
  if(pooling&&state.run)focusPriceAnalysis(pooling.querySelector('summary'));
  else window.scrollTo({top:0,behavior:'instant'});
}
addEventListener('hashchange',()=>navigate(location.hash.slice(1)));
$('mobile-section').onchange=e=>{location.hash=e.target.value;};
document.querySelector('.skip').onclick=e=>{e.preventDefault();$('main').focus();};
$('mode').onchange=e=>{
  const next=e.target.value;
  if(next==='presentation'){navigate('presentation',true);return;}
  state.mode=next;document.body.dataset.mode=next;
  if(next==='research')state.reveal=true;
  if(state.page==='presentation')navigate(state.returnPage,true);
  syncReveal();refreshCharts();renderStep();
};
const node = id => $(id);
const settings = [
  ['Thị trường',[['turns','T','Lượt mỗi phiên','number','min="1"'],['event','event','Xác suất có biến cố'],['high','high','Xác suất chiều tốt khi có biến cố']]],
  ['Thông tin',[['mu','mu','Tỷ lệ có tin'],['rho','rho','Tỷ lệ tín hiệu chung'],['common','common_q','Độ chính xác nguồn chung'],['qualities','qs','Độ chính xác từng nhóm (JSON)']]],
  ['Thanh khoản',[['cap','cap','Giới hạn tồn kho','number','min="1" max="120" placeholder="Không giới hạn"'],['benefit','benefit','Lợi ích thanh khoản']]],
  ['Can thiệp',[['sensor','sensor_q','Độ chính xác kiểm chứng'],['cost','cost','Chi phí mỗi lần'],['tick','tick','Lượt kiểm chứng cố định','number','min="1"'],['budget','budget','Số lần tối đa','number','min="0" max="12"'],['activation','activation','Xác suất kích hoạt lịch ngẫu nhiên'],['pool','pool_threshold','Ngưỡng pooling']]],
  ['Nâng cao',[['seed','seed','Seed','number','min="0" step="1"'],['weight','lam','Trọng số sai số'],['regime','regime','Phân phối trạng thái (JSON)'],['mix','mix','Phối hợp chất lượng (JSON)']]]
];
const configFields=settings.flatMap(([,fields])=>fields);
const settingsValue = value => value==null?'':Array.isArray(value)?JSON.stringify(value):value;
function field(id,label,type,value,attrs=''){return `<label>${label}<input id="${id}" type="${type}" value="${esc(value)}" ${attrs}></label>`;}
function controls(target, isDual) {
  const id=isDual?'paired':'live';
  target.innerHTML=`<div class="market-controls"><div class="scenario-strip">
    <label>Kịch bản<select id="${id}-scenario" aria-describedby="${id}-scenario-copy"><option value="" disabled>Cấu hình tùy chỉnh</option>${optionList(state.scenarios.map(x=>x.id),state.scenario,k=>state.scenarios.find(x=>x.id===k).name)}</select></label>
    <label>Cơ chế<select id="${id}-policy">${optionList(state.meta.policies,state.config.policy)}</select></label>
    <div class="toolbar-actions"><button type="button" class="quiet" id="${id}-settings">${icon('settings')} Thiết lập</button><button type="button" class="primary" id="${id}-run">${icon('play')} ${isDual?'Chạy so sánh':'Chạy mô phỏng'}</button></div></div>
    ${simulationProgressMarkup(id)}
    <p class="sr-only" id="${id}-scenario-copy"></p>
    <dialog id="${id}-dialog" class="settings-dialog" aria-labelledby="${id}-dialog-title">
      <div class="settings-head"><div><h2 id="${id}-dialog-title">Thiết lập mô phỏng</h2><p>Tham số được áp dụng khi chạy phiên.</p></div><button type="button" class="quiet icon-only" data-close-settings title="Đóng thiết lập" aria-label="Đóng thiết lập">${icon('close')}</button></div>
      <div class="settings-body">${settings.map(([title,fields],i)=>`<details ${i===0?'open':''}><summary>${title}</summary><div class="form-grid">
        ${fields.map(([key,k,label,type='text',attrs])=>field(id+'-'+key,label,type,settingsValue(k==='seed'?state.seed:state.config[k]),attrs)).join('')}</div>
        ${i===4?`<div class="advanced-config"><label>JSON bổ sung / ghi đè<textarea id="${id}-json" rows="5"></textarea></label><div class="actions"><button type="button" id="${id}-save">Xuất cấu hình</button><label class="button">Nhập cấu hình<input type="file" id="${id}-import" class="sr-only" accept=".json,application/json"></label><button type="button" id="${id}-trace">Xuất phiên JSON</button></div></div>`:''}
        </details>`).join('')}
        <div class="view-settings"><label><input type="checkbox" id="${id}-private"> Góc nhìn phân tích</label><label><input type="checkbox" data-motion> Giảm chuyển động</label></div>
      </div>
      <div class="settings-foot">${simulationProgressMarkup(id)}<p class="settings-error" role="alert" hidden></p><button type="button" data-close-settings>Đóng</button><button type="button" class="primary" id="${id}-apply">Áp dụng và chạy</button></div>
    </dialog></div>`;
  const dialog=node(id+'-dialog');
  node(id+'-turns').max=state.meta.limits.turns_per_session;
  node(id+'-settings').onclick=()=>dialog.showModal();
  all('[data-close-settings]',dialog).forEach(button=>button.onclick=()=>dialog.close());
  dialog.addEventListener('change',e=>{if(e.target.matches('[data-motion]')){state.userMotion=e.target.checked;applyMotion();}});
  node(id+'-scenario').onchange=e=>setScenario(e.target.value);
  node(id+'-private').onchange=e=>toggleReveal(e.target.checked);
  node(id+'-run').onclick=()=>runFromUI(id,isDual);
  node(id+'-apply').onclick=async()=>{if(await runFromUI(id,isDual))dialog.close();};
  node(id+'-save').onclick=()=>{try{download('marketmind-session-config.json',readConfig(id));}catch(e){notice(e.message,'error');}};
  node(id+'-trace').onclick=()=>{if(state.run)download('marketmind-session-trace.json',state.run);};
  node(id+'-import').onchange=async e=>{
    try{
      const input=await readFile(e.target);if(!input)return;
      const config=input.config??input;
      if(!config||typeof config!=='object'||Array.isArray(config))throw Error('Tệp phải chứa cấu hình MarketMind.');
      if(input.seed!=null)state.seed=safeSeed(input.seed);
      state.config={...state.meta.default,...config};fillControls();
    }catch(x){notice(x.message,'error');}
  };
}
function toggleReveal(value){
  state.reveal=value;syncReveal();refreshCharts();renderStep();
}
function syncReveal(){
  all('#live-private,#paired-private,#investor-reveal,#price-reveal').forEach(x=>x.checked=state.reveal);
}
function syncControls(){
  if(!state.meta)return;
  controls($('market-controls'),false);controls($('intervention-controls'),true);fillControls();
}
function setScenario(id){
  const scenario=state.scenarios.find(x=>x.id===id);
  state.scenario=id;state.config={...state.meta.default,...scenario.config};state.seed=scenario.seed;fillControls();
}
function fillControls(){
  for(const id of ['live','paired']){
    const c=state.config;
    node(id+'-scenario').value=state.scenario;node(id+'-policy').value=c.policy;
    for(const [field,key] of configFields)node(id+'-'+field).value=settingsValue(key==='seed'?state.seed:c[key]);
    node(id+'-json').value='';
    node(id+'-scenario-copy').textContent=(state.scenarios.find(x=>x.id===state.scenario)?.description||'')+' Kịch bản chọn seed để minh họa một phiên.';
  }
  syncReveal();applyMotion();
}
function readConfig(id){
  const v=k=>node(id+'-'+k)?.value.trim();
  const required=k=>{const value=v(k);if(!value)throw Error('Điền đầy đủ tham số phiên.');return value;};
  const config={...state.config,policy:v('policy')};
  for(const [field,key,,type] of configFields){
    if(key==='seed')continue;
    switch(key){
      case 'cap':config[key]=v(field)===''?null:+required(field);break;
      case 'qs':case 'regime':case 'mix':config[key]=JSON.parse(required(field));break;
      default:config[key]=type==='number'?+required(field):required(field);
    }
  }
  const extra=JSON.parse(v('json')||'{}');
  if(!extra||Array.isArray(extra)||typeof extra!=='object')throw Error('JSON nâng cao cần một object.');
  return {config:{...config,...extra},seed:safeSeed(required('seed'))};
}
async function runFromUI(id,dual) {
  node(id+'-dialog').querySelector('.settings-error').hidden=true;
  try{return await run({...readConfig(id),compare:dual});}catch(e){notice(e.message,'error');return false;}
}

async function runScenario(id,where,save=false){
  setScenario(id);
  const compare=where==='intervention';
  await run({config:state.config,seed:state.seed,compare,save},where==='herd'?'herd':compare?'intervention':null);
}
function run(request,jump=null){
  const payload={save:true,scenario:state.scenario||null,...request};
  if(!payload.save)return loadRun(()=>api('/api/visual/simulate',payload),jump);
  const target=payload.compare?'paired':'live';
  return loadRun(onProgress=>simulateWithProgress(payload,onProgress),jump,false,target);
}
async function loadRun(getRun,jump=null,fromHistory=false,progressTarget=null){
  pause();
  const id=++state.generation;
  const bars=all('[data-simulation-progress]');
  bars.forEach(bar=>showSimulationProgress(bar,null));
  const activeBars=bars.filter(bar=>bar.dataset.simulationProgress===progressTarget);
  const onProgress=update=>{
    if(id===state.generation)activeBars.forEach(bar=>showSimulationProgress(bar,update));
  };
  onProgress({phase:'starting'});
  const runButtons=all('#live-run,#paired-run,#live-apply,#paired-apply,#load-herd');
  state.busy=true;runButtons.forEach(button=>button.disabled=true);
  try{
    const data=await getRun(onProgress);
    if(id!==state.generation)return false;
    $('notice').hidden=true;
    if(data.saved_run){
      const scenario=data.saved_run.scenario;
      state.scenario=state.scenarios.some(item=>item.id===scenario)?scenario:'';
    }
    state.config=data.config;state.seed=data.saved_run?.seed??data.summary.seed;state.run=data;state.group=null;state.priceGroup=null;
    renderSessionResearch($('session-longitudinal'),data);
    $('investor').dataset.renderKey='';
    if(state.scenario==='herding'&&!state.introRun)state.introRun=data;
    if(state.scenario==='benefit'&&data.baseline&&!state.comparisonDemo)state.comparisonDemo=data;
    fillControls();
    const at=jump?data.trace.find(r=>jump==='herd'?r.herd:r.intervention):null;
    state.step=at?.t??1;
    if(fromHistory)navigate(data.baseline?'intervention':'market',true);
    refreshCharts();renderStep();renderIntro();
    onProgress({phase:'complete'});
    if(data.saved_run&&!fromHistory){
      notice('Đã lưu phiên vào Lịch sử.');
      if(state.page==='history')state.refreshHistory?.();
    }
    return true;
  }catch(e){
    onProgress(null);
    if(id===state.generation)notice(e.message,'error');
    return false;
  }finally{if(id===state.generation){state.busy=false;runButtons.forEach(button=>button.disabled=false);}}
}
const liveViews=[['arena','Mô phỏng'],['price','Giá']];
function liveTabs(active){
  return `<div class="workspace-tabs" role="group" aria-label="Góc nhìn mô phỏng">${liveViews.map(([id,label])=>`<button type="button" data-live-view="${id}" aria-pressed="${id===active}">${label}</button>`).join('')}</div>`;
}
function arenaPanel(id,title){
  return `<div class="arena-panel"><div class="arena-head"><h2>${title}</h2><div data-arena-status></div></div><div class="arena-display" id="${id}"></div><div class="arena-step-roster"></div></div>`;
}
function priceAnalysis(){
  const panels=[['flow','Luồng thông tin'],['verification','Cơ chế kiểm chứng'],['herd','Pooling và bầy đàn'],['journal','Nhật ký giao dịch']];
  return `<section id="price-analysis" class="price-analysis" aria-labelledby="price-analysis-title" tabindex="-1" hidden>
    <header class="price-analysis-head"><h2 id="price-analysis-title">Phân tích lượt</h2>
      <label class="reveal-switch"><input type="checkbox" id="price-reveal"> Hiện thông tin riêng</label></header>
    <div class="price-analysis-grid">
      <section class="price-analysis-card" aria-label="Quyết định tác nhân"><div id="price-investor"></div></section>
      <section class="price-analysis-card"><h3>Niềm tin thị trường</h3><div id="price-beliefs"></div></section>
      <section class="price-analysis-card"><h3>Thanh khoản và vị thế</h3><div id="price-liquidity"></div></section>
    </div>
    <div class="price-analysis-details">${panels.map(([key,label])=>`<details data-price-section="${key}" ${key==='herd'?'id="price-pooling"':''}><summary>${label}</summary>
      ${key==='herd'?`<div class="actions price-pooling-controls">
        <label><input type="checkbox" id="price-herd-full"> Xem pooling cả phiên</label>
        <button type="button" id="load-herd">Mở phiên minh họa</button></div>`:''}
      <div class="price-analysis-body"></div></details>`).join('')}</div>
  </section>`;
}
function focusPriceAnalysis(element){
  const insideFullscreen=Boolean(document.fullscreenElement||$('market').classList.contains('expanded-viewport'));
  const top=insideFullscreen?0:document.querySelector('.top').offsetHeight;
  const transport=$('live-workspace').querySelector('.timeline');
  element.style.scrollMarginTop=(top+transport.offsetHeight+8)+'px';
  element.scrollIntoView({block:'start'});
  element.focus({preventScroll:true});
}
function setupMarket(){
  $('live-workspace').innerHTML=`<section class="market-surface">${liveTabs(state.liveView)}
    <div class="workbench"><div class="live-view">
      <div data-pane="arena"><div id="live-metrics" class="live-metrics"></div>${arenaPanel('live-arena','Diễn biến lệnh')}</div>
      <section class="price-panel" id="live-chart" data-pane="price" hidden></section>
    </div><aside class="inspector" aria-label="Chi tiết tác nhân">
      <div class="inspector-toolbar"><span>Chi tiết tác nhân</span><button class="quiet icon-only" id="inspect-close" type="button" title="Ẩn chi tiết" aria-label="Ẩn chi tiết">${icon('close')}</button></div>
      <div id="investor"></div><label class="reveal-switch"><input type="checkbox" id="investor-reveal"> Góc nhìn phân tích</label>
    </aside><div class="market-transport">${timeline('live')}${priceAnalysis()}</div></div>
    <button type="button" id="inspect-open" class="quiet" hidden>${icon('eye')} Chi tiết tác nhân</button>
    </section>`;
  $('dual-workspace').innerHTML='<section class="comparison-surface"><div id="dual-status"></div><div id="dual-grid"></div>'+timeline('dual')+'<details id="dual-technical"><summary>Giá, niềm tin và nhật ký</summary><div id="dual-detail"></div></details><details id="dual-mechanism"><summary>Cơ chế và điều kiện kích hoạt</summary><div id="dual-theater"></div></details></section>';
  for(const id of ['dual-technical','dual-mechanism'])$(id).addEventListener('toggle',()=>{if($(id).open&&state.page==='intervention')updateDualDetails(state.run,state.step);});
  for(const id of ['live-workspace','dual-workspace','scene-main'])wireStepActions($(id));
  $('live-workspace').addEventListener('click',event=>{
    const view=event.target.closest('[data-live-view]')?.dataset.liveView;if(!view)return;
    state.liveView=view;
    renderStep();
    if(view==='price'){
      const surface=$('live-workspace').querySelector('.market-surface');
      const timeline=surface.querySelector('.timeline');
      if(timeline.getBoundingClientRect().bottom>window.innerHeight)surface.scrollIntoView({block:'start'});
    }
  });
  $('load-herd').onclick=()=>{toggleReveal(true);runScenario('herding','herd',true);};
  $('focus-market').onclick=()=>{
    state.focus=!state.focus;$('market').classList.toggle('focus-mode',state.focus);
    $('focus-market').setAttribute('aria-pressed',String(state.focus));
    $('focus-market').querySelector('span:last-child').textContent=state.focus?'Thoát tập trung':'Tập trung';
  };
  const showInspector=show=>{
    $('market').classList.toggle('no-inspector',!show);
    $('inspect-open').hidden=show;
    if(show)$('inspect-close').focus();else $('inspect-open').focus();
  };
  $('inspect-close').onclick=()=>showInspector(false);
  $('inspect-open').onclick=()=>showInspector(true);
  $('investor-reveal').onchange=e=>toggleReveal(e.target.checked);
  $('price-reveal').onchange=e=>toggleReveal(e.target.checked);
  const analysis=$('price-analysis');
  for(const section of all('[data-price-section]',analysis)){
    section.addEventListener('toggle',()=>{
      if(section.open&&state.run&&state.page==='market'&&state.liveView==='price')renderPriceSection(section,state.run,state.step);
    });
  }
  analysis.addEventListener('change',event=>{
    if(!event.target.matches('#price-herd-quality,#price-herd-full')||!state.run)return;
    if(event.target.id==='price-herd-quality')state.priceGroup=Number(event.target.value);
    renderPriceSection(event.target.closest('[data-price-section]'),state.run,state.step);
    $(event.target.id)?.focus({preventScroll:true});
  });
  state.chart=new PriceChart($('live-chart'),'price-plot',jumpStep);
  $('live-chart').querySelector('.chart-head .actions').insertAdjacentHTML('afterbegin',
    '<button class="quiet" type="button" id="price-analysis-link" aria-controls="price-analysis">Phân tích lượt ↓</button>');
  $('price-analysis-link').onclick=()=>focusPriceAnalysis(analysis);
  syncReveal();
}
function fillArena(id,run,turn,compact=false){
  const element=$(id);if(!element)return;
  const panel=element.parentElement,row=run.trace[turn-1];
  element.innerHTML=arena(run,turn,state.reveal,compact,true);
  panel.querySelector('.arena-step-roster').innerHTML=agentRoster(run,turn);
  panel.querySelector('[data-arena-status]').innerHTML=row.intervention?'<span class="tag violet">Kiểm chứng</span>':'';
}
function metrics(entries){
  return `<dl class="live-metric-grid">${entries.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}
function journal(run,t){
  const rows=run.trace.slice(0,t).reverse();
  const headers=['Lượt','Quyết định','Giá khớp','Tồn kho','Bid','Ask','Giá kỳ vọng','Kiểm chứng'];
  return `<div class="journal-tape tape">${orderTape(run,t)}</div>`+table(headers,rows.map(r=>[
    r.t,actionLabel(r.action),num(r.price,4),r.inventory,num(r.bid,4),num(r.ask,4),num(r.post_mid,4),
    r.intervention==='event'?'Biến cố':r.intervention==='sign'?'Chiều biến cố':'—'
  ]));
}
function renderInvestor(root,run,t){
  const renderKey=[state.generation,t,state.reveal].join('|');
  if(root.dataset.renderKey===renderKey)return;
  const advanced=root.querySelector('details')?.open;
  root.innerHTML=investor(run,t,state.reveal);
  root.dataset.renderKey=renderKey;
  const details=root.querySelector('details');
  if(advanced&&details)details.open=true;
}
function renderPriceSection(section,run,t){
  const kind=section.dataset.priceSection;
  const group=kind==='herd'?state.priceGroup:null;
  const wholeRun=kind==='herd'&&$('price-herd-full').checked;
  const key=[state.generation,t,state.reveal,group,wholeRun].join('|');
  if(section.dataset.renderKey===key)return;
  const body=section.querySelector('.price-analysis-body');
  if(kind==='flow')body.innerHTML=flow(run,t,state.reveal);
  if(kind==='verification')body.innerHTML=theater(run,t);
  if(kind==='herd')body.innerHTML=state.reveal?
    herdView(run,t,group,{qualityId:'price-herd-quality',throughTurn:!wholeRun}):
    '<p class="micro">Bật “Hiện thông tin riêng” để so sánh hai tín hiệu và xem các cờ bầy đàn của lượt này.</p>';
  if(kind==='journal'){
    const scroll=body.querySelector('.table-wrap');
    const {scrollTop=0,scrollLeft=0}=scroll??{};
    body.innerHTML=journal(run,t);
    body.querySelector('.table-wrap').scrollTo(scrollLeft,scrollTop);
  }
  section.dataset.renderKey=key;
}
function renderPriceAnalysis(run,t){
  const root=$('price-analysis'),key=[state.generation,t,state.reveal].join('|');
  if(root.dataset.renderKey!==key){
    const row=run.trace[t-1], cap=run.config.cap;
    $('price-analysis-title').textContent='Phân tích lượt '+t;
    renderInvestor($('price-investor'),run,t);
    $('price-beliefs').innerHTML=beliefs(run,t,state.reveal);
    const spread=row.bid==null||row.ask==null?null:row.ask-row.bid;
    const available=[row.ask!=null?'mua':'',row.bid!=null?'bán':''].filter(Boolean).join(' và ');
    let fulfillment='';
    if(state.reveal){
      const demand=run.trace.slice(0,t).filter(item=>item.demand!=null);
      const fulfilled=demand.filter(item=>item.action!==0).length;
      if(demand.length)fulfillment=`<p class="micro">Đáp ứng đến lượt ${t} <b>${fulfilled}/${demand.length} · ${pct(fulfilled/demand.length)}</b></p>`;
    }
    if(t!==run.trace.length||!fulfillment){
      fulfillment+=`<p class="micro">Đáp ứng cả phiên <b>${pct(run.summary.liquidity_fulfillment)}</b></p>`;
    }
    $('price-liquidity').innerHTML=metrics([
      ['Tồn kho trước → sau',signed(row.inventory_before,0)+' → '+signed(row.inventory,0)],
      ['Giới hạn tồn kho',cap==null?'Không giới hạn':'±'+num(cap,0)],
      ['Chênh lệch Bid–Ask',num(spread,4)],
      ['Tiền mặt nhà tạo lập',num(row.dealer_cash,4)]
    ])+`<p class="micro">Nhà đầu tư có thể ${available||'đứng ngoài'} ở lượt này.${row.ask==null||row.bid==null?' Một phía đã chạm giới hạn tồn kho.':''}</p>`+fulfillment;
    root.dataset.renderKey=key;
  }
  for(const section of all('[data-price-section][open]',root))renderPriceSection(section,run,t);
}
function updateLive(run,t){
  const active=state.liveView,row=run.trace[t-1];
  $('market').classList.toggle('price-view',active==='price');
  $('price-analysis').hidden=active!=='price';
  all('[data-pane]',$('live-workspace')).forEach(el=>el.hidden=el.dataset.pane!==active);
  all('[data-live-view]',$('live-workspace')).forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.liveView===active)));
  if(active==='arena'){
    $('live-metrics').innerHTML=metrics([['Giá mua (Ask)',num(row.ask,4)],['Giá bán (Bid)',num(row.bid,4)],['Chênh lệch giá',num(row.ask==null||row.bid==null?null:row.ask-row.bid,4)]]);
    fillArena('live-arena',run,t);
    renderInvestor($('investor'),run,t);
  }else{
    state.chart.step(t);
    renderPriceAnalysis(run,t);
  }
}

function dualContent(data,turn){
  const base=data.baseline;
  if(!base)return empty('Chạy ghép cặp để mở hai thị trường trên cùng seed.');
  const market=(run,title)=>{
    const row=run.trace[turn-1];
    return `<article class="arena-panel paired-arena"><div class="arena-head"><h2>${title}</h2>${row.intervention?'<span class="tag violet">Đã kiểm chứng</span>':''}</div><div class="arena-display">${arena(run,turn,state.reveal,true,true)}</div></article>`;
  };
  return `<div class="dual-grid">${market(base,'A · Đối chứng')}${market(data,'B · '+esc(name(data.config.policy)))}</div>`;
}
function updateDualDetails(run,t){
  if(!run)return;
  if($('dual-technical').open){
    $('dual-detail').innerHTML=run.baseline?pairedPrice(run,t)+`<div class="dual-grid technical-comparison">${[run.baseline,run].map((item,i)=>{
      const row=item.trace[t-1];
      return `<section><h2>${i?'B · Can thiệp':'A · Đối chứng'}</h2>${beliefs(item,t,state.reveal)}<div class="tape">${orderTape(item,t)}</div><p class="micro">Thông tin từ hành động (KL): ${num(row.kl_action,6)} bit. Đáp ứng thanh khoản cả phiên: ${pct(item.summary.liquidity_fulfillment)}.</p>${state.reveal?flags(row):''}</section>`;
    }).join('')}</div>`:'';
  }
  if($('dual-mechanism').open)$('dual-theater').innerHTML=theater(run,t);
}
function renderStep(){
  if(!state.run)return;
  const r=state.run,t=state.step;
  const reflect=id=>reflectTimeline($(id),r,t,Boolean(state.timer),state.speed);
  if(state.page==='market'){
    reflect('live-workspace');updateLive(r,t);
  }
  if(state.page==='intervention'){
    reflect('dual-workspace');
    $('dual-grid').innerHTML=dualContent(r,t);
    const row=r.trace[t-1], b=r.baseline?.trace[t-1];
    $('dual-status').innerHTML=r.baseline?metrics([['Δ giá kỳ vọng tại lượt',signed(row.post_mid-b.post_mid,4)],['Δ sai số cả phiên',signed(r.summary.path_mse-r.baseline.summary.path_mse,6)],['Chi phí kiểm chứng',num(r.summary.cost,4)]])
      +`<p class="comparison-seed micro">Seed ${num(r.summary.seed,0)} · Chênh lệch tính theo B − A.</p>`:'';
    $('dual-mechanism').querySelector('summary').textContent=row.intervention?'Cơ chế và điều kiện kích hoạt · Có kiểm chứng':'Cơ chế và điều kiện kích hoạt';
    updateDualDetails(r,t);
  }
  if(state.page==='presentation')renderScene(false);
}
function refreshCharts(){
  if(state.run)state.chart?.set(state.run,state.reveal,state.step);
}
function pause(){
  clearInterval(state.timer);state.timer=null;
}
function playbackRun(){
  if(state.page==='presentation'){
    const kind=scenes[state.scene][2];
    if(kind==='dual'||kind==='theater')return state.run?.baseline&&state.run.config.policy!=='none'?state.run:state.comparisonDemo;
  }
  return state.run;
}
function setStep(t){
  const r=playbackRun();if(!r)return;
  state.step=Math.min(r.trace.length,Math.max(1,Math.round(t)));
  renderStep();
}
function jumpStep(t){pause();setStep(t);}
function play(){
  const r=playbackRun();if(!r)return;
  if(state.timer){pause();renderStep();return;}
  if(state.step>=r.trace.length)setStep(1);
  state.timer=setInterval(()=>{
    if(state.step>=r.trace.length){pause();renderStep();return;}
    setStep(state.step+1);
  },state.speed);
  renderStep();
}
function wireStepActions(root){
  const selectTurn=target=>{
    const focused=target===document.activeElement, isArena=target.classList.contains('arena-agent');
    const container=target.closest('.price-analysis-body')??root;
    const turn=+target.dataset.turn;
    jumpStep(turn);
    if(focused)container.querySelector((isArena?'.arena-agent':'button')+'[data-turn="'+turn+'"]')?.focus({preventScroll:true});
  };
  root.addEventListener('keydown',e=>{
    const agent=e.target.closest('.arena-agent');
    if(agent&&['Enter',' '].includes(e.key)){e.preventDefault();selectTurn(agent);}
  });
  root.addEventListener('click',e=>{
    const selected=e.target.closest('[data-turn]');
    if(selected)return selectTurn(selected);
    const command=e.target.closest('[data-control]')?.dataset.control;
    const r=playbackRun();
    if(!command||!r)return;
    if(command==='full')return fullscreen(root.closest('.page'));
    if(command==='play')return play();
    if(command==='back'||command==='next'||command==='restart')return jumpStep(command==='restart'?1:state.step+(command==='next'?1:-1));
  });
  root.addEventListener('input',e=>{if(e.target.matches('[data-scrub]'))jumpStep(+e.target.value);});
  root.addEventListener('change',e=>{
    if(e.target.matches('[data-motion]')){state.userMotion=e.target.checked;applyMotion();}
    if(e.target.matches('[data-speed]')){state.speed=+e.target.value;if(state.timer){pause();play();}}
    if(e.target.matches('[data-jump]')&&e.target.value){
      const command=e.target.value;e.target.value='';
      if(command==='restart')return jumpStep(1);
      const data=playbackRun()?.trace;
      if(!data)return;
      const match=(row,i)=>command==='pool'?poolingAt(row):command==='herd'?row.herd:command==='intervention'?row.intervention:i>0&&poolingAt(data[i-1])&&!poolingAt(row);
      const found=data.find((row,i)=>i>=state.step&&match(row,i))??data.find(match);
      if(found)jumpStep(found.t);else notice('Phiên đang mở chưa có sự kiện này.');
    }
  });
}
function renderIntro(){
  const r=state.introRun??state.run;
  const [title,copy]=intro[state.intro];
  $('intro-index').textContent='Hướng dẫn · '+(state.intro+1)+' / '+intro.length;
  $('intro-title').textContent=title;$('intro-copy').textContent=copy;
  $('intro-dots').innerHTML=intro.map((x,i)=>`<button aria-label="Bước ${i+1}: ${esc(x[0])}" aria-current="${i===state.intro?'step':'false'}" type="button" data-intro="${i}"></button>`).join('');
  $('intro-prev').disabled=state.intro===0;
  $('intro-next').textContent=state.intro===intro.length-1?'Mở thị trường ↗':'Bước tiếp →';
  if(!r){$('intro-visual').innerHTML=empty('Đang lấy phiên minh họa từ Engine.');return;}
  const herd=r.trace.find(x=>x.herd)??r.trace.find(x=>x.pool)??r.trace[0], step=herd.t;
  $('preview-label').textContent='Seed '+r.summary.seed+' · Lượt '+step;
  $('preview').innerHTML=arena(r,step,true,true);
  const demo=state.comparisonDemo, turn=demo?.trace.find(x=>x.intervention)?.t??1;
  const views=[
    ()=>probability(r.trace[0].prior,'Xác suất công khai đầu phiên'),
    ()=>flow(r,step,true),
    ()=>`<div class="intro-tape tape">${orderTape(r,step)}</div>`,
    ()=>`<div class="data-strip"><span>Bid <b>${num(herd.bid,4)}</b></span><span>Ask <b>${num(herd.ask,4)}</b></span><span>Giá khớp <b>${num(herd.price,4)}</b></span><span>Kỳ vọng sau hành động <b>${num(herd.post_mid,4)}</b></span></div>`,
    ()=>`<div class="intro-signal"><span>Tín hiệu xấu → <b>${actionLabel(herd.strategy[2])}</b></span><span>Tín hiệu tốt → <b>${actionLabel(herd.strategy[3])}</b></span></div>`,
    ()=>`<div class="data-strip"><span>${flags(herd)}</span><span>Mất thông tin riêng tại trạng thái <b>${num(herd.private_value_info_loss,6)} bit</b></span></div>`,
    ()=>demo?theater(demo,turn):empty('Đang lấy ví dụ kiểm chứng từ Engine.'),
    ()=>demo?dualContent(demo,turn):empty('Đang lấy phiên ghép cặp từ Engine.')
  ];
  $('intro-visual').innerHTML=views[state.intro]();
}
const actionLabel=a=>a===1?'Mua':a===-1?'Bán':'Đứng ngoài';
function beforeIntro(){
  $('intro-dots').onclick=e=>{const target=e.target.closest('[data-intro]');if(target){const index=+target.dataset.intro;state.intro=index;renderIntro();$('intro-dots').querySelector('[data-intro="'+index+'"]').focus();}};
  $('intro-prev').onclick=()=>{state.intro=Math.max(0,state.intro-1);renderIntro();};
  $('intro-next').onclick=()=>{if(state.intro===intro.length-1)location.hash='market';else{state.intro++;renderIntro();}};
  $('intro').addEventListener('click',e=>{if(e.target.closest('[data-turn]')){location.hash='market';jumpStep(+e.target.closest('[data-turn]').dataset.turn);}});
  renderIntro();
}
function sceneChange(increment){
  pause();state.scene=Math.max(0,Math.min(scenes.length-1,state.scene+increment));
  renderScene(true);
}
function renderScene(reset){
  const [title,copy,kind]=scenes[state.scene];
  const interactive=!['problem','experiment','pareto','confidence'].includes(kind);
  if(reset||!$('scene-index').textContent){
    $('scene-index').textContent='Cảnh '+(state.scene+1)+' / '+scenes.length;
    $('scene-title').textContent=title;$('scene-copy').textContent=copy;
    $('scene-prev').disabled=state.scene===0;$('scene-next').disabled=state.scene===scenes.length-1;
    $('scene-main').innerHTML=(interactive?timeline('scene'):'')+'<div id="scene-data"></div>';
  }
  const el=$('scene-data'); if(!el)return;
  const r=playbackRun();
  if(['experiment','pareto','confidence'].includes(kind)){
    const report=state.results?.report;
    if(!report){el.innerHTML=empty('Đang mở nghiên cứu mẫu.');if(state.results)loadStudy();return;}
    const tab=kind==='pareto'?'tradeoffs':kind==='confidence'?'confidence':'overview';
    el.innerHTML=`<div class="filterline"><label>Bộ kết quả thuyết trình <select id="scene-report">${optionList([...state.results.reports.keys()],state.results.selected,key=>state.results.reports.get(key).label)}</select></label></div><div id="scene-report-body"></div>`;
    el.querySelector('#scene-report').onchange=e=>{state.results.load(e.target.value);renderScene(false);};
    state.results.renderEmbedded(el.querySelector('#scene-report-body'),tab);
    return;
  }
  if(!r){el.innerHTML=empty('Đang lấy phiên từ Engine.');return;}
  const t=Math.min(state.step,r.trace.length);
  if(interactive)reflectTimeline($('scene-main'),r,t,Boolean(state.timer),state.speed);
  const views={
    problem:()=>`<div class="arena-panel scene-arena">${arena(r,t,true)}</div>`,
    flow:()=>`<div class="panel">${flow(r,t,true)}</div>`,
    belief:()=>`<div class="panel">${beliefs(r,t,true)}</div>`,
    market:()=>`<div class="arena-panel scene-arena">${arena(r,t,true)}<div class="tape">${orderTape(r,t)}</div></div>`,
    herd:()=>herdView(r,t,state.group),
    information:()=>`<div class="panel">${flow(r,t,true)}<div class="data-strip">${flags(r.trace[t-1])}</div></div>`,
    theater:()=>theater(r,t),
    dual:()=>`<div class="panel">${dualContent(r,t)}</div>`
  };
  el.innerHTML=views[kind]();
  el.querySelector('#herd-quality')?.addEventListener('change',e=>{state.group=+e.target.value;renderScene(false);});
}
$('scene-prev').onclick=()=>sceneChange(-1);$('scene-next').onclick=()=>sceneChange(1);
$('scene-exit').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});navigate(state.returnPage,true);};
$('scene-full').onclick=()=>fullscreen($('presentation'));
addEventListener('keydown',e=>{
  if(state.page!=='presentation'||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,button,a'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();sceneChange(e.key==='ArrowLeft'?-1:1);}
  if(e.code==='Space'&&$('scene-main').querySelector('[data-timeline]')){e.preventDefault();play();}
});
let loadingStudy=false;
async function loadStudy(force=false){
  if(loadingStudy)return;
  loadingStudy=true;
  try{
    const data=await api('/api/example');
    if(!force&&state.results.report)return;
    state.results.add(data,'Nghiên cứu mẫu · V3.0');
    if(state.page==='presentation')renderScene(false);
  }catch(e){notice(e.message,'error');}
  finally{loadingStudy=false;}
}
const docsList=['USER_GUIDE_V33.md','METRICS_AND_POLICY_V33.md','VERIFICATION_V33.md','CHANGELOG_V33.md','USER_GUIDE_V32.md','TEST_REPORT_V32.md','CHANGELOG_V32.md','COMPATIBILITY_V31.md','MATHEMATICAL_FRAMEWORK_FINAL.md','EXPERIMENTAL_PROTOCOL.md','STATISTICAL_METHODS.md','RESEARCH_REPORT_FINAL.md','MATHEMATICAL_VERIFICATION_REPORT.md','SOFTWARE_VERIFICATION_REPORT.md','FINAL_AUDIT_REPORT.md','KNOWN_LIMITATIONS.md','REPRODUCIBILITY_GUIDE.md','CHANGELOG_V31.md'];
function docs(){
  $('docs-workspace').innerHTML=`<div class="docs-grid"><div class="panel"><h2>Tài liệu nghiên cứu</h2><label>Tệp tài liệu<select id="doc-file">${optionList(docsList,docsList[0],x=>x)}</select></label><pre id="doc-text"></pre></div>
  <div><section class="panel"><h2>Đối chiếu nghiệm chính xác</h2><p class="micro">Cây xác suất hỗ trợ tối đa 8 lượt và một lần mua kiểm chứng. Phép tính này dùng cấu hình phiên hiện tại với 4 lượt và tối đa một lần kiểm chứng.</p><div class="actions"><button type="button" id="run-exact">Tính cây 4 lượt</button><button type="button" id="load-witness">Mở witness gốc</button></div><div id="exact-out"></div></section>
  <section class="panel"><h2>Định danh và giới hạn</h2><p>${esc(state.meta.model)} · Engine ${esc(state.meta.version)}</p><p class="micro">Giá trị tài sản chỉ nhận ba mức 80, 100, 120 trong mô hình. Đây là mô phỏng nghiên cứu.</p><p class="micro">Mã Engine <code>${esc(state.meta.engine_hash)}</code></p></section></div></div>`;
  let loadId=0;
  const loadDoc=async()=>{
    const latest=++loadId;
    try{const d=await api('/api/docs/'+$('doc-file').value);if(latest===loadId)$('doc-text').textContent=d.text;}
    catch(e){if(latest===loadId)$('doc-text').textContent=e.message;}
  };
  $('doc-file').onchange=loadDoc;loadDoc();
  $('run-exact').onclick=async()=>{
    try{
      const c=state.run?.config??state.meta.default,d=await api('/api/exact-run',{config:{...c,T:4,tick:Math.min(c.tick,4),budget:Math.min(c.budget,1)}});
      $('exact-out').innerHTML='<details open><summary>Kết quả Engine</summary><pre>'+esc(JSON.stringify(d,null,2))+'</pre></details>';
    }catch(e){notice(e.message,'error');}
  };
  $('load-witness').onclick=async()=>{try{const rows=await api('/api/witness');$('exact-out').innerHTML=table(['Lượt','Lịch sử','Bid','Ask','Giá trị tin xấu','Giá trị tin tốt'],rows.map(d=>[d.turn,d.history,d.bid,d.ask,d.ev_negative,d.ev_positive]));}catch(e){notice(e.message,'error');}};
}
async function init(){
  beforeIntro();
  navigate(location.hash.slice(1)||'market');
  try{
    const [meta,extra,scenarios]=await Promise.all([api('/api/meta'),api('/api/visual/version'),api('/api/visual/scenarios')]);
    state.meta={...meta,...extra};state.scenarios=scenarios;state.config={...meta.default,...scenarios.find(s=>s.id==='herding').config};
    syncControls();setupMarket();
    if(location.hash==='#herd')navigate('herd',true);
    state.results=new Results($('results-workspace'),state.meta,(config,seed)=>{
      navigate('market',true);try{safeSeed(seed);run({config,seed,compare:false,scenario:null});}catch(e){notice(e.message,'error');}
    });
    const openReport=async id=>{
      if(!id)return;
      try{
        const data=await api('/api/jobs/'+id+'/report');
        const question=data.manifest.question;
        const label=(data.manifest.merge?'Nhóm hợp nhất ':'Batch ')+id.slice(0,8);
        state.results.add(data,label+(question?' · '+question:''),id);
        navigate('results',true);
      }catch(e){notice(e.message,'error');}
    };
    const builder=new Builder($('experiment-workspace'),state.meta,openReport);
    setupPresets(state.meta.research_presets);
    state.refreshHistory=setupHistory(
      id=>state.scenarios.find(item=>item.id===id)?.name??'Cấu hình tùy chỉnh',
      item=>loadRun(()=>api('/api/simulations/'+item.id),null,true),
      item=>{
        if(item.done&&!['queued','running'].includes(item.status))return openReport(item.id);
        navigate('experiment',true);
        builder.watch(item.id);
      }
    );
    if(state.page==='history')state.refreshHistory();
    $('load-study').onclick=()=>loadStudy(true);
    $('import-report').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      try{const data=/\.zip$/i.test(file.name)?await unzipReport(file):await readFile(e.target);if(data)state.results.add(data,file.name);}
      catch(x){notice(x.message,'error');}finally{e.target.value='';}
    };
    const demo=scenarios.find(s=>s.id==='benefit');
    const background=api('/api/visual/simulate',{config:{...meta.default,...demo.config},seed:demo.seed,compare:true})
      .then(data=>{state.comparisonDemo=data;renderIntro();if(state.page==='presentation')renderScene(false);})
      .catch(e=>notice(e.message,'error'));
    if(state.page==='docs')docs();
    if(state.page==='results')loadStudy();
    await runScenario(state.page==='intervention'?'benefit':'herding',state.page);
    await background;
  }catch(e){
    notice('Không khởi tạo được MarketMind. '+e.message,'error');
  }
}
init();

