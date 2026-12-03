import {action, actionClass, mark, esc, num, pct, signed, name, svgDownload, fullscreen, icon} from './ui.js';

const valueLabels = ['Biến cố xấu', 'Không biến cố', 'Biến cố tốt'];
const probabilityClass = ['bad-prob', 'neutral-prob', 'good-prob'];
let arenaID = 0;

export function flags(row) {
  return [
    [row.pool, 'Cùng giao dịch', 'amber'], [row.hold_pool, 'Cùng đứng ngoài', 'gray'],
    [row.herd, 'Bầy đàn hợp lý', 'amber'], [row.wrong_herd, 'Bầy đàn sai', 'rose'],
    [row.signal != null && row.action !== 0 && row.action === -row.initial_action, 'Đảo chiến lược', 'violet'],
    [row.intervention, 'Có kiểm chứng', 'violet']
  ].filter(([flag]) => flag).map(([, label, color]) => `<span class="tag ${color}">${label}</span>`).join('');
}
export function probability(values, label) {
  const description = values.map((v, i) => valueLabels[i] + ' ' + pct(v)).join(' · ');
  return `<div class="prob-row"><strong>${esc(label)}</strong><div class="prob-stack" role="img" aria-label="${esc(description)}">${values.map((v, i) => `<span class="${probabilityClass[i]}" style="width:${v * 100}%" title="${valueLabels[i]}: ${pct(v)}"></span>`).join('')}</div><div class="prob-values">${values.map((v,i) => `<span class="${probabilityClass[i]}">${pct(v)}</span>`).join('')}</div></div>`;
}
export function beliefs(run, turn, reveal) {
  const row = run.trace[turn - 1], diag = run.visual[turn - 1];
  return `<div class="prob-legend">${valueLabels.map((text,i) => `<span class="${probabilityClass[i]}"><i></i>${text}</span>`).join('')}</div>
    ${probability(row.prior, 'Công khai đầu lượt')}${row.intervention ? probability(row.pre, 'Công khai sau kiểm chứng') : ''}
    ${reveal ? probability(diag.private_belief, 'Riêng của tác nhân') : ''}${probability(row.post, 'Công khai sau hành động')}
    <p class="micro">${row.pre.some((p,i)=>p!==row.post[i]) ? 'Dealer cập nhật từ xác suất quan sát hành động này theo từng trạng thái.' : 'Phân phối xác suất hiển thị giữ nguyên sau hành động này.'}
    ${reveal ? ' Giá trị thật của phiên: ' + num(run.summary.truth) + '.' : ''}</p>`;
}
export function orderTape(run, turn) {
  return run.trace.slice(Math.max(0, turn - 11), turn + 5).map(row => {
    const style = row.t > turn ? 'future' : actionClass(row.action);
    const text = row.t > turn ? 'Chưa phát' : action(row.action);
    return `<button type="button" data-turn="${row.t}" class="tape-cell ${style}" ${row.t === turn ? 'aria-current="step"' : ''} aria-label="Lượt ${row.t}: ${text}" title="Lượt ${row.t} · ${text}"><small>${row.t}</small><b>${row.t > turn ? '○' : mark(row.action)}</b></button>`;
  }).join('');
}
export function arena(run, turn, reveal, compact = false, interactive = false) {
  const row=run.trace[turn-1],id='orderArrow'+(++arenaID);
  const act=actionClass(row.action),label=row.action===1?'Lệnh mua':row.action===-1?'Lệnh bán':'Đứng ngoài';
  const type=reveal?(row.signal==null?'Nhu cầu thanh khoản':row.signal>0?'Có tin tốt':'Có tin xấu'):'Đang đến lượt';
  const selected=interactive?`<g class="arena-agent" data-turn="${turn}" tabindex="0" role="button" aria-label="Nhà đầu tư lượt ${turn}">`:'<g>';
  const orderLine=row.action
    ? `<path d="M165 109H315" class="arena-order ${act}" marker-end="url(#${id})"/><circle class="order-pulse ${act}" cx="190" cy="109" r="4"/>`
    : '<path d="M165 109H252" class="arena-order hold"/><path d="m253 104 10 10m0-10-10 10" class="hold-x"/>';
  const sensor=row.intervention?`<g class="arena-news"><rect x="337" y="13" width="116" height="25" rx="5"/><text x="395" y="30" text-anchor="middle">Kiểm chứng</text><path d="M395 38v15"/></g>`:'';
  const desc=`Lượt ${turn}. ${label}. Giá kỳ vọng ${num(row.post_mid,4)}.`;
  const desktop=`<svg class="arena-svg arena-desktop ${compact?'compact':''}" viewBox="0 0 760 216" role="${interactive?'group':'img'}" aria-label="${desc}">
    <defs><marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path class="arena-marker ${act}" d="M0 0 10 5 0 10z"/></marker></defs>
    ${orderLine}<text x="243" y="92" class="arena-action ${act}" text-anchor="middle">${label}</text>
    ${selected}<circle cx="105" cy="109" r="41" class="agent-ring"/><circle cx="105" cy="109" r="31" class="selected-agent"/><text x="105" y="116" text-anchor="middle" class="agent-text">${turn}</text></g>
    <text x="105" y="170" text-anchor="middle" class="arena-label">Nhà đầu tư</text><text x="105" y="190" text-anchor="middle" class="arena-muted">${esc(type)}</text>
    ${sensor}<rect x="329" y="58" width="132" height="104" rx="9" class="dealer-box"/>
    <path d="M384 94h22m-20-3 9-9 9 9m-15 3v10m6-10v10m6-10v10m-16 0h20" class="dealer-icon"/>
    <text x="395" y="129" text-anchor="middle" class="arena-label">Nhà tạo lập</text><text x="395" y="146" text-anchor="middle" class="arena-muted">Tồn kho ${signed(row.inventory,0)}</text>
    <path d="M463 109H551m-6-5 6 5-6 5" class="arena-channel"/>
    <rect x="563" y="58" width="160" height="104" rx="9" class="belief-box"/>
    <text x="643" y="92" text-anchor="middle" class="arena-muted">Kỳ vọng sau lượt</text><text x="643" y="126" text-anchor="middle" class="arena-value">${num(row.post_mid,4)}</text>
    </svg>`;
  const end=row.action?122:98;
  const compactArrow=row.action?`<path d="M118 73l8 5-8 5z" class="arena-marker ${act}"/>`:'<path d="m98 74 8 8m0-8-8 8" class="hold-x"/>';
  const news=row.intervention?'<g class="arena-news"><rect x="131" y="8" width="99" height="21" rx="5"/><text x="180" y="23" text-anchor="middle">Kiểm chứng</text><path d="M180 29v12"/></g>':'';
  const mobile=`<svg class="arena-svg arena-mobile" viewBox="0 0 360 154" role="${interactive?'group':'img'}" aria-label="${desc}">
    <path d="M76 78H${end}" class="arena-order ${act}"/>${compactArrow}<text x="100" y="61" class="arena-action ${act}" text-anchor="middle">${row.action===0?'Chờ':action(row.action)}</text>
    ${selected}<circle cx="48" cy="78" r="29" class="agent-ring"/><circle cx="48" cy="78" r="23" class="selected-agent"/><text x="48" y="84" text-anchor="middle" class="agent-text">${turn}</text></g>
    <text x="48" y="126" text-anchor="middle" class="arena-label">Nhà đầu tư</text>
    ${news}<rect x="131" y="41" width="99" height="74" rx="7" class="dealer-box"/>
    <text x="180" y="73" text-anchor="middle" class="arena-label">Nhà tạo lập</text><text x="180" y="94" text-anchor="middle" class="arena-muted">Tồn kho ${signed(row.inventory,0)}</text>
    <path d="M231 78h20m-5-4 5 4-5 4" class="arena-channel"/>
    <rect x="254" y="41" width="99" height="74" rx="7" class="belief-box"/>
    <text x="303" y="68" text-anchor="middle" class="arena-muted">Giá kỳ vọng</text><text x="303" y="94" text-anchor="middle" class="arena-value">${num(row.post_mid,4)}</text>
    </svg>`;
  return `<div class="arena-frame">${desktop}${mobile}</div>`;
}

