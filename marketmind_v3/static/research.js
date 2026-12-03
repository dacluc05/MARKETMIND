import {$, all, esc, num, pct, name, fmt, api, empty, table, download, optionList, safeSeed, readFile, notice, svgDownload} from './ui.js';
import {states, chart, wireCharts, stateSummary, renderHorizon, renderBootstrap} from './analytics.js';

const param = {
  event:['Xác suất có biến cố','0 đến 1'], mu:['Tỷ lệ có tin khi có biến cố','0 đến dưới 1'], qs:['Độ chính xác tín hiệu','0,5 đến 1'],
  rho:['Tỷ lệ tín hiệu chung','0 đến 1'], cap:['Giới hạn tồn kho','1 đến 120 hoặc null'], high:['Xác suất chiều tốt','0 đến 1'],
  common_q:['Độ chính xác nguồn chung','0,5 đến 1'], sensor_q:['Độ chính xác kiểm chứng','0,5 đến 1'], T:['Số lượt mỗi phiên'],
  benefit:['Lợi ích phi tiền mặt','trên 40 đến 1.000'], cost:['Chi phí kiểm chứng','0 đến 1.000'], lam:['Trọng số sai số','0 đến 1.000'],
  policy:['Loại cơ chế','mã cơ chế từ Engine'], tick:['Lượt can thiệp cố định','1 đến T'], budget:['Số lượt kiểm chứng tối đa','0 đến min(12, T)'],
  activation:['Xác suất kích hoạt lịch ngẫu nhiên','0 đến 1'], pool_threshold:['Ngưỡng tỷ trọng trade pooling','0 đến 1']
};
const pName = key => param[key] ? param[key][0] : key;
export const jobLabels = {queued:'Đang chờ',running:'Đang chạy',paused:'Đã tạm dừng',completed:'Hoàn thành',interrupted:'Tiến trình bị gián đoạn',failed:'Có lỗi'};
const statuses = {
  confirmed:['Được xác nhận','Đạt quy tắc thống kê của giao thức đã khóa.'],
  inconclusive:['Chưa đủ bằng chứng','Một hoặc nhiều cận chưa cho phép xác nhận.'],
  not_confirmed:['Chưa xác nhận','Bộ thử nghiệm độc lập chưa xác nhận đủ điều kiện.'],
  candidate_on_sample:['Ứng viên trên mẫu','Đây là sàng lọc trong mẫu. Kết luận độc lập cần giao thức và dữ liệu riêng.'],
  no_candidate:['Chưa có ứng viên trên mẫu','Các phương án chưa đạt quy tắc sàng lọc đã chọn.'],
  subgroup_descriptive:['Mô tả theo trạng thái','Các khác biệt theo nhóm kết cục dùng để thăm dò.'],
  partial:['Kết quả tạm thời','Chỉ gồm các phiên đã ghi checkpoint. So sánh chuẩn, xếp hạng và kiểm định chưa sẵn sàng.']
};
const phases={exploration:'Thăm dò',train:'Training',validation:'Validation',holdout:'Holdout'};
const qlist=['pool_given_informed','herd_given_informed','wrong_herd_rate','private_value_info_loss','path_mse','liquidity_fulfillment','trade_rate','two_sided_spread','cost','surplus_per_turn'];
const checklist = (title, keys, checked, cls) => `<fieldset class="choice-set"><legend>${title}</legend>${keys.map(key=>`<label><input type="checkbox" value="${esc(key)}" class="${cls}" ${checked.includes(key)?'checked':''} ${cls==='policy-check'&&key==='none'?'disabled':''}>${esc(name(key))}</label>`).join('')}</fieldset>`;
const field = (id, title, value, min, max) => `<label>${title}<input id="${id}" type="number" min="${min}" max="${max}" value="${value}" required></label>`;

