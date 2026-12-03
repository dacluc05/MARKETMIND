export const $ = id => document.getElementById(id);
export const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const icons = {
  overview:'<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
  activity:'<path d="M3 12h4l3-6 4 12 3-6h4"/>',
  compare:'<path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4"/>',
  flask:'<path d="M9 3h6m-5 0v6l-5 8a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-8V3M8 14h8"/>',
  chart:'<path d="M4 4v16h16M8 16v-4m5 4V8m5 8v-6"/>',
  book:'<path d="M12 6C9 4 6 4 3.5 5v14c2.5-1 5.5-1 8.5 1 3-2 6-2 8.5-1V5C18 4 15 4 12 6m0 0v14"/>',
  sidebar:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M9 5v14"/>',
  focus:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  settings:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="white"/><circle cx="15" cy="12" r="2" fill="white"/><circle cx="10" cy="17" r="2" fill="white"/>',
  'arrow-right':'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  play:'<path d="m9 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M9 6v12m6-12v12" stroke-width="2.8"/>',
  back:'<path d="M7 6v12m10-12-8 6 8 6z"/>',
  next:'<path d="M17 6v12M7 6l8 6-8 6z"/>',
  journal:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/>',
  eye:'<path d="M2.5 12s3-6 9.5-6 9.5 6 9.5 6-3 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.4"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>'
};
export const icon = key => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]||''}</svg>`;
export const esc = value => String(value ?? '—').replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);
export function num(value, digits = 2) {
  const number=Number(value);
  if(value==null||!Number.isFinite(number))return '—';
  const options=digits>0&&number!==0&&Math.abs(number)<0.5*10**-digits?
    {notation:'scientific',maximumFractionDigits:2}:{maximumFractionDigits:digits};
  return number.toLocaleString('vi-VN',options);
}
export const pct = (value, digits = 1) => value == null ? '—' : num(value * 100, digits) + '%';
export const signed = (value, digits = 3) => value == null ? '—' : (value > 0 ? '+' : '') + num(value, digits);
export const safeSeed = value => {
  const seed = Number(value);
  if (String(value).trim() === '' || !Number.isSafeInteger(seed) || seed < 0) throw Error('Seed phải là số nguyên từ 0 đến 9.007.199.254.740.991.');
  return seed;
};
export const policies = {
  none:'Không can thiệp', fixed_event:'Biến cố · lượt cố định', fixed_sign:'Chiều biến cố · lượt cố định',
  random_event:'Biến cố · lịch ngẫu nhiên', random_sign:'Chiều biến cố · lịch ngẫu nhiên',
  pool_event:'Kiểm chứng khi pooling', adaptive:'Giá trị thông tin (VOI)', pool_voi:'Pooling + VOI',
  pool_adaptive_voi:'Pooling + Adaptive VOI'
};
export const environments = {
  uncertain:'Thị trường cơ bản', known_event:'Đã biết có biến cố', rare_event:'Biến cố hiếm',
  correlated:'Thông tin chung', composition:'Chất lượng tín hiệu khác nhau', capacity:'Giới hạn tồn kho', stress:'Thị trường căng thẳng'
};
export const metricNames = {
  pool_given_informed:'Trade pooling',hold_pool_given_informed:'Hold pooling',herd_rate:'Bầy đàn / tất cả lượt',
  herd_given_informed:'Bầy đàn / nhà đầu tư có tin',wrong_herd_rate:'Bầy đàn sai / tất cả lượt',
  wrong_herd_given_informed:'Bầy đàn sai / nhà đầu tư có tin',wrong_trade_rate:'Giao dịch sai hướng / tất cả lượt',
  wrong_trade_given_trade:'Sai hướng / giao dịch',wrong_informed_given_trade:'Sai hướng / giao dịch có tin',
  trade_rate:'Tỷ lệ giao dịch',liquidity_fulfillment:'Đáp ứng nhu cầu thanh khoản',capacity_rate:'Báo giá hai phía',
  path_mse:'Sai số dự báo MSE',expected_path_risk:'Rủi ro Bayes kỳ vọng',terminal_mse:'MSE cuối phiên',
  price_mae:'Sai số giá MAE',brier:'Brier đa lớp',log_loss:'Log loss (bit)',I_V_A:'Thông tin về giá trị (bit)',
  I_E_A:'Thông tin về biến cố (bit)',I_direction_weighted:'Thông tin chiều biến cố (bit)',
  private_value_info_loss:'Mất thông tin riêng (bit)',cost:'Chi phí kiểm chứng / phiên',
  surplus_per_turn:'Thặng dư / lượt',score:'Hàm mất mát',dealer_gross:'Lãi/lỗ gộp của dealer',
  two_sided_spread:'Chênh lệch bid–ask',inventory_util:'Sử dụng tồn kho',
  terminal_mid:'Giá cuối phiên',terminal_ae:'Sai số tuyệt đối cuối phiên',max_price_error:'Sai số giá lớn nhất',
  wrong_price_rate:'Tỷ lệ lượt giá sai chiều',potential_pool_turns:'Số lượt có điều kiện pooling',
  first_potential_pool:'Lượt đầu có điều kiện pooling',first_realized_pool:'Pooling thực tế đầu tiên',
  last_realized_pool:'Pooling thực tế cuối cùng',longest_pool_streak:'Chuỗi pooling tiềm năng dài nhất',
  pool_returns:'Số lần pooling tiềm năng trở lại',interventions:'Số lần kiểm chứng',
  surplus:'Thặng dư kinh tế',investor_pnl:'Lãi/lỗ nhà đầu tư',informed_pnl:'Lãi/lỗ nhà đầu tư có tin',
  liquidity_pnl:'Lãi/lỗ nhà đầu tư thanh khoản',
  worst_pool_delta:'Δ pooling bất lợi nhất',worst_mse_delta:'Δ MSE bất lợi nhất',worst_cost_per_turn:'Chi phí / lượt cao nhất'
};
export const ratio = key => /^(trade_rate|capacity_rate|liquidity_fulfillment|hold_pool_given_informed|pool_given_informed|herd_rate|herd_given_informed|wrong_herd_rate|wrong_herd_given_informed|wrong_trade_rate|wrong_trade_given_trade|wrong_informed_given_trade|inventory_util|worst_pool_delta|wrong_price_rate|converged_[125])$/.test(key);
export const fmt = (key, value, delta = false) => ratio(key) ? (delta ? (value == null ? '—' : signed(100 * value, 2) + ' đ.%') : pct(value, 2)) : (delta ? signed(value, 5) : num(value, 5));
export function name(key){
  const known=policies[key]||environments[key]||metricNames[key];
  if(known)return known;
  const measure=/^(converged|first_hit|stable_from|tail|inside)_([125])$/.exec(key);
  if(measure)return ({converged:'Đạt ngưỡng cuối phiên',first_hit:'Lượt chạm ngưỡng đầu tiên',stable_from:'Bắt đầu hội tụ bền vững',
    tail:'Số lượt liên tiếp cuối phiên trong ngưỡng',inside:'Số lượt trong ngưỡng'})[measure[1]]+' · ε='+measure[2];
  const budget=/^pool_voi_budget_(\d+)$/.exec(key);
  if(budget)return 'Pooling + VOI · ngân sách '+budget[1];
  const fixed=/^fixed_(event|sign)_(\d+)$/.exec(key);
  return fixed?'Kiểm chứng '+(fixed[1]==='event'?'biến cố':'chiều biến cố')+' · lượt '+fixed[2]:key;
}
export const action = x => x === 1 ? 'Mua' : x === -1 ? 'Bán' : x === 0 ? 'Đứng ngoài' : '—';
export const actionClass = x => x === 1 ? 'buy' : x === -1 ? 'sell' : x === 0 ? 'hold' : 'missing';
export const mark = x => x === 1 ? '↑' : x === -1 ? '↓' : x === 0 ? '·' : '—';
export function optionList(keys, selected, label = name) {
  return keys.map(key => `<option value="${esc(key)}" ${String(key) === String(selected) ? 'selected' : ''}>${esc(label(key))}</option>`).join('');
}
export async function api(path, body) {
  const response = await fetch(path, body === undefined ? undefined : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || 'Lỗi HTTP ' + response.status);
  return result;
}
const simulationStream='application/x-ndjson';
export async function simulateWithProgress(request, onProgress) {
  const response=await fetch('/api/visual/simulate',{
    method:'POST',headers:{'Content-Type':'application/json',Accept:simulationStream},body:JSON.stringify(request)
  });
  if(!response.ok||!response.headers.get('Content-Type')?.startsWith(simulationStream)){
    const result=await response.json();
    if(!response.ok)throw Error(result.error||'Lỗi HTTP '+response.status);
    return result;
  }
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending='';
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)throw Error('Kết nối bị ngắt trước khi nhận kết quả mô phỏng.');
      const lines=(pending+value).split('\n');
      pending=lines.pop();
      for(const line of lines){
        const message=JSON.parse(line);
        if(message.type==='error')throw Error(message.error);
        if(message.type==='result')return message.result;
        if(message.type==='progress')onProgress(message);
      }
    }
  }finally{reader.releaseLock();}
}
const simulationPhases={
  starting:'Đang chuẩn bị mô phỏng…',simulation:'Đang tính lượt mô phỏng',analysis:'Đang phân tích từng lượt',
  baseline:'Đang tính lượt đối chứng',baseline_analysis:'Đang phân tích phiên đối chứng',
  finalizing:'Đang hoàn tất kết quả…',complete:'Đã hoàn thành mô phỏng'
};
export function simulationProgressMarkup(id){
  return `<div class="simulation-progress" data-simulation-progress="${esc(id)}" hidden>
    <div class="progress-caption"><span data-progress-stage role="status"></span><span data-progress-count></span></div>
    <progress aria-label="Tiến độ mô phỏng"></progress></div>`;
}
export function showSimulationProgress(root, update){
  root.hidden=!update;
  if(!update)return;
  const {phase,done,turns}=update;
  const stage=root.querySelector('[data-progress-stage]'),count=root.querySelector('[data-progress-count]');
  let label=simulationPhases[phase];
  if(done===turns&&phase==='simulation')label='Đang tổng hợp chỉ số phiên mô phỏng';
  if(done===turns&&phase==='baseline')label='Đang tổng hợp chỉ số phiên đối chứng';
  if(stage.textContent!==label)stage.textContent=label;
  const progress=root.querySelector('progress');
  if(phase==='starting'){
    progress.removeAttribute('value');
    count.textContent='';
    return;
  }
  progress.max=phase==='complete'?100:update.total;
  progress.value=phase==='complete'?100:update.completed;
  const percent=Math.floor(100*progress.value/progress.max)+'%';
  count.textContent=turns?`${num(done,0)} / ${num(turns,0)} lượt · ${percent}`:percent;
}
export function download(filename, data, mime = 'application/json') {
  const link = document.createElement('a');
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([typeof data === 'string' ? data : JSON.stringify(data, null, 2)], {type:mime}));
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function readFile(el) {
  const file = el.files[0];
  el.value = '';
  if (!file) return null;
  if (file.size > 100_000_000) throw Error('Tệp vượt giới hạn đọc trong trình duyệt (100 MB).');
  return file.text().then(JSON.parse);
}
let noticeTimer;
export function notice(message, kind = 'info') {
  const settings=document.querySelector('dialog[open] .settings-error');
  if(settings&&kind==='error'){
    settings.textContent=message;settings.hidden=false;return;
  }
  const el = $('notice');
  el.textContent = message;
  el.dataset.kind = kind;
  el.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {el.hidden = true;}, 6500);
}
export function table(head, rows) {
  return '<div class="table-wrap"><table><thead><tr>' + head.map(h => `<th scope="col">${esc(h)}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(row => '<tr>' + row.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>';
}
export async function fullscreen(element) {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (element.classList.contains('expanded-viewport')) return closeExpanded();
  try {
    await element.requestFullscreen();
  } catch {
    element.classList.add('expanded-viewport');
    document.body.classList.add('expanded-view');
    notice('Đã mở rộng trong cửa sổ trình duyệt. Nhấn Esc để thoát.');
  }
}
export function closeExpanded() {
  document.querySelector('.expanded-viewport')?.classList.remove('expanded-viewport');
  document.body.classList.remove('expanded-view');
}
document.addEventListener('keydown', event => {if (event.key==='Escape') closeExpanded();});
export function svgDownload(id, filename) {
  const element = typeof id==='string' ? $(id) : id;
  const svg = element?.matches('svg') ? element : element?.querySelector('svg');
  if (!svg) return notice('Chọn biểu đồ có thể xuất SVG.');
  const clone = svg.cloneNode(true);
  const source = [svg, ...svg.querySelectorAll('*')];
  [clone, ...clone.querySelectorAll('*')].forEach((node, i) => {
    const computed = getComputedStyle(source[i]);
    for (const property of ['fill','stroke','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','font-family','font-size','font-weight','opacity','display']) node.style.setProperty(property, computed.getPropertyValue(property));
  });
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
  const markup = new XMLSerializer().serializeToString(clone);
  download(filename, markup, 'image/svg+xml');
}
export const empty = (copy, extra = '') => `<div class="empty"><p>${esc(copy)}</p>${extra}</div>`;