export function agentRoster(run, turn) {
  const first=Math.min(Math.max(turn-3,1),Math.max(1,run.trace.length-6)), last=Math.min(run.trace.length,first+6);
  return `<div class="arena-roster"><span>Tới tác nhân</span><div class="tape" aria-label="Chọn lượt của nhà đầu tư">${run.trace.slice(first-1,last).map(row=>{
    const style=row.t>turn?'future':actionClass(row.action);
    return `<button type="button" data-turn="${row.t}" class="tape-cell ${style}" ${row.t===turn?'aria-current="step"':''} aria-label="Nhà đầu tư lượt ${row.t}" title="Lượt ${row.t}"><span>${row.t}</span></button>`;
  }).join('')}</div></div>`;
}

export function investor(run, turn, reveal) {
  const row=run.trace[turn-1];
  const blocked=row.demand===1&&row.ask==null||row.demand===-1&&row.bid==null;
  let reason='Bật phân tích để xem lý do riêng của tác nhân.';
  if(reveal){
    if(blocked)reason='Nhà đầu tư đứng ngoài vì phía họ cần giao dịch đã chạm giới hạn tồn kho.';
    else if(row.signal==null)reason=row.action?'Nhà đầu tư giao dịch để đáp ứng nhu cầu thanh khoản.':'Nhà đầu tư đứng ngoài vì lợi ích giao dịch không vượt phương án chờ.';
    else if(row.action===1)reason='Định giá riêng cao hơn giá mua, nên mua đem lại lợi ích lớn nhất.';
    else if(row.action===-1)reason='Giá bán cao hơn định giá riêng, nên bán đem lại lợi ích lớn nhất.';
    else reason='Ở các báo giá khả dụng, đứng ngoài có lợi ích cao nhất hoặc bằng phương án tốt nhất.';
  }
  const signal=row.signal==null?'Nhu cầu thanh khoản':row.signal>0?'Tín hiệu tốt':'Tín hiệu xấu';
  return `<div class="inspector-title"><h2>Nhà đầu tư #${turn}</h2><span class="tag ${actionClass(row.action)}">${action(row.action)}</span></div>
    <dl class="inspector-values">${reveal?`<div><dt>Thông tin riêng</dt><dd>${signal}</dd></div><div><dt>Định giá riêng</dt><dd>${num(row.private_value,4)}</dd></div>`:''}
      <div><dt>Giá khớp</dt><dd>${row.price==null?'Không khớp':num(row.price,4)}</dd></div></dl>
    <p class="decision-reason">${reason}</p>
    ${reveal?`<details class="actor-details"><summary>Phân tích nâng cao</summary><div class="tags">${flags(row)}</div>
    <div class="utility-grid">${row.utility.map((u,i)=>`<div class="${i-1===row.action?'chosen':''}"><small>${action(i-1)}</small><strong>${u==null?'—':signed(u,4)}</strong></div>`).join('')}</div>
    ${row.signal==null?'<p class="micro">Lợi ích thanh khoản gồm phần phi tiền mặt.</p>':''}</details>`:''}`;
}


