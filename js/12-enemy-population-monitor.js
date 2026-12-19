// ==================== V573 敵村人口監控：防止介面標題誤判村名 ====================
(function(){
  const KEY='travianEnemyPopulationV99';
  const $=id=>document.getElementById(id);
  const paste=$('enemyPaste'), parseBtn=$('enemyParse'), clearBtn=$('enemyClearPaste');
  const list=$('enemyList'), overview=$('enemyOverview'), status=$('enemyStatus'), preview=$('enemyParsedPreview');
  if(!paste||!parseBtn||!clearBtn||!list||!overview)return;
  // V503：點擊總表中的玩家名稱，跳到該玩家對應村莊的詳細紀錄並展開人口歷史。
  overview.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-enemy-jump]');
    if(!trigger)return;
    const idx=Number(trigger.dataset.enemyJump);
    if(!Number.isInteger(idx)||idx<0)return;
    const target=list.querySelector(`[data-enemy-village-record="${idx}"]`);
    if(!target)return;
    const historyButton=target.querySelector(`[data-view="${idx}"]`);
    const historyBox=document.getElementById('enemyHist_'+idx);
    if(historyButton&&historyBox&&historyBox.style.display==='none')historyButton.click();
    target.classList.remove('enemy-jump-highlight');
    target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
    target.classList.add('enemy-jump-highlight');
    window.setTimeout(()=>target.classList.remove('enemy-jump-highlight'),1900);
  });
  let data=[];
  try{data=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(data))data=[];}catch(e){data=[];}
  if(!data.length){for(const legacyKey of ['travianEnemyPopulationV98','travianEnemyPopulationV97','travianEnemyPopulationV96','travianEnemyPopulationV92']){try{const legacy=JSON.parse(localStorage.getItem(legacyKey)||'[]');if(Array.isArray(legacy)&&legacy.length){data=legacy;break;}}catch(e){}}}
  // V519：敵村資料寫入後立即讀回核對；失敗不再靜默顯示成功。
  const save=()=>{
    try{
      const serialized=JSON.stringify(data);
      localStorage.setItem(KEY,serialized);
      const verified=localStorage.getItem(KEY);
      if(verified!==serialized)throw new Error('寫入後讀回資料不一致。');
      return {ok:true};
    }catch(error){
      console.error('V519 敵村人口監控保存失敗：',error);
      return {ok:false,error};
    }
  };
  const fmt=n=>Math.round(Number(n)||0).toLocaleString('zh-TW');
  const esc=x=>String(x??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const clean=s=>String(s||'').replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,'').replace(/\\/g,'').trim();
  function keyOf(player,village){return clean(player).toLowerCase()+'||'+clean(village).toLowerCase();}
  function normalizeBlock(b){return clean(b).replace(/\r/g,'');}
  function parseVillages(raw){
    // V95：不再依賴「# 村名」才能解析。Travian 複製內容只要包含
    // 持有人／人口等欄位即可辨識；同時處理方向控制字元、全形分隔符與 Markdown。
    raw=normalizeBlock(raw);
    const headingMatches=[...raw.matchAll(/(?:^|\n)\s*#\s*([^\n]+)$/gm)];
    let blocks=[];
    if(headingMatches.length){
      for(let i=0;i<headingMatches.length;i++){
        const start=headingMatches[i].index+(headingMatches[i][0].startsWith('\n')?1:0);
        const end=i+1<headingMatches.length?headingMatches[i+1].index:raw.length;
        blocks.push(raw.slice(start,end));
      }
    }else{
      blocks=[raw];
    }

    const cleanField=x=>clean(x)
      .replace(/\[\*\*(.*?)\*\*\]\([^)]*\)/g,'$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g,'$1')
      .replace(/\*\*(.*?)\*\*/g,'$1')
      .trim();
    const get=(block,label)=>{
      const re=new RegExp('(?:^|\\n)\\s*'+label+'\\s*[:：]\\s*([^\\n]+)','im');
      const m=block.match(re); return m?cleanField(m[1]):'';
    };
    // Travian page sections can be copied as markdown headings. These are UI
    // labels, not village names, and must never become monitoring records.
    const nonVillageHeadings=new Set([
      'privacy settings','privacy','account settings','settings','overview',
      'village overview','player profile','profile','statistics','alliance',
      'resources','troops','map','messages','reports','buildings',
      '隱私設定','隱私设置','帳號設定','账号设置','設定','设置',
      '總覽','总览','村莊總覽','村庄总览','玩家檔案','玩家档案'
    ]);
    const isNonVillageHeading=value=>nonVillageHeadings.has(
      cleanField(value).replace(/^#+\\s*/,'').replace(/[：:]$/,'').replace(/\\s+/g,' ').toLocaleLowerCase()
    );
    const out=[];

    for(const block0 of blocks){
      const block=normalizeBlock(block0);
      let heading=(block.match(/^#\s*(.+)$/m)||[])[1]||'';
      heading=cleanField(heading).replace(/[−﹣－–—]/g,'-');
      if(heading && isNonVillageHeading(heading)) continue;

      // 若標題被 Travian 複製流程吃掉，從整段文字第一個有效行補抓村名。
      if(!heading){
        const first=block.split('\\n').map(x=>clean(x).trim()).find(x=>
          x && !/^(派遣部隊|派遣商人|加入掠奪清單|資源分配|種族|公會|持有人|人口|距離)/.test(x) &&
          !isNonVillageHeading(x)
        );
        if(first && !/^(中心地圖|顯示村莊報告)$/.test(first)) heading=first;
      }

      let village=heading, coords='';
      let cm=heading.match(/\\(\\s*(-?\\d+)\\s*[|｜]\\s*(-?\\d+)\\s*\\)\\s*$/);
      if(cm){ coords=`${cm[1]}|${cm[2]}`; village=heading.slice(0,cm.index).trim(); }
      else {
        // Some copied overview rows put coordinates outside parentheses:
        // "0 (主村) | -141|109".
        cm=heading.match(/^(.*?)\\s*[|｜]\\s*(-?\\d+)\\s*[|｜]\\s*(-?\\d+)\\s*$/);
        if(cm){ coords=`${cm[2]}|${cm[3]}`; village=cm[1].trim(); }
      }
      if(isNonVillageHeading(village)) continue;
      const roleMatch=village.match(/\\(([^()]*)\\)\\s*$/);
      const role=(roleMatch?.[1]||'').trim();
      if(roleMatch) village=village.slice(0,roleMatch.index).trim();
      if(roleMatch) village=village.slice(0,roleMatch.index).trim();

      const tribe=get(block,'種族');
      const alliance=get(block,'公會');
      const player=get(block,'持有人');
      const popm=block.match(/(?:^|\n)\s*人口\s*[:：]\s*(?:\*\*\s*)?([0-9][0-9,]*)/i);
      const population=popm?parseInt(popm[1].replace(/,/g,''),10):NaN;
      const distm=block.match(/距離\s*[:：]\s*(?:\*\*\s*)?([0-9.]+)\s*資源田/i);
      const distance=distm?Number(distm[1]):null;
      const vidm=block.match(/report\/overview\?villageId=(\d+)/i);
      const villageId=vidm?vidm[1]:'';
      const pidm=block.match(/profile\/(\d+)/i);
      const playerId=pidm?pidm[1]:'';
      const aidm=block.match(/alliance\/(\d+)/i);
      const allianceId=aidm?aidm[1]:'';
      const dispatchm=block.match(/https?:\/\/[^\s)]+\/building\?id=16[^\s)]*targetMapId=(\d+)/i);
      const dispatchUrl=dispatchm?dispatchm[0].replace(/\\/g,''):'';
      const mapm=block.match(/https?:\/\/[^\s)]+\/map\?x=([^&\s]+)&y=([^\s)]+)/i);
      const mapUrl=mapm?mapm[0].replace(/\\/g,''):'';
      let resourceRatio='';
      const rm=block.match(/\|\s*([^\n|]+)\s*\|\s*([^\n|]+)\s*\|\s*([^\n|]+)\s*\|\s*([^\n|]+)\s*\|/);
      if(rm && rm.slice(1,5).every(x=>/^\s*\d+\s*$/.test(x))) resourceRatio=rm.slice(1,5).map(x=>clean(x)).join(':');

      // 村名／持有人／人口三者只要成立，就視為有效資料。
      if(player && Number.isFinite(population)){
        if(!village) village='未命名村莊';
        out.push({player,village,role,coords,tribe,alliance,population,distance,villageId,playerId,allianceId,resourceRatio,dispatchUrl,mapUrl});
      }
    }
    return out;
  }
  window.__ttParseEnemyVillagePaste=parseVillages;
  function stats(v){
    const h=v.history||[];if(!h.length)return{cur:0,d1:0,d3:0,d7:0};
    const cur=h[h.length-1].pop;
    const diff=days=>{
      const cut=Date.now()-days*86400000;
      let base=null;
      for(let i=h.length-1;i>=0;i--){
        if(h[i].ts<=cut){base=h[i];break;}
      }
      // 尚未累積滿該時間窗時，使用目前時間窗內最早一筆紀錄。
      // 這樣剛建立／剛更新的敵村也能立即顯示人口變化。
      if(!base) base=h[0];
      return base?cur-base.pop:0;
    };
    return{cur,d1:diff(1),d3:diff(3),d7:diff(7)};
  }
  function statusInfo(v){const s=stats(v);if(s.d1>=50||s.d7>=100)return['🔴 高速成長','red'];if(s.d1>=25||s.d7>=50)return['🟡 發展加速','yellow'];if(s.d1<0)return['🔵 人口下降','blue'];return['🟢 正常',''];}
  function renderOverview(){
    if(!data.length){overview.innerHTML='<div class="enemy-empty">目前還沒有監控資料。把 Travian 村莊資訊貼上並解析即可。</div>';return;}
    const rows=data.map((v,idx)=>({v,s:stats(v),si:statusInfo(v),idx})).sort((a,b)=>b.s.d1-a.s.d1);
    overview.innerHTML=`<div class="enemy-summary-wrap"><table class="enemy-summary-table"><thead><tr><th>玩家</th><th>村莊</th><th>人口</th><th>24h</th><th>3日</th><th>7日</th><th>狀態</th></tr></thead><tbody>${rows.map(x=>{
      const d=(n)=>`${n>=0?'▲':'▼'} ${fmt(Math.abs(n))}`;
      const cls=(n)=>n>0?'enemy-up':n<0?'enemy-down':'';
      return `<tr><td><button type="button" class="enemy-player-jump" data-enemy-jump="${x.idx}" title="跳至此玩家的村莊紀錄並展開人口歷史">${esc(x.v.player)} <span aria-hidden="true">↘</span></button></td><td>${esc(x.v.village)}</td><td><b>${fmt(x.s.cur)}</b></td><td class="${cls(x.s.d1)}">${d(x.s.d1)}</td><td class="${cls(x.s.d3)}">${d(x.s.d3)}</td><td class="${cls(x.s.d7)}">${d(x.s.d7)}</td><td>${x.si[0]}</td></tr>`;
    }).join('')}</tbody></table></div><div class="small" style="margin-top:7px;color:var(--tt-theme-muted)">共 ${rows.length} 座村莊｜24h 變化由新到舊排序</div>`;
  }
  function renderList(){
    if(!data.length){list.innerHTML='<div class="enemy-empty">還沒有敵村紀錄。</div>';return;}
    // 同一玩家的不同村莊集中在同一張玩家卡片內；每座村莊仍保留自己的歷史人口。
    const groups=[];
    const map=new Map();
    data.forEach((v,idx)=>{
      const pk=(v.playerId?`id:${v.playerId}`:`name:${clean(v.player).toLowerCase()}`);
      if(!map.has(pk)){const g={player:v.player,playerId:v.playerId,villages:[]};map.set(pk,g);groups.push(g);}
      map.get(pk).villages.push({v,idx});
    });
    list.innerHTML=groups.map((g,gi)=>{
      const total=g.villages.reduce((sum,x)=>sum+stats(x.v).cur,0);
      const latest=Math.max(...g.villages.map(x=>x.v.history?.[x.v.history.length-1]?.ts||0));
      const abnormal=g.villages.filter(x=>['red','yellow'].includes(statusInfo(x.v)[1])).length;
      return `<div class="enemy-card" style="margin-bottom:14px">
        <div class="enemy-head">
          <div><div class="enemy-name">👤 ${esc(g.player)} <span style="font-size:12px;font-weight:600">｜${g.villages.length} 座村莊</span></div>
          <div class="enemy-meta">${g.playerId?'玩家 ID '+esc(g.playerId)+'｜':''}目前總人口 ${fmt(total)}｜${latest?'最後更新 '+new Date(latest).toLocaleString('zh-TW',{hour12:false}):''}</div></div>
          <div class="enemy-flat"><b>${abnormal?`🚨 ${abnormal} 座異常發展`:'🟢 監控中'}</b></div>
        </div>
        <div class="enemy-rank" style="margin-top:10px"><b>🏰 村莊</b></div>
        ${g.villages.map(({v,idx})=>{
          const s=stats(v),si=statusInfo(v),last=v.history?.[v.history.length-1];
          return `<div class="enemy-card enemy-village-jump-target" data-enemy-village-record="${idx}" style="margin-top:8px;background:transparent">
            <div class="enemy-head"><div><div class="enemy-name">🏰 ${esc(v.village)} ${v.role?'｜'+esc(v.role):''}</div>
            <div class="enemy-meta">${esc([v.coords,v.tribe,v.alliance,v.distance!=null?'距離 '+v.distance:v.resourceRatio?'資源 '+v.resourceRatio:''].filter(Boolean).join('｜'))}${last?'｜最後更新 '+new Date(last.ts).toLocaleString('zh-TW',{hour12:false}):''}</div></div>
            <div class="${si[1]==='red'?'enemy-down':si[1]==='blue'?'enemy-up':'enemy-flat'}"><b>${si[0]}</b></div></div>
            <div class="enemy-grid"><div class="enemy-metric"><div class="k">目前人口</div><div class="v">${fmt(s.cur)}</div></div><div class="enemy-metric"><div class="k">24h</div><div class="v ${s.d1>0?'enemy-up':s.d1<0?'enemy-down':''}">${s.d1>=0?'▲':'▼'} ${fmt(Math.abs(s.d1))}</div></div><div class="enemy-metric"><div class="k">3日</div><div class="v ${s.d3>0?'enemy-up':s.d3<0?'enemy-down':''}">${s.d3>=0?'▲':'▼'} ${fmt(Math.abs(s.d3))}</div></div><div class="enemy-metric"><div class="k">7日</div><div class="v ${s.d7>0?'enemy-up':s.d7<0?'enemy-down':''}">${s.d7>=0?'▲':'▼'} ${fmt(Math.abs(s.d7))}</div></div></div>
            ${si[1]?`<div class="enemy-alert ${si[1]}">${si[0]}：人口變化只是發展訊號，不能單獨證明爆兵或出兵。</div>`:''}
            <div class="enemy-actions">${v.mapUrl?`<button class="enemy-mini" data-dispatch-map="${idx}">⚔️ 發兵</button>`:''}<button class="secondary enemy-mini" data-view="${idx}">📜 查看歷史</button><button class="secondary enemy-mini" data-delete="${idx}">🗑️ 刪除村莊</button></div><div id="enemyHist_${idx}" style="display:none"></div>
          </div>`;
        }).join('')}
      </div>`;
    }).join('');
    list.querySelectorAll('[data-dispatch-map]').forEach(btn=>btn.addEventListener('click',()=>{const v=data[Number(btn.dataset.dispatchMap)];if(v?.mapUrl)window.open(v.mapUrl,'_blank');}));
    list.querySelectorAll('[data-map]').forEach(btn=>btn.addEventListener('click',()=>{const v=data[Number(btn.dataset.map)];if(v?.mapUrl)window.open(v.mapUrl,'_blank');}));
    list.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{const i=Number(btn.dataset.view),box=$('enemyHist_'+i);if(box.style.display==='none'){box.style.display='block';box.innerHTML=`<table class="enemy-table"><thead><tr><th>時間</th><th>人口</th><th>變化</th></tr></thead><tbody>${(data[i].history||[]).slice().reverse().map((x,j,a)=>{const prev=a[j+1]?.pop,d=prev==null?null:x.pop-prev;return `<tr><td>${new Date(x.ts).toLocaleString('zh-TW',{hour12:false})}</td><td>${fmt(x.pop)}</td><td class="${d>0?'enemy-up':d<0?'enemy-down':''}">${d==null?'—':(d>=0?'▲ ':'▼ ')+fmt(Math.abs(d))}</td></tr>`}).join('')}</tbody></table>`;btn.textContent='🔼 收起歷史';}else{box.style.display='none';btn.textContent='📜 查看歷史';}}));
    list.querySelectorAll('[data-delete]').forEach(btn=>btn.addEventListener('click',()=>{if(confirm('確定刪除這座村莊的全部人口歷史？')){data.splice(Number(btn.dataset.delete),1);save();render();}}));
  }
  function render(){renderOverview();renderList();}
  function previewParsed(rows){
    if(!rows.length){preview.innerHTML='';return;}
    preview.innerHTML=`<div style="border:1px solid var(--tt-theme-border-strong);border-radius:12px;padding:10px"><b>🔎 解析到 ${rows.length} 座村莊</b><div class="small" style="margin-top:5px">${rows.map(x=>`${esc(x.player)}｜${esc(x.village)}｜人口 ${fmt(x.population)}${x.coords?'｜'+esc(x.coords):''}`).join('<br>')}</div></div>`;
  }
  parseBtn.addEventListener('click',()=>{
    const rows=parseVillages(paste.value);
    if(!rows.length){status.textContent='⚠️ 沒有辨識到完整的村莊資料。請把 Travian 村莊資訊整段貼上。';preview.innerHTML='';return;}
    // 先保留完整快照；若瀏覽器拒絕寫入，還原記憶體資料並保留貼上文字。
    const previousData=JSON.parse(JSON.stringify(data));
    const now=Date.now();
    let createdCount=0,updatedCount=0,unchangedPopulationCount=0,historyAddedCount=0;
    rows.forEach(r=>{
      const k=keyOf(r.player,r.village);
      let item=data.find(x=>x.key===k);
      if(!item){item={key:k,player:r.player,village:r.village,history:[]};data.push(item);createdCount++;}
      else updatedCount++;
      if(!Array.isArray(item.history))item.history=[];
      Object.assign(item,{player:r.player,village:r.village,role:r.role,coords:r.coords,tribe:r.tribe,alliance:r.alliance,distance:r.distance,villageId:r.villageId,playerId:r.playerId,allianceId:r.allianceId,resourceRatio:r.resourceRatio,dispatchUrl:r.dispatchUrl||item.dispatchUrl||'',mapUrl:r.mapUrl||item.mapUrl||''});
      const last=item.history[item.history.length-1];
      if(!last||Number(last.pop)!==Number(r.population)){item.history.push({ts:now,pop:r.population});historyAddedCount++;}
      else unchangedPopulationCount++;
      item.history=item.history.slice(-60);
    });
    const saved=save();
    if(!saved.ok){
      data=previousData;
      const reason=saved.error?.name==='QuotaExceededError'
        ?'瀏覽器儲存空間不足（QuotaExceededError）'
        :String(saved.error?.message||saved.error||'未知儲存錯誤');
      status.textContent=`⛔ 已辨識 ${rows.length} 座村莊，但未能確認保存成功：${reason}。貼上內容已保留，請先匯出／清理空間後重試。`;
      previewParsed(rows);
      render();
      return;
    }
    paste.value='';
    previewParsed(rows);
    status.textContent=`✅ 已成功寫入並讀回核對 ${rows.length} 座村莊｜新增 ${createdCount} 座・更新 ${updatedCount} 座・人口未變 ${unchangedPopulationCount} 座・新增人口歷史 ${historyAddedCount} 筆。相同玩家＋村名會更新原紀錄，不會重複建立。`;
    render();
  });
  clearBtn.addEventListener('click',()=>{paste.value='';preview.innerHTML='';status.textContent='已清除貼上內容。';});

  // V163：一鍵刪除全部監控
  const deleteAllBtn=$('enemyDeleteAll');
  if(deleteAllBtn){
    deleteAllBtn.addEventListener('click',()=>{
      if(!data.length){
        status.textContent='目前沒有監控資料。';
        return;
      }
      if(!confirm(`確定要刪除全部 ${data.length} 座監控村莊及其人口歷史嗎？`)) return;
      data=[];
      save();
      render();
      status.textContent='🗑️ 已刪除全部監控資料。';
    });
  }
  render();
})();