export class Builder {
  constructor(root, meta, openReport) {
    this.root=root;this.meta=meta;this.openReport=openReport;this.row=0;this.job=null;this.poll=null;this.token=0;this.pending=false;
    root.innerHTML=`<div class="builder-grid"><form id="builder-form" class="panel">
      <h2>Thiết kế thực nghiệm</h2>
      <details class="builder-step" open><summary>Môi trường và cơ chế</summary>${checklist('Môi trường',Object.keys(meta.presets),['uncertain'],'env-check')}${checklist('Cơ chế',meta.policies,['none','fixed_event','pool_voi'],'policy-check')}</details>
      <details class="builder-step"><summary>Quét tham số <span id="sweep-count" class="caption"></span></summary><div id="sweep-rows"></div><button type="button" id="add-sweep">＋ Thêm tham số</button></details>
      <details class="builder-step"><summary>Seed và tài nguyên <span id="seed-summary" class="caption">24 seed · 2 workers</span></summary><div class="form-grid">${field('exp-t','Lượt / phiên',16,1,meta.limits.turns_per_session)}${field('exp-seeds','Số seed',24,1,10000)}${field('exp-seed','Seed bắt đầu',10000,0,Number.MAX_SAFE_INTEGER)}${field('exp-workers','Workers',2,1,8)}</div></details>
      <details class="builder-step"><summary>Thiết lập nâng cao</summary><label>Câu hỏi nghiên cứu<select id="exp-question"><option>Pooling thay đổi thế nào theo độ chính xác tín hiệu?</option><option>Kiểm chứng ảnh hưởng thế nào đến dự báo?</option><option>Đánh đổi giữa thanh khoản và chi phí là gì?</option></select></label>
        <p class="micro">JSON nhập vào sẽ ghi đè form. Hỗ trợ môi trường tùy chỉnh, policy grid, ràng buộc và pha kiểm định.</p>
        <label>Cấu hình JSON<textarea id="exp-json" rows="6" placeholder="{&quot;phase&quot;:&quot;exploration&quot;}"></textarea></label>
        <div class="actions"><label class="button">Nhập cấu hình<input type="file" accept=".json,application/json" id="import-config" class="sr-only"></label><button type="button" id="save-config">Xuất cấu hình</button></div></details>
      <p id="plan-message" class="inline-status" role="status">Giới hạn ${num(meta.limits.sessions,0)} phiên, ${num(meta.limits.turns,0)} lượt và 100 tổ hợp môi trường mỗi preset.</p>
      <div class="actions builder-actions"><button type="button" id="plan-check">Kiểm tra quy mô</button><button type="submit" id="start-job" class="primary">Chạy thực nghiệm</button></div>
      </form><aside class="panel job-panel"><h2>Tiến độ thực nghiệm</h2><div id="job-state"><p class="micro">Chưa có thực nghiệm đang theo dõi.</p></div>
      <div class="actions" id="job-actions" hidden><button id="pause-job" type="button" hidden>Tạm dừng</button><button id="resume-job" type="button" hidden>Tiếp tục</button><button id="job-report" type="button" hidden>Xem kết quả</button><a class="button" id="job-export" hidden>Tải ZIP</a></div>
      <details id="job-matrix-wrap" hidden><summary>Ma trận tiến độ</summary><div id="job-matrix-content"></div></details>
      <details><summary>Lịch sử thực nghiệm</summary><div id="job-history"></div><button id="refresh-jobs" type="button">Làm mới</button></details></aside></div>`;
    this.addRow('event','.08,.2');this.addRow('qs','.55,.7');
    $('add-sweep').onclick=()=>this.addRow();
    $('plan-check').onclick=()=>this.check(false);
    $('builder-form').onsubmit=e=>{e.preventDefault();this.check(true);};
    $('builder-form').addEventListener('input',()=>{
      $('seed-summary').textContent=num(+$('exp-seeds').value,0)+' seed · '+num(+$('exp-workers').value,0)+' workers';
      const message=$('plan-message');
      if(message.dataset.valid){message.dataset.valid='';message.textContent='Cấu hình đã đổi. Kiểm tra lại quy mô trước khi chạy.';}
    });
    $('save-config').onclick=()=>{try{download('marketmind-config.json',this.request());}catch(e){notice(e.message,'error');}};
    $('import-config').onchange=async e=>{try{const data=await readFile(e.target);if(data)$('exp-json').value=JSON.stringify(data,null,2);}catch(x){notice(x.message,'error');}};
    $('pause-job').onclick=()=>this.command('pause');
    $('resume-job').onclick=()=>this.command('resume');
    $('job-report').onclick=()=>this.openReport(this.job);
    $('refresh-jobs').onclick=()=>this.history();
    this.history();
  }
  addRow(key='rho',values=''){
    const element=document.createElement('div');element.className='sweep-row';
    const index=++this.row;
    element.innerHTML=`<label>Tham số<select class="param-key">${optionList(Object.keys(param),key,k=>pName(k)+' ('+k+')')}</select></label>
      <label>Kiểu nhập<select class="param-mode"><option value="list">Danh sách</option><option value="range">Khoảng</option></select></label>
      <div class="sweep-values"><label>Giá trị<input class="param-list" value="${esc(values)}" placeholder="0.1, 0.2, 0.3"></label></div>
      <button type="button" class="icon-btn" aria-label="Xóa tham số ${index}">×</button><div class="hint micro"></div>`;
    const update=()=>{
      const key=element.querySelector('.param-key').value, mode=element.querySelector('.param-mode');
      if(key==='policy')mode.value='list';
      mode.querySelector('option[value=range]').disabled=key==='policy';
      const range=key==='T'?`1 đến ${num(this.meta.limits.turns_per_session,0)}`:param[key][1];
      const fallback=this.meta.default[key];
      element.querySelector('.hint').textContent=range+' · Mặc định '+(fallback===null?'null':String(fallback??'—'))+' · Tối đa 30 giá trị';
    };
    element.querySelector('.param-key').onchange=()=>{
      update();
      if(element.querySelector('.param-key').value==='policy')setValues();
    };
    const setValues=()=>{
      const range=element.querySelector('.param-mode').value==='range';
      element.querySelector('.sweep-values').innerHTML=range?
        '<div class="range-fields"><label>Từ<input class="param-start" placeholder="0.1"></label><label>Đến<input class="param-stop" placeholder="0.3"></label><label>Bước<input class="param-step" placeholder="0.1"></label></div>':
        '<label>Giá trị<input class="param-list" placeholder="0.1, 0.2, 0.3"></label>';
    };
    element.querySelector('.param-mode').onchange=setValues;
    const refreshCount=()=>$('sweep-count').textContent=$('sweep-rows').childElementCount+' tham số';
    element.querySelector('button').onclick=()=>{element.remove();refreshCount();$('builder-form').dispatchEvent(new Event('input'));};
    $('sweep-rows').append(element);refreshCount();update();
  }
  request(){
    if($('exp-json').value.trim())return JSON.parse($('exp-json').value);
    const sweep={},policyGrid={};
    const parsed=(value,key)=>{
      if(!value.trim())throw Error('Thiếu giá trị cho '+key+'.');
      if(key==='policy')return value.trim();
      if(key==='cap'&&value.trim()==='null')return null;
      return ['cap','T','tick','budget'].includes(key)?Number(value):value.trim();
    };
    for(const row of all('.sweep-row',this.root)){
      const key=row.querySelector('.param-key').value;
      const target=['policy','tick','budget','activation','pool_threshold'].includes(key)?policyGrid:sweep;
      if(key in target)throw Error('Tham số '+key+' đã được chọn hai lần.');
      const values=row.querySelector('.param-list');
      if(values){
        target[key]=values.value.split(',').map(v=>key==='qs'?[parsed(v,key)]:parsed(v,key));
      }else{
        const range=Object.fromEntries(['start','stop','step'].map(k=>[k,row.querySelector('.param-'+k).value.trim()]));
        if(Object.values(range).some(v=>!v))throw Error('Điền đủ đầu, cuối và bước quét cho '+key+'.');
        if(key==='qs'){
          const numbers=Object.values(range).map(v=>Number(v));
          const [a,b,s]=numbers, length=Math.floor((b-a)/s+1e-10)+1;
          if(!numbers.every(Number.isFinite)||s<=0||b<a||length>30||length<1)throw Error('Khoảng qs cần 1–30 giá trị thập phân và bước dương.');
          target[key]=Array.from({length},(_,i)=>[String(Number((a+i*s).toFixed(8)))]);
        }else target[key]=range;
      }
    }
    if(Object.keys(policyGrid).length&&!policyGrid.policy)throw Error('Thêm tham số “Loại cơ chế” (policy) để quét tham số riêng của chính sách.');
    return {base:{T:+$('exp-t').value},environments:all('.env-check:checked',this.root).map(el=>el.value),policies:all('.policy-check:checked',this.root).map(el=>el.value),
      sweep,...(Object.keys(policyGrid).length?{policy_grid:policyGrid}:{}),seed:safeSeed($('exp-seed').value),seeds:+$('exp-seeds').value,workers:+$('exp-workers').value};
  }
  async check(start){
    if(this.pending)return;
    const form=$('builder-form');
    const invalid=form.querySelector('input:invalid');
    if(invalid?.closest('details'))invalid.closest('details').open=true;
    if(!form.reportValidity())return;
    this.pending=true;$('start-job').disabled=$('plan-check').disabled=true;
    const message=$('plan-message');message.textContent='Đang xác minh cấu hình…';
    try{
      const request=this.request(), plan=await api('/api/visual/plan',request);
      const policyCount=new Set(Object.values(plan.rows).flat()).size;
      message.dataset.valid='yes';message.textContent=`${num(plan.combos,0)} cấu hình · ${num(Object.keys(plan.rows).length,0)} nhóm môi trường · ${num(policyCount,0)} cơ chế/biến thể · ${num(plan.sessions,0)} phiên · ${num(plan.turns,0)} lượt · ${plan.workers} workers`;
      if(start){
        const job=await api('/api/jobs',{...request,question:$('exp-question').value});
        this.watch(job.id);
      }else if(!this.job){
        $('job-matrix-wrap').hidden=false;$('job-matrix-wrap').querySelector('summary').textContent='Ma trận dự kiến';
        $('job-matrix-content').innerHTML=this.matrix(plan);
      }
    }catch(e){message.textContent=e.message+(/exceeds|combinations/i.test(e.message)?'. Hãy chia giá trị quét thành các batch nhỏ với cùng kế hoạch seed.':'');}
    finally{this.pending=false;$('start-job').disabled=$('plan-check').disabled=false;}
  }
  matrix(data){
    const counts=new Map((data.counts||[]).map(([en,pol,n])=>[JSON.stringify([en,pol]),n]));
    const categories=Object.entries(data.rows);
    return `<div class="job-matrix">${categories.slice(0,40).map(([env,pols])=>`<div class="matrix-row"><span title="${esc(env)}">${esc(name(env))}</span><div>
      ${pols.map(pol=>{const n=counts.get(JSON.stringify([env,pol]))||0;return `<span class="matrix-cell ${n===data.seeds?'done':n?'processing':''}" title="${esc(name(pol))}: ${n}/${data.seeds} phiên" aria-label="${esc(pol)}: ${n}/${data.seeds}">${n===data.seeds?'✓':n?'◐':'·'}</span>`;}).join('')}</div></div>`).join('')}</div>
      ${categories.length>40?`<p class="micro">Hiển thị 40 / ${categories.length} nhóm. Tất cả nhóm đều được tính trong tổng tiến độ.</p>`:''}`;
  }
  watch(id){
    clearTimeout(this.poll);this.job=id;this.token++;this.refresh(id,this.token);
  }
  async refresh(id,token){
    try{
      const p=await api('/api/visual/jobs/'+id);
      if(token!==this.token)return;
      $('job-state').innerHTML=`<div class="progress-caption"><strong>${jobLabels[p.status]||esc(p.status)}</strong><span>${num(p.done,0)} / ${num(p.sessions,0)} phiên</span></div>
      <progress value="${p.done}" max="${p.sessions}"></progress><p class="micro">${esc(phases[p.phase]||p.phase)} · ${p.workers} workers · ${p.elapsed?num(p.done/p.elapsed,1)+' phiên/s theo thời gian tính đã ghi':'Đang chờ thời gian tính'} · ${p.done?'Checkpoint đã ghi':'Chưa có phiên ghi xong'}</p>
      ${p.error?`<p class="inline-status">${esc(p.error)}</p>`:''}`;
      $('job-matrix-wrap').hidden=false;
      $('job-matrix-wrap').querySelector('summary').textContent='Ma trận tiến độ';
      $('job-matrix-content').innerHTML=this.matrix(p);
      const active=['queued','running'].includes(p.status);
      $('job-actions').hidden=false;
      $('pause-job').hidden=!active;$('resume-job').hidden=!['paused','interrupted','failed'].includes(p.status);
      $('job-report').hidden=!p.done;$('job-export').hidden=!p.done;$('job-export').href='/api/jobs/'+id+'/export';
      if(active)this.poll=setTimeout(()=>this.refresh(id,token),1000);
      else this.history();
    }catch(e){if(token===this.token){notice(e.message,'error');this.poll=setTimeout(()=>this.refresh(id,token),3000);}}
  }
  async command(command){
    try{await api('/api/jobs/'+this.job+'/'+command,{});this.watch(this.job);}catch(e){notice(e.message,'error');}
  }
  async history(){
    try{
      const list=await api('/api/jobs');
      $('job-history').innerHTML=list.length?list.map(p=>`<div class="history-row"><span>${esc(jobLabels[p.status]||p.status)} · ${p.done}/${p.total}<small>${esc(p.id.slice(0,10))}</small></span><button data-hist="${esc(p.id)}" type="button">Mở</button></div>`).join(''):'<p class="micro">Chưa có phiên tính trước đây.</p>';
      all('[data-hist]',this.root).forEach(b=>b.onclick=()=>this.watch(b.dataset.hist));
    }catch(e){$('job-history').textContent=e.message;}
  }
}
function reportGroups(analysis){
  const map=new Map();
  for(const entry of analysis.summaries){
    if(!map.has(entry.environment))map.set(entry.environment,new Map());
    map.get(entry.environment).set(entry.policy,entry);
  }
  return map;
}
const reportLike = x => x && typeof x==='object' && (Array.isArray(x.analysis?.summaries) || Array.isArray(x.holdout_summaries));
export function normalizeReport(data, meta, phase='holdout'){
  if(!reportLike(data))throw Error('Tệp cần report.json hoặc study.json của MarketMind V3.0.');
  if(data.analysis){
    const p=data.manifest;
    if(p?.model!==meta.model||typeof p.code_hash!=='string')throw Error('Mô hình hoặc mã Engine của báo cáo không tương thích với bản này.');
    validateReport(data.analysis);
    return {raw:data,analysis:data.analysis,plan:p,phase:p.phase,model:p.model,fingerprint:p.code_hash,finished:data.progress?.done??null,planned:p.sessions};
  }
  if(typeof data.lock?.model_hash!=='string')throw Error('Báo cáo nghiên cứu thiếu mã Engine.');
  const holdout=phase==='holdout', c=data.confirmation??{}, ac=data.adaptive_confirmation??{};
  const comparisons=holdout?[...(c.comparisons||[]).map(x=>({...x,policy:data.lock.candidate,comparator:x.comparator})),...(ac.comparisons||[]).map(x=>({...x,policy:data.lock.adaptive_candidate,comparator:x.comparator}))]:[];
  const analysis={summaries:holdout?data.holdout_summaries:data.validation_summaries,ranking:data.training_ranking,comparisons,status:holdout?c.status:'candidate_on_sample',winner:data.lock.candidate,complete:true};
  validateReport(analysis);
  return {raw:data,analysis,study:data,phase,model:meta.model,fingerprint:data.lock.model_hash,planned:null,finished:null};
}
function validateReport(analysis){
  const item=row=>row&&typeof row==='object';
  const nullable=value=>value===null||finite(value);
  if(!Array.isArray(analysis.summaries)||!analysis.summaries.every(r=>item(r)&&typeof r.environment==='string'&&typeof r.policy==='string'&&Number.isSafeInteger(r.n)&&r.n>=0&&item(r.metrics)&&Object.values(r.metrics).every(nullable)&&(!r.counts||Object.values(r.counts).every(nullable))))throw Error('Cấu trúc số liệu tổng hợp không hợp lệ.');
  if(!Array.isArray(analysis.ranking)||!analysis.ranking.every(r=>item(r)&&typeof r.policy==='string'))throw Error('Cấu trúc Pareto không hợp lệ.');
  if(!Array.isArray(analysis.comparisons)||!analysis.comparisons.every(r=>item(r)&&item(r.metrics)&&Object.values(r.metrics).every(item)&&Array.isArray(r.guards)))throw Error('Cấu trúc kiểm định không hợp lệ.');
}
const keyToText = value => value===null?'null':Array.isArray(value)?'['+value.join(', ')+']':String(value);
const comma = value => {const [a,b='1']=String(value).split('/');return Number(a)/Number(b);};
function humanValue(value){
  if(value===null)return 'null';
  if(Array.isArray(value))return value.map(humanValue).join(', ');
  const n=comma(value);
  return Number.isFinite(n)?num(n,6):String(value);
}
const paired = (report,en,pol,base='none') => report.analysis.comparisons?.find(c=>c.environment===en&&c.policy===pol&&(c.comparator||'none')===base);
function finite(value){return typeof value==='number'&&Number.isFinite(value);}
function sweepData(report){
  const keys=Object.keys(report.plan?.request?.sweep??{});
  const baseline=report.plan?.combos?.filter(c=>c.policy==='none')??[];
  const factor=/^(event|mu|qs) = /;
  const oneFactor=!keys.length&&baseline.length>1&&baseline.every(c=>c.environment==='uncertain'||factor.test(c.environment));
  if(oneFactor)keys.push(...new Set(baseline.map(c=>factor.exec(c.environment)?.[1]).filter(Boolean)));
  const envs=baseline.map(c=>({label:c.environment,base:oneFactor?'uncertain':keys.length?c.environment.split(' / ').slice(0,-1).join(' / ')||c.environment:c.environment,config:c.config}));
  return {keys,envs,oneFactor};
}
function compareState(report, env, policy){
  if(policy==='none')return ['Đối chứng','gray'];
  if(!report.analysis.complete)return ['Đang tính','gray'];
  const c=paired(report,env,policy);
  if(!c)return ['Chưa có kiểm định ghép cặp','gray'];
  if((c.guards||[]).some(g=>g.pass_mean===false))return ['Vi phạm trên mẫu','rose'];
  const m=c.metrics?.pool_given_informed;
  if(!finite(m?.delta))return ['Thiếu mẫu số','gray'];
  if(m.delta>0)return ['Pooling tăng trên mẫu','amber'];
  if(m.delta===0)return ['Không đổi trên mẫu','gray'];
  const confirmedPolicy=report.study?.confirmation?.status==='confirmed'&&report.study.lock.candidate===policy||report.study?.adaptive_confirmation?.status==='confirmed'&&report.study.lock.adaptive_candidate===policy;
  if(confirmedPolicy && c.comparator==='none' && m.upper<0 && c.guards?.every(g=>g.pass_bound))return ['Đạt cận trong holdout','emerald'];
  return ['Giảm trên mẫu · chưa xác nhận','blue'];
}
function csvValue(x){return '"'+String(x??'').replaceAll('"','""')+'"';}
const batchMetrics = {
  pool_given_informed:'Tỷ lệ cùng giao dịch (pooling)', path_mse:'Sai số dự báo (MSE)',
  liquidity_fulfillment:'Đáp ứng thanh khoản'
};
const batchMetricName = key => batchMetrics[key] ?? name(key);
const batchKey = (environment,policy) => JSON.stringify([environment,policy]);