export function flow(run, turn, reveal) {
  const row = run.trace[turn-1];
  const direction = row.signal == null ? 'Nhu cầu thanh khoản' : row.signal > 0 ? 'Tín hiệu tốt' : 'Tín hiệu xấu';
  const nodes = [
    ['01', 'Trạng thái thật', reveal ? num(run.summary.truth) : 'Ẩn đối với thị trường'],
    ['02', 'Nguồn tin riêng', reveal ? direction : 'Thông tin riêng tư'],
    ['03', 'Nhà đầu tư', reveal ? 'Định giá ' + num(row.private_value,3) : 'Chọn từ báo giá'],
    ['04', 'Hành động', action(row.action)],
    ['05', 'Dealer', row.intervention ? 'Hành động + tin công bố' : 'Quan sát hành động'],
    ['06', 'Niềm tin & giá', num(row.post_mid,3)]
  ];
  return `<div class="flow">${nodes.map(([i,title,value]) => `<div class="flow-node ${i==='03'?'private-node':''}"><span>${i}</span><strong>${title}</strong><small>${esc(value)}</small></div>`).join('')}</div>
    <p class="micro">Ranh giới thông tin nằm giữa nhà đầu tư và hành động. Dealer nhận hành động công khai${row.intervention ? ' và tín hiệu kiểm chứng công bố ở đầu lượt' : ''}.</p>
    ${reveal ? `<div class="data-strip"><span>Giá trị từ hành động <b>${num(row.I_V_A,6)} bit</b></span><span>Biến cố <b>${num(row.I_E_A,6)} bit</b></span><span>Chiều có trọng số <b>${num(row.I_direction_weighted,6)} bit</b></span><span>Mất thông tin riêng <b>${row.private_value_info_loss == null ? 'Không xác định' : num(row.private_value_info_loss,6)+' bit'}</b></span></div>` : ''}`;
}

