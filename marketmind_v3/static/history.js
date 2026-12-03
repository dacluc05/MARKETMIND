import {$, esc, num, name, api, notice, table, download} from './ui.js';
import {jobLabels} from './research.js';
import {renderSimulationComparison} from './analytics.js';

const pageSize=50;
const compareLimit=6;
const dateTime=new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'medium'});

export function setupHistory(scenarioName, openSimulation, openExperiment) {
  const simulationRows=rows=>rows.map(row=>[
    dateTime.format(row.created*1000), scenarioName(row.scenario),
    name(row.policy)+(row.compare?' · Có đối chứng':''), row.seed, num(row.turns,0)
  ]);
  const experimentRows=rows=>rows.map(row=>[
    dateTime.format(row.created*1000), row.merge?`Nhóm hợp nhất ${row.id.slice(0,8)}`:row.question||`Batch ${row.id.slice(0,8)}`,
    jobLabels[row.status]??row.status, `${num(row.done,0)} / ${num(row.total,0)}`
  ]);
  const lists=[
    {id:'saved-simulations',path:'/api/simulations',headers:['Thời điểm','Kịch bản','Cơ chế','Seed','Số lượt'],rows:simulationRows,open:openSimulation,selected:new Set(),limit:pageSize,action:'So sánh các phiên',simulation:true},
    {id:'saved-experiments',path:'/api/jobs',headers:['Thời điểm bắt đầu','Thực nghiệm','Trạng thái','Số phiên'],rows:experimentRows,open:openExperiment,selected:new Set(),limit:30,action:'Kiểm tra hợp nhất'}
  ];

  const rangesText=rs=>rs.map(([a,b])=>a===b?String(a):a+'–'+b).join(', ');
  async function compare(list,button){
    const ids=[...list.selected],output=$(list.id+'-selection');
    button.disabled=true;
    try{
      if(list.simulation){
        const runs=await Promise.all(ids.map(id=>api('/api/simulations/'+id)));
        renderSimulationComparison(output,runs);
      }else{
        const preview=await api('/api/jobs/merge/preview',{ids});
        output.innerHTML=`<section class="panel"><div class="section-title"><h2>Xem trước nhóm hợp nhất</h2></div>
          <p>${preview.compatible?`${num(preview.seeds,0)} seed duy nhất · ${num(preview.predicted_sessions,0)} phiên sau khi loại trùng.`:esc(preview.warning)}
          ${preview.gaps?' Các đoạn seed có khoảng trống.':''}</p>
          ${table(['Batch','Phạm vi seed','Số phiên','Engine','Schema','Mã băm'],preview.sources.map(source=>[
            source.id.slice(0,8),rangesText(source.seed_ranges),source.sessions,source.version,source.schema,source.code_hash]))}
          ${preview.sources.map(source=>`<details><summary>Cấu hình ${esc(source.id.slice(0,8))}</summary><pre>${esc(JSON.stringify(source.config,null,2))}</pre></details>`).join('')}
          ${preview.compatible?`<button type="button" data-confirm-merge>Lưu nhóm hợp nhất</button>`:''}</section>`;
        const confirm=output.querySelector('[data-confirm-merge]');
        if(confirm)confirm.onclick=async()=>{
          confirm.disabled=true;
          try{
            const result=await api('/api/jobs/merge',{ids});
            list.selected.clear();output.replaceChildren();load(list);
            notice(`Đã lưu ${result.sessions} phiên · bỏ ${result.duplicates_removed} bản ghi trùng.`);
            await openExperiment({id:result.id,done:result.sessions,status:'completed'});
          }catch(e){notice(e.message,'error');confirm.disabled=false;}
        };
      }
      output.scrollIntoView({block:'start'});
    }catch(e){notice(e.message,'error');}
    finally{list.syncSelection?.();}
  }

  async function exportSelected(list){
    if(list.exporting||!list.selected.size)return;
    const query=new URLSearchParams();
    for(const id of list.selected)query.append('id',id);
    list.exporting=true;
    list.syncSelection();
    try{
      const response=await fetch(`/api/simulations/export?${query}`);
      if(!response.ok){
        const error=await response.json();
        throw Error(error.error||'Không tải được các phiên đã chọn.');
      }
      download('marketmind-lich-su-mo-phong.zip',await response.blob(),'application/zip');
    }catch(error){notice(error.message,'error');}
    finally{list.exporting=false;list.syncSelection?.();}
  }

  async function load(list, page=0) {
    const root=$(list.id), generation=(list.generation??0)+1;
    list.generation=generation;
    root.setAttribute('aria-busy','true');
    try {
      const entries=await api(`${list.path}?limit=${pageSize}&offset=${page*pageSize}`);
      if(list.generation!==generation)return;
      const selectable=item=>list.simulation||item.status==='completed';
      const body=list.rows(entries).map((cells,i)=>`<tr><td>${selectable(entries[i])?
        `<input type="checkbox" data-select-saved="${i}" aria-label="Chọn kết quả ${esc(entries[i].id.slice(0,8))}" ${list.selected.has(entries[i].id)?'checked':''}>`:''}</td>${cells.map(cell=>`<td>${esc(cell)}</td>`).join('')}
        <td><div class="actions"><button type="button" data-saved-index="${i}">Mở</button>
        ${list.simulation?`<a class="button" href="/api/simulations/${esc(entries[i].id)}/export" download aria-label="Tải JSON phiên seed ${esc(entries[i].seed)}">Tải JSON</a>`:''}</div></td></tr>`).join('');
      root.innerHTML=entries.length?`<div class="table-wrap"><table><thead><tr>
        ${['Chọn',...list.headers,'Thao tác'].map(header=>`<th scope="col">${esc(header)}</th>`).join('')}
        </tr></thead><tbody>${body}</tbody></table></div>`:'<p class="micro">Chưa có kết quả trên trang này.</p>';
      list.syncSelection=null;
      if(entries.length||list.selected.size){
        root.insertAdjacentHTML(list.simulation?'afterbegin':'beforeend',`<div class="actions"><span class="caption" data-selection-count></span>
          ${list.simulation?'<button type="button" data-saved-export>Tải ZIP các phiên đã chọn</button>':''}
          <button type="button" data-saved-action>${esc(list.action)}</button></div>`);
        const action=root.querySelector('[data-saved-action]');
        const exportButton=root.querySelector('[data-saved-export]');
        const count=root.querySelector('[data-selection-count]');
        const sync=list.syncSelection=()=>{
          const size=list.selected.size;
          count.textContent=list.simulation?`Đã chọn ${size} phiên`:`Đã chọn ${size}/${list.limit}`;
          const tooManyToCompare=list.simulation&&size>compareLimit;
          action.disabled=size<2||tooManyToCompare;
          action.title=tooManyToCompare?`Chọn tối đa ${compareLimit} phiên để so sánh.`:'';
          if(exportButton){
            exportButton.disabled=!size||list.exporting;
            exportButton.textContent=list.exporting?'Đang tạo ZIP…':'Tải ZIP các phiên đã chọn';
          }
        };
        root.querySelectorAll('[data-select-saved]').forEach(input=>input.onchange=()=>{
          const entry=entries[Number(input.dataset.selectSaved)];
          if(input.checked&&list.selected.size>=list.limit){
            input.checked=false;notice(`Có thể chọn tối đa ${list.limit} kết quả.`);return;
          }
          if(input.checked)list.selected.add(entry.id);else list.selected.delete(entry.id);
          $(list.id+'-selection').replaceChildren();sync();
        });
        action.onclick=()=>compare(list,action);
        if(exportButton)exportButton.onclick=()=>exportSelected(list);
        sync();
      }
      if(page>0||entries.length===pageSize){
        root.insertAdjacentHTML('beforeend',`<div class="actions">
          <button type="button" data-history-page="${page-1}" ${page===0?'disabled':''}>Trang trước</button>
          <span class="caption">Trang ${page+1}</span>
          <button type="button" data-history-page="${page+1}" ${entries.length<pageSize?'disabled':''}>Trang sau</button></div>`);
      }
      root.querySelectorAll('[data-history-page]').forEach(button=>{
        button.onclick=()=>load(list,Number(button.dataset.historyPage));
      });
      root.querySelectorAll('[data-saved-index]').forEach(button=>{
        button.onclick=async()=>{
          button.disabled=true;
          try{await list.open(entries[Number(button.dataset.savedIndex)]);}
          catch(e){notice(e.message,'error');}
          finally{button.disabled=false;}
        };
      });
    }catch(e){if(list.generation===generation)root.textContent=e.message;}
    finally{if(list.generation===generation)root.removeAttribute('aria-busy');}
  }

  const refresh=()=>lists.forEach(list=>load(list));
  $('refresh-history').onclick=refresh;
  return refresh;
}