function batchDelta(complete, item, key) {
  if(!complete||item.row.policy==='none')return null;
  const estimate=item.comparison?.metrics?.[key];
  if(estimate && Object.hasOwn(estimate,'delta'))return finite(estimate.delta)?estimate.delta:null;
  const value=item.row.metrics[key], ref=item.base?.metrics[key];
  return finite(value)&&finite(ref)?value-ref:null;
}

function batchScatter(points) {
  if(!points.length)return empty('Cần một tổ hợp có đủ dữ liệu MSE và pooling so với đối chứng.');
  const W=460,H=316,L=69,R=33,T=33,B=64;
  const right=W-R, bottom=H-B;
  const range=key=>{
    let low=0,high=0;
    for(const point of points){low=Math.min(low,point[key]);high=Math.max(high,point[key]);}
    const pad=(high-low)*.09||.01;
    return [low-pad,high+pad];
  };
  const [xmin,xmax]=range('mse'),[ymin,ymax]=range('pool');
  const x=v=>L+(right-L)*(v-xmin)/(xmax-xmin);
  const y=v=>T+(bottom-T)*(ymax-v)/(ymax-ymin);
  const groups=new Map();
  for(const point of points){
    const px=x(point.mse),py=y(point.pool);
    const bothLower=point.mse<0&&point.pool<0;
    const key=[Math.floor(px/8),Math.floor(py/8),bothLower].join('/');
    const group=groups.get(key);
    if(group){group.count++;group.x+=px;group.y+=py;}
    else groups.set(key,{count:1,x:px,y:py,bothLower,point});
  }
  const dots=[...groups.values()].map(group=>{
    const {count,bothLower,point}=group;
    const title=count===1?
      `${point.item.title} · ${point.item.context} · Δ MSE ${fmt('path_mse',point.mse,true)} · Δ pooling ${fmt('pool_given_informed',point.pool,true)}`:
      `${num(count,0)} tổ hợp tại vị trí gần nhau`;
    return `<circle class="batch-dot ${bothLower?'both-lower':''}" data-count="${count}" cx="${group.x/count}" cy="${group.y/count}" r="${Math.min(10,4+Math.log2(count))}"><title>${esc(title)}</title></circle>`;
  }).join('');
  return `<div class="batch-scatter">
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Đánh đổi giữa mức thay đổi sai số dự báo và tỷ lệ cùng giao dịch">
      <rect class="batch-plot-bg" x="${L}" y="${T}" width="${right-L}" height="${bottom-T}"/>
      <rect class="batch-plot-lower" x="${L}" y="${y(0)}" width="${x(0)-L}" height="${bottom-y(0)}"/>
      <line class="batch-plot-zero" x1="${x(0)}" x2="${x(0)}" y1="${T}" y2="${bottom}"/>
      <line class="batch-plot-zero" x1="${L}" x2="${right}" y1="${y(0)}" y2="${y(0)}"/>
      <text x="${L}" y="20" class="batch-axis-title">Δ Pooling (điểm %)</text>
      <text x="${L-6}" y="${T+5}" text-anchor="end">${num(ymax*100,2)}</text>
      <text x="${L-6}" y="${bottom}" text-anchor="end">${num(ymin*100,2)}</text>
      <text x="${L}" y="${bottom+22}">${num(xmin,4)}</text>
      <text x="${right}" y="${bottom+22}" text-anchor="end">${num(xmax,4)}</text>
      <text x="${(L+right)/2}" y="${H-12}" text-anchor="middle" class="batch-axis-title">Δ Sai số dự báo (MSE)</text>
      <circle class="batch-plot-control" cx="${x(0)}" cy="${y(0)}" r="3.5"><title>Đối chứng (0, 0)</title></circle>
      ${dots}
    </svg>
    <p class="micro">Ô dưới bên trái là các tổ hợp làm giảm cả hai chỉ số trên mẫu. Vạch đứt đánh dấu mức 0. Điểm lớn gộp các tổ hợp gần nhau.</p>
  </div>`;
}

function batchBar(item,key,delta,low,high,selected) {
  const value=item.value, span=high-low||1;
  const zero=-100*low/span;
  const offset=finite(value)?100*(Math.min(value,0)-low)/span:zero;
  const size=finite(value)?100*Math.abs(value)/span:0;
  const tone=delta&&value<0?'lower':delta&&value>0?'higher':delta?'same':'original';
  const text=finite(value)?fmt(key,value,delta):'Chưa xác định';
  return `<button class="batch-bar" type="button" data-batch-case="${item.index}" aria-pressed="${selected===item.index}" title="${esc(item.title+' · '+item.context+' · '+text)}">
    <span class="batch-case"><strong>${esc(item.title)}</strong><small>${esc(item.context)} · ${num(item.row.n,0)} seed</small></span>
    <span class="batch-track ${tone}" aria-hidden="true" style="--batch-zero:${zero}%;--batch-start:${offset}%;--batch-length:${size}%">${finite(value)?'<i></i>':''}</span>
    <span class="batch-value ${tone}">${text}</span>
  </button>`;
}