export function herdView(run, turn, group = null, {qualityId='herd-quality',throughTurn=false} = {}) {
  const row = run.trace[turn-1];
  const quality = group ?? Math.max(0, Math.floor((row.type_index-2)/2));
  const pair = [quality*2+2, quality*2+3];
  const both = pair.every(i => row.type_mass[i] > 0);
  const pooling = both && row.strategy[pair[0]] === row.strategy[pair[1]];
  const state = !both ? 'Cặp tín hiệu thiếu xác suất dương' : !pooling ? 'Hai tín hiệu dẫn đến hành động khác nhau' : row.strategy[pair[0]] === 0 ? 'Hai tín hiệu cùng đứng ngoài' : 'Hai tín hiệu cùng giao dịch';
  const episodes = [];
  const trace=throughTurn?run.trace.slice(0,turn):run.trace;
  trace.forEach(r => {
    if (r.type_mass[pair[0]] <= 0 || r.type_mass[pair[1]] <= 0 || r.strategy[pair[0]] !== r.strategy[pair[1]]) return;
    const current = r.strategy[pair[0]];
    const tail = episodes.at(-1);
    if (tail && tail.end + 1 === r.t && tail.action === current) tail.end = r.t;
    else episodes.push({start:r.t,end:r.t,action:current});
  });
  return `<div class="panel">
    <div class="section-title"><div><p class="eyebrow">Hai tín hiệu ở cùng báo giá</p><h2>${state}</h2></div>
    <label>Nhóm chất lượng <select id="${esc(qualityId)}">${run.config.qs.map((q,i) => `<option value="${i}" ${i===quality?'selected':''}>Nhóm ${i+1} · q = ${esc(q)}</option>`).join('')}</select></label></div>
    <div class="quote-band"><span>Bid <b>${num(row.bid,4)}</b></span><span>Ask <b>${num(row.ask,4)}</b></span><span>Lượt <b>${turn}</b></span></div>
    <div class="signal-pair">${pair.map((i,j) => {
      const ev=row.type_valuation[i], supported=row.type_mass[i]>0;
      const utilities = [row.bid == null || ev == null ? null : row.bid - ev, ev == null ? null : 0, row.ask == null || ev == null ? null : ev-row.ask];
      return `<article class="signal ${j?'good':'bad'}"><p class="eyebrow">${j?'Tín hiệu tốt':'Tín hiệu xấu'}</p><h3>${supported ? 'Định giá ' + num(ev,4) : 'Không có khối lượng'}</h3>
      <div class="utility-grid">${utilities.map((u,k) => `<div class="${supported&&row.strategy[i]===k-1?'chosen':''}"><small>${action(k-1)}</small><b>${signed(u,4)}</b></div>`).join('')}</div>
      <span class="tag ${supported ? actionClass(row.strategy[i]) : 'gray'}">${supported ? action(row.strategy[i]) : 'Không xác định'}</span></article>`;
    }).join('')}</div>
    <div class="data-strip"><span>Hành vi thực tế ${flags(row) || '<b>Không có cờ ở lượt này</b>'}</span><span>Mất tin riêng kỳ vọng <b>${num(row.private_value_info_loss,6)}${row.private_value_info_loss==null?'':' bit'}</b></span></div>
    <div class="episode-list"><strong>Giai đoạn pooling của nhóm</strong>
      ${episodes.length ? episodes.map(e => `<button type="button" data-turn="${e.start}">${action(e.action)} · ${e.start}–${e.end}</button>`).join('') : `<span class="micro">${throughTurn?'Đến lượt này':'Phiên này'} chưa quan sát thấy pooling ở nhóm đã chọn.</span>`}</div>
    <details><summary>Cách đọc kết quả</summary><div class="concept-strip"><div><strong>Trade pooling</strong><span>Cùng mua hoặc cùng bán, với cả hai tín hiệu có xác suất dương.</span></div><div><strong>Hold pooling</strong><span>Hai tín hiệu đều tối ưu khi đứng ngoài.</span></div><div><strong>Bầy đàn hợp lý</strong><span>Tác nhân có tin giao dịch theo xu hướng ròng và ngược chiến lược ban đầu.</span></div></div>
    <p class="micro">Hai cột là các lựa chọn giả định ở cùng lượt. Cờ của Engine áp dụng cho tác nhân thực sự được lấy mẫu. Bầy đàn sai là trường hợp bầy đàn giao dịch ngược chiều giá trị thật.</p></details>
    </div>`;
}

export function poolingAt(row) {
  return row.strategy.slice(2).some((act,i) => i%2===0 && row.type_mass[i+2]>0 && row.type_mass[i+3]>0 && act===row.strategy[i+3]);
}

export function pairedPrice(data, turn) {
  const a=data.baseline.trace.slice(0,turn), b=data.trace.slice(0,turn);
  const values=[...a,...b].flatMap(r=>[r.post_mid,r.bid,r.ask]).filter(v=>v!=null);
  const lo=Math.min(...values), hi=Math.max(...values), room=Math.max(.02,(hi-lo)*.1);
  const x=t=>57+(t-1)*696/Math.max(1,data.trace.length-1),y=v=>16+(hi+room-v)*114/(hi-lo+2*room);
  const ticks=Array.from({length:4},(_,i)=>lo+(hi-lo)*i/3);
  const axis=[...new Set(ticks)].map(v=>`<line x1="57" x2="753" y1="${y(v)}" y2="${y(v)}"/><text x="51" y="${y(v)+3}" text-anchor="end">${num(v,3)}</text>`).join('');
  const series=(rows,style)=>['post_mid','bid','ask'].map(key=>{
    const points=rows.map(r=>r[key]==null?null:[x(r.t),y(r[key])]);
    const p=points.at(-1);
    return `<path class="pair-line ${style} ${key}" d="${plotPath(points)}"/>${p&&key==='post_mid'?`<circle class="pair-dot ${style}" cx="${p[0]}" cy="${p[1]}" r="3"/>`:''}`;
  }).join('');
  return `<section class="panel paired-price"><div class="section-title"><div><p class="eyebrow">Cùng trục giá và lượt</p><h2>Giá qua hai thị trường</h2></div></div><div class="mini-svg"><svg viewBox="0 0 780 157" role="img" aria-label="Hai chuỗi kỳ vọng và báo giá đồng bộ theo lượt"><g class="chart-axis">${axis}</g>${series(a,'base')}${series(b,'treat')}<line class="chart-cursor" x1="${x(turn)}" x2="${x(turn)}" y1="12" y2="135"/><text x="57" y="151">Lượt 1</text><text x="753" y="151" text-anchor="end">Lượt ${data.trace.length}</text></svg></div><p class="micro">Xám: đối chứng A · lam: can thiệp B. Nét đậm là giá kỳ vọng; nét đứt là bid và ask.</p></section>`;
}

