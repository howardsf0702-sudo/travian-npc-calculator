// ==================== V85 多兵種訓練計算機 ====================
(function(){
  // 本模組以元素 ID 取 DOM；主程式的 $ 是 querySelector，不能直接共用。
  const $=id=>document.getElementById(id);
  const rowsEl=document.getElementById('trainRows');
  const resultEl=document.getElementById('trainResult');
  const addBtn=document.getElementById('trainAddRow');
  const calcBtn=document.getElementById('trainCalc');
  if(!rowsEl||!resultEl||!addBtn||!calcBtn)return;

  let rowSeq=0;
  function unitsFor(tribe){ return (TRIBES[tribe]?.units||[]); }
  function fmt(n){return Math.round(n).toLocaleString('zh-TW');}

  function tribeOptions(selected){
    return Object.entries(TRIBES).map(([k,v])=>`<option value="${k}" ${k===selected?'selected':''}>${v.name}</option>`).join('');
  }

  function unitOptions(tribe, selected){
    return unitsFor(tribe).map(u=>`<option value="${u.k}" ${u.k===selected?'selected':''}>${u.n}</option>`).join('');
  }

  function addRow(data={}){
    const id=++rowSeq;
    const tribe=data.tribe||'germanic';
    const unit=data.unit||unitsFor(tribe)[0]?.k||'';
    const qty=data.qty||'';
    const div=document.createElement('div');
    div.className='train-unit-card train-multi-row';
    div.dataset.id=id;
    if(data.costs&&typeof data.costs==='object'){
      try{div.dataset.costs=JSON.stringify({w:Number(data.costs.w),c:Number(data.costs.c),i:Number(data.costs.i),g:Number(data.costs.g)});}catch(e){}
    }
    div.innerHTML=`
      <div class="train-grid">
        <div class="train-field">
          <label>部族</label>
          <select class="train-tribe">${tribeOptions(tribe)}</select>
        </div>
        <div class="train-field">
          <label>兵種</label>
          <select class="train-unit">${unitOptions(tribe,unit)}</select>
        </div>
      </div>
      <div style="display:flex;gap:8px;align-items:end;margin-top:9px">
        <div class="train-field" style="flex:1">
          <label>生產數量</label>
          <input class="train-count" type="number" min="1" step="1" inputmode="numeric" placeholder="例如 5000" value="${qty}">
          <div class="train-qty-presets">
            ${[50,100,150,200,250,300,500,1000].map(n=>`<button type="button" class="train-qty-preset" data-qty="${n}">${n}</button>`).join('')}
          </div>
        </div>
        <button type="button" class="train-remove secondary" style="width:auto;min-height:42px;padding:8px 12px">刪除</button>
      </div>`;
    rowsEl.appendChild(div);

    const tribeEl=div.querySelector('.train-tribe');
    const unitEl=div.querySelector('.train-unit');
    tribeEl.addEventListener('change',()=>{
      unitEl.innerHTML=unitOptions(tribeEl.value);
      delete div.dataset.costs;
      // 變更部族或兵種後改用 TRIBES 原始成本。
    });
    unitEl.addEventListener('change',()=>{delete div.dataset.costs;});
    div.querySelector('.train-count').addEventListener('input',()=>{});
    div.querySelectorAll('.train-qty-preset').forEach(btn=>{
      btn.addEventListener('click',()=>{
        const countEl=div.querySelector('.train-count');
        countEl.value=btn.dataset.qty;
        countEl.dispatchEvent(new Event('input',{bubbles:true}));
        // 點快速數量後不要重新 focus 輸入框，避免 iPhone 鍵盤再次彈出。
        countEl.blur();
        if(document.activeElement && document.activeElement !== document.body){
          try{ document.activeElement.blur(); }catch(e){}
        }
      });
    });
    div.querySelector('.train-remove').addEventListener('click',()=>{
      if(rowsEl.children.length<=1){
        div.querySelector('.train-count').value='';
        return;
      }
      div.remove();
    });
  }

  function readRows(){
    return [...rowsEl.querySelectorAll('.train-multi-row')].map(row=>{
      const tribe=row.querySelector('.train-tribe').value;
      const key=row.querySelector('.train-unit').value;
      const qty=Math.floor(Number(row.querySelector('.train-count').value)||0);
      const base=unitsFor(tribe).find(x=>x.k===key);
      let u=base;
      if(base&&row.dataset.costs){
        try{
          const costs=JSON.parse(row.dataset.costs);
          if(['w','c','i','g'].every(k=>Number.isFinite(Number(costs[k]))&&Number(costs[k])>=0))u={...base,...costs};
        }catch(e){}
      }
      return {tribe,key,qty,u};
    }).filter(x=>x.u&&x.qty>0);
  }

  // V344：常用訓練模板，保存在目前瀏覽器；可儲存多兵種與數量並一鍵套用。
  const TEMPLATE_KEY='travian_training_templates_v344';
  const templateNameEl=$('trainTemplateName');
  const templateSaveBtn=$('trainTemplateSave');
  const templateListEl=$('trainTemplateList');
  const templateCountEl=$('trainTemplateCount');
  let templates=[];
  try{
    const parsed=JSON.parse(localStorage.getItem(TEMPLATE_KEY)||'[]');
    if(Array.isArray(parsed)) templates=parsed.filter(x=>x&&typeof x.name==='string'&&Array.isArray(x.rows)).slice(0,20);
  }catch(e){templates=[];}
  const escTemplate=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  function persistTemplates(){
    try{localStorage.setItem(TEMPLATE_KEY,JSON.stringify(templates));}catch(e){}
    renderTemplates();
  }
  function renderTemplates(){
    if(!templateListEl)return;
    if(templateCountEl)templateCountEl.textContent=`${templates.length} / 20`;
    if(!templates.length){
      templateListEl.innerHTML='<div class="train-template-empty">尚無常用模板。先設定兵種與數量，再按「儲存目前配置」；之後即可一鍵套用。</div>';
      return;
    }
    templateListEl.innerHTML=templates.map((t,i)=>{
      const desc=(t.rows||[]).map(r=>`${escTemplate(TRIBES[r.tribe]?.name||r.tribe)}｜${escTemplate(unitsFor(r.tribe).find(u=>u.k===r.unit)?.n||r.unit)} × ${fmt(r.qty)}`).join('、');
      return `<div class="train-template-item" data-template-index="${i}">
        <div class="train-template-info"><b>${escTemplate(t.name)}</b><small>${desc}</small></div>
        <div class="train-template-actions">
          <button type="button" class="train-template-apply" data-template-action="apply" data-template-index="${i}">套用</button>
          <button type="button" class="train-template-delete" data-template-action="delete" data-template-index="${i}" aria-label="刪除模板">刪除</button>
        </div>
      </div>`;
    }).join('');
  }

  // V486：雲端下載後重新載入模板資料並更新畫面。
  window.__travianRestoreTrainingTemplates=function(){
    try{
      const parsed=JSON.parse(localStorage.getItem(TEMPLATE_KEY)||'[]');
      templates=Array.isArray(parsed)
        ? parsed.filter(x=>x&&typeof x.name==='string'&&Array.isArray(x.rows)).slice(0,20)
        : [];
    }catch(e){templates=[];}
    renderTemplates();
  };

  function saveCurrentTemplate(){
    const name=(templateNameEl?.value||'').trim();
    const rows=readRows().map(x=>({tribe:x.tribe,unit:x.key,qty:x.qty,costs:{w:x.u.w,c:x.u.c,i:x.u.i,g:x.u.g}}));
    if(!name){templateNameEl?.focus();templateNameEl?.setCustomValidity('請先輸入模板名稱');templateNameEl?.reportValidity();return;}
    templateNameEl.setCustomValidity('');
    if(!rows.length){alert('請先設定至少一組兵種與生產數量，再儲存模板。');return;}
    const existing=templates.findIndex(t=>t.name.toLowerCase()===name.toLowerCase());
    if(existing>=0){
      templates[existing]={name,rows,updatedAt:Date.now()};
      const updated=templates.splice(existing,1)[0];
      templates.unshift(updated);
    }else{
      if(templates.length>=20){alert('最多可儲存 20 個模板，請先刪除不常用的模板。');return;}
      templates.unshift({name,rows,createdAt:Date.now()});
    }
    persistTemplates();
    templateNameEl.value='';
    templateNameEl.placeholder='已儲存！可繼續輸入下一個模板名稱';
  }
  function applyTemplate(index){
    const t=templates[index];
    if(!t)return;
    rowsEl.innerHTML='';
    let restored=0;
    (t.rows||[]).forEach(r=>{
      const units=unitsFor(r.tribe);
      const unit=units.some(u=>u.k===r.unit)?r.unit:units[0]?.k;
      if(!unit)return;
      addRow({tribe:r.tribe,unit,qty:Math.max(0,Math.floor(Number(r.qty)||0))||'',costs:r.costs});
      restored++;
    });
    if(!restored){addRow();return;}
    calculate();
    const firstCount=rowsEl.querySelector('.train-count');
    if(firstCount)firstCount.blur();
  }
  templateSaveBtn?.addEventListener('click',saveCurrentTemplate);
  templateNameEl?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveCurrentTemplate();}});
  templateNameEl?.addEventListener('input',()=>templateNameEl.setCustomValidity(''));
  templateListEl?.addEventListener('click',e=>{
    const btn=e.target.closest('[data-template-action]');
    if(!btn)return;
    const index=Number(btn.dataset.templateIndex);
    if(btn.dataset.templateAction==='apply')applyTemplate(index);
    if(btn.dataset.templateAction==='delete'){
      templates.splice(index,1);
      persistTemplates();
    }
  });
  renderTemplates();

  const HISTORY_KEY='travian_training_history_v89';
  let lastSnapshot='';
  let recordTimer=null;
  let history=[];
  try{history=JSON.parse(localStorage.getItem(HISTORY_KEY)||'[]'); if(!Array.isArray(history))history=[];}catch(e){history=[];}
  function saveHistory(){try{localStorage.setItem(HISTORY_KEY,JSON.stringify(history.slice(0,5)));}catch(e){}}
  function snapshotOf(data){return JSON.stringify(data.map(x=>({tribe:x.tribe,unit:x.key,qty:x.qty})));}
  const TRAIN_STOCK_KEY='travian_training_available_resources_v1';
  const stockInputs={
    w:$('trainStockWood'),c:$('trainStockClay'),i:$('trainStockIron'),g:$('trainStockCrop')
  };
  let available={w:0,c:0,i:0,g:0};
  try{
    const saved=JSON.parse(localStorage.getItem(TRAIN_STOCK_KEY)||'{}');
    Object.keys(available).forEach(k=>available[k]=Math.max(0,Math.floor(Number(saved[k])||0)));
  }catch(e){}
  Object.entries(stockInputs).forEach(([k,el])=>{
    if(!el)return;
    el.value=available[k] > 0 ? String(available[k]) : '';
    el.addEventListener('input',()=>{
      if(el.dataset)el.dataset.ttManualOverride='true';
      available[k]=Math.max(0,Math.floor(Number(el.value)||0));
      try{localStorage.setItem(TRAIN_STOCK_KEY,JSON.stringify(available));}catch(e){}
      if(readRows().length)renderHistory(readRows());
      const stockStatus=$('trainStockCalculateStatus');
      if(stockStatus)stockStatus.textContent='資源數值已更新；確認四項數量後，按「計算產兵」產生最新建議。';
      if(window.__ttLastTrainingVillageSnapshot && typeof window.__ttUpdateTrainingQueuePlanner === 'function') {
        window.__ttUpdateTrainingQueuePlanner(window.__ttLastTrainingVillageSnapshot);
      }
    });
  });
  $('trainStockClear')?.addEventListener('click',()=>{
    Object.entries(stockInputs).forEach(([k,el])=>{available[k]=0;if(el){el.value='';if(el.dataset)el.dataset.ttManualOverride='true';}});
    try{localStorage.setItem(TRAIN_STOCK_KEY,JSON.stringify(available));}catch(e){}
    const stockStatus=$('trainStockCalculateStatus');
    if(stockStatus)stockStatus.textContent='四項資源已清空；請重新輸入後再計算。';
    if(readRows().length)renderHistory(readRows());
    if(window.__ttLastTrainingVillageSnapshot && typeof window.__ttUpdateTrainingQueuePlanner === 'function') {
      window.__ttUpdateTrainingQueuePlanner(window.__ttLastTrainingVillageSnapshot);
    }
  });

  // 手機版：明確提交四項手動資源，觸發五條生產線的既有佇列最佳化。
  $('trainStockCalculate')?.addEventListener('click',()=>{
    const status=$('trainStockCalculateStatus');
    const snapshot=window.__ttLastTrainingVillageSnapshot;
    const say=message=>{if(status)status.textContent=message;};
    if(!snapshot){
      say('請先貼上 Travian 訓練頁面全文，讓系統讀取目前村莊與五條生產線倒數。');
      return;
    }
    if(!snapshot.activeQueue){
      say('目前尚未選定可計算的村莊；請先在貼上資料的解析結果中選擇本次村莊。');
      return;
    }
    const submitted={};
    const labels={w:'木材',c:'泥磚',i:'鐵',g:'糧食'};
    for(const [key,field] of Object.entries(stockInputs)){
      const raw=String(field?.value??'').trim();
      const value=Number(raw);
      if(raw===''||!Number.isSafeInteger(value)||value<0){
        say('請確認木材、泥磚、鐵、糧食四項都已輸入有效的非負整數。');
        field?.focus();
        return;
      }
      submitted[key]=value;
    }
    if(typeof window.__ttUpdateTrainingQueuePlanner!=='function'){
      say('產兵計算模組尚未載入；請重新整理頁面後再試。');
      return;
    }
    Object.entries(stockInputs).forEach(([key,field])=>{
      available[key]=submitted[key];
      if(field?.dataset)field.dataset.ttManualOverride='true';
    });
    try{localStorage.setItem(TRAIN_STOCK_KEY,JSON.stringify(available));}catch(e){}
    const plan=window.__ttUpdateTrainingQueuePlanner(snapshot);
    if(!plan?.ok){
      say(plan?.reason||'目前資料不足，尚無法產生產兵建議；請檢查村莊訓練資料。');
      return;
    }
    if(!Array.isArray(plan.recommendations)||!plan.recommendations.length){
      say('已完成分析，但目前沒有可追加的兵量。請檢查排程可用兵種勾選、訓練倒數與資源數量；輸入先予以保留。');
      return;
    }

    // 計算結果已寫入佇列建議區，清空本次欄位與裝置暫存，避免誤用舊資源。
    Object.entries(stockInputs).forEach(([key,field])=>{
      available[key]=0;
      if(field){field.value='';if(field.dataset)field.dataset.ttManualOverride='false';}
    });
    try{localStorage.removeItem(TRAIN_STOCK_KEY);}catch(e){}
    const total=plan.recommendations.reduce((sum,item)=>sum+Number(item.quantity||0),0);
    say('✓ 已依本次手動資源完成計算，共建議訓練 '+total.toLocaleString('zh-TW')+' 隻；結果保留在上方「五條生產線最終訓練建議」，本次資源欄位已清空。');
    requestAnimationFrame(()=>{
      const target=$('trainQueueOptimizer')||$('trainQueueOptimizerContent');
      target?.scrollIntoView({behavior:'smooth',block:'start'});
    });
  });
  function renderCurrent(data){
    if(!data.length){return "";}
    const total={w:0,c:0,i:0,g:0};
    data.forEach(x=>{total.w+=x.u.w*x.qty; total.c+=x.u.c*x.qty; total.i+=x.u.i*x.qty; total.g+=x.u.g*x.qty;});
    const keys=[
      ['w','🌲 木材'],['c','🧱 泥磚'],['i','⛓️ 鐵'],['g','🌾 糧食']
    ];
    const have={};
    keys.forEach(([k])=>have[k]=Math.max(0,Math.floor(Number(available[k])||0)));
    const shortage={};
    keys.forEach(([k])=>shortage[k]=Math.max(0,total[k]-have[k]));
    const surplus={};
    keys.forEach(([k])=>surplus[k]=Math.max(0,have[k]-total[k]));
    const grand=total.w+total.c+total.i+total.g;
    const netGrand=shortage.w+shortage.c+shortage.i+shortage.g;
    const deficitCount=keys.filter(([k])=>shortage[k]>0).length;
    const resourceCard=([k,label])=>{
      const enough=shortage[k]===0;
      const ratio=total[k]>0?Math.min(100,Math.round(have[k]/total[k]*100)):100;
      const balance=enough?surplus[k]:shortage[k];
      return `<div class="train-current-resource ${enough?'is-enough':'is-short'}">
        <div class="train-resource-top"><span>${label}</span><em>${enough?'庫存足夠':'資源不足'}</em></div>
        <div class="train-resource-stats">
          <div><span>訓練需求</span><b>${fmt(total[k])}</b></div>
          <div><span>目前庫存</span><b>${fmt(have[k])}</b></div>
        </div>
        <div class="train-coverage-track" role="img" aria-label="庫存覆蓋需求 ${ratio}%"><i style="width:${ratio}%"></i></div>
        <div class="train-resource-footer"><span>${enough?'預計剩餘':'還需補足'}</span><strong>${fmt(balance)}</strong></div>
      </div>`;
    };
    return `<section class="card train-current-card">
      <div class="title">📦 訓練資源需求與庫存比較</div>
      <div class="train-current-status ${deficitCount?'has-shortage':'all-covered'}">
        <b>${deficitCount?`⚠️ 有 ${deficitCount} 種資源不足`:'✓ 目前庫存足以支應本次訓練'}</b>
        <span>${deficitCount?'下方列出各項仍需補足的數量。':'下方列出各項訓練完成後的預計剩餘庫存。'}</span>
      </div>
      <div class="train-current-grid">${keys.map(resourceCard).join('')}</div>
      <div class="train-current-grand">
        <span>訓練總需求：${fmt(grand)}</span>
        <strong class="train-grand-note">${deficitCount?`尚需補足：${fmt(netGrand)}`:`庫存足夠 · 無需額外補充`}</strong>
      </div>
    </section>`;
  }
  function renderHistory(dataForCurrent=[]){
    const current=renderCurrent(dataForCurrent);
    const historyHtml=!history.length?"":`<section class="card train-history-card">
      <div class="title">🕘 最近 5 筆兵力計算</div>
      <div class="small" style="margin:-4px 0 10px;color:var(--tt-theme-muted)">保留最近 5 筆兵力計算紀錄，不影響上方目前正在計算的數據。</div>
      <div class="train-history-list">${history.map((r,i)=>`
        <div class="train-history-item">
          <div class="train-history-head"><b>第 ${i+1} 筆</b><span>${r.time}</span></div>
          <div class="train-history-units">${r.units.map(x=>`${x.tribe}｜${x.unit} × ${fmt(x.qty)}`).join('<br>')}</div>
          <div class="train-history-res">🌲 ${fmt(r.total.w)}　🧱 ${fmt(r.total.c)}　⛓️ ${fmt(r.total.i)}　🌾 ${fmt(r.total.g)}</div>
          <div class="train-history-grand">總資源：${fmt(r.grand)}</div>
        </div>`).join('')}</div>
    </section>`;
    resultEl.innerHTML=current+historyHtml;
  }
  function recordCalculation(data){
    const snap=snapshotOf(data);
    if(!data.length||snap===lastSnapshot)return;
    lastSnapshot=snap;
    const total={w:0,c:0,i:0,g:0};
    data.forEach(x=>{total.w+=x.u.w*x.qty; total.c+=x.u.c*x.qty; total.i+=x.u.i*x.qty; total.g+=x.u.g*x.qty;});
    const grand=total.w+total.c+total.i+total.g;
    const units=data.map(x=>({tribe:TRIBES[x.tribe].name,unit:x.u.n,qty:x.qty}));
    const rec={time:new Date().toLocaleString('zh-TW',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}),units,total,grand};
    history=[rec,...history.filter(x=>JSON.stringify(x.units)!==JSON.stringify(units))].slice(0,5);
    saveHistory();
  }
  const ATK_SOURCE_MEMORY_KEY="travian_attack_source_coord_memory";
  const ATK_ARRIVAL_MEMORY_KEY="travian_attack_arrival_memory";
  const ATK_ARRIVAL_DATE_MEMORY_KEY="travian_attack_arrival_date_memory";
  const ATK_ARRIVAL_TAIWAN_MEMORY_KEY="travian_attack_arrival_taiwan_memory";
  const ATK_ARRIVAL_TAIWAN_DATE_MEMORY_KEY="travian_attack_arrival_taiwan_date_memory";
  const ATK_ARENA_MEMORY_KEY="travian_attack_arena_memory";

  function dateInTimeZone(timeZone){
    const parts=new Intl.DateTimeFormat('en-CA',{
      timeZone,year:'numeric',month:'2-digit',day:'2-digit'
    }).formatToParts(new Date());
    const values={};
    parts.forEach(p=>{if(p.type!=='literal')values[p.type]=p.value;});
    return values.year+'-'+values.month+'-'+values.day;
  }

  // 預設以伺服器 UTC+0 與台灣 UTC+8 的「今天」填入，使用者仍可自行改日期。
  if($('atkArrivalDate') && !$('atkArrivalDate').value)$('atkArrivalDate').value=dateInTimeZone('UTC');
  if($('atkArrivalTaiwanDate') && !$('atkArrivalTaiwanDate').value)$('atkArrivalTaiwanDate').value=dateInTimeZone('Asia/Taipei');
  function loadAttackMemory(){
    const sourceMem=localStorage.getItem(ATK_SOURCE_MEMORY_KEY);
    const arrivalMem=localStorage.getItem(ATK_ARRIVAL_MEMORY_KEY);
    const arrivalDateMem=localStorage.getItem(ATK_ARRIVAL_DATE_MEMORY_KEY);
    const arrivalTaiwanMem=localStorage.getItem(ATK_ARRIVAL_TAIWAN_MEMORY_KEY);
    const arrivalTaiwanDateMem=localStorage.getItem(ATK_ARRIVAL_TAIWAN_DATE_MEMORY_KEY);
    const arenaMem=localStorage.getItem(ATK_ARENA_MEMORY_KEY);
    $("rememberAtkSource").checked=sourceMem!==null;
    $("rememberAtkArrival").checked=arrivalMem!==null || arrivalDateMem!==null;
    $("rememberAtkArrivalTaiwan").checked=arrivalTaiwanMem!==null || arrivalTaiwanDateMem!==null;
    $("rememberAtkArena").checked=arenaMem!==null;
    if(sourceMem) $("atkSourceCoord").value=sourceMem;
    if(arrivalMem) $("atkArrival").value=arrivalMem;
    if(arrivalDateMem) $("atkArrivalDate").value=arrivalDateMem;
    if(arrivalTaiwanMem) $("atkArrivalTaiwan").value=arrivalTaiwanMem;
    if(arrivalTaiwanDateMem) $("atkArrivalTaiwanDate").value=arrivalTaiwanDateMem;
    if(arenaMem) $("atkArena").value=arenaMem;
  }
  loadAttackMemory();
  $("rememberAtkSource").addEventListener("change",()=>{
    if($("rememberAtkSource").checked) localStorage.setItem(ATK_SOURCE_MEMORY_KEY,$("atkSourceCoord").value.trim());
    else localStorage.removeItem(ATK_SOURCE_MEMORY_KEY);
  });
  $("rememberAtkArrival").addEventListener("change",()=>{
    if($("rememberAtkArrival").checked){
      localStorage.setItem(ATK_ARRIVAL_MEMORY_KEY,$("atkArrival").value.trim());
      localStorage.setItem(ATK_ARRIVAL_DATE_MEMORY_KEY,$("atkArrivalDate").value);
    }else{
      localStorage.removeItem(ATK_ARRIVAL_MEMORY_KEY);
      localStorage.removeItem(ATK_ARRIVAL_DATE_MEMORY_KEY);
    }
  });
  $("atkSourceCoord").addEventListener("change",()=>{
    if($("rememberAtkSource").checked) localStorage.setItem(ATK_SOURCE_MEMORY_KEY,$("atkSourceCoord").value.trim());
  });
  $("atkArrival").addEventListener("change",()=>{
    if($("rememberAtkArrival").checked) localStorage.setItem(ATK_ARRIVAL_MEMORY_KEY,$("atkArrival").value.trim());
  });
  $("atkArrivalDate").addEventListener("change",()=>{
    if($("rememberAtkArrival").checked) localStorage.setItem(ATK_ARRIVAL_DATE_MEMORY_KEY,$("atkArrivalDate").value);
  });
  $("rememberAtkArrivalTaiwan").addEventListener("change",()=>{
    if($("rememberAtkArrivalTaiwan").checked){
      localStorage.setItem(ATK_ARRIVAL_TAIWAN_MEMORY_KEY,$("atkArrivalTaiwan").value.trim());
      localStorage.setItem(ATK_ARRIVAL_TAIWAN_DATE_MEMORY_KEY,$("atkArrivalTaiwanDate").value);
    }else{
      localStorage.removeItem(ATK_ARRIVAL_TAIWAN_MEMORY_KEY);
      localStorage.removeItem(ATK_ARRIVAL_TAIWAN_DATE_MEMORY_KEY);
    }
  });
  $("atkArrivalTaiwan").addEventListener("change",()=>{
    if($("rememberAtkArrivalTaiwan").checked) localStorage.setItem(ATK_ARRIVAL_TAIWAN_MEMORY_KEY,$("atkArrivalTaiwan").value.trim());
  });
  $("atkArrivalTaiwanDate").addEventListener("change",()=>{
    if($("rememberAtkArrivalTaiwan").checked) localStorage.setItem(ATK_ARRIVAL_TAIWAN_DATE_MEMORY_KEY,$("atkArrivalTaiwanDate").value);
  });
  $("rememberAtkArena").addEventListener("change",()=>{
    if($("rememberAtkArena").checked) localStorage.setItem(ATK_ARENA_MEMORY_KEY,$("atkArena").value.trim());
  });
  $("atkArena").addEventListener("change",()=>{
    if($("rememberAtkArena").checked) localStorage.setItem(ATK_ARENA_MEMORY_KEY,$("atkArena").value.trim());
  });
  function calculate(){
    const data=readRows();
    if(!data.length){
      renderHistory([]);
      return;
    }
    renderHistory(data);
    recordCalculation(data);

    // V421：每次按下計算並完成結果顯示後，清空本次輸入的現有資源。
    // 已計算完成的結果保留在畫面與歷史紀錄中；資源欄位及本機記憶歸零，
    // 避免下一次計算誤用上一輪的村莊庫存數字。
    Object.entries(stockInputs).forEach(([k,el])=>{
      available[k]=0;
      if(el){el.value='';if(el.dataset)el.dataset.ttManualOverride='false';}
    });
    try{localStorage.removeItem(TRAIN_STOCK_KEY);}catch(e){}

    // 計算完成後平滑捲動到總資源需求，讓結果立即進入畫面。
    requestAnimationFrame(()=>{
      const target=resultEl.querySelector('.train-current-card')||resultEl;
      target.scrollIntoView({behavior:'smooth',block:'start'});
    });
  }

  // V559：接收五條生產線最終建議，直接建立兵力訓練計畫。
  window.__travianImportTrainingPlan=function(payload){
    if(!payload||!Array.isArray(payload.units)||!payload.units.length)return false;
    const tribe=TRIBES[payload.tribe]?payload.tribe:'germanic';
    const valid=payload.units.filter(x=>unitsFor(tribe).some(u=>u.k===x.unit)&&Number(x.qty)>0);
    if(!valid.length){alert('排程建議中沒有可帶入的有效兵種。');return false;}
    rowsEl.innerHTML='';
    valid.forEach(x=>addRow({tribe,unit:x.unit,qty:Math.max(1,Math.floor(Number(x.qty)||0)),costs:x.costs}));

    const nextStock=payload.available||{};
    Object.entries(stockInputs).forEach(([k,el])=>{
      // 只更新本次排程使用的四種資源；訓練糧食仍獨立保留。
      if(!Object.prototype.hasOwnProperty.call(nextStock,k))return;
      available[k]=Math.max(0,Math.floor(Number(nextStock[k])||0));
      if(el){el.value=String(available[k]);if(el.dataset)el.dataset.ttManualOverride='false';}
    });
    try{localStorage.setItem(TRAIN_STOCK_KEY,JSON.stringify(available));}catch(e){}

    calculate();
    if(payload.note){
      const note=document.createElement('div');
      note.className='npc-import-note';
      note.textContent=payload.note+' 已將本次村莊資源帶入訓練計算器，並計算四種資源需求。';
      resultEl.insertBefore(note,resultEl.firstChild);
    }
    return true;
  };

  addBtn.addEventListener('click',()=>addRow());
  calcBtn.addEventListener('click',calculate);
  addRow();
})();