export class Results {
  constructor(root,meta,rerun){
    this.root=root;this.meta=meta;this.rerun=rerun;this.reports=new Map();this.selected=null;this.detail=null;
    this.state={tab:'overview',env:null,metric:'pool_given_informed',pol:null,base:'none',mapMode:'absolute',x:null,y:null,facet:null,filters:{},px:'worst_mse_delta',py:'worst_pool_delta',limit:16,previous:null,picks:null};
    root.innerHTML=empty('Mở nghiên cứu mẫu hoặc chạy thực nghiệm để bắt đầu.','<a href="#experiment" class="button">Thiết kế thực nghiệm ↗</a>');
  }
  get report(){return this.reports.get(this.selected);}
  add(raw,label,jobId=null,phase='holdout'){
    const report=normalizeReport(raw,this.meta,phase);report.label=label;report.jobId=jobId;
    const key=jobId||label;
    if(jobId)this.state.tab='overview';
    this.reports.set(key,report);this.load(key);
  }
  load(key){
    if(!this.reports.has(key))return;
    this.selected=key;
    if(this.report.raw.analysis)this.report.analysis=this.report.raw.analysis;
    const savedView=this.report.raw.research_view;
    this.research={state:savedView?.state??'all',epsilon:savedView?.epsilon??5,view:savedView??null};
    this.refreshAnalysis();
    if(this.report.jobId)this.loadResearch();
  }
  refreshAnalysis(){
    const {keys,envs,oneFactor}=sweepData(this.report);
    const groups=reportGroups(this.report.analysis);
    const firstRow=this.report.analysis.summaries[0];
    const available=firstRow?Object.keys(firstRow.metrics):[];
    this.groups=groups;this.sweep={keys,envs,oneFactor};
    if(this.report.plan){
      this.batchRows=this.makeBatchRows();
      const canCompare=this.report.analysis.complete&&this.batchRows.some(item=>item.row.policy!=='none'&&item.base);
      this.state.batch={family:'',policy:'',metric:available.includes('pool_given_informed')?'pool_given_informed':available[0],
        mode:canCompare?'delta':'absolute',canCompare,order:'magnitude',page:0,selected:null};
    }
    Object.assign(this.state,{env:groups.keys().next().value??null,pol:this.report.analysis.winner&&this.report.analysis.winner!=='none'?this.report.analysis.winner:firstRow?.policy??null,
      x:keys[0]||null,y:oneFactor?'':keys[1]||null,facet:envs[0]?.base??null,filters:{},base:'none',picks:null,limit:16,previous:null});
    if(available.length&&!available.includes(this.state.metric))this.state.metric=available[0];
    this.drawShell();this.render();
  }
  async loadResearch(){
    const jobId=this.report.jobId;
    const query=new URLSearchParams({state:this.research.state,epsilon:this.research.epsilon});
    const marker=Symbol();
    this.researchRequest=marker;
    $('result-view').setAttribute('aria-busy','true');
    if(this.research.view){
      $('research-state-table').replaceChildren();
      $('result-view').textContent='Đang cập nhật bộ lọc…';
    }
    try{
      const view=await api(`/api/jobs/${jobId}/research?${query}`);
      if(this.researchRequest!==marker||this.report.jobId!==jobId)return;
      this.research.view=view;
      this.report.analysis=view.analysis;
      this.refreshAnalysis();
    }catch(e){
      if(this.researchRequest===marker&&this.report.jobId===jobId){
        $('result-view').removeAttribute('aria-busy');
        this.research.state=this.research.view?.state??'all';
        this.research.epsilon=this.research.view?.epsilon??5;
        this.drawShell();this.render();
        notice(e.message,'error');
      }
    }
  }
  drawShell(){
    const r=this.report;
    this.root.innerHTML=`<div class="result-source panel"><label>Bộ kết quả <select id="result-set">${optionList([...this.reports.keys()],this.selected,k=>this.reports.get(k).label)}</select></label>
      ${r.study?`<label>Pha hiển thị <select id="result-phase">${optionList(['holdout','validation'],r.phase,k=>phases[k])}</select></label>`:''}
      ${r.jobId?`<label>Trạng thái<select id="result-state">${optionList(Object.keys(states),this.research.state,k=>states[k])}</select></label>
        <label>Ngưỡng ε<select id="result-epsilon">${optionList([1,2,5],this.research.epsilon,k=>k+' điểm')}</select></label>`:''}
      ${r.fingerprint!==this.meta.engine_hash?`<span class="caption" title="${esc(r.fingerprint)}">Engine của lần chạy ${esc(r.fingerprint.slice(0,12))} · dữ liệu lịch sử</span>`:''}
      <details class="compact-menu result-export"><summary>Xuất kết quả</summary><div class="menu-body"><button id="result-json">JSON</button><button id="result-csv">CSV tổng hợp</button>
      ${r.jobId?`<a class="button" href="/api/jobs/${esc(r.jobId)}/export">ZIP đầy đủ</a>`:'<button id="result-zip">ZIP báo cáo</button>'}
      <button id="export-report">Báo cáo HTML</button></div></details></div>
      <div id="report-tabs" class="tabs" aria-label="Góc nhìn kết quả">${[['overview','Tổng quan'],['compare','So sánh cơ chế'],['longitudinal','Dài hạn'],['maps','Phân tích tham số'],['statistics','Thống kê ghép cặp'],['tradeoffs','Đánh đổi Pareto'],['confidence','Kiểm định'],['data','Dữ liệu thô']].map(([id,title])=>`<button data-result-tab="${id}" type="button">${title}</button>`).join('')}</div>
      <p id="research-sample" class="caption" role="status"></p><div id="research-state-table"></div><div id="result-view"></div>`;
    $('result-set').onchange=e=>this.load(e.target.value);
    $('result-phase')?.addEventListener('change',e=>this.add(r.raw,r.label,null,e.target.value));
    $('result-state')?.addEventListener('change',e=>{this.research.state=e.target.value;this.loadResearch();});
    $('result-epsilon')?.addEventListener('change',e=>{this.research.epsilon=Number(e.target.value);this.loadResearch();});
    $('result-json').onclick=()=>{
      const view=this.research?.view;
      const report=view?{...r.raw,analysis:r.analysis,research_view:{...view,analysis:undefined}}:r.raw;
      download('marketmind-report.json',report);
    };
    $('result-csv').onclick=()=>{
      const metrics=Object.keys(r.analysis.summaries[0]?.metrics??{});
      const data=[['environment','policy','n',...metrics],...r.analysis.summaries.map(row=>[row.environment,row.policy,row.n,...metrics.map(k=>row.metrics[k])])];
      download('marketmind-summary.csv','\uFEFF'+data.map(row=>row.map(csvValue).join(',')).join('\r\n'),'text/csv;charset=utf-8');
    };
    $('result-zip')?.addEventListener('click',()=>download('marketmind-report.zip',zipReport(r.raw),'application/zip'));
    $('export-report').onclick=()=>this.exportHtml();
    all('[data-result-tab]',this.root).forEach(b=>b.onclick=()=>{this.state.tab=b.dataset.resultTab;this.render();});
  }
  render(){
    const tab=this.state.tab;
    const view=this.research?.view;
    $('research-sample').textContent=view?`${states[view.state]} · ${num(view.n,0)} / ${num(view.total,0)} phiên${view.total?' · '+pct(view.n/view.total):''}${view.state!=='all'?' · phân tích thăm dò theo kết cục':''}`:'';
    $('research-state-table').innerHTML=tab==='overview'&&view&&view.n?
      `<details class="panel research-state-table" ${view.state!=='all'?'open':''}><summary>Chỉ số theo trạng thái · số mẫu và tỷ trọng từng nhóm</summary>${stateSummary(view,this.report.analysis)}</details>`:'';
    all('[data-result-tab]',this.root).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.resultTab===tab)));
    const el=$('result-view');
    if(tab==='longitudinal'||tab==='statistics'){
      if(view?.n&&tab==='longitudinal')renderHorizon(el,view,this.report.analysis,this.state,()=>this.render());
      else if(view?.n&&this.report.jobId)renderBootstrap(el,this.report.jobId,view,this.report.analysis,this.state);
      else el.innerHTML=empty('Cần mở batch có dữ liệu gốc trong Lịch sử và chọn trạng thái có mẫu.');
      return;
    }
    if(!this.report.analysis.summaries.length){
      el.innerHTML=empty(view?.total?'Trạng thái này không có phiên nào trong bộ kết quả.':'Báo cáo chưa có phiên đã hoàn thành.');return;
    }
    this.renderTo(el,tab,()=>this.render());
  }
  renderTo(el,tab,refresh){
    if(tab==='overview'&&this.report.plan){this.renderBatch(el,refresh);return;}
    const view={overview:()=>this.overview(),compare:()=>this.comparison(),maps:()=>this.maps(),tradeoffs:()=>this.pareto(),confidence:()=>this.confidence(),data:()=>this.rawData()};
    el.innerHTML=view[tab]();
    all('[data-setting]',el).forEach(input=>input.onchange=()=>{
      const k=input.dataset.setting;
      if(k.startsWith('filter-'))this.state.filters[k.slice(7)]=input.value;else this.state[k]=input.value;
      if(k==='env')this.state.picks=null;
      if(k==='x'||k==='y'){if(this.state.x===this.state.y)this.state[k==='x'?'y':'x']='';this.state.filters={};}
      refresh();
    });
    all('[data-pick]',el).forEach(input=>input.onchange=()=>{this.state.picks=all('[data-pick]:checked',el).map(b=>b.value);refresh();});
    el.querySelector('[data-open-map]')?.addEventListener('click',()=>{if(el.id==='result-view'){this.state.tab='maps';this.render();}else this.renderEmbedded(el,'maps');});
    el.querySelector('[data-more]')?.addEventListener('click',()=>{this.state.limit+=24;refresh();});
    all('[data-cell]',el).forEach(b=>b.onclick=()=>this.cell(b.dataset.cell,b.dataset.policy,el));
    all('[data-point]',el).forEach(b=>{
      const choose=()=>this.point(Number(b.dataset.point),el);
      b.addEventListener('click',choose);
      b.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose();}});
    });
    all('[data-svg]',el).forEach(b=>b.onclick=()=>svgDownload(el.querySelector('#'+b.dataset.svg),'marketmind-'+b.dataset.svg+'.svg'));
    if(tab==='confidence')el.querySelector('#confidence-kind')?.addEventListener('change',e=>{this.state.confidenceKey=e.target.value;refresh();});
    wireCharts(el);
  }
  renderEmbedded(el,tab){
    this.renderTo(el,tab,()=>this.renderEmbedded(el,tab));
  }
  control(key,label,keys,namer=name){
    return `<label>${label}<select data-setting="${esc(key)}">${optionList(keys,this.state[key]??keys[0],namer)}</select></label>`;
  }
  metricKeys(){
    const keys=Object.keys(this.report.analysis.summaries[0]?.metrics??{});
    return [...new Set([...qlist.filter(k=>keys.includes(k)),...keys])];
  }
  makeBatchRows() {
    const r=this.report;
    const envs=new Map(this.sweep.envs.map(e=>[e.label,e]));
    const comparisons=new Map(r.analysis.comparisons.filter(c=>(c.comparator||'none')==='none')
      .map(c=>[batchKey(c.environment,c.policy),c]));
    const gridKeys=Object.keys(r.plan.request?.policy_grid??{}).filter(k=>k!=='policy');
    const gridConfigs=new Map();
    for(const combo of r.plan.combos??[]){
      if(/^grid_\d+$/.test(combo.policy)){gridConfigs.set(combo.policy,combo.config);}
    }
    this.batchPolicyLabels=new Map();
    return r.analysis.summaries.map((row,index)=>{
      const env=envs.get(row.environment), family=env?.base??row.environment;
      const context=[name(family),...this.sweep.keys.filter(k=>env?.config?.[k]!==undefined)
        .map(k=>k+' = '+humanValue(env.config[k]))].join(' · ');
      const cfg=gridConfigs.get(row.policy);
      const title=cfg?[name(cfg.policy),...gridKeys.filter(k=>cfg[k]!==undefined)
        .map(k=>k+' = '+humanValue(cfg[k]))].join(' · '):name(row.policy);
      this.batchPolicyLabels.set(row.policy,title);
      return {row,index,family,context,title,base:this.groups.get(row.environment)?.get('none'),
        comparison:comparisons.get(batchKey(row.environment,row.policy))};
    });
  }
  renderBatch(el,refresh) {
    const r=this.report, state=this.state.batch, complete=r.analysis.complete;
    const key=state.metric, delta=state.mode==='delta'&&complete;
    const policies=[...this.batchPolicyLabels.keys()].filter(k=>!delta||k!=='none');
    const families=[...new Set(this.batchRows.map(item=>item.family))];
    const matches=this.batchRows.filter(({row,family})=>
      (!state.family||family===state.family)&&(!state.policy||row.policy===state.policy));
    const values=matches.filter(item=>!delta||item.row.policy!=='none').map(item=>{
      const value=delta?batchDelta(complete,item,key):item.row.metrics[key];
      return {...item,value};
    });
    const [lo,hi,valid]=values.reduce(([low,high,count],{value})=>
      finite(value)?[Math.min(low,value),Math.max(high,value),count+1]:[low,high,count],[0,0,0]);
    const max=lo===hi?hi+1:hi;
    const order=state.order==='high'?-1:1;
    const sortValue=value=>state.order==='magnitude'?-Math.abs(value):order*value;
    values.sort((a,b)=>{
      if(finite(a.value)!==finite(b.value))return finite(a.value)?-1:1;
      return (finite(a.value)?sortValue(a.value)-sortValue(b.value):0)||a.index-b.index;
    });
    const points=matches.flatMap(item=>{
      const mse=batchDelta(complete,item,'path_mse'),pool=batchDelta(complete,item,'pool_given_informed');
      return finite(mse)&&finite(pool)?[{item,mse,pool}]:[];
    });
    const lower=values.filter(item=>item.value<0).length, upper=values.filter(item=>item.value>0).length;
    const counts=delta?[[lower,'Thấp hơn đối chứng'],[valid-lower-upper,'Bằng đối chứng'],[upper,'Cao hơn đối chứng']]:
      [[valid,'Tổ hợp có số liệu'],[values.length-valid,'Chưa xác định'],[values.reduce((n,item)=>n+item.row.n,0),'Phiên trong bộ lọc']];
    const finished=r.analysis.summaries.reduce((sum,row)=>sum+row.n,0);
    const turns=r.analysis.summaries.reduce((sum,row)=>sum+(row.counts?.T??0),0);
    const pageSize=10,pages=Math.max(1,Math.ceil(values.length/pageSize));
    state.page=Math.min(state.page,pages-1);
    const rows=values.slice(state.page*pageSize,(state.page+1)*pageSize);
    const select=(setting,label,keys,namer=name)=>`<label>${label}<select data-batch-setting="${setting}">${optionList(keys,state[setting],namer)}</select></label>`;
    const [status,copy]=statuses[r.analysis.status]??['',''];
    el.innerHTML=`
      <section class="panel">
        <div class="section-title batch-head"><div><h2>Kết quả theo tổ hợp</h2><p class="caption">${num(this.batchRows.length,0)} cấu hình · ${num(finished,0)} phiên · ${num(turns,0)} lượt trong nhóm · ${num(r.plan.seeds,0)} seed thiết kế</p></div>
          <button type="button" class="quiet" data-batch-map>Bản đồ tham số →</button></div>
        <div class="batch-filters">
          ${select('metric','Chỉ số',this.metricKeys(),batchMetricName)}
          ${state.canCompare?select('mode','Cách hiển thị',['delta','absolute'],k=>k==='delta'?'Chênh lệch so với đối chứng':'Giá trị gốc'):''}
          ${families.length>1?select('family','Môi trường gốc',['',...families],k=>k?name(k):'Tất cả môi trường'):''}
          ${policies.length>1?select('policy','Cơ chế',['',...policies],k=>k?this.batchPolicyLabels.get(k):'Tất cả cơ chế'):''}
          ${select('order','Sắp xếp',['magnitude','low','high'],k=>({magnitude:delta?'Thay đổi nhiều nhất':'Độ lớn cao nhất',low:'Thấp nhất trước',high:'Cao nhất trước'})[k])}
        </div>
        <div class="batch-kpis">${counts.map(([n,label])=>`<div><strong>${num(n,0)}</strong><span>${label}</span></div>`).join('')}</div>
        <p class="micro">Cơ chế đã chạy: ${esc([...this.batchPolicyLabels.values()].join(' · '))}</p>
        ${status?`<p class="micro">${esc(status)}. ${esc(copy)}</p>`:''}
      </section>
      <div class="batch-board">
        <section class="panel"><div class="section-title"><h3>${esc(batchMetricName(key))}</h3><span class="caption">${num(values.length,0)} tổ hợp${delta&&valid<values.length?' · '+num(values.length-valid,0)+' chưa xác định':''}</span></div>
          ${rows.length?`<p class="micro">${delta?'Δ = tổ hợp − đối chứng cùng môi trường. Với tỷ lệ, Δ tính bằng điểm phần trăm.':'Giá trị tổng hợp từ các phiên của từng tổ hợp.'} Chọn một hàng để xem chi tiết.</p>
            ${key==='pool_given_informed'&&valid<values.length?`<p class="micro">Pooling chưa xác định khi thiếu lượt có tin để tính tỷ lệ.</p>`:''}
            <div class="batch-scale" aria-hidden="true"><span><b>${fmt(key,lo,delta)}</b><b>${lo===hi?'':fmt(key,hi,delta)}</b></span></div>
            <div>${rows.map(item=>batchBar(item,key,delta,lo,max,state.selected)).join('')}</div>
            ${pages>1?`<div class="batch-pagination"><span class="caption">${state.page*pageSize+1}–${state.page*pageSize+rows.length} / ${num(values.length,0)}</span>
              <button type="button" data-batch-page="-1" ${state.page===0?'disabled':''}>Trước</button><button type="button" data-batch-page="1" ${state.page===pages-1?'disabled':''}>Sau</button></div>`:''}`:empty('Chưa có tổ hợp phù hợp. Chọn giá trị gốc để xem cả đối chứng.') }
        </section>
        <section class="panel"><div class="section-title"><h3>Đánh đổi MSE và pooling</h3>${points.length?`<span class="caption">${num(points.length,0)} tổ hợp</span>`:''}</div>
          ${complete?batchScatter(points):empty('Biểu đồ đánh đổi xuất hiện khi batch có đủ dữ liệu ghép cặp.')}
        </section>
      </div>
      <section class="panel batch-inspector" id="result-detail" hidden></section>`;
    all('[data-batch-setting]',el).forEach(input=>input.onchange=()=>{
      const setting=input.dataset.batchSetting;
      state[setting]=input.value;
      if(state.mode==='delta'&&state.policy==='none')state.policy='';
      state.page=0;state.selected=null;refresh();
      el.querySelector('[data-batch-setting="'+setting+'"]')?.focus({preventScroll:true});
    });
    all('[data-batch-page]',el).forEach(button=>button.onclick=()=>{
      state.page+=Number(button.dataset.batchPage);state.selected=null;refresh();
      el.querySelector('[data-batch-page="'+button.dataset.batchPage+'"]:enabled,.batch-pagination button:enabled')?.focus({preventScroll:true});
    });
    const selectCase=(item,scroll)=>{
      state.selected=item.index;
      all('[data-batch-case]',el).forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.batchCase)===item.index)));
      const detail=el.querySelector('#result-detail');
      this.cell(item.row.environment,item.row.policy,el,{metric:key,caseItem:item,comparator:'none'});
      detail.hidden=false;
      if(scroll){detail.scrollIntoView({block:'nearest'});detail.focus({preventScroll:true});}
    };
    el.querySelector('#result-detail').tabIndex=-1;
    for(const button of all('[data-batch-case]',el)){
      const item=this.batchRows[Number(button.dataset.batchCase)];
      button.onclick=()=>selectCase(item,true);
    }
    const selected=rows.find(item=>item.index===state.selected);
    if(selected)selectCase(selected,false);
    el.querySelector('[data-batch-map]').onclick=()=>{
      Object.assign(this.state,{tab:'maps',metric:key,mapMode:delta?'delta':'absolute',base:'none'});
      if(state.policy)this.state.pol=state.policy;
      if(state.family)this.state.facet=state.family;
      this.render();
    };
  }
  overview(){
    const r=this.report,rows=r.analysis.summaries;
    const [status,copy]=statuses[r.analysis.status]??['Trạng thái nghiên cứu',r.analysis.status??''];
    const en=this.state.env,group=this.groups.get(en);
    const base=group?.get('none'),options=[...group?.values()??[]];
    const candidate=options.find(x=>x.policy===r.analysis.winner&&x.policy!=='none')??options.find(x=>x.policy!=='none');
    const pooling=candidate?.metrics.pool_given_informed,control=base?.metrics.pool_given_informed;
    const delta=finite(pooling)&&finite(control)?pooling-control:null;
    const heading=delta==null?'Chưa đủ dữ liệu để so sánh tỷ lệ cùng giao dịch'
      :delta===0?'Tỷ lệ cùng giao dịch giữ nguyên trên mẫu'
      :'Tỷ lệ cùng giao dịch '+(delta<0?'giảm ':'tăng ')+num(100*Math.abs(delta),2)+' điểm phần trăm trên mẫu';
    const total=r.finished??rows.reduce((sum,x)=>sum+x.n,0);
    const keys=[
      ['pool_given_informed','Cùng giao dịch'],
      ['path_mse','Sai số dự báo (MSE)'],
      ['liquidity_fulfillment','Đáp ứng thanh khoản']
    ];
    const chartKey=finite(pooling)&&finite(control)?'pool_given_informed':'path_mse';
    const visual=[base,candidate].filter(Boolean);
    const scale=Math.max(0,...visual.map(row=>row.metrics[chartKey]).filter(finite))||1;
    const phase=phases[r.phase]??r.phase;
    return `<section class="panel result-summary"><div class="section-title"><div><p class="caption">${esc(phase)} · ${num(total,0)} phiên${r.planned?' / '+num(r.planned,0):''}</p><h2>${heading}</h2></div>
      ${this.control('env','Môi trường',[...this.groups.keys()])}</div>
      <div class="study-status"><span class="tag gray">${esc(status)}</span><span>${esc(copy)}</span></div>
      <div class="finding-grid summary-kpis">${keys.map(([key,label])=>`<div><small>${label}</small><strong>${fmt(key,candidate?.metrics[key])}</strong><span>Đối chứng ${fmt(key,base?.metrics[key])}</span></div>`).join('')}</div>
      <div class="summary-chart"><div class="section-title"><h3>${chartKey==='pool_given_informed'?'Tỷ lệ cùng giao dịch':esc(name(chartKey))}</h3><span class="caption">0 – ${fmt(chartKey,scale)}</span></div>
      ${visual.map((row,i)=>{const value=row.metrics[chartKey];return `<div class="bar-row"><span>${esc(name(row.policy))}</span><div class="bar-track" role="img" aria-label="${fmt(chartKey,value)}">${finite(value)?`<i class="${i===0&&base?'control':''}" style="width:${100*value/scale}%"></i>`:''}</div><strong>${fmt(chartKey,value)}</strong></div>`;}).join('')}
      ${chartKey==='pool_given_informed'&&candidate?`<p class="caption">${num(candidate.counts?.pool,0)} / ${num(candidate.counts?.informed,0)} lượt có tin trong cơ chế được xem.</p>`:''}</div>
      <button type="button" class="quiet" data-open-map>Mở bản đồ tham số →</button></section>`;
  }

  comparison(){
    const group=this.groups.get(this.state.env), entries=[...group?.values()??[]], keys=this.metricKeys();
    const base=group?.get(this.state.base), picks=this.state.picks, selected=picks==null?entries:entries.filter(row=>picks.includes(row.policy)||row.policy===this.state.base);
    const k=this.state.metric, values=selected.map(row=>row.metrics[k]).filter(finite);
    const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;
    const x=value=>100*(value-lo)/span;
    const baselineValue=base?.metrics[k];
    const bars=selected.map(row=>{
      const v=row.metrics[k], left=finite(v)?Math.min(x(0),x(v)):0, width=finite(v)?Math.abs(x(v)-x(0)):0, diff=finite(v)&&finite(baselineValue)?v-baselineValue:null;
      return `<div class="bar-row"><div><strong>${esc(name(row.policy))}</strong><small>n = ${row.n}</small></div><div class="bar-track" aria-label="${esc(fmt(k,v))}"><i class="${row.policy===this.state.base?'control':''}" style="left:${left}%;width:${width}%"></i>${finite(baselineValue)?`<b class="base-line" style="left:${x(baselineValue)}%"></b>`:''}</div><div><strong>${fmt(k,v)}</strong><small>${diff==null?'Δ chưa xác định':fmt(k,diff,true)}</small></div></div>`;
    }).join('');
    const info=['I_E_A','I_direction_weighted','I_V_A','private_value_info_loss'];
    return `<section class="panel"><div class="section-title"><div><h2>Đối chiếu cơ chế</h2></div></div><div class="filterline">${this.control('env','Môi trường',[...this.groups.keys()])}${this.control('metric','Chỉ số',keys)}${this.control('base','Đối chứng hiển thị',entries.map(x=>x.policy))}</div>
    <details><summary>Chọn cơ chế trên biểu đồ</summary><div class="choice-set">${entries.map(row=>`<label><input type="checkbox" data-pick value="${esc(row.policy)}" ${picks==null||picks.includes(row.policy)||row.policy===this.state.base?'checked':''} ${row.policy===this.state.base?'disabled':''}>${esc(name(row.policy))}</label>`).join('')}</div></details>
    <div class="bar-list">${bars||empty('Chưa có dữ liệu trong bộ lọc.')}</div><p class="micro">Vạch dọc là mức đối chứng. Δ hiển thị chênh lệch tuyệt đối. Với tỷ lệ, đơn vị là điểm phần trăm.</p></section>
    <section class="panel"><div class="section-title"><div><h2>Thông tin nào được truyền qua giao dịch?</h2></div></div><div class="information-grid">${info.map(key=>{
      const max=Math.max(0,...selected.map(r=>r.metrics[key]).filter(finite))||1;
      return `<div><h3>${esc(name(key))}</h3>${selected.map(r=>{
        const v=r.metrics[key];
        return `<p><span>${esc(name(r.policy))}</span><strong>${fmt(key,v)}</strong></p>${finite(v)?`<div class="info-bar" aria-hidden="true"><i style="width:${Math.min(100,Math.max(0,100*v/max))}%"></i></div>`:''}`;
      }).join('')}</div>`;
    }).join('')}</div>
    <p class="micro">Mỗi ô dùng thang bit riêng, từ 0 đến giá trị lớn nhất của chỉ số đang đọc. “Chiều biến cố” đã được gia quyền bởi xác suất có biến cố. Mất tin riêng có điều kiện trên nhóm có tin và chất lượng. Sai số dự báo có thể giảm trong khi khả năng học từ tín hiệu riêng suy giảm.</p></section>`;
  }
  maps(){
    const {keys,envs}=this.sweep, state=this.state, entries=this.report.analysis.summaries;
    const policies=[...new Set(entries.map(r=>r.policy))];
    if(!policies.includes(state.pol))state.pol=policies.find(k=>k!=='none')??policies[0];
    const mode=state.mapMode;
    const modeLabel=k=>({absolute:'Giá trị gốc',delta:'Δ so với đối chứng',success:'Trạng thái theo điều kiện'})[k];
    let content,filters='',line='';
    const cell=(en,pol)=>this.groups.get(en)?.get(pol);
    const display=(en,pol)=>{
      const entry=cell(en,pol), ref=cell(en,state.base), values=entry?.metrics??{};
      if(mode==='success')return compareState(this.report,en,pol);
      const value=mode==='absolute'?values[state.metric]:finite(values[state.metric])&&finite(ref?.metrics[state.metric])?values[state.metric]-ref.metrics[state.metric]:null;
      return [fmt(state.metric,value,mode==='delta'),value];
    };
    let triples=[];
    if(keys.length){
      const facet=[...new Set(envs.map(x=>x.base))];
      const dim=[...keys,''];
      const axes=this.control('x','Trục X',keys,pName)+this.control('y','Trục Y',dim,k=>k?pName(k):'Một chiều');
      const candidates=envs.filter(e=>e.base===state.facet);
      const other=keys.filter(k=>k!==state.x&&k!==state.y);
      for(const key of other){
        const opts=[...new Set(candidates.map(e=>keyToText(e.config[key])))];
        if(!opts.includes(state.filters[key]))state.filters[key]=opts[0];
        filters+=`<label>${esc(pName(key))}<select data-setting="filter-${esc(key)}">${optionList(opts,state.filters[key],x=>x)}</select></label>`;
      }
      const selected=candidates.filter(e=>other.every(k=>keyToText(e.config[k])===state.filters[k]));
      const axisVals=key=>key?[...new Map(selected.map(e=>[keyToText(e.config[key]),e.config[key]])).values()].sort((a,b)=>comma(a)-comma(b)):[null];
      const xvals=axisVals(state.x),yvals=axisVals(state.y);
      const byCoord=new Map(selected.map(e=>[JSON.stringify([keyToText(e.config[state.x]),state.y?keyToText(e.config[state.y]):'null']),e.label]));
      triples=yvals.map(y=>[state.y?humanValue(y):'Môi trường đã chọn',xvals.map(x=>[byCoord.get(JSON.stringify([keyToText(x),keyToText(y)])),state.pol])]);
      content={x:xvals.map(humanValue), y:triples};
      if(!state.y&&mode!=='success'){
        const points=xvals.map((x,i)=>[Array.isArray(x)&&x.length===1?comma(x[0]):comma(x),display(...triples[0][1][i])[1]]);
        line=chart(name(state.metric),[{key:state.pol,label:name(state.pol),points}],pName(state.x),name(state.metric));
      }
      filters=axes+this.control('facet','Môi trường gốc',facet)+this.control('pol','Cơ chế',policies)+filters;
    }else{
      triples=[...this.groups.keys()].map(en=>[name(en),policies.map(pol=>[en,pol])]);content={x:policies.map(name),y:triples};
    }
    const numeric=triples.flatMap(([,cells])=>cells.map(([en,pol])=>display(en,pol)[1])).filter(finite);
    const lo=Math.min(...numeric),hi=Math.max(...numeric),span=hi-lo||1,maxAbs=Math.max(Math.abs(lo),Math.abs(hi))||1;
    const cells=content.y.map(([label,row])=>`<tr><th scope="row">${esc(label)}</th>${row.map(([en,pol])=>{
      const [value,style]=display(en,pol), available=cell(en,pol);
      let color='gray',weight=0;
      if(available&&mode==='success')color=style;
      if(available&&finite(style)){color=mode==='delta'&&style>0?'rose':'heat';weight=mode==='delta'?Math.abs(style)/maxAbs:(style-lo)/span;}
      const label=available?(mode!=='success'&&!finite(style)?'Chưa xác định':value):'Chưa có dữ liệu';
      return `<td><button type="button" class="heat-cell ${color} ${mode==='success'?'status':!finite(style)?'undefined':''}" style="--heat:${14+weight*63}%" ${available?`data-cell="${esc(en)}" data-policy="${esc(pol)}"`:'disabled'} title="${esc((en??'Chưa chạy')+' · '+pol+' · '+label)}">${esc(label)}</button></td>`;
    }).join('')}</tr>`).join('');
    return `<section class="panel"><div class="section-title"><div><h2>${mode==='success'?'Điều kiện đạt và vi phạm':'Kết quả theo không gian tham số'}</h2></div></div>
    <div class="filterline">${this.control('mapMode','Màu thể hiện',['absolute','delta','success'],modeLabel)}${mode!=='success'?this.control('metric','Chỉ số',this.metricKeys()):''}${mode==='delta'?this.control('base','Đối chứng',policies):''}${filters}</div>
    ${line}<div class="table-wrap heat-wrap"><table style="min-width:${Math.max(200,100+content.x.length*88)}px"><thead><tr><th>${esc(keys.length?(state.y?pName(state.y)+' / ':'')+pName(state.x):'Môi trường / Cơ chế')}</th>${content.x.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${cells}</tbody></table></div>
    <p class="micro">${mode==='success'?'Phân loại theo cận của giao thức và ràng buộc Engine. “Giảm trên mẫu” và “đạt cận trong holdout” có ý nghĩa khác nhau.':mode==='delta'?'Màu lam thể hiện dấu âm. Màu đỏ thể hiện dấu dương. Đọc kết quả theo hướng tốt/xấu của chỉ số.':'Màu đậm hơn thể hiện giá trị lớn hơn trong lưới đang chọn.'} Ô “chưa có dữ liệu” khác với giá trị 0. Chọn ô để xem cấu hình và bất định.</p><div id="result-detail"></div></section>`;
  }
  cell(env,policy,root,options={}){
    const r=this.report,row=this.groups.get(env)?.get(policy);if(!row)return;
    const cfg=r.plan?.combos?.find(c=>c.environment===env&&c.policy===policy)?.config;
    const comparator=options.comparator??(this.state.mapMode==='delta'?this.state.base:'none');
    const c=paired(r,env,policy,comparator), k=options.metric??this.state.metric,m=c?.metrics?.[k];
    const item=options.caseItem;
    const [status,color]=compareState(r,env,policy);
    const detail=root.querySelector('#result-detail');
    const summary=item?`<p>${num(row.n,0)} seed · ${esc(batchMetricName(k))} <b>${fmt(k,row.metrics[k])}</b>
      ${item.base&&policy!=='none'?` · Đối chứng <b>${fmt(k,item.base.metrics[k])}</b> · Δ <b>${fmt(k,batchDelta(r.analysis.complete,item,k),true)}</b>`:''}</p>
      ${m?`<p class="micro">Cận ghép cặp Engine: ${fmt(k,m.lower,true)} đến ${fmt(k,m.upper,true)}</p>`:''}`:
      `<p>${row.n} seed • ${esc(name(k))} <b>${fmt(k,row.metrics[k])}</b> • Δ ${fmt(k,m?.delta,true)} • Cận dưới ${fmt(k,m?.lower,true)} • Cận trên ${fmt(k,m?.upper,true)}</p>`;
    detail.innerHTML=`<div class="cell-detail"><div class="section-title"><div><p class="eyebrow">${esc(item?.context??env)}</p><h3>${esc(item?.title??name(policy))}</h3></div><span class="tag ${color}">${esc(status)}</span></div>
      ${summary}
      ${table(['Chỉ số','Kết quả'],qlist.map(key=>[name(key),fmt(key,row.metrics[key])]))}
      ${c?.guards?.length?`<details><summary>Ràng buộc ghép cặp</summary>${table(['Ràng buộc','Suy giảm','Ngưỡng','Trạng thái'],c.guards.map(g=>[name(g.metric),fmt(g.metric,g.deterioration,true),fmt(g.metric,g.margin,true),g.pass_bound?'Đạt cận':g.pass_mean?'Chỉ đạt trên mẫu':'Vi phạm trên mẫu']))}</details>`:''}
      ${cfg?`<details><summary>Cấu hình Engine</summary><pre>${esc(JSON.stringify(cfg,null,2))}</pre></details><button type="button" id="rerun-cell">Mở phiên theo seed đầu tiên ↗</button>`:''}</div>`;
    if(cfg)detail.querySelector('#rerun-cell').onclick=()=>this.rerun(cfg,r.plan.seed);
  }
  pareto(){
    const r=this.report, rank=r.analysis.ranking||[];
    const axes=['worst_pool_delta','worst_mse_delta','worst_cost_per_turn'];
    const a=this.state.px,b=this.state.py, data=rank.filter(row=>finite(row[a])&&finite(row[b]));
    if(!data.length)return empty('Pareto chỉ xuất hiện khi Engine hoàn thành phân tích các cấu hình đầy đủ.');
    const W=720,H=310,L=73,R=30,T=22,B=58;
    const range=k=>{const vs=data.map(row=>row[k]),min=Math.min(0,...vs),max=Math.max(0,...vs),pad=(max-min||.01)*.08;return [min-pad,max+pad];};
    const [l,h]=range(a),[low,high]=range(b);
    const x=v=>L+(v-l)/(h-l)*(W-L-R),y=v=>T+(high-v)/(high-low)*(H-T-B);
    const axis=Array.from({length:5},(_,i)=>{
      const vx=l+(h-l)*i/4,vy=low+(high-low)*i/4;
      return `<line x1="${L}" x2="${W-R}" y1="${y(vy)}" y2="${y(vy)}"/><text x="${L-8}" y="${y(vy)+4}" text-anchor="end">${fmt(b,vy,b!=='worst_cost_per_turn')}</text><text x="${x(vx)}" y="${H-B+22}" text-anchor="middle">${fmt(a,vx,a!=='worst_cost_per_turn')}</text>`;
    }).join('');
    this.points=data;
    const pts=data.map((r,i)=>`<g class="pareto-point ${r.pareto?'frontier':''} ${r.feasible?'':'infeasible'} ${r.policy==='none'?'baseline':''}" tabindex="0" role="button" data-point="${i}" aria-label="${esc(name(r.policy))}"><title>${esc(name(r.policy))} · ${fmt(a,r[a])} · ${fmt(b,r[b])}</title><circle cx="${x(r[a])}" cy="${y(r[b])}" r="${r.pareto?8:6}"/></g>`).join('');
    return `<section class="panel"><div class="section-title"><div><p class="eyebrow">Pareto hữu hạn ${r.study?'· Training':''}</p><h2>Các đánh đổi giữa mục tiêu</h2></div><button data-svg="pareto-svg" type="button">Xuất SVG</button></div>
    <div class="filterline">${this.control('px','Trục X',axes)}${this.control('py','Trục Y',axes)}</div>
    <div class="result-svg" id="pareto-svg"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Biểu đồ phân tán Pareto">
    <g class="chart-axis">${axis}<line x1="${x(0)}" x2="${x(0)}" y1="${T}" y2="${H-B}"/><text x="${W/2}" y="${H-10}" text-anchor="middle">${esc(name(a))}</text></g>${pts}</svg></div>
    <p class="micro">Trục dọc: ${esc(name(b))}. Chấm xanh là phương án không bị trội theo ba mục tiêu Engine. Vòng đỏ là vi phạm ràng buộc trên mẫu. Hình chiếu hai chiều có thể chồng điểm. Đối chứng nằm tại gốc.</p><div class="point-list">${data.map((r,i)=>`<button data-point="${i}" type="button">${esc(name(r.policy))}</button>`).join('')}</div><div id="point-detail"></div></section>`;
  }
  point(index,root){
    const r=this.points[index];
    root.querySelector('#point-detail').innerHTML=`<div class="cell-detail"><h3>${esc(name(r.policy))}</h3><div class="data-strip"><span>Δ pooling <b>${fmt('worst_pool_delta',r.worst_pool_delta,true)}</b></span><span>Δ MSE <b>${fmt('worst_mse_delta',r.worst_mse_delta,true)}</b></span><span>Chi phí/lượt <b>${num(r.worst_cost_per_turn,5)}</b></span><span>${r.feasible?'Đạt ràng buộc trên mẫu':'Vi phạm trên mẫu'}</span></div>
    <p class="micro">${esc(r.violations?.join(' · ')||'Không có vi phạm được ghi trong hàng này.')}</p>
    ${this.report.plan?'<details><summary>Cấu hình đã chạy</summary>'+table(['Môi trường','Cấu hình'],this.report.plan.combos.filter(c=>c.policy===r.policy).slice(0,50).map(c=>[c.environment,JSON.stringify(c.config)]))+'</details>':''}</div>`;
  }
  confidence(){
    const r=this.report, comparisons=r.analysis.comparisons||[];
    if(!comparisons.length)return empty('Chưa có so sánh ghép cặp và khoảng bất định cho pha đang mở.');
    const available=Object.keys(comparisons[0].metrics),key=this.state.confidenceKey&&available.includes(this.state.confidenceKey)?this.state.confidenceKey:'pool_given_informed';
    const metrics=comparisons.filter(c=>c.metrics[key]).slice(0,this.state.limit);
    const vals=metrics.flatMap(c=>{const m=c.metrics[key];return [m.delta,m.lower,m.upper];}).filter(finite);
    const lo=Math.min(0,...vals),hi=Math.max(0,...vals),span=hi-lo||1;
    const W=820,L=235,R=46,T=20,H=46+metrics.length*28;
    const x=v=>L+((v-lo)/span)*(W-L-R);
    const rr=metrics.map((c,i)=>{
      const m=c.metrics[key],y=T+i*28,title=name(c.policy)+' · '+c.environment;
      return `<g><title>${esc(title)} · n ${num(m.n,0)} · ${fmt(key,m.delta,true)} [${fmt(key,m.lower,true)}, ${fmt(key,m.upper,true)}]</title><text x="${L-8}" y="${y+4}" text-anchor="end">${esc(title.length>38?title.slice(0,35)+'…':title)}</text>
        ${finite(m.lower)&&finite(m.upper)?`<line class="confidence-line" x1="${x(m.lower)}" x2="${x(m.upper)}" y1="${y}" y2="${y}"/>`:''}
        ${finite(m.delta)?`<circle cx="${x(m.delta)}" cy="${y}" r="4" class="confidence-dot"/>`:`<text x="${W-R}" y="${y+4}" text-anchor="end">NA</text>`}</g>`;
    }).join('');
    const guards=metrics.flatMap(c=>(c.guards||[]).map(g=>[c.environment,name(c.policy),name(g.metric),fmt(g.metric,g.margin,true),fmt(g.metric,g.deterioration,true),fmt(g.metric,g.upper_deterioration,true),g.pass_bound?'Đạt cận':g.pass_mean?'Chỉ đạt trên mẫu':'Vi phạm trên mẫu']));
    return `<section class="panel"><div class="section-title"><div><p class="eyebrow">Cận một phía của Engine</p><h2>Đi từ ước lượng đến kiểm chứng</h2></div><button type="button" data-svg="confidence-svg">Xuất SVG</button></div>
      <div class="filterline"><label>Chỉ số <select id="confidence-kind">${optionList(available,key)}</select></label><span class="tag gray">${esc(statuses[r.analysis.status]?.[0]??r.analysis.status)}</span></div>
      <div class="result-svg" id="confidence-svg"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ước lượng chênh lệch và cận bất định"><line class="chart-cursor" x1="${x(0)}" x2="${x(0)}" y1="6" y2="${H-24}"/><g class="forest">${rr}</g><text x="${x(0)}" y="${H-6}" text-anchor="middle">0</text></svg></div>
      <p class="micro">Chấm là chênh lệch theo seed ghép cặp. Đoạn ngang nối hai cận một phía do Engine tính. Nếu chỉ có chấm, cận chưa xác định. Số 0 nằm trong cận pooling nghĩa là chưa xác nhận mức giảm bằng tiêu chí đó.</p>
      ${comparisons.length>metrics.length?'<button type="button" data-more>Xem thêm so sánh</button>':''}
      <details><summary>Ràng buộc và phương pháp thống kê</summary>${table(['Môi trường','Cơ chế','Ràng buộc','Ngưỡng','Suy giảm','Cận trên suy giảm','Trạng thái'],guards)}
      <p>${esc(r.study?.confirmation?.method??r.analysis.warning??'')}</p></details></section>`;
  }
  rawData(){
    const r=this.report, rows=r.analysis.summaries, prior=this.state.previous;
    const comparable=[...this.reports.entries()].filter(([key,v])=>key!==this.selected&&v.model===r.model&&v.fingerprint===r.fingerprint&&v.phase===r.phase&&v.plan&&r.plan&&v.analysis.complete&&r.analysis.complete);
    let differences='';
    if(prior&&this.reports.has(prior)){
      const other=this.reports.get(prior), p1=new Map(r.plan.combos.map(c=>[JSON.stringify([c.environment,c.policy]),c.config_id])),p2=new Map(other.plan.combos.map(c=>[JSON.stringify([c.environment,c.policy]),c.config_id])), remote=reportGroups(other.analysis);
      const matches=rows.flatMap(row=>{
        const key=JSON.stringify([row.environment,row.policy]), q=remote.get(row.environment)?.get(row.policy), k=this.state.metric;
        if(!q||!p1.get(key)||p1.get(key)!==p2.get(key))return [];
        const left=q.metrics[k],right=row.metrics[k];
        return [[row.environment,row.policy,q.n,row.n,fmt(k,left),fmt(k,right),finite(left)&&finite(right)?fmt(k,right-left,true):'—']];
      });
      differences=matches.length?table(['Môi trường','Cơ chế','n trước','n hiện tại','Trước','Hiện tại','Δ'],matches.slice(0,this.state.limit)):empty('Không có cấu hình trùng mã trong hai batch.');
    }
    return `<section class="panel"><h2>Dữ liệu tổng hợp</h2><p class="micro">Tải ZIP gốc từ lịch sử để nhận rows.csv theo seed và checkpoint báo cáo. ZIP tạo từ tệp nhập chỉ chứa báo cáo đã mở.</p>
      ${table(['Môi trường','Cơ chế','Seed','Pooling','Mất tin riêng','MSE','Thanh khoản','Chi phí'],rows.slice(0,this.state.limit).map(r=>[r.environment,name(r.policy),r.n,fmt('pool_given_informed',r.metrics.pool_given_informed),num(r.metrics.private_value_info_loss,6),num(r.metrics.path_mse,6),pct(r.metrics.liquidity_fulfillment),num(r.metrics.cost,6)]))}
      ${rows.length>this.state.limit?'<button type="button" data-more>Xem thêm dòng</button>':''}
      <details><summary>${r.study?'Giao thức đã khóa':'Manifest'}</summary><pre>${esc(JSON.stringify(r.study?.lock??{...r.plan,combos:r.plan?.combos?.slice(0,24)},null,2))}</pre></details></section>
      <section class="panel"><h2>So sánh giữa các batch</h2><p class="micro">Đối chiếu chính xác mã cấu hình, định nghĩa Engine và pha nghiên cứu. Đây là chênh lệch mô tả giữa batch. Kiểm định ghép cặp do Engine tính bên trong mỗi batch.</p>
      ${comparable.length?'<div class="filterline">'+this.control('previous','Bộ kết quả trước',['',...comparable.map(([k])=>k)],k=>k?this.reports.get(k).label:'Chọn bộ kết quả')+this.control('metric','Chỉ số',this.metricKeys())+'</div>':'<p class="micro">Mở thêm một batch hoàn chỉnh, tương thích với pha và mã Engine hiện tại.</p>'}${differences}</section>`;
  }
  exportHtml(){
    const snapshot=document.createElement('div');
    snapshot.innerHTML=this.overview()+this.pareto()+this.confidence();
    snapshot.querySelectorAll('button,select').forEach(el=>el.remove());
    const style='body{font-family:system-ui;max-width:1000px;margin:40px auto;padding:0 24px;color:#0f172a;background:#f6f8fa}section{padding:28px;background:white;margin:20px 0;border:1px solid #e2e8f0}.finding-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px}.finding-grid div{padding:12px;background:#eef4ff}small,strong,span{margin-right:8px}.finding-grid strong{display:block;padding:8px 0}svg{width:100%;max-height:650px}svg text{font:12px system-ui;fill:#526177}svg line{stroke:#a4b4c7}svg circle{fill:#2563eb}.infeasible circle{stroke:#a94652;stroke-width:2}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #e2e8f0;padding:8px;text-align:left}';
    download('marketmind-bao-cao.html','<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>MarketMind · Báo cáo trực quan</title><style>'+style+'</style><body><h1>MarketMind · Báo cáo trực quan</h1><p>'+esc(this.report.label)+' · '+esc(this.report.model)+'</p>'+snapshot.innerHTML+'</body></html>','text/html;charset=utf-8');
  }
}