export const mechanism = {
  none:['Không công bố tín hiệu kiểm chứng.','Làm đối chứng ghép cặp theo seed.','Thị trường chỉ học từ hành động quan sát được.'],
  fixed_event:['Đúng lượt cấu hình, kiểm chứng sự tồn tại của biến cố.','Lịch cố định, dễ đối chiếu.','Có thể kiểm chứng tại lượt ít giá trị thông tin.'],
  fixed_sign:['Đúng lượt cấu hình, kiểm chứng chiều biến cố.','Cung cấp tín hiệu về chiều.','Khi không có biến cố, tín hiệu chiều đồng xác suất.'],
  random_event:['Lượt được rút từ nguồn ngẫu nhiên ngoại sinh, với xác suất kích hoạt đã cấu hình.','Đối chứng lịch độc lập với niềm tin.','Thời điểm có thể rơi vào lượt ít giá trị.'],
  random_sign:['Lịch ngẫu nhiên ngoại sinh cho tín hiệu về chiều biến cố.','Đối chứng ngẫu nhiên cho kiểm chứng chiều.','Có thể không kích hoạt trong phiên.'],
  pool_event:['Khối lượng trade pooling dương và tỷ trọng trong nhóm có tin đạt ngưỡng.','Nhắm vào trạng thái thông tin riêng bị gộp trong hành động.','Điều kiện pooling tự nó chưa đảm bảo lợi ích vượt phí.'],
  adaptive:['Chọn tín hiệu biến cố hoặc chiều có lợi ích ròng cao nhất, nếu dương.','Tính cả sai số dự báo kỳ vọng và nhu cầu thanh khoản chưa đáp ứng.','Tiêu chí kỳ vọng tại một lượt có thể khác kết quả thực hiện cả phiên.'],
  pool_voi:['Có trade pooling đạt ngưỡng và lợi ích kiểm chứng biến cố lớn hơn phí.','Chỉ chi phí khi cả điều kiện pooling và giá trị thông tin cùng đạt.','Có thể bỏ qua trạng thái khác vẫn đáng kiểm chứng.'],
  pool_adaptive_voi:['Khi pooling đạt ngưỡng, so sánh lợi ích ròng của hai tín hiệu và chọn loại có VOI ròng cao nhất nếu dương.','Có thể chọn tín hiệu về biến cố hoặc chiều biến cố.','Đánh giá lợi ích kỳ vọng tại lượt hiện tại.']
};
export function theater(run, turn) {
  const row = run.trace[turn-1], d = run.visual[turn-1], c=run.config;
  const rule = mechanism[c.policy]??mechanism.none;
  const rational = value => {const [a,b='1']=String(value).split('/');return +a / +b;};
  const beforeBudget = row.budget_left + Number(Boolean(row.intervention));
  const reasons={budget_exhausted:'Đã hết ngân sách',pooling_threshold:'Pooling chưa đạt điều kiện',
    selected:'Đã chọn tín hiệu',net_voi_not_positive:'VOI ròng khả dụng không dương',
    no_scheduled_intervention:'Lượt này không có kiểm chứng theo cơ chế'};
  const net=d.decision_reason?` · VOI ròng Event ${num(d.event_net,6)} · VOI ròng Sign ${num(d.sign_net,6)}`:'';
  let signal = 'Không công bố ở lượt này';
  if (row.intervention === 'event') signal = row.sensor_result>0?'Tín hiệu có biến cố':'Tín hiệu không có biến cố';
  if (row.intervention === 'sign') signal = row.sensor_result>0?'Tín hiệu chiều tốt':'Tín hiệu chiều xấu';
  const stages = [
    ['Trạng thái công khai', 'Tồn kho ' + num(row.inventory_before) + ' · Ngân sách ' + beforeBudget],
    ['Kiểm tra kích hoạt', c.policy.startsWith('pool_') ? 'Pooling ' + pct(d.pool_share_before,3) + ' · Ngưỡng ' + pct(rational(c.pool_threshold),3) : c.policy.startsWith('fixed_') ? 'Lượt cố định ' + c.tick : c.policy.startsWith('random_') ? 'Lịch rút riêng theo seed' : c.policy==='none'?'Đối chứng':'Chấm cả hai loại tín hiệu'],
    ['So sánh lợi ích và phí', d.event_gain!=null||d.sign_gain!=null ? 'Biến cố '+num(d.event_gain,6)+' · Chiều '+num(d.sign_gain,6)+' · Phí '+num(rational(c.cost),6) : 'Phí mỗi lần '+num(rational(c.cost),6)+' · Lượt này '+num(row.cost,6)],
    [row.intervention ? 'Công bố kiểm chứng' : 'Không kích hoạt', signal+(d.decision_reason?` · ${reasons[d.decision_reason]} · Ngân sách còn ${row.budget_left}`:'')+net],
    ['Phản ứng trong lượt', 'Ask '+num(d.public_before_quotes[1],4)+' → '+num(row.ask,4)+' · '+action(row.action)]
  ];
  const groups = run.types.slice(2).map((type,i) => [type, d.strategy_before[i+2],row.strategy[i+2]]).filter(([,before,after]) => before!==after);
  return `<div class="panel"><div class="section-title"><div><p class="eyebrow">Quyết định tại lượt ${turn}</p><h2>${esc(name(c.policy))}</h2></div><span class="tag ${row.intervention?'violet':'gray'}">${row.intervention?'Đã kích hoạt':'Chưa kích hoạt'}</span></div>
    <p>${esc(rule[0])}</p><div class="theater-flow">${stages.map(([h,t],i) => `<div><b>${i+1}</b><strong>${h}</strong><small>${esc(t)}</small></div>`).join('')}</div>
    ${row.intervention ? `<div class="data-strip"><span>Bid <b>${num(d.public_before_quotes[0],4)} → ${num(row.bid,4)}</b></span><span>Trade pooling <b>${d.pool_before.some(Boolean)?'Có':'Không'} → ${run.types.slice(2).some((_,i) => {const j=2+i-i%2;return row.type_mass[j]>0&&row.type_mass[j+1]>0&&row.strategy[j]!==0&&row.strategy[j]===row.strategy[j+1];})?'Có':'Không'}</b></span><span>Chiến lược đổi <b>${groups.length ? groups.map(([t,a,b]) => 'q'+(t[0]+1)+(t[1]>0?'+':'−')+' '+action(a)+' → '+action(b)).join(' · ') : 'Không có'}</b></span></div>` : ''}
    <div class="two-copies"><p><strong>Ưu điểm</strong> ${esc(rule[1])}</p><p><strong>Giới hạn</strong> ${esc(rule[2])}</p></div></div>`;
}

