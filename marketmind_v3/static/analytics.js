import {$, all, api, empty, esc, fmt, fullscreen, name, notice, num, optionList, pct, signed, svgDownload, table} from './ui.js';

export const states={all:'Tất cả',event:'Có biến cố',bad:'Biến cố xấu · V=80',none:'Không biến cố · V=100',good:'Biến cố tốt · V=120'};
const colors=['#4755bd','#00897b','#bb6946','#8053a5','#337db1','#9d732f','#bb486f','#64748b','#15805b'];
const families=['none','fixed_event','fixed_sign','pool_event','adaptive','pool_voi','random_event','random_sign','pool_adaptive_voi'];
const color=key=>{
  const index=families.indexOf(key);
  return colors[index>=0?index:[...String(key)].reduce((n,c)=>n+c.charCodeAt(0),0)%colors.length];
};
const finite=Number.isFinite;
const na=value=>value==null?'N/A':num(value,4);

export function chart(title,series,xLabel,yLabel,{bars=false, zero=false}={}){
  const good=series.map(s=>({...s,points:s.points.filter(([x,y])=>finite(x)&&finite(y))})).filter(s=>s.points.length);
  if(!good.length)return empty('Chưa có dữ liệu cho biểu đồ này.');
  const xs=good.flatMap(s=>s.points.map(p=>p[0])),ys=good.flatMap(s=>s.points.flatMap(p=>p.slice(1,p.length>=4?4:2).filter(finite)));
  const barX=[...new Set(xs)].sort((a,b)=>a-b),loX=Math.min(...xs),hiX=Math.max(...xs);
  const minY=Math.min(...ys, ...(bars||zero?[0]:[])),maxY=Math.max(...ys,...(bars||zero?[0]:[]));
  const span=maxY-minY||Math.max(Math.abs(minY)*.02,1);
  const low=bars?Math.min(0,minY):minY-span*.08,high=maxY+span*.08;
  const left=73,w=655,top=18,h=213;
  const x=v=>bars?left+(barX.indexOf(v)+.5)*w/barX.length:left+(hiX===loX?.5:(v-loX)/(hiX-loX))*w;
  const y=v=>top+h-(v-low)/(high-low)*h;
  const yTicks=Array.from({length:5},(_,i)=>low+(high-low)*i/4);
  const xTicks=bars?barX.filter((_,i)=>i%Math.ceil(barX.length/10)===0):
    [...new Set(Array.from({length:6},(_,i)=>loX+(hiX-loX)*i/5))];
  const barWidth=Math.min(36,w/Math.max(1,barX.length)/good.length*.8);
  const draw=good.map((s,i)=>{
    const hue=s.hue||color(s.key);
    if(s.points.some(p=>p.length>=4)){
      return s.points.map(([t,v,lo,hi,label])=>`<g stroke="${hue}" fill="${hue}"><title>${esc(label||s.label)}</title>
        ${finite(lo)&&finite(hi)?`<path d="M${x(t)} ${y(lo)}V${y(hi)}" stroke-width="2"/>`:''}
        <circle cx="${x(t)}" cy="${y(v)}" r="4"/></g>`).join('');
    }
    if(bars)return s.points.map(([t,v,label])=>`<rect x="${x(t)+(i-good.length/2)*barWidth}" y="${Math.min(y(v),y(0))}" width="${Math.max(1,barWidth-1)}" height="${Math.abs(y(v)-y(0))}" fill="${hue}"><title>${esc(label||`${s.label} · ${num(t,3)} · ${num(v,5)}`)}</title></rect>`).join('');
    const path=s.points.map(([t,v],j)=>`${j?'L':'M'}${x(t)} ${y(v)}`).join('');
    return `<path d="${path}" fill="none" stroke="${hue}" stroke-width="2.2" ${s.dashed?'stroke-dasharray="5 4"':''}/>
      ${s.points.length<=100?s.points.map(([t,v,label])=>`<circle cx="${x(t)}" cy="${y(v)}" r="3" fill="${hue}"><title>${esc(label||`${s.label} · ${num(t,3)} · ${num(v,5)}`)}</title></circle>`).join(''):''}`;
  }).join('');
  const legend=good.map((s,i)=>{
    const start=left+(i%2)*315, y=287+Math.floor(i/2)*16;
    return `<g><title>${esc(s.label)}</title><rect x="${start}" y="${y-8}" width="8" height="8" fill="${s.hue||color(s.key)}"/>
      <text x="${start+13}" y="${y}" font-size="10" fill="#39465c">${esc(s.label.length>47?s.label.slice(0,46)+'…':s.label)}</text></g>`;
  }).join('');
  return `<figure class="research-chart"><div class="section-title"><figcaption><strong>${esc(title)}</strong></figcaption>
    <div class="actions"><button type="button" data-research-full>Mở rộng</button><button type="button" data-research-svg>SVG</button></div></div>
    <svg viewBox="0 0 752 ${284+16*Math.ceil(good.length/2)}" role="img" aria-label="${esc(title)}" xmlns="http://www.w3.org/2000/svg">
    <title>${esc(title)}</title><text x="${left}" y="11" fill="#39465c" font-size="11">${esc(yLabel)}</text>
    ${yTicks.map(v=>`<g><line x1="${left}" x2="${left+w}" y1="${y(v)}" y2="${y(v)}" stroke="#dce3ec"/><text x="${left-8}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="#39465c">${esc(num(v,4))}</text></g>`).join('')}
    ${xTicks.map(v=>`<text x="${x(v)}" y="${top+h+17}" text-anchor="middle" font-size="11" fill="#39465c">${esc(num(v,3))}</text>`).join('')}
    <text x="${left+w/2}" y="271" text-anchor="middle" font-size="11" fill="#39465c">${esc(xLabel)}</text>${draw}${legend}</svg></figure>`;
}

export function wireCharts(root){
  all('.research-chart',root).forEach(figure=>{
    figure.querySelector('[data-research-full]').onclick=()=>fullscreen(figure);
    figure.querySelector('[data-research-svg]').onclick=()=>svgDownload(figure.querySelector('svg'),'marketmind-phan-tich.svg');
  });
}

export function setupPresets(catalog){
  const root=$('research-presets');
  if(!catalog||!root)return;
  root.innerHTML=`<summary>Cấu hình nghiên cứu A–F</summary><div class="filterline">
    <label>Nghiên cứu<select id="research-preset">${optionList(Object.keys(catalog),'A',k=>k+' · '+catalog[k])}</select></label>
    <label>Seed bắt đầu<input type="number" min="0" value="100000" id="research-preset-seed"></label>
    <label><input type="checkbox" id="research-pilot" checked> Chạy thử</label>
    <label id="research-long-option" hidden><input type="checkbox" id="research-long"> 1.000 lượt</label>
    <label id="research-extended-option" hidden><input type="checkbox" id="research-extended"> <span></span></label>
    <button type="button" id="research-preset-load">Xem các batch</button></div><div id="research-preset-list" aria-live="polite"></div>`;
  const code=$('research-preset');
  function update(){
    $('research-long-option').hidden=code.value!=='F';
    $('research-extended-option').hidden=!['D','F'].includes(code.value);
    $('research-extended-option').querySelector('span').textContent=code.value==='D'?'Thêm Pooling + Adaptive VOI':'500 seed chính thức';
    $('research-preset-list').replaceChildren();
  }
  code.onchange=update;update();
  $('research-preset-load').onclick=async()=>{
    const button=$('research-preset-load'),content=$('research-preset-list');
    button.disabled=true;
    try{
      const data=await api('/api/research/preset',{code:code.value,pilot:$('research-pilot').checked,
        seed:Number($('research-preset-seed').value),workers:Number($('exp-workers').value),
        long:$('research-long').checked,extended:$('research-extended').checked});
      content.innerHTML=`<p class="micro">${data.batches.length} batch. Chọn từng batch để nạp JSON và chỉnh trước khi chạy. Các phần chia seed cùng thiết kế có thể hợp nhất từ Lịch sử.</p>
        ${data.batches.map((b,i)=>`<div class="history-row"><span>Batch ${i+1} · ${b.configs} cấu hình · ${num(b.sessions,0)} phiên · ${num(b.turns,0)} lượt
          <small>Seed ${esc(b.start_seed)}–${esc(b.end_seed)} · ${esc(b.request.environments.map(e=>name(e.name??e)).join(', '))}</small></span>
          <button type="button" data-research-batch="${i}">Nạp cấu hình</button></div>`).join('')}`;
      all('[data-research-batch]',content).forEach(b=>b.onclick=()=>{
        const editor=$('exp-json');
        editor.value=JSON.stringify(data.batches[Number(b.dataset.researchBatch)].request,null,2);
        editor.closest('details').open=true;
        editor.dispatchEvent(new Event('input',{bubbles:true}));
        $('plan-check').click();
        editor.scrollIntoView({block:'nearest'});
      });
    }catch(e){content.textContent=e.message;}
    finally{button.disabled=false;}
  };
}

export function stateSummary(view,analysis){
  const details=new Map(view.details.map(r=>[JSON.stringify([r.environment,r.policy]),r]));
  const keys=['terminal_mid','terminal_ae','price_mae','pool_given_informed','herd_rate','wrong_herd_rate',
    'private_value_info_loss','two_sided_spread','liquidity_fulfillment','interventions','cost','surplus',
    'informed_pnl','liquidity_pnl','dealer_gross',`converged_${view.epsilon}`,`stable_from_${view.epsilon}`];
  return table(['Môi trường','Cơ chế','n','Tỷ trọng',...keys.map(name)],analysis.summaries.map(row=>{
    const d=details.get(JSON.stringify([row.environment,row.policy]));
    return [name(row.environment),name(row.policy),num(row.n,0)+(row.n<30?' · ít mẫu':''),d?pct(d.share):'—',
      ...keys.map(k=>row.metrics[k]==null?'N/A':fmt(k,row.metrics[k]))];
  }));
}

export function renderSessionResearch(root,run){
  const s=run.summary;
  if(!s.milestones){
    root.innerHTML='<p class="micro">Phiên lịch sử này chưa có chỉ số dài hạn.</p>';
    return;
  }
  root.innerHTML=`<details class="panel research-state-table"><summary>Chỉ số dài hạn của phiên</summary>
    ${table(['Ngưỡng ε','Đạt cuối phiên','Lượt đầu chạm','Bắt đầu hội tụ bền vững','Lượt cuối liên tiếp trong ngưỡng','Tổng lượt trong ngưỡng'],
      [1,2,5].map(e=>[e,s['converged_'+e]?'Có':'Không',s['first_hit_'+e]??'Chưa đạt',s['stable_from_'+e]??'Chưa đạt',s['tail_'+e],s['inside_'+e]]))}
    ${table(['Sai số cuối','Sai số lớn nhất','Lượt giá sai hướng','Pooling tiềm năng đầu tiên','Pooling thực tế đầu/cuối','Chuỗi pooling dài nhất','Pooling trở lại'],
      [[na(s.terminal_ae),na(s.max_price_error),s.wrong_price_turns??'N/A',s.first_potential_pool??'N/A',
        `${s.first_realized_pool??'N/A'} / ${s.last_realized_pool??'N/A'}`,s.longest_pool_streak,s.pool_returns]])}
    ${table(['Lượt','Giá','P(xấu / không / tốt)','Sai số','Pooling','Bầy đàn','Bầy đàn sai','Can thiệp','Chi phí'],
      s.milestones.map(m=>[m.turn,na(m.mid),m.posterior.map(v=>pct(v)).join(' / '),na(m.absolute_error),
        m.pool,m.herd,m.wrong_herd,m.interventions,na(m.cost)]))}
    <p class="micro">Lượt 0 chỉ giá ban đầu. Pooling tiềm năng dùng chiến lược trước kiểm chứng. Pooling thực tế và bầy đàn được đếm theo hành động đã xảy ra.</p></details>`;
}

const horizonMeasures={
  mid:'Giá tham chiếu',absolute_error:'Sai số tuyệt đối tại mốc',cumulative_mae:'Sai số MAE tích lũy',
  within:'Tỷ lệ trong ngưỡng (%)',pool:'Số pooling tích lũy',herd:'Số bầy đàn tích lũy',
  cost:'Chi phí tích lũy',posterior_bad:'Xác suất chiều xấu (%)',
  posterior_none:'Xác suất không biến cố (%)',posterior_good:'Xác suất chiều tốt (%)'
};

export function renderHorizon(root,view,analysis,settings,changed){
  const choices=[...new Set(view.details.map(r=>r.environment))];
  if(!choices.includes(settings.horizonEnv))settings.horizonEnv=choices[0];
  const selected=view.details.filter(r=>r.environment===settings.horizonEnv);
  const metric=settings.horizonMetric??'mid', title=horizonMeasures[metric];
  const point=mark=>{
    if(metric==='within')return mark.within*100;
    const index=['posterior_bad','posterior_none','posterior_good'].indexOf(metric);
    return index<0?mark[metric]:mark.posterior[index]*100;
  };
  const series=selected.map(r=>({key:r.policy,label:name(r.policy),points:r.milestones.map(m=>[m.turn,point(m),`${name(r.policy)} · Lượt ${m.turn} · ${num(point(m),5)} · n=${m.n}`])}));
  const histogram=selected.map(r=>({key:r.policy,label:name(r.policy),points:(r.terminal_bins??[]).map((value,i)=>[2*i,value])}));
  const arrivals=selected.map(r=>({key:r.policy,label:name(r.policy),points:r.first_hits}));
  root.innerHTML=`<section class="panel"><div class="filterline">
    <label>Môi trường<select data-horizon-env>${optionList(choices,settings.horizonEnv,name)}</select></label>
    <label>Chỉ số theo mốc<select data-horizon-metric>${optionList(Object.keys(horizonMeasures),metric,k=>horizonMeasures[k])}</select></label></div>
    ${chart(title,series,'Lượt',title)}
    <div class="research-grid">${chart('Phân phối sai số cuối phiên',histogram,'Cận dưới khoảng sai số (bề rộng 2 điểm)','Số phiên',{bars:true})}
    ${chart('Phân phối lượt chạm ngưỡng đầu tiên',arrivals,'Lượt (0 là giá ban đầu)','Số phiên',{bars:true})}</div>
    ${table(['Cơ chế','Có dữ liệu','Chưa từng chạm','Đạt ngưỡng cuối phiên','Lượt hội tụ bền vững TB (phiên đạt)'],selected.map(r=>{
      const metrics=analysis.summaries.find(x=>x.environment===r.environment&&x.policy===r.policy)?.metrics??{};
      return [name(r.policy),r.with_longitudinal,r.with_longitudinal?r.never_hit:'N/A',metrics[`converged_${view.epsilon}`]==null?'N/A':pct(metrics[`converged_${view.epsilon}`]),na(metrics[`stable_from_${view.epsilon}`])];
    }))}
    <p class="micro">Một mốc trong phiên dài có thể khác phiên ngắn chạy độc lập do lịch can thiệp phụ thuộc T. Lượt chạm đầu tiên và đạt ngưỡng cuối phiên được đo riêng với hội tụ bền vững.</p></section>`;
  root.querySelector('[data-horizon-env]').onchange=e=>{settings.horizonEnv=e.target.value;changed();};
  root.querySelector('[data-horizon-metric]').onchange=e=>{settings.horizonMetric=e.target.value;changed();};
  wireCharts(root);
}

export function renderBootstrap(root,jobId,view,analysis,settings){
  const environments=[...new Set(view?.details.map(r=>r.environment)??[])];
  const metrics=Object.keys(analysis.summaries[0]?.metrics??{}).filter(k=>analysis.summaries.some(r=>r.metrics[k]!=null));
  root.innerHTML=`<section class="panel"><div class="filterline">
    <label>Môi trường<select data-boot-env>${optionList(environments,settings.bootEnv??environments[0],name)}</select></label>
    <label>Chỉ số<select data-boot-metric>${optionList(metrics,settings.bootMetric??'path_mse',name)}</select></label>
    <label>Số lần lấy mẫu lại<input data-boot-reps type="number" min="100" max="10000" value="${settings.bootReps??2000}"></label>
    <label>Seed Bootstrap<input data-boot-seed type="number" min="0" value="${settings.bootSeed??33001}"></label>
    <button type="button" data-bootstrap>Tính Bootstrap</button></div>
    <p class="micro">Khoảng Bootstrap 95% ước lượng độ bất định theo cặp seed. Xem tab Kiểm định cho các cận và điều kiện bảo vệ của giao thức.</p>
    <div data-boot-result aria-live="polite"></div></section>`;
  const button=root.querySelector('[data-bootstrap]'),output=root.querySelector('[data-boot-result]');
  button.onclick=async()=>{
    settings.bootEnv=root.querySelector('[data-boot-env]').value;
    settings.bootMetric=root.querySelector('[data-boot-metric]').value;
    settings.bootReps=Number(root.querySelector('[data-boot-reps]').value);
    settings.bootSeed=Number(root.querySelector('[data-boot-seed]').value);
    const params=new URLSearchParams({environment:settings.bootEnv,metric:settings.bootMetric,state:view?.state??'all',
      repetitions:settings.bootReps,seed:settings.bootSeed});
    button.disabled=true;output.textContent='Đang lấy mẫu lại theo cặp seed…';
    try{
      const data=await api(`/api/jobs/${jobId}/bootstrap?${params}`);
      const intervals=data.results.map((r,i)=>({key:r.policy,label:name(r.policy),
        points:[[i+1,r.delta,...(r.interval??[null,null]),`${name(r.policy)} · Δ ${na(r.delta)} · n=${r.pairs}`]]}));
      const outcomes=['better','equal','worse'].map((key,i)=>({key,label:['Tốt hơn','Bằng','Kém hơn'][i],hue:['#00897b','#64748b','#bb6946'][i],
        points:data.results.map((r,j)=>[j+1,r.outcomes[key]==null?null:100*r.outcomes[key],name(r.policy)])}));
      output.innerHTML=`<div class="research-grid">${chart('Chênh lệch so với đối chứng và CI 95%',intervals,'Cơ chế theo thứ tự bảng','Δ (cơ chế − đối chứng)',{zero:true})}
        ${chart('Tỷ lệ kết quả theo cặp seed',outcomes,'Cơ chế theo thứ tự bảng','Tỷ lệ (%)',{bars:true})}</div>
        ${table(['Cơ chế','Đối chứng','Δ','Cải thiện %','CI 95%','Tốt hơn','Bằng','Kém hơn','Cặp ghép / so sánh được','Mẫu bootstrap hợp lệ'],data.results.map((r,i)=>[
          `${i+1}. ${name(r.policy)}`,na(r.base),signed(r.delta,6),r.improvement_percent==null?'N/A':num(r.improvement_percent,2)+'%',
          r.interval?r.interval.map(na).join(' đến '):'N/A',pct(r.outcomes.better),pct(r.outcomes.equal),pct(r.outcomes.worse),
          `${r.pairs} / ${r.comparable_pairs}${r.small_sample?' · ít mẫu':''}`,r.bootstrap_valid]))}`;
      wireCharts(output);
    }catch(e){output.textContent=e.message;}
    finally{button.disabled=false;}
  };
}

const replayMeasures={
  price:'Giá tham chiếu',bad:'Xác suất chiều xấu (%)',none:'Xác suất không biến cố (%)',
  good:'Xác suất chiều tốt (%)',error:'Sai số tuyệt đối',spread:'Spread',cost:'Chi phí tích lũy',
  pool:'Pooling thực tế (1/0)',potential:'Pooling tiềm năng (1/0)',herd:'Bầy đàn (1/0)',
  wrong_herd:'Bầy đàn sai hướng (1/0)',intervention:'Kiểm chứng (Event=1, Sign=2)'
};
const policyFields=new Set(['policy','tick','budget','activation','pool_threshold']);
const marketSignature=run=>JSON.stringify(Object.entries(run.config).filter(([k])=>!policyFields.has(k)).sort());
const runSeed=run=>String(run.saved_run?.seed??run.summary.seed);
const replayKey=(run,i)=>name(run.config.policy)+' · Seed '+runSeed(run)+' · '+(i+1);
const netSpread=row=>row.bid==null||row.ask==null?null:row.ask-row.bid;

export function renderSimulationComparison(root,runs){
  const T=Math.max(...runs.map(r=>r.trace.length));
  const paired=runs.every(r=>marketSignature(r)===marketSignature(runs[0])&&runSeed(r)===runSeed(runs[0])&&r.model===runs[0].model);
  const knownHashes=[...new Set(runs.map(r=>r.code_hash).filter(Boolean))];
  const candidates=runs.map((r,i)=>r.config.policy==='none'?String(i):null).filter(i=>i!=null);
  const cumulative=runs.map(run=>{
    let cost=0;
    return run.trace.map(row=>cost+=row.cost);
  });
  root.innerHTML=`<section class="panel">
    <div class="section-title"><h2>So sánh ${runs.length} phiên đã lưu</h2></div>
    <p class="micro">${paired?'Cùng seed và cấu hình thị trường. Kết quả vẫn chỉ đại diện cho các phiên đã chọn.':
      'Khác seed, mô hình hoặc cấu hình thị trường. Chỉ dùng so sánh mô tả, không suy diễn tác động nhân quả.'}
      ${knownHashes.length>1?'Các phiên có mã Engine khác nhau.':''}</p>
    <div class="filterline">
      <label>Chỉ số<select data-replay-metric>${optionList(Object.keys(replayMeasures),'price',k=>replayMeasures[k])}</select></label>
      <label>Đối chứng<select data-replay-baseline><option value="">Không chọn</option>${optionList(candidates,candidates[0],i=>replayKey(runs[i],Number(i)))}</select></label>
      <label>Vùng xem<select data-replay-window>${optionList(['all','120','40'],'all',k=>k==='all'?'Toàn phiên':k+' lượt quanh vị trí')}</select></label>
      <label>Lượt chung <input data-replay-step type="range" min="1" max="${T}" value="1"></label>
      <label><input type="checkbox" data-replay-truth checked> Giá trị thật</label></div>
      <div class="research-legend">${runs.map((r,i)=>`<label><input type="checkbox" data-replay-series="${i}" checked> ${esc(replayKey(r,i))}</label>`).join('')}</div>
    <div data-replay-chart></div><div data-replay-values></div><div data-replay-summary></div>
    <details><summary>Nhật ký kiểm chứng, pooling và bầy đàn</summary>${
      table(['Phiên','Tín hiệu đã công bố','Pooling thực tế','Bầy đàn','Bầy đàn sai hướng'],runs.map((r,i)=>[
        replayKey(r,i),r.trace.filter(t=>t.intervention).map(t=>`Lượt ${t.t}: ${t.intervention==='event'?'Event':'Sign'} (${t.sensor_result>0?'+':'−'})`).join(' · ')||'Không can thiệp',
        r.summary.pool,r.summary.herd,r.summary.wrong_herd]))}</details></section>`;
  const field=k=>root.querySelector('[data-replay-'+k+']');
  function draw(){
    const key=field('metric').value,step=Number(field('step').value);
    const windowSize=field('window').value==='all'?T:Number(field('window').value);
    const from=Math.max(1,Math.min(T-windowSize+1,step-Math.floor(windowSize/2)));
    const until=Math.min(T,from+windowSize-1);
    function value(run,i,row){
      if(!row)return null;
      const prob=['bad','none','good'].indexOf(key);
      if(prob>=0)return row.post[prob]*100;
      if(key==='price')return row.post_mid;
      if(key==='error')return Math.abs(row.post_mid-run.summary.truth);
      if(key==='spread')return netSpread(row);
      if(key==='cost')return cumulative[i][row.t-1];
      if(key==='potential'){
        const potential=row.pool_potential_before??run.visual?.[row.t-1]?.pool_before?.some(Boolean);
        return potential==null?null:Number(potential);
      }
      if(key==='intervention')return row.intervention==='sign'?2:row.intervention==='event'?1:0;
      return Number(row[key]);
    }
    const series=[];
    const keep=all('[data-replay-series]:checked',root).map(e=>Number(e.dataset.replaySeries));
    const baseline=field('baseline').value;
    for(const i of keep){
      const run=runs[i],label=replayKey(run,i);
      const rows=run.trace.slice(from,until);
      const hue=color(run.config.policy);
      if(!rows.length)continue;
      series.push({key:run.config.policy,label,hue,dashed:String(i)===baseline,
        points:rows.map(row=>[row.t,value(run,i,row),`${label} · Lượt ${row.t} · ${na(value(run,i,row))}`])});
      if(key==='price'&&field('truth').checked&&!series.some(s=>s.key==='truth_'+run.summary.truth)){
        series.push({key:'truth_'+run.summary.truth,label:'Giá trị thật '+run.summary.truth,hue:'#687589',dashed:true,
          points:[[from,run.summary.truth],[until,run.summary.truth]]});
      }
    }
    field('chart').innerHTML=chart(replayMeasures[key],series,'Lượt',replayMeasures[key]);
    field('values').innerHTML=table(['Phiên',`Lượt ${step} · ${replayMeasures[key]}`,'Kiểm chứng','Pooling','Bầy đàn','Spread'],keep.map(i=>{
      const r=runs[i],row=r.trace[step-1];
      return [replayKey(r,i),na(value(r,i,row)),row?.intervention??'—',row?(row.pool?'Có':'Không'):'N/A',
        row?(row.herd?'Có':'Không'):'N/A',row?na(netSpread(row)):'N/A'];
    }));
    const base=baseline===''?null:runs[Number(baseline)];
    field('summary').innerHTML=table(['Phiên','Giá cuối','Sai số cuối','Δ MSE với đối chứng','Pooling','Bầy đàn sai','Chi phí','Thanh khoản'],keep.map(i=>{
      const r=runs[i],s=r.summary;
      return [replayKey(r,i),na(s.terminal_mid),na(s.terminal_ae),base?signed(s.path_mse-base.summary.path_mse,6):'—',
        pct(s.pool_given_informed),pct(s.wrong_herd_rate),na(s.cost),pct(s.liquidity_fulfillment)];
    }));
    wireCharts(field('chart'));
  }
  root.onchange=draw;
  field('step').oninput=draw;
  draw();
}
