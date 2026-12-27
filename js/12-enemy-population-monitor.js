// ==================== V612 敵軍人口監控：以玩家與座標識別村莊 ====================
(function(){
  const KEY='travianEnemyPopulationV99';
  const $=id=>document.getElementById(id);
  const paste=$('enemyPaste'), clearBtn=$('enemyClearPaste');
  const list=$('enemyList'), overview=$('enemyOverview'), status=$('enemyStatus'), preview=$('enemyParsedPreview');
  if(!paste||!clearBtn||!list||!overview)return;
  // V774：總表中的玩家與警示村莊皆可直接跳轉，並自動展開人口歷史。
  overview.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-enemy-jump]');
    if(!trigger)return;
    const idx=Number(trigger.dataset.enemyJump);
    if(!Number.isInteger(idx)||idx<0||!data[idx])return;
    const search=$('enemySearch');
    if(search&&search.value){
      search.value='';
      renderList();
    }
    const target=list.querySelector(`[data-enemy-village-record="${idx}"]`);
    if(!target)return;
    const details=target.closest('.enemy-village-details');
    if(details)details.open=true;
    const historyButton=target.querySelector(`[data-view="${idx}"]`);
    const historyBox=document.getElementById('enemyHist_'+idx);
    if(historyButton&&historyBox&&historyBox.style.display==='none')historyButton.click();
    target.classList.add('enemy-village-jump-target','enemy-jump-highlight');
    target.scrollIntoView({
      behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',
      block:'center'
    });
    window.setTimeout(()=>target.classList.remove('enemy-jump-highlight'),2200);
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
  function normalizeCoords(value){
    const match=clean(value).replace(/[−﹣－–—]/g,'-').match(/(-?\d+)\s*[|｜]\s*(-?\d+)/);
    return match?String(Number(match[1]))+'|'+String(Number(match[2])):'';
  }
  // A village is a location, not a label: names can repeat across many villages.
  // Prefer the stable player ID, fall back to the player name, then identify by coordinates.
  function keyOf(player,village,coords,playerId,villageId){
    const owner=clean(playerId)?'id:'+clean(playerId):'name:'+clean(player).toLocaleLowerCase();
    const coordinate=normalizeCoords(coords);
    const location=coordinate?'coord:'+coordinate:
      clean(villageId)?'village-id:'+clean(villageId):
      'village:'+clean(village).toLocaleLowerCase();
    return owner+'||'+location;
  }
  function migrateVillageKeys(records){
    const grouped=new Map();
    for(const item of (Array.isArray(records)?records:[])){
      const key=keyOf(item.player,item.village,item.coords,item.playerId,item.villageId);
      const previous=grouped.get(key);
      if(!previous){
        grouped.set(key,{...item,key,history:Array.isArray(item.history)?item.history.slice():[]});
        continue;
      }
      const historyByPoint=new Map();
      [...(previous.history||[]),...(Array.isArray(item.history)?item.history:[])].forEach(entry=>{
        const signature=String(entry?.ts??'')+'|'+String(entry?.pop??'');
        historyByPoint.set(signature,entry);
      });
      const history=[...historyByPoint.values()].sort((a,b)=>(Number(a?.ts)||0)-(Number(b?.ts)||0)).slice(-60);
      const previousTs=Number(previous.history?.[previous.history.length-1]?.ts)||0;
      const itemTs=Number(item.history?.[item.history.length-1]?.ts)||0;
      const latest=itemTs>=previousTs?item:previous;
      grouped.set(key,{...previous,...latest,key,history});
    }
    return [...grouped.values()];
  }
  window.__ttEnemyVillageKey=keyOf;
  window.__ttNormalizeEnemyVillageKeys=migrateVillageKeys;
  const migrationBefore=JSON.stringify(data.map(item=>[item.key,item.coords,item.playerId,item.villageId]));
  data=migrateVillageKeys(data);
  const migrationAfter=JSON.stringify(data.map(item=>[item.key,item.coords,item.playerId,item.villageId]));
  if(migrationBefore!==migrationAfter)save();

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
      cleanField(value).replace(/^#+\s*/,'').replace(/[：:]$/,'').replace(/\s+/g,' ').toLocaleLowerCase()
    );
    const out=[];

    for(const block0 of blocks){
      const block=normalizeBlock(block0);
      let heading=(block.match(/^#\s*(.+)$/m)||[])[1]||'';
      heading=cleanField(heading).replace(/[−﹣－–—]/g,'-');
      if(heading && isNonVillageHeading(heading)) continue;

      // 若標題被 Travian 複製流程吃掉，從整段文字第一個有效行補抓村名。
      if(!heading){
        const first=block.split('\n').map(x=>clean(x).trim()).find(x=>
          x && !/^(派遣部隊|派遣商人|加入掠奪清單|資源分配|種族|公會|持有人|人口|距離)/.test(x) &&
          !isNonVillageHeading(x)
        );
        if(first && !/^(中心地圖|顯示村莊報告)$/.test(first)) heading=first;
      }

      let village=heading, coords='';
      let cm=heading.match(/\(\s*(-?\d+)\s*[|｜]\s*(-?\d+)\s*\)\s*$/);
      if(cm){ coords=`${cm[1]}|${cm[2]}`; village=heading.slice(0,cm.index).trim(); }
      else {
        // Some copied overview rows put coordinates outside parentheses:
        // "0 (主村) | -141|109".
        cm=heading.match(/^(.*?)\s*[|｜]\s*(-?\d+)\s*[|｜]\s*(-?\d+)\s*$/);
        if(cm){ coords=`${cm[2]}|${cm[3]}`; village=cm[1].trim(); }
      }
      if(isNonVillageHeading(village)) continue;
      const roleMatch=village.match(/\(([^()]*)\)\s*$/);
      const role=(roleMatch?.[1]||'').trim();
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
  function parsePlayerProfile(raw){
    const source=normalizeBlock(raw);
    const lines=source.split('\n').map(line=>clean(line).replace(/[−﹣－–—]/g,'-').trim());
    const detailIndex=lines.findIndex(line=>/^詳細資料\s*[:：]?$/i.test(line));
    const villageHeaderIndex=lines.findIndex(line=>/^村莊名字\s*[:：]/.test(line));
    if(detailIndex<0||villageHeaderIndex<0||villageHeaderIndex<=detailIndex)return null;
    // Profile names must come from an identity anchor, never from the custom link list.
    const personalProfileIndex=lines.findIndex((line,index)=>
      index<detailIndex && /^(?:個人資料|個人资料)$/i.test(line)
    );
    const linkListIndex=lines.findIndex((line,index)=>
      index<detailIndex && /^(?:連結列表|連結清單|links list)$/i.test(line)
    );
    const explicitNameMatch=lines.slice(0,detailIndex).map(line=>
      line.match(/^(?:玩家名稱|玩家名字|玩家|Player Name|Account Name)\s*[:：]\s*(.+)$/i)
    ).find(match=>match&&clean(match[1]));
    let player=explicitNameMatch?clean(explicitNameMatch[1]):'';
    if(!player && personalProfileIndex>=0){
      const identityEnd=linkListIndex>personalProfileIndex?linkListIndex:detailIndex;
      player=lines.slice(personalProfileIndex+1,identityEnd)
        .find(line=>line && !isProfileUiLabel(line))||'';
    }
    // Travian copies the profile account name as the final standalone line immediately
    // before 詳細資料. The custom link list above it can contain many unrelated shortcuts.
    // Read that trailing account line generically; never infer identity from the first village
    // name or shortcut labels such as "Village 1" / "Village cap".
    if(!player && personalProfileIndex<0){
      const beforeDetails=lines.slice(0,detailIndex).filter(Boolean);
      const trailingAccountName=beforeDetails[beforeDetails.length-1]||'';
      if(trailingAccountName && !isProfileUiLabel(trailingAccountName))player=trailingAccountName;
    }
    // Missing identity must not block village monitoring. A coordinate-scoped temporary name
    // keeps this import separate and can be reconciled later when the real player name is known.
    const detailText=lines.slice(detailIndex+1,villageHeaderIndex).join('\n');
    const field=(label)=>{
      const m=detailText.match(new RegExp('(?:^|\\n)\\s*(?:'+label+')\\s*[:：]\\s*([^\\n]+)','i'));
      return m?clean(m[1]):'';
    };
    const numeric=(value)=>{
      const n=Number(String(value||'').replace(/,/g,'').replace(/[^\d-]/g,''));
      return Number.isSafeInteger(n)?n:null;
    };
    const tribe=field('種族');
    const alliance=field('公會|聯盟');
    const villageCount=numeric(field('村莊'));
    const days=numeric(field('遊戲天數'));
    const popMatch=detailText.match(/人口\s*[:：]?\s*(\d+)\s*([\d,]+)\s*人口/i);
    const attackMatch=detailText.match(/攻擊者\s*[:：]?\s*(\d+)\s*([\d,]+)\s*點數/i);
    const defenceMatch=detailText.match(/防禦者\s*[:：]?\s*(\d+)\s*([\d,]+)\s*點數/i);
    const heroMatch=detailText.match(/英雄等級\s*[:：]?\s*(\d+)\s*([\d,]+)\s*經驗/i);
    const playerIdMatch=source.match(/profile\/(\d+)/i);
    const profile={
      player,tribe,alliance,villageCount,days,
      totalPopulation:popMatch?numeric(popMatch[2]):null,
      populationRank:popMatch?numeric(popMatch[1]):null,
      attackerRank:attackMatch?numeric(attackMatch[1]):null,
      attackerPoints:attackMatch?numeric(attackMatch[2]):null,
      defenderRank:defenceMatch?numeric(defenceMatch[1]):null,
      defenderPoints:defenceMatch?numeric(defenceMatch[2]):null,
      heroLevel:heroMatch?numeric(heroMatch[1]):null,
      heroExperience:heroMatch?numeric(heroMatch[2]):null,
      playerId:playerIdMatch?playerIdMatch[1]:''
    };
    const villages=[];
    let pendingName='',pendingRole='',pendingPopulation=null;
    for(const line0 of lines.slice(villageHeaderIndex+1)){
      const line=line0.trim();
      if(!line)continue;
      if(/^村莊群組|^任務概覽|^首頁\b|^©\s*/i.test(line))break;
      const coordMatch=line.match(/[（(]\s*(-?\d+)\s*[|｜]\s*(-?\d+)\s*[）)]/);
      if(coordMatch){
        const before=line.slice(0,coordMatch.index).trim();
        const nums=before.match(/\d[\d,]*/g);
        const population=nums?numeric(nums[nums.length-1]):pendingPopulation;
        const inlineRole=before.match(/[（(]\s*(主村|主城|capital(?: village)?)\s*[）)]/i) ||
          before.match(/[（(]([^（）()]*)[）)]/);
        const role=(inlineRole?.[1]||pendingRole||'').trim();
        if(pendingName&&population!=null){
          villages.push({
            player,playerId:profile.playerId,village:pendingName,role,
            coords:coordMatch[1]+'|'+coordMatch[2],
            population,tribe,alliance,profile:{...profile}
          });
        }
        pendingName='';pendingRole='';pendingPopulation=null;
        continue;
      }
      if(pendingName && /^(?:[（(][^（）()]*[）)]\s*)+$/.test(line)){
        const roleMatch=line.match(/[（(]\s*(主村|主城|capital(?: village)?)\s*[）)]/i);
        if(roleMatch)pendingRole=roleMatch[1].trim();
        else if(!pendingRole)pendingRole=line.replace(/[（）()]/g,'').trim();
        continue;
      }
      if(/^\([^()]+\)$/.test(line)){pendingRole=line.slice(1,-1).trim();continue;}
      if(/^\d[\d,]*$/.test(line)){
        if(pendingName)pendingPopulation=numeric(line);
        else{pendingName=line;pendingRole='';pendingPopulation=null;}
        continue;
      }
      if(/^(?:村莊名字|綠州|坐標|座標|身體|排名與等級|medal|詳細資料)$/i.test(line))continue;
      pendingName=line.replace(/^\d{1,2}\.?\s+/,'').trim();
      pendingRole='';pendingPopulation=null;
    }
    if(!villages.length)return null;
    const playerNameConfirmed=Boolean(player);
    if(!player){
      const firstCoordinate=normalizeCoords(villages[0]?.coords)||String(villages.length)+'-villages';
      player='待確認玩家（'+firstCoordinate+'）';
    }
    profile.player=player;
    profile.playerNameConfirmed=playerNameConfirmed;
    profile.playerNamePending=!playerNameConfirmed;
    villages.forEach(row=>{
      row.player=player;
      row.profile={...profile};
    });
    profile.parsedVillageCount=villages.length;
    profile.parsedPopulation=villages.reduce((sum,row)=>sum+row.population,0);
    profile.villageCountMismatch=profile.villageCount!=null&&profile.villageCount!==villages.length;
    profile.populationDifference=profile.totalPopulation!=null?profile.totalPopulation-profile.parsedPopulation:null;
    return {profile,villages};
  }
  function isProfileUiLabel(value){
    return /^(privacy settings|privacy|settings|overview|account settings|概要|個人資料|個人资料|身體|身体|切換為代管的頭像|英雄|聯盟旗幟|資訊板|連結列表|連結清單|links list|medal(?:\s*medal)*)$/i.test(clean(value));
  }

  window.__ttParseEnemyVillagePaste=parseVillages;
  window.__ttParseEnemyPlayerProfile=parsePlayerProfile;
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
  function playerGroups(){
    const groups=[],map=new Map();
    data.forEach((v,idx)=>{
      const pk=v.playerId?'id:'+v.playerId:'name:'+clean(v.player).toLocaleLowerCase();
      if(!map.has(pk)){
        const group={key:pk,player:v.player,playerId:v.playerId||'',villages:[],profile:v.profile||null};
        map.set(pk,group);groups.push(group);
      }
      const group=map.get(pk);
      group.villages.push({v,idx});
      if(v.profile)group.profile=v.profile;
      if(v.playerId)group.playerId=v.playerId;
    });
    return groups;
  }
  function aggregate(group){
    const rows=group.villages.map(item=>({item,stats:stats(item.v)}));
    return {
      population:rows.reduce((sum,row)=>sum+row.stats.cur,0),
      d1:rows.reduce((sum,row)=>sum+row.stats.d1,0),
      d3:rows.reduce((sum,row)=>sum+row.stats.d3,0),
      d7:rows.reduce((sum,row)=>sum+row.stats.d7,0),
      abnormal:rows.filter(row=>['red','yellow'].includes(statusInfo(row.item.v)[1])).length,
      latest:Math.max(0,...group.villages.map(row=>row.v.history?.[row.v.history.length-1]?.ts||0))
    };
  }
  function growthValue(value){return (value>0?'▲ ':value<0?'▼ ':'— ')+fmt(Math.abs(value));}
  function growthClass(value){return value>0?'enemy-up':value<0?'enemy-down':'';}
  function alertReason(s,level){
    const parts=[];
    if(level==='red'){
      if(s.d1>=50)parts.push('24h +'+fmt(s.d1));
      if(s.d7>=100)parts.push('7日 +'+fmt(s.d7));
    }else{
      if(s.d1>=25)parts.push('24h +'+fmt(s.d1));
      if(s.d7>=50)parts.push('7日 +'+fmt(s.d7));
    }
    return parts.join('／')||'—';
  }
  function renderOverview(){
    if(!overview)return;
    const groups=playerGroups();
    if(!groups.length){
      overview.innerHTML='<div class="enemy-empty">尚未建立監控資料。貼上玩家個人資料，即可一次匯入玩家與旗下村莊。</div>';
      return;
    }
    const playerRows=groups.map(group=>({group,total:aggregate(group)}));
    const villageCount=data.length;
    const population=data.reduce((sum,v)=>sum+stats(v).cur,0);
    const alertRows=groups.flatMap(group=>group.villages.map(({v,idx})=>{
      const s=stats(v),info=statusInfo(v);
      return {group,v,idx,s,label:info[0],level:info[1],reason:alertReason(s,info[1])};
    })).filter(row=>row.level==='red'||row.level==='yellow')
      .sort((a,b)=>(a.level==='red'?0:1)-(b.level==='red'?0:1) || b.s.d1-a.s.d1 || b.s.d7-a.s.d7);
    const alertCount=alertRows.length;
    const firstAlert=alertRows[0]?.idx;
    const firstVillage=groups[0]?.villages[0]?.idx;
    const jump=(idx,label,extra='')=>'<button type="button" class="enemy-player-jump '+extra+'" data-enemy-jump="'+idx+'">'+label+'</button>';
    const playerTableRows=playerRows.map(({group,total})=>{
      const firstAlertInGroup=group.villages.find(({v})=>['red','yellow'].includes(statusInfo(v)[1]));
      const firstIdx=firstAlertInGroup?.idx??group.villages[0]?.idx??0;
      const alliance=group.profile?.alliance||group.villages[0]?.v.alliance||'—';
      return '<tr>'+
        '<td>'+jump(group.villages[0]?.idx??0,esc(group.player))+'</td>'+
        '<td>'+esc(alliance)+'</td>'+
        '<td class="enemy-num">'+fmt(group.villages.length)+'</td>'+
        '<td class="enemy-num">'+fmt(total.population)+'</td>'+
        '<td class="enemy-num '+growthClass(total.d1)+'">'+growthValue(total.d1)+'</td>'+
        '<td class="enemy-num '+growthClass(total.d3)+'">'+growthValue(total.d3)+'</td>'+
        '<td class="enemy-num '+growthClass(total.d7)+'">'+growthValue(total.d7)+'</td>'+
        '<td class="enemy-num">'+(total.abnormal?jump(firstIdx,fmt(total.abnormal)+' 座','enemy-alert-count-jump'):'0')+'</td>'+
      '</tr>';
    }).join('');
    const alertTableRows=alertRows.map(row=>
      '<tr class="enemy-alert-row '+row.level+'">'+
        '<td>'+jump(row.idx,esc(row.group.player))+'</td>'+
        '<td><b>'+esc(row.v.village)+'</b></td>'+
        '<td class="enemy-coord">'+esc(row.v.coords||'—')+'</td>'+
        '<td class="enemy-num">'+fmt(row.s.cur)+'</td>'+
        '<td class="enemy-num '+growthClass(row.s.d1)+'">'+growthValue(row.s.d1)+'</td>'+
        '<td class="enemy-num '+growthClass(row.s.d7)+'">'+growthValue(row.s.d7)+'</td>'+
        '<td><span class="enemy-status-pill '+row.level+'">'+esc(row.label)+'</span></td>'+
        '<td>'+esc(row.reason)+'</td>'+
        '<td>'+jump(row.idx,'查看紀錄 ↗','enemy-alert-open')+'</td>'+
      '</tr>'
    ).join('');
    overview.innerHTML=
      '<div class="enemy-dashboard-grid">'+
        '<div class="enemy-dashboard-metric"><span>監控玩家</span><b>'+fmt(groups.length)+'</b></div>'+
        '<div class="enemy-dashboard-metric"><span>監控村莊</span><b>'+fmt(villageCount)+'</b></div>'+
        '<div class="enemy-dashboard-metric"><span>追蹤總人口</span><b>'+fmt(population)+'</b></div>'+
        '<div class="enemy-dashboard-metric '+(alertCount?'has-alert':'')+'"><span>發展警示村莊</span>'+
          (alertCount?jump(firstAlert,fmt(alertCount)+' 座 ↗','enemy-dashboard-jump'):'<b>0</b>')+
        '</div>'+
      '</div>'+
      '<section class="enemy-overview-section">'+
        '<div class="enemy-overview-heading"><b>📊 玩家總統計</b><span>依目前監控紀錄彙總；點擊玩家或警示數可跳至旗下村莊紀錄。</span></div>'+
        '<div class="enemy-summary-wrap"><table class="enemy-summary-table enemy-player-summary-table"><thead><tr>'+
          '<th>玩家</th><th>公會</th><th>村莊</th><th>總人口</th><th>24h</th><th>3日</th><th>7日</th><th>警示</th>'+
        '</tr></thead><tbody>'+playerTableRows+'</tbody></table></div>'+
      '</section>'+
      '<section class="enemy-overview-section">'+
        '<div class="enemy-overview-heading"><b>⚠️ 發展警示清單 · '+fmt(alertCount)+' 座</b><span>紅色優先；點擊「查看紀錄」會展開對應玩家的村莊歷史。</span></div>'+
        '<div class="enemy-summary-wrap"><table class="enemy-summary-table enemy-alert-table"><thead><tr>'+
          '<th>玩家</th><th>村莊</th><th>座標</th><th>人口</th><th>24h</th><th>7日</th><th>狀態</th><th>觸發依據</th><th>快速跳轉</th>'+
        '</tr></thead><tbody>'+(alertTableRows||'<tr><td colspan="9" class="enemy-overview-empty">目前沒有達到警示門檻的村莊。</td></tr>')+'</tbody></table></div>'+
        '<div class="enemy-alert-rules"><span class="enemy-status-pill red">高速成長</span> 24 小時增加 ≥50 或 7 日增加 ≥100；'+
        '<span class="enemy-status-pill yellow">發展加速</span> 24 小時增加 ≥25 或 7 日增加 ≥50。警示總數只計紅色與黃色。</div>'+
      '</section>';
  }
  function renderList(){
    if(!data.length){
      list.innerHTML='<div class="enemy-empty">目前沒有監控玩家。先貼上 Travian 玩家個人資料。</div>';
      return;
    }
    const query=clean($('enemySearch')?.value||'').toLocaleLowerCase();
    const groups=playerGroups().filter(group=>{
      if(!query)return true;
      const profile=group.profile||{};
      return [group.player,profile.alliance,profile.tribe,...group.villages.map(row=>row.v.village),...group.villages.map(row=>row.v.coords)]
        .filter(Boolean).join(' ').toLocaleLowerCase().includes(query);
    });
    if(!groups.length){
      list.innerHTML='<div class="enemy-empty">找不到符合「'+esc(query)+'」的玩家或村莊。</div>';
      return;
    }
    list.innerHTML=groups.map((group,groupIndex)=>{
      const profile=group.profile||{};
      const total=aggregate(group);
      const officialPopulation=profile.totalPopulation;
      const populationMismatch=officialPopulation!=null&&officialPopulation!==total.population;
      const officialVillageCount=profile.villageCount;
      const countMismatch=officialVillageCount!=null&&officialVillageCount!==group.villages.length;
      const meta=[
        profile.tribe||group.villages[0]?.v.tribe,
        profile.alliance||group.villages[0]?.v.alliance,
        profile.days!=null?'遊戲第 '+profile.days+' 天':'',
        group.playerId?'玩家 ID '+group.playerId:''
      ].filter(Boolean).join('｜');
      const rankMeta=[
        profile.populationRank!=null?'人口排名 #'+fmt(profile.populationRank):'',
        profile.attackerRank!=null?'攻擊 #'+fmt(profile.attackerRank)+'（'+fmt(profile.attackerPoints||0)+'）':'',
        profile.defenderRank!=null?'防禦 #'+fmt(profile.defenderRank)+'（'+fmt(profile.defenderPoints||0)+'）':'',
        profile.heroLevel!=null?'英雄 Lv.'+fmt(profile.heroLevel)+'（'+fmt(profile.heroExperience||0)+' EXP）':''
      ].filter(Boolean);
      const latest=total.latest?new Date(total.latest).toLocaleString('zh-TW',{hour12:false}):'尚無更新';
      const profileWarnings=[];
      if(populationMismatch)profileWarnings.push('玩家檔案總人口 '+fmt(officialPopulation)+'，村莊清單合計 '+fmt(total.population)+'，差額 '+fmt(Math.abs(officialPopulation-total.population)));
      if(profile.playerNamePending)profileWarnings.push('玩家名稱尚未確認；目前以首村座標建立暫存名稱。之後補上「玩家名稱：實際名稱」並重新貼上同一份資料，系統會自動合併原有人口歷史。');
      if(countMismatch)profileWarnings.push('玩家檔案標示 '+fmt(officialVillageCount)+' 座村莊，目前監控 '+fmt(group.villages.length)+' 座');
      const capitalPopulation=group.villages
        .filter(({v})=>/主村/.test(String(v.role||'')))
        .reduce((max,{v})=>Math.max(max,stats(v).cur),-Infinity);
      const hasCapital=Number.isFinite(capitalPopulation);
      const villageRows=group.villages.map(({v,idx})=>{
        const s=stats(v),si=statusInfo(v);
        const isCapital=/主村/.test(String(v.role||''));
        const isLikelyOff=hasCapital&&!isCapital&&s.cur>capitalPopulation;
        const rowClass=isCapital?' is-capital':isLikelyOff?' is-likely-off':'';
        const villageTag=isCapital?'<span class="enemy-village-tag enemy-village-tag-capital">主村</span>':
          isLikelyOff?'<span class="enemy-village-tag enemy-village-tag-likely-off">可能兵村</span>':'';
        const roleLabel=v.role&&!isCapital?'<small class="enemy-village-role">'+esc(v.role)+'</small>':'';
        return '<tr class="enemy-village-row'+rowClass+'" data-enemy-village-record="'+idx+'">'+
          '<td><b>'+esc(v.village)+'</b>'+villageTag+roleLabel+'</td>'+
          '<td class="enemy-num">'+fmt(s.cur)+'</td>'+
          '<td class="enemy-coord">'+esc(v.coords||'—')+'</td>'+
          '<td class="enemy-num '+growthClass(s.d1)+'">'+growthValue(s.d1)+'</td>'+
          '<td class="enemy-num '+growthClass(s.d3)+'">'+growthValue(s.d3)+'</td>'+
          '<td class="enemy-num '+growthClass(s.d7)+'">'+growthValue(s.d7)+'</td>'+
          '<td><span class="enemy-status-pill '+(si[1]||'')+'">'+esc(si[0])+'</span></td>'+
          '<td><div class="enemy-row-actions"><button class="secondary enemy-mini" type="button" data-view="'+idx+'">歷史</button>'+
          (v.mapUrl?'<button class="enemy-mini" type="button" data-dispatch-map="'+idx+'">地圖</button>':'')+
          '<button class="secondary enemy-mini" type="button" data-delete="'+idx+'">刪除</button></div></td>'+
        '</tr><tr class="enemy-history-table-row"><td colspan="8"><div id="enemyHist_'+idx+'" class="enemy-history-slot" style="display:none"></div></td></tr>';
      }).join('');
      return '<section class="enemy-player-card">'+
        '<div class="enemy-player-header"><div class="enemy-player-title-group"><div class="enemy-player-name">👤 '+esc(group.player)+'</div>'+
        '<div class="enemy-player-meta">'+esc(meta||'尚無玩家檔案資料')+'</div>'+
        (rankMeta.length?'<div class="enemy-player-ranks">'+rankMeta.map(value=>'<span>'+esc(value)+'</span>').join('')+'</div>':'')+
        '</div><div class="enemy-player-actions"><span class="enemy-player-live">'+(total.abnormal?'⚠ '+fmt(total.abnormal)+' 座警示':'● 監控中')+'</span>'+
        '<button class="secondary enemy-mini" type="button" data-delete-player="'+groupIndex+'">移除玩家</button></div></div>'+
        '<div class="enemy-player-metrics">'+
          '<div><span>追蹤人口</span><b>'+fmt(total.population)+'</b>'+(officialPopulation!=null?'<small>檔案總人口 '+fmt(officialPopulation)+'</small>':'')+'</div>'+
          '<div><span>村莊</span><b>'+fmt(group.villages.length)+'</b>'+(officialVillageCount!=null?'<small>檔案標示 '+fmt(officialVillageCount)+' 座</small>':'')+'</div>'+
          '<div><span>24 小時</span><b class="'+growthClass(total.d1)+'">'+growthValue(total.d1)+'</b></div>'+
          '<div><span>3 日</span><b class="'+growthClass(total.d3)+'">'+growthValue(total.d3)+'</b></div>'+
          '<div><span>7 日</span><b class="'+growthClass(total.d7)+'">'+growthValue(total.d7)+'</b></div>'+
        '</div>'+
        (profileWarnings.length?'<div class="enemy-profile-warning"><b>⚠ 資料核對提醒</b>'+profileWarnings.map(w=>'<div>'+esc(w)+'</div>').join('')+'</div>':'')+
        '<details class="enemy-village-details">'+
          '<summary><b>旗下村莊 · '+fmt(group.villages.length)+' 座</b>'+
          '<span class="enemy-village-summary-meta">最後更新 '+esc(latest)+' · <i class="enemy-village-expand-label">展開明細</i><i class="enemy-village-collapse-label">收合明細</i></span></summary>'+
          '<div class="enemy-village-legend"><span class="enemy-village-tag enemy-village-tag-capital">主村</span><span class="enemy-village-tag enemy-village-tag-likely-off">可能兵村</span><small>可能兵村僅依「人口高於主村」標示，供判斷參考。</small></div>'+
          '<div class="enemy-village-table-wrap"><table class="enemy-village-table"><thead><tr><th>村莊</th><th>人口</th><th>座標</th><th>24h</th><th>3日</th><th>7日</th><th>狀態</th><th>操作</th></tr></thead><tbody>'+villageRows+'</tbody></table></div>'+
        '</details>'+
      '</section>';
    }).join('');
    list.querySelectorAll('[data-dispatch-map]').forEach(btn=>btn.addEventListener('click',()=>{
      const v=data[Number(btn.dataset.dispatchMap)];
      if(v?.mapUrl)window.open(v.mapUrl,'_blank');
    }));
    list.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{
      const i=Number(btn.dataset.view),box=$('enemyHist_'+i);
      if(!box)return;
      if(box.style.display==='none'){
        box.style.display='block';
        const owner=data[i];
        box.innerHTML='<div class="enemy-history-owner"><b>玩家：'+esc(owner.player)+'</b>'+
          '<span>'+esc(owner.village)+' · '+esc(owner.coords||'—')+'</span></div>'+
          '<table class="enemy-table"><thead><tr><th>時間</th><th>人口</th><th>變化</th></tr></thead><tbody>'+
          (owner.history||[]).slice().reverse().map((entry,j,arr)=>{
            const prev=arr[j+1]?.pop,d=prev==null?null:entry.pop-prev;
            return '<tr><td>'+new Date(entry.ts).toLocaleString('zh-TW',{hour12:false})+'</td><td>'+fmt(entry.pop)+'</td><td class="'+(d>0?'enemy-up':d<0?'enemy-down':'')+'">'+(d==null?'—':growthValue(d))+'</td></tr>';
          }).join('')+'</tbody></table>';
        btn.textContent='收起';
      }else{box.style.display='none';btn.textContent='歷史';}
    }));
    list.querySelectorAll('[data-delete]').forEach(btn=>btn.addEventListener('click',()=>{
      const index=Number(btn.dataset.delete);
      if(!data[index])return;
      if(confirm('確定刪除「'+data[index].village+'」的全部人口歷史？')){
        data.splice(index,1);save();render();
      }
    }));
    list.querySelectorAll('[data-delete-player]').forEach(btn=>btn.addEventListener('click',()=>{
      const group=groups[Number(btn.dataset.deletePlayer)];
      if(!group)return;
      if(confirm('確定移除玩家「'+group.player+'」及旗下 '+group.villages.length+' 座監控村莊的全部歷史？')){
        const playerKey=group.key;
        data=data.filter(v=>(v.playerId?'id:'+v.playerId:'name:'+clean(v.player).toLocaleLowerCase())!==playerKey);
        save();render();
      }
    }));
  }
  function render(){renderOverview();renderList();}

  // V774：成功解析後不再顯示逐村預覽，避免重複呈現整份玩家資料。
  function previewParsed(){
    if(!preview)return;
    preview.innerHTML='';preview.hidden=true;preview.setAttribute('aria-hidden','true');
    preview.hidden=true;
    preview.setAttribute('aria-hidden','true');
  }
  // Repair a previously misidentified player only when every village name
  // and coordinate matches one existing player's complete village set exactly.
  function reconcileExactPlayerRename(rows,profile){
    if(!profile||profile.playerId||!rows.length)return '';
    const desired=clean(profile.player).toLocaleLowerCase();
    if(data.some(item=>clean(item.player).toLocaleLowerCase()===desired))return '';
    const identity=(item)=>{
      const coordinate=normalizeCoords(item.coords);
      return coordinate?'coord:'+coordinate:'village:'+clean(item.village).toLocaleLowerCase();
    };
    if(rows.some(row=>!row.coords))return '';
    const incoming=rows.map(identity).sort();
    if(new Set(incoming).size!==incoming.length)return '';
    const grouped=new Map();
    data.forEach(item=>{
      const name=clean(item.player);
      if(!name||name.toLocaleLowerCase()===desired||item.playerId)return;
      const key=name.toLocaleLowerCase();
      if(!grouped.has(key))grouped.set(key,{player:name,items:[]});
      grouped.get(key).items.push(item);
    });
    const candidates=[...grouped.values()].filter(group=>{
      if(group.items.length!==rows.length)return false;
      const existing=group.items.map(identity).sort();
      return existing.length===incoming.length&&existing.every((value,index)=>value===incoming[index]);
    });
    if(candidates.length!==1)return '';
    const previousName=candidates[0].player;
    candidates[0].items.forEach(item=>{
      item.player=profile.player;
      item.key=keyOf(profile.player,item.village,item.coords,item.playerId||profile.playerId,item.villageId);
    });
    return previousName;
  }

  function syncPastedContent(){
    const raw=paste.value;
    const parsedProfile=parsePlayerProfile(raw);
    const rows=parsedProfile?parsedProfile.villages:parseVillages(raw);
    const profile=parsedProfile?.profile||null;
    if(!rows.length){
      const hasProfileSections=/(?:^|\n)\s*詳細資料\s*[:：]?/m.test(raw)&&/(?:^|\n)\s*村莊名字\s*[:：]/m.test(raw);
      const hasLinkList=/(?:^|\n)\s*(?:連結列表|連結清單|links list)\s*$/im.test(raw);
      const hasIdentityAnchor=/(?:^|\n)\s*(?:個人資料|個人资料)\s*$/m.test(raw)||
        /(?:^|\n)\s*(?:玩家名稱|玩家名字|玩家|Player Name|Account Name)\s*[:：]\s*\S/im.test(raw);
      status.textContent=hasProfileSections&&hasLinkList&&!hasIdentityAnchor
        ?'⚠️ 已找到玩家詳細資料與村莊清單，但無法安全確認玩家名稱。請在貼上內容最前面加一行「玩家名稱：實際玩家名稱」，再重新貼上；連結列表中的名稱不會被當成玩家名稱。'
        :'⚠️ 沒有辨識到有效的玩家檔案或村莊資料。請貼上玩家個人資料（包含「詳細資料」與「村莊名字」）或完整單村頁面。';
      preview.innerHTML='';preview.hidden=true;preview.setAttribute('aria-hidden','true');
      return;
    }
    if(profile)rows.forEach(row=>{row.profile={...profile};});
    const previousData=JSON.parse(JSON.stringify(data));
    const renamedFrom=profile?reconcileExactPlayerRename(rows,profile):'';
    const now=Date.now();
    let createdCount=0,updatedCount=0,unchangedPopulationCount=0,historyAddedCount=0;
    rows.forEach(row=>{
      const k=keyOf(row.player,row.village,row.coords,row.playerId,row.villageId);
      const coordinate=normalizeCoords(row.coords);
      let item=data.find(entry=>entry.key===k);
      // Bridge older name-keyed records that did not yet store a player ID.
      // A matching player name + exact coordinate is sufficient to attach the
      // newly available ID without creating a duplicate village or losing history.
      if(!item&&coordinate){
        item=data.find(entry=>normalizeCoords(entry.coords)===coordinate&&
          clean(entry.player).toLocaleLowerCase()===clean(row.player).toLocaleLowerCase()&&
          (!entry.playerId||!row.playerId||String(entry.playerId)===String(row.playerId)));
        if(item)item.key=k;
      }
      if(!item){item={key:k,player:row.player,village:row.village,history:[]};data.push(item);createdCount++;}
      else updatedCount++;
      if(!Array.isArray(item.history))item.history=[];
      Object.assign(item,{
        player:row.player,village:row.village,role:row.role,coords:row.coords,
        tribe:row.tribe,alliance:row.alliance,distance:row.distance,
        villageId:row.villageId,playerId:row.playerId,allianceId:row.allianceId,
        resourceRatio:row.resourceRatio,
        dispatchUrl:row.dispatchUrl||item.dispatchUrl||'',
        mapUrl:row.mapUrl||item.mapUrl||'',
        profile:profile?{...profile}:item.profile||null,
        lastProfileSync:profile?now:item.lastProfileSync||null
      });
      const last=item.history[item.history.length-1];
      if(!last||Number(last.pop)!==Number(row.population)){
        item.history.push({ts:now,pop:row.population});historyAddedCount++;
      }else unchangedPopulationCount++;
      item.history=item.history.slice(-60);
    });
    if(profile){
      const ownerKey=clean(profile.player).toLocaleLowerCase();
      data.forEach(item=>{
        if(clean(item.player).toLocaleLowerCase()===ownerKey){
          item.profile={...profile};item.lastProfileSync=now;
          if(profile.playerId)item.playerId=profile.playerId;
        }
      });
    }
    const saved=save();
    if(!saved.ok){
      data=previousData;
      const reason=saved.error?.name==='QuotaExceededError'
        ?'瀏覽器儲存空間不足（QuotaExceededError）'
        :String(saved.error?.message||saved.error||'未知儲存錯誤');
      status.textContent='⛔ 已辨識 '+rows.length+' 筆資料，但未能確認保存成功：'+reason+'。貼上內容已保留，請先匯出／清理空間後重試。';
      previewParsed(rows,profile);render();return;
    }
    paste.value='';
    previewParsed(rows,profile);
    status.textContent=profile
      ?profile.playerNamePending
        ?'✅ 已解析並匯入 '+rows.length+' 座村莊｜人口合計 '+fmt(profile.parsedPopulation)+'。玩家名稱暫時待確認，已用「'+profile.player+'」作為暫存身分；日後補上正確玩家名稱重新貼上，即可合併這批人口歷史。'
        :'✅ 玩家「'+profile.player+'」檔案已同步｜解析 '+rows.length+' 座村莊・新增 '+createdCount+'・更新 '+updatedCount+
          (renamedFrom?'・已修正舊玩家名稱「'+renamedFrom+'」':'')+
          '・新增人口歷史 '+historyAddedCount+' 筆。既有歷史紀錄已保留。'
      :'✅ 單村資料已同步｜新增 '+createdCount+' 座・更新 '+updatedCount+' 座・人口未變 '+unchangedPopulationCount+' 座・新增人口歷史 '+historyAddedCount+' 筆。';
    render();
  }
  let pasteParseTimer=0;
  paste.addEventListener('paste',()=>{
    window.clearTimeout(pasteParseTimer);
    status.textContent='已貼上，正在自動辨識並同步監控…';
    pasteParseTimer=window.setTimeout(()=>{
      if(paste.value.trim())syncPastedContent();
    },0);
  });
  clearBtn.addEventListener('click',()=>{
    window.clearTimeout(pasteParseTimer);paste.value='';preview.innerHTML='';preview.hidden=true;preview.setAttribute('aria-hidden','true');status.textContent='已清除貼上內容。';});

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
  $('enemySearch')?.addEventListener('input',renderList);
  render();
})();