export function timeline(id) {
  return `<div class="timeline" data-timeline="${id}">
    <div class="timeline-main">
      <button type="button" class="play" data-control="play" title="Phát" aria-label="Phát">${icon('play')}</button>
      <button type="button" class="transport" data-control="back" title="Lùi một lượt" aria-label="Lùi một lượt">${icon('back')}</button>
      <button type="button" class="transport" data-control="next" title="Tiến một lượt" aria-label="Tiến một lượt">${icon('next')}</button>
      <label class="scrub"><span class="sr-only">Lượt mô phỏng</span><input type="range" min="1" max="1" value="1" data-scrub></label><output>—</output>
      <label class="speed-control"><span class="sr-only">Tốc độ phát</span><select data-speed aria-label="Tốc độ phát"><option value="1250">0,5×</option><option value="650" selected>1×</option><option value="325">2×</option><option value="130">5×</option></select></label>
      <label class="jump-control"><span class="sr-only">Đi tới sự kiện</span><select data-jump aria-label="Đi tới sự kiện"><option value="">Đi tới sự kiện</option><option value="restart">Đầu phiên</option><option value="pool">Bắt đầu gộp tín hiệu</option><option value="pool-end">Hết gộp tín hiệu</option><option value="herd">Bầy đàn</option><option value="intervention">Kiểm chứng</option></select></label>
      <button type="button" class="transport" data-control="full" title="Toàn màn hình" aria-label="Toàn màn hình">${icon('focus')}</button>
    </div></div>`;
}
export function reflectTimeline(root, run, step, playing, speed) {
  const el=root.querySelector('[data-timeline]');
  if(!el)return;
  el.querySelector('[data-scrub]').max=run.trace.length;
  el.querySelector('[data-scrub]').value=step;
  el.querySelector('output').textContent=step+' / '+run.trace.length;
  el.querySelector('[data-speed]').value=speed;
  const button=el.querySelector('[data-control=play]'), label=playing?'Tạm dừng':step===run.trace.length?'Phát lại':'Phát';
  if(button.title!==label){button.innerHTML=icon(playing?'pause':'play');button.title=label;button.setAttribute('aria-label',label);}
}

const seriesDef = [['post_mid','Giá kỳ vọng','mid'],['bid','Bid','bid'],['ask','Ask','ask'],['price','Giá khớp','execution'],['truth','Giá trị thật','truth'],['inventory','Tồn kho','inventory']];
const seriesTag = (key, desc, style, shown) => `<label><input type="checkbox" data-series="${key}" ${shown?'checked':''}><i class="line-key ${style}" aria-hidden="true"></i><span>${desc}</span></label>`;
function plotPath(points) {
  let pen=false;
  return points.map(p=>{if(!p){pen=false;return '';}const next=(pen?'L':'M')+p.join(' ');pen=true;return next;}).join(' ');
}