const packText = new TextEncoder();
function crc32(bytes){
  let crc=-1;
  for(const byte of bytes){
    crc^=byte;
    for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return (crc^-1)>>>0;
}
export function zipReport(raw){
  const name=packText.encode(raw.analysis?'report.json':'study.json'),data=packText.encode(JSON.stringify(raw));
  const header=new Uint8Array(30+name.length), mid=new Uint8Array(46+name.length), end=new Uint8Array(22);
  const h=new DataView(header.buffer),m=new DataView(mid.buffer),e=new DataView(end.buffer),checksum=crc32(data);
  h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint32(14,checksum,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);header.set(name,30);
  m.setUint32(0,0x02014b50,true);m.setUint16(4,20,true);m.setUint16(6,20,true);m.setUint32(16,checksum,true);m.setUint32(20,data.length,true);m.setUint32(24,data.length,true);m.setUint16(28,name.length,true);mid.set(name,46);
  e.setUint32(0,0x06054b50,true);e.setUint16(8,1,true);e.setUint16(10,1,true);e.setUint32(12,mid.length,true);e.setUint32(16,header.length+data.length,true);
  return new Blob([header,data,mid,end],{type:'application/zip'});
}
export async function unzipReport(file){
  const sizeLimit=100_000_000;
  if(file.size>sizeLimit)throw Error('ZIP vượt giới hạn đọc 100 MB.');
  const tailStart=Math.max(0,file.size-65557), tail=await file.slice(tailStart).arrayBuffer(), e=new DataView(tail);
  let off=e.byteLength-22;
  while(off>=0&&(e.getUint32(off,true)!==0x06054b50||off+22+e.getUint16(off+20,true)!==e.byteLength))off--;
  if(off<0)throw Error('Không đọc được thư mục ZIP.');
  const entries=e.getUint16(off+10,true), length=e.getUint32(off+12,true), start=e.getUint32(off+16,true);
  if(e.getUint16(off+4,true)||length>5_000_000||start+length>file.size||entries>5000)throw Error('Định dạng ZIP vượt phạm vi nhập.');
  const header=await file.slice(start,start+length).arrayBuffer(), d=new DataView(header), decoder=new TextDecoder();
  let position=0;
  for(let i=0;i<entries;i++){
    if(position+46>d.byteLength||d.getUint32(position,true)!==0x02014b50)throw Error('Thư mục ZIP không hợp lệ.');
    const method=d.getUint16(position+10,true),flags=d.getUint16(position+8,true),crc=d.getUint32(position+16,true),size=d.getUint32(position+20,true),rawSize=d.getUint32(position+24,true),n=d.getUint16(position+28,true),extra=d.getUint16(position+30,true),comment=d.getUint16(position+32,true),local=d.getUint32(position+42,true);
    const base=position+46;
    if(base+n+extra+comment>d.byteLength)throw Error('Tên mục ZIP không hợp lệ.');
    const filename=decoder.decode(new Uint8Array(header,base,n)).split('/').at(-1);
    position=base+n+extra+comment;
    if(filename!=='report.json'&&filename!=='study.json')continue;
    if(flags&1||![0,8].includes(method)||rawSize>sizeLimit||size>sizeLimit||local+30>file.size)throw Error('Không hỗ trợ mã hóa, ZIP64 hoặc báo cáo ZIP quá lớn.');
    const h=new DataView(await file.slice(local,local+30).arrayBuffer());
    if(h.getUint32(0,true)!==0x04034b50)throw Error('Mục ZIP không hợp lệ.');
    const addr=local+30+h.getUint16(26,true)+h.getUint16(28,true);
    if(addr+size>file.size)throw Error('Mục ZIP bị cắt.');
    const blob=file.slice(addr,addr+size);
    let raw;
    if(method===0)raw=new Uint8Array(await blob.arrayBuffer());
    else{
      const reader=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), chunks=[];
      let bytes=0;
      while(true){
        const {done,value}=await reader.read();if(done)break;
        bytes+=value.byteLength;
        if(bytes>rawSize||bytes>sizeLimit){await reader.cancel();throw Error('Dữ liệu ZIP vượt kích thước khai báo.');}
        chunks.push(value);
      }
      raw=new Uint8Array(await new Blob(chunks).arrayBuffer());
    }
    if(raw.byteLength!==rawSize||crc32(raw)!==crc)throw Error('Kiểm tra tính toàn vẹn ZIP thất bại.');
    return JSON.parse(decoder.decode(raw));
  }
  throw Error('ZIP cần chứa report.json hoặc study.json của MarketMind.');
}