export class PriceChart {
  constructor(root,id,onStep) {
    this.root=root; this.id=id; this.onStep=onStep; this.visibility=new Set(['post_mid','bid','ask','price','truth','inventory']);
    this.zoom=1; this.offset=0; this.turn=1;
    root.innerHTML=`<div class="section-title chart-head"><h2>Diễn biến giá</h2><div class="actions">
      <button type="button" data-chart="out" title="Thu nhỏ" aria-label="Thu nhỏ biểu đồ">−</button><button type="button" data-chart="in" title="Phóng to" aria-label="Phóng to biểu đồ">+</button>
      <button type="button" data-chart="left" title="Dịch về các lượt trước" aria-label="Dịch biểu đồ về trước">‹</button><button type="button" data-chart="right" title="Dịch tới các lượt sau" aria-label="Dịch biểu đồ về sau">›</button>
      <button type="button" data-chart="full" title="Toàn màn hình" aria-label="Toàn màn hình biểu đồ">${icon('focus')}</button><button type="button" data-chart="svg" title="Tải biểu đồ dưới dạng SVG">SVG</button>
    </div></div>
    <div class="chart-legend" role="group" aria-label="Lớp dữ liệu"></div>
    <div class="chart-body" id="${id}"></div><p class="chart-note" role="status"></p>`;
    this.plot=root.querySelector('.chart-body');
    this.legend=root.querySelector('.chart-legend');
    this.note=root.querySelector('.chart-note');
    new ResizeObserver(()=>{if(this.run)this.draw();}).observe(this.plot);
    root.addEventListener('change', e=>{
      if (!e.target.matches('[data-series]')) return;
      if(e.target.checked) this.visibility.add(e.target.dataset.series); else this.visibility.delete(e.target.dataset.series);
      this.draw();
    });
    root.addEventListener('click', e=>{
      const actionName=e.target.closest('[data-chart]')?.dataset.chart;
      if(!actionName || !this.run) return;
      if(actionName==='full')return fullscreen(this.root);
      if(actionName==='svg') return svgDownload(this.id,'marketmind-gia.svg');
      if(actionName==='in'||actionName==='out'){
        this.zoom=Math.min(12,Math.max(1,this.zoom*(actionName==='in'?1.7:1/1.7)));
        this.offset=this.turn-1-Math.floor(this.windowSize()/2);
      } else this.offset+=(actionName==='left'?-1:1)*Math.max(1,Math.floor(this.windowSize()/3));
      this.draw();
    });
    const pick = e=>{
      const svg=e.target.closest('svg');
      if(!svg)return null;
      const point=svg.createSVGPoint(),{l,w,r}=this.grid;
      point.x=e.clientX;point.y=e.clientY;
      const local=point.matrixTransform(svg.getScreenCTM().inverse());
      const fraction=Math.max(0,Math.min(1,(local.x-l)/(w-l-r)));
      return this.offset+1+Math.round(fraction*(this.windowSize()-1));
    };
    this.plot.addEventListener('pointermove',e=>{
      const step=pick(e);
      this.hover(step!=null&&step<=this.turn?step:null);
    });
    this.plot.addEventListener('pointerleave',()=>this.hover(null));
    this.plot.addEventListener('click',e=>{const step=pick(e);if(step!=null)this.onStep(step);});
  }
  windowSize(){return Math.min(this.run.trace.length,Math.max(3,Math.ceil(this.run.trace.length/this.zoom)));}
  set(run,reveal,turn) {
    if (run!==this.run) {this.zoom=1;this.offset=0;}
    this.run=run;this.reveal=reveal;this.turn=turn;
    this.legend.innerHTML=seriesDef.filter(([key])=>key!=='truth'||reveal)
      .map(([key,label,style])=>seriesTag(key,label,style,this.visibility.has(key))).join('')+
      '<span class="chart-events"><span><b class="news-mark">◆</b> Kiểm chứng</span><span><b>■</b> Pooling</span></span>';
    this.draw();
  }
  x(turn){
    const {l,w,r}=this.grid, size=this.windowSize();
    return l+(size===1 ? 0.5 : (turn-1-this.offset)/(size-1))*(w-l-r);
  }
  step(turn){
    this.turn=turn;
    const layers=this.plot.querySelector('.chart-layers');
    if(!layers)return;
    const rows=this.rows.slice(0,Math.max(0,turn-this.offset));
    const active=turn>this.offset&&turn<=this.offset+this.windowSize();
    layers.innerHTML=this.renderSeries(rows);
    const cursor=this.plot.querySelector('.chart-cursor');
    cursor.toggleAttribute('hidden',!active);
    if(active){
      const x=this.x(turn);
      cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
      const mid=this.run.trace[turn-1].post_mid;
      if(this.visibility.has('post_mid'))layers.insertAdjacentHTML('beforeend',`<circle class="chart-active-dot" cx="${x}" cy="${this.y(mid)}" r="6.2"/>`);
    }
    this.hover(null);
  }
  hover(step){
    const cursor=this.plot.querySelector('.chart-hover');
    if(!cursor||this.readoutStep===step&&this.readoutTurn===this.turn)return;
    this.readoutStep=step;this.readoutTurn=this.turn;
    cursor.toggleAttribute('hidden',step==null||step===this.turn);
    if(step!=null){const x=this.x(step);cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);}
    const row=this.run.trace[(step??this.turn)-1];
    this.note.innerHTML=`<b>Lượt ${row.t}</b>`+[['Kỳ vọng',row.post_mid],['Bid',row.bid],['Ask',row.ask],['Khớp',row.price],['Tồn kho',row.inventory]]
      .map(([label,value])=>`<span>${label} <b>${num(value,4)}</b></span>`).join('');
  }
  renderSeries(rows){
    const {y,inventoryY,grid}=this;
    let layers='';
    if(this.visibility.has('bid')&&this.visibility.has('ask')){
      let ranges=[],current=[];
      for(const row of rows){if(row.ask!=null&&row.bid!=null)current.push(row);else if(current.length){ranges.push(current);current=[];}}
      if(current.length)ranges.push(current);
      layers+=ranges.filter(group=>group.length>1).map(group=>`<polygon class="price-band" points="${[...group.map(r=>[this.x(r.t),y(r.ask)]),...group.slice().reverse().map(r=>[this.x(r.t),y(r.bid)])].map(p=>p.join(',')).join(' ')}"/>`).join('');
    }
    for(const [key,,style] of this.series){
      if(key==='price'){
        layers+=rows.filter(row=>row.price!=null).map(row=>`<circle class="price-dot execution ${actionClass(row.action)}" cx="${this.x(row.t)}" cy="${y(row.price)}" r="3.6"><title>${action(row.action)} ${num(row.price,4)}</title></circle>`).join('');
      } else {
        const points=rows.map(row=>{
          const value=key==='truth'?this.run.summary.truth:row[key];
          return value==null?null:[this.x(row.t),key==='inventory'?inventoryY(value):y(value)];
        });
        layers+=`<path class="price-line ${style}" d="${plotPath(points)}"/>`;
        layers+=points.filter((p,i)=>p&&!points[i-1]&&!points[i+1])
          .map(([x,y0])=>`<circle class="price-dot ${style}" cx="${x}" cy="${y0}" r="2.5"/>`).join('');
      }
    }
    return layers+rows.map(r=>(r.pool||r.hold_pool?`<rect x="${this.x(r.t)-2.5}" y="${grid.h-grid.b-5}" width="5" height="5" class="pool-mark"/>`:'')+
      (r.intervention?`<path class="news-mark" d="M${this.x(r.t)} ${grid.t}l5 5-5 5-5-5Z"/>`:'')).join('');
  }
  draw(){
    const w=this.plot.clientWidth,h=this.plot.clientHeight;
    if(!w||!h){this.plot.replaceChildren();return;}
    const len=this.windowSize(),inventory=this.visibility.has('inventory');
    this.offset=Math.max(0,Math.min(this.run.trace.length-len,this.offset));
    const grid=this.grid={w,h,l:61,r:inventory?51:20,t:31,b:46};
    const right=w-grid.r,base=h-grid.b;
    this.rows=this.run.trace.slice(this.offset,this.offset+len);
    this.series=seriesDef.filter(([key])=>this.visibility.has(key)&&(key!=='truth'||this.reveal));
    const values=this.series.filter(([key])=>key!=='inventory').flatMap(([key])=>
      key==='truth'?[this.run.summary.truth]:this.rows.map(row=>row[key]).filter(v=>v!=null));
    const lo=values.length?Math.min(...values):80,hi=values.length?Math.max(...values):120;
    const pad=Math.max((hi-lo)*.1,.02),bottom=lo-pad,top=hi+pad;
    const y=this.y=value=>grid.t+(top-value)/(top-bottom)*(base-grid.t);
    const inv=Math.max(1,...this.rows.map(row=>Math.abs(row.inventory)));
    const inventoryY=this.inventoryY=value=>grid.t+(inv-value)/(2*inv)*(base-grid.t);
    const tickGaps=Math.max(4,Math.round((base-grid.t)/56)), interval=(top-bottom)/tickGaps;
    const digits=Math.max(0,Math.min(4,1-Math.floor(Math.log10(interval))));
    const priceTicks=Array.from({length:tickGaps+1},(_,i)=>top-i*interval);
    const priceAxis=priceTicks.map(value=>`<line x1="${grid.l}" x2="${right}" y1="${y(value)}" y2="${y(value)}"/><text x="${grid.l-8}" y="${y(value)+4}" text-anchor="end">${num(value,digits)}</text>`).join('');
    const timeGaps=Math.max(1,Math.min(11,len-1,Math.floor((right-grid.l)/64)));
    const timeTicks=[...new Set(Array.from({length:timeGaps+1},(_,i)=>this.offset+1+Math.round((len-1)*i/timeGaps)))];
    const timeAxis=timeTicks.map(turn=>`<text x="${this.x(turn)}" y="${base+18}" text-anchor="middle">${turn}</text>`).join('');
    const inventoryAxis=inventory?`<g class="inventory-axis"><text class="axis-title" x="${w-8}" y="18" text-anchor="end">Tồn kho</text>${[inv,0,-inv].map(value=>`<line x1="${right}" x2="${right+4}" y1="${inventoryY(value)}" y2="${inventoryY(value)}"/><text x="${right+8}" y="${inventoryY(value)+4}">${num(value,0)}</text>`).join('')}</g>`:'';
    this.plot.innerHTML=`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Giá, báo giá và giao dịch theo lượt${inventory?'. Trục bên phải thể hiện tồn kho':''}.">
      <g class="chart-axis"><text class="axis-title" x="${grid.l-8}" y="18" text-anchor="end">Giá</text>${priceAxis}
      <line class="axis-base" x1="${grid.l}" x2="${right}" y1="${base}" y2="${base}"/>${timeAxis}
      <text class="axis-title" x="${(grid.l+right)/2}" y="${h-8}" text-anchor="middle">Lượt</text>${inventoryAxis}</g>
      <line class="chart-cursor" y1="${grid.t}" y2="${base}"/><line class="chart-hover" y1="${grid.t}" y2="${base}" hidden/><g class="chart-layers"></g></svg>`;
    this.readoutTurn=null;
    this.step(this.turn);
  }
}

