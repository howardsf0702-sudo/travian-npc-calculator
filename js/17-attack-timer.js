// V629：匯出共同目標清單；盟友端依自己的回報兵種與村莊條件自動計算發兵時間。
// 台灣發兵模式：第一批第一個目標的抵達時間 = 後續所有批次的抵達基準。
// 後續批次依各自行軍時間反推發兵時間。
(function(){
  const $=id=>document.getElementById(id);
  const speedMap={1:1,2:2,3:2,5:2,10:4};
  const embeddedFlagSvg={
  'th': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#f5f5f5"/><rect y="0" width="25" height="3" fill="#a51931"/><rect y="15" width="25" height="3" fill="#a51931"/><rect y="3" width="25" height="2" fill="#fff"/><rect y="13" width="25" height="2" fill="#fff"/><rect y="5" width="25" height="8" fill="#2d2a4a"/></svg>`,
  'fi': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#fff"/><rect x="7" width="3" height="18" fill="#003580"/><rect y="7" width="25" height="3" fill="#003580"/></svg>`,
  'gb': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#012169"/><path d="M0 0L25 18M25 0L0 18" stroke="#fff" stroke-width="4"/><path d="M0 0L25 18M25 0L0 18" stroke="#c8102e" stroke-width="2"/><path d="M12.5 0v18M0 9h25" stroke="#fff" stroke-width="6"/><path d="M12.5 0v18M0 9h25" stroke="#c8102e" stroke-width="3"/></svg>`,
  'de': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="6" fill="#000"/><rect y="6" width="25" height="6" fill="#d00"/><rect y="12" width="25" height="6" fill="#ffce00"/></svg>`,
  'it': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="8.33" height="18" fill="#009246"/><rect x="8.33" width="8.34" height="18" fill="#fff"/><rect x="16.67" width="8.33" height="18" fill="#ce2b37"/></svg>`,
  'us': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#b22234"/><g fill="#fff"><rect y="2" width="25" height="2"/><rect y="6" width="25" height="2"/><rect y="10" width="25" height="2"/><rect y="14" width="25" height="2"/></g><rect width="11" height="9.7" fill="#3c3b6e"/></svg>`,
  'vn': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#da251d"/><polygon points="12.5,3.1 14.1,7.4 18.7,7.5 15.1,10.2 16.2,14.6 12.5,12 8.8,14.6 9.9,10.2 6.3,7.5 10.9,7.4" fill="#ffed00"/></svg>`,
  'jp': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#fff"/><circle cx="12.5" cy="9" r="5" fill="#bc002d"/></svg>`,
  'ee': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="6" fill="#4891d9"/><rect y="6" width="25" height="6" fill="#000"/><rect y="12" width="25" height="6" fill="#fff"/></svg>`,
  'my': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#cc0001"/><g fill="#fff"><rect y="2" width="25" height="1"/><rect y="5" width="25" height="1"/><rect y="8" width="25" height="1"/><rect y="11" width="25" height="1"/><rect y="14" width="25" height="1"/><rect y="17" width="25" height="1"/></g><rect width="11" height="10" fill="#010066"/><circle cx="5" cy="5" r="3.1" fill="#ffcc00"/></svg>`,
  'be': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="8.33" height="18" fill="#000"/><rect x="8.33" width="8.34" height="18" fill="#ffd90c"/><rect x="16.67" width="8.33" height="18" fill="#f31830"/></svg>`,
  'lt': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="6" fill="#fdbb30"/><rect y="6" width="25" height="6" fill="#006a44"/><rect y="12" width="25" height="6" fill="#c1272d"/></svg>`,
  'pl': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="9" fill="#fff"/><rect y="9" width="25" height="9" fill="#dc143c"/></svg>`,
  'pt': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#ff0000"/><rect width="10" height="18" fill="#046a38"/><circle cx="10" cy="9" r="4" fill="#ffcc00"/></svg>`,
  'es': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#c60b1e"/><rect y="4.5" width="25" height="9" fill="#ffc400"/></svg>`,
  'no': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#ba0c2f"/><path d="M7 0v18M0 6h25" stroke="#fff" stroke-width="6"/><path d="M7 0v18M0 6h25" stroke="#00205b" stroke-width="2.5"/></svg>`,
  'ru': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="6" fill="#fff"/><rect y="6" width="25" height="6" fill="#0039a6"/><rect y="12" width="25" height="6" fill="#d52b1e"/></svg>`,
  'ae': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="6" fill="#00732f"/><rect y="6" width="25" height="6" fill="#fff"/><rect y="12" width="25" height="6" fill="#000"/><rect width="6" height="18" fill="#ff0000"/></svg>`,
  'fr': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="8.33" height="18" fill="#0055a4"/><rect x="8.33" width="8.34" height="18" fill="#fff"/><rect x="16.67" width="8.33" height="18" fill="#ef4135"/></svg>`,
  'ua': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="9" fill="#0057b7"/><rect y="9" width="25" height="9" fill="#ffd700"/></svg>`,
  'hu': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="6" fill="#ce2939"/><rect y="6" width="25" height="6" fill="#fff"/><rect y="12" width="25" height="6" fill="#477050"/></svg>`,
  'tr': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#e30a17"/><circle cx="10" cy="9" r="4" fill="#fff"/><circle cx="11.3" cy="9" r="3.2" fill="#e30a17"/><polygon points="14,5.2 14.9,8.1 18,8.1 15.5,9.9 16.4,12.8 14,11 11.6,12.8 12.5,9.9 10,8.1 13.1,8.1" fill="#fff"/></svg>`,
  'sa': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#006c35"/><rect x="2.5" y="7.5" width="20" height="1.5" fill="#fff"/><circle cx="12.5" cy="10.8" r="1.2" fill="#fff"/></svg>`,
  'id': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="9" fill="#e70011"/><rect y="9" width="25" height="9" fill="#fff"/></svg>`,
  'ar': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#75aadb"/><rect x="5" y="6" width="15" height="6" fill="#fff"/><rect x="5" y="7.5" width="15" height="3" fill="#75aadb"/></svg>`,
  'ro': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="8.33" height="18" fill="#002b7f"/><rect x="8.33" width="8.34" height="18" fill="#fcd116"/><rect x="16.67" width="8.33" height="18" fill="#ce1126"/></svg>`,
  'sk': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 18"><rect width="25" height="18" fill="#fff"/><rect y="6" width="25" height="6" fill="#0b4ea2"/><rect y="12" width="25" height="6" fill="#ee1c25"/></svg>`,
};
function flagImg(c){return 'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(embeddedFlagSvg[c.id]||'');}
const countryPresets=[
    {id:'de',flag:'🇩🇪',name:'Germany',zh:'德國',tz:'Europe/Berlin'},
    {id:'hu',flag:'🇭🇺',name:'Hungary',zh:'匈牙利',tz:'Europe/Budapest'},
    {id:'fr',flag:'🇫🇷',name:'France',zh:'法國',tz:'Europe/Paris'},
    {id:'ru',flag:'🇷🇺',name:'Russia (Moscow)',zh:'俄羅斯（莫斯科）',tz:'Europe/Moscow'},
    {id:'tr',flag:'🇹🇷',name:'Türkiye',zh:'土耳其',tz:'Europe/Istanbul'},
    {id:'sa',flag:'🇸🇦',name:'Saudi Arabia',zh:'沙烏地阿拉伯',tz:'Asia/Riyadh'},
    {id:'ae',flag:'🇦🇪',name:'United Arab Emirates',zh:'阿拉伯聯合大公國',tz:'Asia/Dubai'},
    {id:'th',flag:'🇹🇭',name:'Thailand',zh:'泰國',tz:'Asia/Bangkok'},
    {id:'id',flag:'🇮🇩',name:'Indonesia (Jakarta)',zh:'印尼（雅加達）',tz:'Asia/Jakarta'},
    {id:'vn',flag:'🇻🇳',name:'Vietnam',zh:'越南',tz:'Asia/Ho_Chi_Minh'},
    {id:'my',flag:'🇲🇾',name:'Malaysia',zh:'馬來西亞',tz:'Asia/Kuala_Lumpur'},
    {id:'jp',flag:'🇯🇵',name:'Japan',zh:'日本',tz:'Asia/Tokyo'},
    {id:'ua',flag:'🇺🇦',name:'Ukraine',zh:'烏克蘭',tz:'Europe/Kyiv'},
    {id:'ar',flag:'🇦🇷',name:'Argentina',zh:'阿根廷',tz:'America/Argentina/Buenos_Aires'},
    {id:'us',flag:'🇺🇸',name:'United States (Eastern)',zh:'美國（東部）',tz:'America/New_York'},
    {id:'fi',flag:'🇫🇮',name:'Finland',zh:'芬蘭',tz:'Europe/Helsinki'},
    {id:'ro',flag:'🇷🇴',name:'Romania',zh:'羅馬尼亞',tz:'Europe/Bucharest'},
    {id:'sk',flag:'🇸🇰',name:'Slovakia',zh:'斯洛伐克',tz:'Europe/Bratislava'}
  ];
  let allRows=[];
  let nextId=1;
  let attackCountdownInterval=null;
  let attackPlanExportId='';
  let attackPlanExportOperationId='';

  // V486：出兵順序任務使用獨立的 LocalStorage 資料鍵，納入現有雲端同步。
  const ATTACK_TASKS_STORAGE_KEY='travian_attack_tasks_v1';
  const ATTACK_PLAN_EXPORT_ID_KEY='travian_attack_plan_export_id_v1';
  const ATTACK_WAVE_LOADOUT_KEY='travian_attack_wave_loadout_v1';
  const ATTACK_WAVE_SUMMARY_KEY='travian_attack_wave_summary_v1';
  let attackWaveLoadout={club:0,catapult:0,mainCatPerTarget:0,wavesPerTarget:8};
  let latestWaveAllocation=null;

  function loadAttackWaveSettings(){
    try{
      const saved=JSON.parse(localStorage.getItem(ATTACK_WAVE_LOADOUT_KEY)||'null');
      if(saved&&typeof saved==='object'){
        attackWaveLoadout.club=Math.max(0,Math.floor(Number(saved.club)||0));
        attackWaveLoadout.catapult=Math.max(0,Math.floor(Number(saved.catapult)||0));
        attackWaveLoadout.mainCatPerTarget=Math.max(0,Math.floor(Number(saved.mainCatPerTarget)||0));
        // 舊版只有 fakeWavesPerTarget；升級後將它當作共同波數的遷移來源。
        attackWaveLoadout.wavesPerTarget=Math.max(1,Math.floor(Number(saved.wavesPerTarget ?? saved.fakeWavesPerTarget ?? $('fakeWavesPerTarget')?.value ?? $('realWavesPerTarget')?.value ?? 8)||8));
      }else{
        attackWaveLoadout.club=Math.max(0,Math.floor(Number($('fakeWaveClubAvailable')?.value)||0));
        attackWaveLoadout.catapult=Math.max(0,Math.floor(Number($('fakeWaveCatapultAvailable')?.value)||0));
        attackWaveLoadout.wavesPerTarget=Math.max(1,Math.floor(Number($('fakeWavesPerTarget')?.value ?? $('realWavesPerTarget')?.value ?? 8)||8));
      }
      latestWaveAllocation=JSON.parse(localStorage.getItem(ATTACK_WAVE_SUMMARY_KEY)||'null');
    }catch(e){
      attackWaveLoadout={club:0,catapult:0,mainCatPerTarget:0,wavesPerTarget:8};
      latestWaveAllocation=null;
    }
  }
  loadAttackWaveSettings();

  // 舊版真假波計算器與出兵順序共用可用兵力數量，避免兩邊輸入不一致。
  const legacyClubAvailable=$('fakeWaveClubAvailable');
  const legacyCatAvailable=$('fakeWaveCatapultAvailable');
  const legacyFakeWavesPerTarget=$('fakeWavesPerTarget');
  const legacyRealWavesPerTarget=$('realWavesPerTarget');
  if(legacyClubAvailable)legacyClubAvailable.value=String(attackWaveLoadout.club);
  if(legacyCatAvailable)legacyCatAvailable.value=String(attackWaveLoadout.catapult);
  if(legacyFakeWavesPerTarget)legacyFakeWavesPerTarget.value=String(attackWaveLoadout.wavesPerTarget);
  if(legacyRealWavesPerTarget)legacyRealWavesPerTarget.value=String(attackWaveLoadout.wavesPerTarget);

  function persistAttackWaveLoadout(){
    try{
      localStorage.setItem(ATTACK_WAVE_LOADOUT_KEY,JSON.stringify(attackWaveLoadout));
    }catch(e){console.warn('作戰兵力保存失敗：',e);}
  }
  function persistAttackWaveSummary(){
    try{
      if(latestWaveAllocation)localStorage.setItem(ATTACK_WAVE_SUMMARY_KEY,JSON.stringify(latestWaveAllocation));
      else localStorage.removeItem(ATTACK_WAVE_SUMMARY_KEY);
    }catch(e){console.warn('真假波分配結果保存失敗：',e);}
  }

  [legacyClubAvailable,legacyCatAvailable].forEach(el=>{
    if(!el)return;
    el.addEventListener('change',()=>{
      attackWaveLoadout.club=Math.max(0,Math.floor(Number(legacyClubAvailable?.value)||0));
      attackWaveLoadout.catapult=Math.max(0,Math.floor(Number(legacyCatAvailable?.value)||0));
      persistAttackWaveLoadout();
      if(latestWaveAllocation){
        invalidateAttackWaveAllocation('可用兵力已變更，請重新計算突襲兵力分配。');
        if(allRows.length)renderRows();
      }
    });
  });

  function invalidateAttackWaveAllocation(message='任務或兵力已變更，請重新計算真假波分配。'){
    latestWaveAllocation=null;
    allRows.forEach(r=>{r.wavePlan=null;});
    persistAttackWaveSummary();
    persistAttackTasks();
    const status=$('atkWaveAllocationStatus');
    if(status)status.textContent=message;
  }

  function persistAttackTasks(){
    try{
      const payload={
        version:1,
        savedAt:new Date().toISOString(),
        exportId:attackPlanExportId||'',
        exportOperationId:attackPlanExportOperationId||'',
        rows:allRows.map(r=>({
          id:Number(r.id)||0,
          name:String(r.name||''),
          coord:{x:Number(r.coord?.x),y:Number(r.coord?.y)},
          sourceCoord:r.sourceCoord?{x:Number(r.sourceCoord.x),y:Number(r.sourceCoord.y)}:null,
          isTrue:r.isTrue!==false,
          distance:Number(r.distance)||0,
          travel:Number(r.travel)||0,
          send:Number(r.send)||0,
          arrival:Number(r.arrival)||0,
          sendEpoch:Number.isFinite(r.sendEpoch)?Number(r.sendEpoch):null,
          arrivalEpoch:Number.isFinite(r.arrivalEpoch)?Number(r.arrivalEpoch):null,
          source:r.source==='gettertools'?'gettertools':'manual',
          player:r.player?String(r.player):'',
          population:r.population??null,
          alliance:r.alliance?String(r.alliance):'',
          tribe:r.tribe?String(r.tribe):'',
          resourceDistance:r.resourceDistance??'',
          wavePlan:r.wavePlan?{
            kind:r.wavePlan.kind,
            club:Number(r.wavePlan.club)||0,
            catapult:Number(r.wavePlan.catapult)||0,
            followClub:Number(r.wavePlan.followClub)||0,
            followCatapult:Number(r.wavePlan.followCatapult)||0,
            fakeWavesPerTarget:Number(r.wavePlan.fakeWavesPerTarget)||0,
            realWavesPerTarget:Number(r.wavePlan.realWavesPerTarget)||0,
            followWavesPerTarget:Number(r.wavePlan.followWavesPerTarget)||0,
            ready:r.wavePlan.ready===true
          }:null
        }))
      };
      // 雲端同步程式已監聽 travian* LocalStorage key；電腦會自動推送，手機維持唯讀。
      localStorage.setItem(ATTACK_TASKS_STORAGE_KEY,JSON.stringify(payload));
      return true;
    }catch(e){
      console.warn('出兵任務本機保存失敗：',e);
      return false;
    }
  }

  function restoreAttackTasks(){
    try{
      const raw=localStorage.getItem(ATTACK_TASKS_STORAGE_KEY);
      if(raw===null)return false;
      const payload=JSON.parse(raw);
      const rows=Array.isArray(payload)?payload:payload?.rows;
      if(!Array.isArray(rows))return false;

      attackPlanExportId=String(payload?.exportId||'');
      attackPlanExportOperationId=String(payload?.exportOperationId||'');
      if(attackPlanExportId){try{localStorage.setItem(ATTACK_PLAN_EXPORT_ID_KEY,attackPlanExportId)}catch{}}
      const usedIds=new Set();
      allRows=rows.map((r,index)=>{
        const x=Number(r?.coord?.x),y=Number(r?.coord?.y);
        if(!Number.isFinite(x)||!Number.isFinite(y))return null;
        let id=Number(r.id);
        if(!Number.isSafeInteger(id)||id<=0||usedIds.has(id))id=index+1;
        while(usedIds.has(id))id++;
        usedIds.add(id);
        const row={
          id,
          name:String(r.name||'目標村莊'),
          coord:{x,y},
          sourceCoord:r.sourceCoord&&Number.isFinite(Number(r.sourceCoord.x))&&Number.isFinite(Number(r.sourceCoord.y))?{x:Number(r.sourceCoord.x),y:Number(r.sourceCoord.y)}:null,
          isTrue:r.isTrue!==false,
          distance:Number.isFinite(Number(r.distance))?Number(r.distance):0,
          travel:Number.isFinite(Number(r.travel))?Number(r.travel):0,
          send:Number.isFinite(Number(r.send))?Number(r.send):0,
          arrival:Number.isFinite(Number(r.arrival))?Number(r.arrival):0,
          source:r.source==='gettertools'?'gettertools':'manual'
        };
        if(Number.isFinite(Number(r.sendEpoch))&&r.sendEpoch!==null)row.sendEpoch=Number(r.sendEpoch);
        if(Number.isFinite(Number(r.arrivalEpoch))&&r.arrivalEpoch!==null)row.arrivalEpoch=Number(r.arrivalEpoch);
        if(r.player)row.player=String(r.player);
        if(r.population!==undefined&&r.population!==null)row.population=r.population;
        if(r.alliance)row.alliance=String(r.alliance);
        if(r.tribe)row.tribe=String(r.tribe);
        if(r.resourceDistance!==undefined&&r.resourceDistance!==null)row.resourceDistance=String(r.resourceDistance);
        if(r.wavePlan&&typeof r.wavePlan==='object'){
          row.wavePlan={
            kind:r.wavePlan.kind==='fake'?'fake':'real',
            club:Math.max(0,Math.floor(Number(r.wavePlan.club)||0)),
            catapult:Math.max(0,Math.floor(Number(r.wavePlan.catapult)||0)),
            followClub:Math.max(0,Math.floor(Number(r.wavePlan.followClub)||0)),
            followCatapult:Math.max(0,Math.floor(Number(r.wavePlan.followCatapult)||0)),
            fakeWavesPerTarget:Math.max(0,Math.floor(Number(r.wavePlan.fakeWavesPerTarget)||0)),
            realWavesPerTarget:Math.max(1,Math.floor(Number(r.wavePlan.realWavesPerTarget)||1)),
            followWavesPerTarget:Math.max(0,Math.floor(Number(r.wavePlan.followWavesPerTarget)||0)),
            ready:r.wavePlan.ready===true
          };
        }
        return row;
      }).filter(Boolean);

      nextId=allRows.reduce((max,r)=>Math.max(max,r.id),0)+1;
      loadAttackWaveSettings();
      renderRows();
      return true;
    }catch(e){
      console.warn('出兵任務雲端還原失敗：',e);
      return false;
    }
  }

  // 供雲端同步程式在手機下載或雲端資料套用後，還原出兵任務。
  window.__travianRestoreAttackTasks=restoreAttackTasks;

  // 台灣時間模式的「首波抵達基準」
  let atkTaiwanAnchorLocked=false;
  let atkTaiwanAnchorArrival=null;

  function resetTaiwanAnchor(){
    atkTaiwanAnchorLocked=false;
    atkTaiwanAnchorArrival=null;
  }

  const fmtTime=sec=>{
    sec=((sec%86400)+86400)%86400;
    const h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=Math.floor(sec%60);
    return [h,m,s].map(v=>String(v).padStart(2,'0')).join(':');
  };

  function parseTime(v){
    const raw=String(v||'').trim();
    const m=raw.match(/^(?:(\d{4})[\/.:-](\d{1,2})[\/.:-](\d{1,2})\s+)?(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if(!m)return null;
    const hh=+m[4],mm=+m[5],ss=+(m[6]||0);
    if(hh>23||mm>59||ss>59)return null;
    return hh*3600+mm*60+ss;
  }

  function coordFrom(s){
    const raw=String(s||'')
      .replace(/[\u2212\u2012\u2013\u2014]/g,'-')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069]/g,'')
      .replace(/\\&/g,'&');
    let m=raw.match(/\(?\s*(-?\d+)\s*[|\/]\s*(-?\d+)\s*\)?/);
    if(m)return {x:+m[1],y:+m[2]};
    m=raw.match(/[?&]x=(-?\d+)[^\S\r\n]*(?:&|%26)\s*y=(-?\d+)/i);
    if(m)return {x:+m[1],y:+m[2]};
    m=raw.match(/\bX\s*[:=]\s*(-?\d+)\b[^\S\r\n,;|]*[;,|]?\s*\bY\s*[:=]\s*(-?\d+)\b/i);
    if(m)return {x:+m[1],y:+m[2]};
    return null;
  }

  function distance(a,b,size){
    let dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);
    if(size>1){
      dx=Math.min(dx,size-dx);
      dy=Math.min(dy,size-dy);
    }
    return Math.sqrt(dx*dx+dy*dy);
  }

  function parseTargets(raw){
    const normalisedText=String(raw||'')
      .replace(/\r/g,'')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,'')
      .replace(/[\u2212\u2012\u2013\u2014]/g,'-')
      .normalize('NFKC')
      .replace(/\p{Cf}/gu,'');
    const lines=normalisedText.split('\n');
    const out=[];

    // Full Travian village page heading, for example:
    // 02. Fufobija (主村) (11|24)
    // Require the numbered heading so village-group entries lower on the page
    // (for example "Nvidia (-59|82)") can never be mistaken for attack targets.
    const readFullPageHeading=(line,allowPlainName=false)=>{
      const value=String(line||'').trim();
      const coordMatch=value.match(/[（(]\s*(-?\d{1,3})\s*[|｜]\s*(-?\d{1,3})\s*[）)]\s*$/);
      if(!coordMatch)return null;

      let prefix=value.slice(0,coordMatch.index).trim().replace(/^#\s*/,'');
      const numbered=prefix.match(/^(\d{1,3})(?:(?:\s*[.．、]\s*|\s+)(.*?))?\s*$/);
      const villageNumber=numbered?String(numbered[1]).trim():'';
      let rawLabel=numbered?String(numbered[2]||'').trim():prefix;

      const roleMatch=rawLabel.match(/\s*[（(](主村|主村莊|首都|主城|Capital|Home Village)[）)]\s*$/i);
      if(!numbered&&!roleMatch&&!allowPlainName)return null;

      rawLabel=rawLabel.replace(/\s*[（(](?:主村|主村莊|首都|主城|Capital|Home Village)[）)]\s*$/i,'').trim();
      const name=rawLabel|| (villageNumber
        ? (roleMatch ? villageNumber+' ('+roleMatch[1]+')' : villageNumber)
        : prefix.replace(/\s*[（(](?:主村|主村莊|首都|主城|Capital|Home Village)[）)]\s*$/i,'').trim());
      if(!name)return null;
      return {name,coord:{x:+coordMatch[1],y:+coordMatch[2]}};
    };

    // Plain named titles (e.g. "See (83|15)") are accepted only in a page header:
    // either before the first map section, or directly after a genuine Privacy settings
    // marker followed shortly by the map section. Sidebar links/village groups are never
    // inside these bounded header windows.
    const headerCandidateIndexes=new Set();
    const firstMapIndex=lines.findIndex(line=>String(line||'').trim()==='中心地圖');
    if(firstMapIndex>=0&&firstMapIndex<=8){
      for(let i=0;i<firstMapIndex;i++)headerCandidateIndexes.add(i);
    }
    lines.forEach((line,index)=>{
      if(String(line||'').trim().toLowerCase()!=='privacy settings')return;
      const end=Math.min(lines.length,index+8);
      for(let j=index+1;j<end;j++){
        const value=String(lines[j]||'').trim();
        if(value==='中心地圖')break;
        if(value.toLowerCase()==='privacy settings')break;
        headerCandidateIndexes.add(j);
      }
    });

    const pageHeaders=[];
    lines.forEach((line,index)=>{
      const heading=readFullPageHeading(line,headerCandidateIndexes.has(index));
      if(heading)pageHeaders.push({index,...heading});
    });

    // Recognise copied Travian village-page chrome independently from the title.
    // If page chrome is present but a title is malformed or clipped, fail closed:
    // never run the generic coordinate scanner over report dates or sidebar villages.
    const pageChromeMarkers=new Set([
      'privacy settings','中心地圖','顯示村莊報告','派遣部隊','派遣商人',
      '加入掠奪清單','附近的情勢','村莊群組'
    ]);
    const pageChromeCount=lines.reduce((count,line)=>{
      const key=String(line||'').trim().toLowerCase();
      return count+(pageChromeMarkers.has(key)?1:0);
    },0);
    const looksLikeFullVillagePage=pageChromeCount>=2||pageHeaders.length>0;

    // When complete village pages are pasted, only parse their title coordinates
    // and the target's metadata before the report section. Never scan the rest
    // of the page for coordinates: it includes dates and the player's own villages.
    if(looksLikeFullVillagePage){
      const seen=new Set();
      pageHeaders.forEach((page,pageIndex)=>{
        const row={
          name:page.name,
          player:'',
          alliance:'',
          tribe:'',
          population:'',
          resourceDistance:'',
          coord:page.coord
        };
        const nextHeader=pageHeaders[pageIndex+1]?.index??lines.length;
        for(let i=page.index+1;i<nextHeader;i++){
          const line=String(lines[i]||'').trim();
          if(!line)continue;
          if(/^(?:報告|报告|附近的情勢|附近的形势|Reports?|Nearby situations?)$/i.test(line))break;

          let match=line.match(/^(?:持有人|玩家|Owner|Player|Holder)\s*[:：]\s*(.+?)\s*$/i);
          if(match){row.player=match[1].trim();continue;}

          match=line.match(/^(?:公會|公会|聯盟|联盟|Alliance|Guild)\s*[:：]\s*(.+?)\s*$/i);
          if(match){row.alliance=match[1].trim();continue;}

          match=line.match(/^(?:種族|种族|Tribe|Race)\s*[:：]\s*(.+?)\s*$/i);
          if(match){row.tribe=match[1].trim();continue;}

          match=line.match(/^(?:人口|Population|Pop)\s*[:：]\s*([\d,]+)\s*$/i);
          if(match){row.population=match[1].replace(/,/g,'');continue;}

          match=line.match(/^(?:距離|距离|Distance)\s*[:：]?\s*([\d,]+(?:\.\d+)?)\b/i);
          if(match){row.resourceDistance=match[1].replace(/,/g,'');continue;}
        }
        const key=page.coord.x+'|'+page.coord.y;
        if(!seen.has(key)){out.push(row);seen.add(key);}
      });
      return out;
    }

    let currentName='';
    let currentPlayer='';
    let currentPopulation='';

    for(let i=0;i<lines.length;i++){
      const line=lines[i].trim();
      if(!line)continue;

      const playerMatch=line.match(/^(?:玩家|持有人|Owner|Player)\s*[:：]\s*(.+)$/i);
      if(playerMatch){currentPlayer=playerMatch[1].trim();continue;}

      const popMatch=line.match(/^(?:人口|Population|Pop)\s*[:：]\s*([\d,]+)$/i);
      if(popMatch){currentPopulation=popMatch[1].replace(/,/g,'').trim();continue;}

      const villageMatch=line.match(/^(?:村莊名稱|村莊|Village|村名)\s*[:：]\s*(.+)$/i);
      if(villageMatch){currentName=villageMatch[1].trim();continue;}

      const c=coordFrom(line);
      if(c){
        let name=line
          .replace(/\(?\s*-?\d+\s*[|/]\s*-?\d+\s*\)?/,'')
          .replace(/^[-#*\d.\s]+/,'')
          .replace(/[：:]+$/,'')
          .trim();

        if(!name||/^(座標|coords?|coordinates?)$/i.test(name))name=currentName||('目標 '+(out.length+1));
        out.push({name,player:currentPlayer,population:currentPopulation,coord:c});
        currentName='';currentPlayer='';currentPopulation='';
        continue;
      }

      const heading=line.match(/^#\s*(.+)$/);
      if(heading){currentName=heading[1].trim();continue;}

      if(!currentName&&line.length<80&&
         !/^(玩家|持有人|Owner|Player|人口|Population|Pop|公會|公会|聯盟|联盟|種族|种族|距離|距离|派遣部隊|資源|攻擊|防禦)/i.test(line)){
        currentName=line;
      }
    }

    const seen=new Set(out.map(x=>x.coord.x+'|'+x.coord.y));
    const patterns=[
      /\(?\s*(-?\d+)\s*\|\s*(-?\d+)\s*\)?/g,
      /[?&]x=(-?\d+)[^\S\r\n]*(?:&|%26)\s*y=(-?\d+)/gi,
      /\bX\s*[:=]\s*(-?\d+)\b[^\S\r\n,;|]*[;,|]?\s*\bY\s*[:=]\s*(-?\d+)\b/gi
    ];
    for(const re of patterns){
      for(const match of normalisedText.matchAll(re)){
        const key=match[1]+'|'+match[2];
        if(seen.has(key))continue;
        out.push({name:'目標 '+(out.length+1),player:'',population:'',coord:{x:+match[1],y:+match[2]}});
        seen.add(key);
      }
    }
    return out;
  }

  // Shared with Alliance Operations so both tools use the exact same Travian target-paste parser.
  window.__ttParseAttackTargets=parseTargets;

  function travelSeconds(dist,slow,serverSpeed,arena){
    const worldSpeed=speedMap[serverSpeed]||1;
    const base=slow*worldSpeed;

    if(dist<=20)return dist/base*3600;

    const boosted=base*(1+0.2*Math.max(0,Math.min(20,arena)));
    return (20/base+(dist-20)/boosted)*3600;
  }

  function sortDistance(){
    allRows.sort((a,b)=>b.distance-a.distance);
    persistAttackTasks();
    renderRows();
  }

  function sortSend(){
    allRows.sort((a,b)=>a.send-b.send);
    persistAttackTasks();
    renderRows();
  }

  function getZoneOffsetMinutes(dateStr,tz){
    const safeDate=(dateStr||'').match(/^\d{4}-\d{2}-\d{2}$/)?dateStr:null;
    const base=safeDate
      ? new Date(safeDate+'T12:00:00Z')
      : new Date();
    const parts=new Intl.DateTimeFormat('en-US',{
      timeZone:tz,
      year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',
      hourCycle:'h23'
    }).formatToParts(base);
    const o={};
    parts.forEach(x=>{if(x.type!=='literal')o[x.type]=Number(x.value);});
    const asUtc=Date.UTC(o.year,o.month-1,o.day,o.hour,o.minute,o.second);
    return Math.round((asUtc-base.getTime())/60000);
  }

  function fmtOffset(minutes){
    const sign=minutes>=0?'+':'-';
    const abs=Math.abs(minutes);
    return 'UTC'+sign+String(Math.floor(abs/60)).padStart(2,'0')+':'+String(abs%60).padStart(2,'0');
  }

  function initCountryList(){
    const el=$('atkCountryList');
    if(!el)return;

    const date=$('atkCountryDate')?.value||'';
    const groups=new Map();

    countryPresets.forEach(c=>{
      const offset=getZoneOffsetMinutes(date,c.tz);
      const key=String(offset);
      if(!groups.has(key))groups.set(key,{offset,countries:[]});
      groups.get(key).countries.push(c);
    });

    const ordered=[...groups.values()].sort((a,b)=>a.offset-b.offset);

    el.innerHTML=ordered.map((g,idx)=>{
      const flags=g.countries.map(c=>
        '<span class="attack-country-mini-flag"><img src="'+flagImg(c)+'" alt="'+c.name+'"></span>'
      ).join('');
      const names=g.countries.map(c=>c.zh).join('、');
      return '<label class="attack-country-group">'+
        '<input type="checkbox" class="atk-country-group-check" data-group="'+idx+'">'+
        '<span class="attack-country-group-main">'+
          '<span class="attack-country-group-zone">'+fmtOffset(g.offset)+'</span>'+
          '<span class="attack-country-group-flags">'+flags+'</span>'+
          '<span class="attack-country-group-names">'+names+'</span>'+
        '</span>'+
      '</label>';
    }).join('');

    el._countryGroups=ordered;

    // 國家時區模式只能選一個時區：
    // 保留「勾選框」外觀，但一旦勾選某組，就自動取消其他組。
    el.querySelectorAll('.atk-country-group-check').forEach(cb=>{
      cb.addEventListener('change',()=>{
        if(cb.checked){
          el.querySelectorAll('.atk-country-group-check').forEach(other=>{
            if(other!==cb) other.checked=false;
          });
        }
      });
    });
  }

  function selectedCountries(){
    const el=$('atkCountryList');
    if(!el || !el._countryGroups)return [];
    const out=[];
    el.querySelectorAll('.atk-country-group-check:checked').forEach(cb=>{
      const g=el._countryGroups[Number(cb.dataset.group)];
      if(g)out.push(...g.countries);
    });
    return out;
  }

  function localDateTimeToUtcMs(dateStr,timeStr,tz){
    const parts=timeStr.split(':').map(Number);
    const hh=parts[0],mm=parts[1],ss=parts[2]||0;
    const base=Date.UTC(Number(dateStr.slice(0,4)),Number(dateStr.slice(5,7))-1,Number(dateStr.slice(8,10)),hh,mm,ss);
    const getParts=ms=>{
      const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(ms));
      const o={};p.forEach(x=>{if(x.type!=='literal')o[x.type]=Number(x.value)});return o;
    };
    let guess=base;
    for(let i=0;i<3;i++){
      const p=getParts(guess);
      const asUtc=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);
      guess += base-asUtc;
    }
    return guess;
  }

  function fmtDateTime(ms,tz){
    return new Intl.DateTimeFormat('zh-TW',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(ms));
  }

  function renderCountryResults(){
    const box=$('atkCountryResult');
    if(!box)return;
    const countries=selectedCountries();
    if(!countries.length){box.innerHTML='';box.style.display='none';return;}
    box.style.display='block';
    const date=$('atkCountryDate').value;
    const time=parseTime($('atkCountryArrival').value);
    if(!date||time===null){box.innerHTML='<div class="attack-error">❌ 請先填寫國家模式的抵達日期與當地時間。</div>';return;}
    const localTime=fmtTime(time);
    box.innerHTML='<div class="attack-country-result-title">🌍 國家時間換算</div><div class="attack-country-result-grid">'+
      countries.map(c=>{
        const utcMs=localDateTimeToUtcMs(date,localTime,c.tz);
        const tw=fmtDateTime(utcMs,'Asia/Taipei');
        const local=fmtDateTime(utcMs,c.tz);
        return '<div class="attack-country-result-item"><div class="country">'+c.flag+' '+c.zh+' <span style="color:var(--tt-theme-muted);font-weight:600">'+c.name+'</span></div><div class="local">當地抵達：'+local+'</div><div class="tw">🇹🇼 台灣發兵基準：'+tw+'</div></div>';
      }).join('')+
      '</div>';
  }

  const fmtAttackCount=n=>Math.round(Number(n)||0).toLocaleString('zh-TW');

  function readAttackWaveSettings(){
    const read=id=>Math.max(0,Math.floor(Number($(id)?.value)||0));
    const wavesPerTarget=Math.max(1,Math.floor(Number($('attackWaveWavesPerTarget')?.value ?? attackWaveLoadout.wavesPerTarget)||1));
    return {
      fakeWavesPerTarget:wavesPerTarget,
      realWavesPerTarget:wavesPerTarget,
      followClubPerWave:read('realFollowClubPerWave'),
      followCatPerWave:read('realFollowCatPerWave'),
      mainCatPerTarget:Math.max(0,Math.floor(Number($('attackWaveMainCatPerTarget')?.value??attackWaveLoadout.mainCatPerTarget)||0))
    };
  }

  function renderAttackWaveSummary(){
    const a=latestWaveAllocation;
    if(!a)return '<div class="attack-wave-summary-empty">輸入目前兵力後，按「自動計算並分配兵力」，系統會依任務的真／假波標記自動配置。</div>';
    const status=a.enough
      ? '<span class="attack-wave-status-ok">✅ 兵力足夠，可逐列出兵</span>'
      : '<span class="attack-wave-status-bad">⚠️ 兵力不足，已暫停出兵按鈕</span>';
    return `
      <div class="attack-wave-summary-grid">
        <div class="attack-wave-summary-item"><span>假波目標／波數</span><strong>${fmtAttackCount(a.fakeTargets)} 目標 · ${fmtAttackCount(a.totalFakeWaves)} 波</strong><small>扣除 ${fmtAttackCount(a.fakeClub)} 棍棒＋${fmtAttackCount(a.fakeCat)} 投石</small></div>
        <div class="attack-wave-summary-item"><span>真波目標／後續波</span><strong>${fmtAttackCount(a.realTargets)} 目標 · ${fmtAttackCount(a.totalRealFollowWaves)} 波</strong><small>預留 ${fmtAttackCount(a.followClub)} 棍棒＋${fmtAttackCount(a.followCat)} 投石</small></div>
        <div class="attack-wave-summary-item"><span>真波全部波次投石需求</span><strong>${fmtAttackCount(a.mainCatPerTarget||0)} 台／波／目標</strong><small>${fmtAttackCount(a.realTargets)} 目標 × ${fmtAttackCount(a.realWavesPerTarget)} 波＝${fmtAttackCount((a.mainCatRequired||0)+(a.followCat||0))} 台；其中主力 ${fmtAttackCount(a.mainCatRequired||0)}、後續 ${fmtAttackCount(a.followCat||0)} 台</small></div>
        <div class="attack-wave-summary-item"><span>主力第一波棍棒分配</span><strong>${fmtAttackCount(Math.max(0,a.mainClub))} 棍棒</strong><small>平均分給 ${fmtAttackCount(a.realTargets)} 個真波目標</small></div>
        <div class="attack-wave-summary-item"><span>兵力檢查</span><strong>${status}</strong><small>${a.enough?'分配依原計算器規則完成。':`不足：棍棒 ${fmtAttackCount(a.shortClub)}、投石 ${fmtAttackCount(a.shortCat)}`}</small></div>
      </div>
      <div class="attack-wave-rule-note">使用設定：每個攻擊目標 ${fmtAttackCount(a.fakeWavesPerTarget)} 波（假波與真波共用）；真波後續每波 ${fmtAttackCount(a.followClubPerWave)} 棍棒＋${fmtAttackCount(a.mainCatPerTarget||0)} 投石（與主力第一波相同）。</div>`;
  }

  function renderAttackWaveControl(){
    const clubValue=attackWaveLoadout.club;
    const catValue=attackWaveLoadout.catapult;
    const mainCatValue=attackWaveLoadout.mainCatPerTarget||0;
    const wavesValue=Math.max(1,attackWaveLoadout.wavesPerTarget||8);
    return `
      <section class="attack-wave-command-panel">
        <div class="attack-wave-panel-heading">
          <div><div class="attack-wave-panel-title">⚔️ 作戰兵力配置</div><div class="attack-wave-panel-sub">輸入目前可用兵力，依突襲計畫的真假波規則自動分配整批任務。</div></div>
          <span class="attack-wave-panel-tag">COMMAND LOADOUT</span>
        </div>
        <div class="attack-wave-availability-grid">
          <label class="attack-wave-availability-field"><span>🪵 目前棍棒兵</span><input id="attackWaveClubAvailable" type="number" min="0" step="1" inputmode="numeric" value="${clubValue}"/></label>
          <label class="attack-wave-availability-field"><span>🏰 目前投石車總數</span><input id="attackWaveCatapultAvailable" type="number" min="0" step="1" inputmode="numeric" value="${catValue}"/></label>
        </div>
        <div class="attack-wave-fake-count-row">
          <label class="attack-wave-fake-count-field"><span>⚔️ 每個攻擊目標幾波？（假波／真波共用）</span><input id="attackWaveWavesPerTarget" type="number" min="1" step="1" inputmode="numeric" value="${wavesValue}"/></label>
          <div class="attack-wave-fake-count-hint">這裡設定的波數會同時套用到所有假波與真波目標。例如填 4，假波每個目標 4 波、真波每個目標也 4 波；系統會依真假波分類分別計算兵力需求。</div>
        </div>
        <div class="attack-wave-main-cat-row">
          <label class="attack-wave-main-cat-field"><span>🎯 真波每一波：每個目標要用幾台投石車？</span><input id="attackWaveMainCatPerTarget" type="number" min="0" step="1" inputmode="numeric" value="${mainCatValue}"/></label>
          <div class="attack-wave-main-cat-hint">主力第一波與後續每一波都使用這個數量；例如 8 波、每波 200 台，真波每個目標共預留 1,600 台。0 代表真波全部波次都不派投石車。</div>
        </div>
        <div class="attack-wave-panel-config">突襲規則：假波每波 19 棍棒＋1 投石；真波主力第一波及後續波依你指定的投石車數量預留；剩餘棍棒平均分配給主力第一波。按「出兵」會預填該波棍棒兵與投石車；其他兵種請進入遊戲後自行填寫。</div>
        <div class="attack-wave-panel-actions"><button id="attackWaveCalculate" type="button">🧮 自動計算真假波並分配兵力</button><span id="atkWaveAllocationStatus" aria-live="polite">${latestWaveAllocation?'已載入上次兵力分配':'尚未計算'}</span></div>
        <div id="attackWaveSummary">${renderAttackWaveSummary()}</div>
      </section>`;
  }

  function calculateAttackWaveAllocation(){
    if(!allRows.length){
      alert('目前沒有出兵任務，請先匯入 GetterTools 或貼上攻擊目標。');
      return;
    }
    if(typeof window.__travianCalculateWaveAllocation!=='function'){
      alert('突襲兵力分配模組尚未載入，請重新整理頁面後再試。');
      return;
    }
    const club=Math.max(0,Math.floor(Number($('attackWaveClubAvailable')?.value)||0));
    const catapult=Math.max(0,Math.floor(Number($('attackWaveCatapultAvailable')?.value)||0));
    const mainCatPerTarget=Math.max(0,Math.floor(Number($('attackWaveMainCatPerTarget')?.value)||0));
    const wavesPerTarget=Math.max(1,Math.floor(Number($('attackWaveWavesPerTarget')?.value)||1));
    attackWaveLoadout={club,catapult,mainCatPerTarget,wavesPerTarget};
    persistAttackWaveLoadout();
    if(legacyFakeWavesPerTarget)legacyFakeWavesPerTarget.value=String(wavesPerTarget);
    if(legacyRealWavesPerTarget)legacyRealWavesPerTarget.value=String(wavesPerTarget);

    const fakeRows=allRows.filter(r=>r.isTrue===false);
    const realRows=allRows.filter(r=>r.isTrue!==false);
    const settings=readAttackWaveSettings();
    const allocation=window.__travianCalculateWaveAllocation({
      fakeTargets:fakeRows.length,
      realTargets:realRows.length,
      fakeWavesPerTarget:settings.fakeWavesPerTarget,
      realWavesPerTarget:settings.realWavesPerTarget,
      followClubPerWave:settings.followClubPerWave,
      // 真波主力與後續波使用相同的投石車數量；每個真波目標的全部波次都必須預留。
      followCatPerWave:mainCatPerTarget,
      mainCatPerTarget,
      availableClub:club,
      availableCat:catapult
    });

    // 依現有計算器結果分配：假波固定 19+1；真波跟波先扣除，主力剩餘兵力採最大餘數法平均分配。
    allRows.forEach(r=>{r.wavePlan=null;});
    fakeRows.forEach(r=>{
      r.wavePlan={
        kind:'fake',club:19,catapult:1,
        followClub:0,followCatapult:0,
        fakeWavesPerTarget:allocation.fakeWavesPerTarget,
        realWavesPerTarget:allocation.realWavesPerTarget,
        followWavesPerTarget:allocation.followWavesPerTarget,
        ready:allocation.enough&&allocation.fakeWavesPerTarget>0
      };
    });

    const distributableClub=Math.max(0,Math.floor(allocation.mainClub));
    const clubBase=realRows.length?Math.floor(distributableClub/realRows.length):0;
    const clubRemainder=realRows.length?distributableClub%realRows.length:0;
    realRows.forEach((r,i)=>{
      r.wavePlan={
        kind:'real',
        club:clubBase+(i<clubRemainder?1:0),
        catapult:allocation.mainCatPerTarget,
        followClub:allocation.followClubPerWave,
        followCatapult:allocation.followCatPerWave,
        fakeWavesPerTarget:allocation.fakeWavesPerTarget,
        realWavesPerTarget:allocation.realWavesPerTarget,
        followWavesPerTarget:allocation.followWavesPerTarget,
        ready:allocation.enough
      };
    });

    latestWaveAllocation={
      fakeTargets:allocation.fakeTargets,
      realTargets:allocation.realTargets,
      fakeWavesPerTarget:allocation.fakeWavesPerTarget,
      realWavesPerTarget:allocation.realWavesPerTarget,
      followWavesPerTarget:allocation.followWavesPerTarget,
      followClubPerWave:allocation.followClubPerWave,
      followCatPerWave:allocation.followCatPerWave,
      availableClub:allocation.availableClub,
      availableCat:allocation.availableCat,
      totalFakeWaves:allocation.totalFakeWaves,
      fakeClub:allocation.fakeClub,
      fakeCat:allocation.fakeCat,
      totalRealFollowWaves:allocation.totalRealFollowWaves,
      followClub:allocation.followClub,
      followCat:allocation.followCat,
      mainClub:allocation.mainClub,
      mainCat:allocation.mainCat,
      mainCatPerTarget:allocation.mainCatPerTarget,
      mainCatRequired:allocation.mainCatRequired,
      shortClub:allocation.shortClub,
      shortCat:allocation.shortCat,
      enough:allocation.enough,
      calculatedAt:Date.now()
    };
    persistAttackWaveSummary();
    persistAttackTasks();
    renderRows();
  }


  function ensureAttackPlanExportId(){
    if(attackPlanExportId)return attackPlanExportId;
    try{attackPlanExportId=localStorage.getItem(ATTACK_PLAN_EXPORT_ID_KEY)||''}catch{}
    if(!attackPlanExportId){
      attackPlanExportId=window.crypto?.randomUUID?.()||('attack-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10));
      try{localStorage.setItem(ATTACK_PLAN_EXPORT_ID_KEY,attackPlanExportId)}catch{}
      persistAttackTasks();
    }
    return attackPlanExportId;
  }
  function buildAttackPlanExportPayload(){
    if(!allRows.length)return {error:'目前沒有突襲任務，請先匯入或建立攻擊目標。'};
    const fallbackSource=coordFrom($('atkSourceCoord')?.value||'');
    const tasks=allRows.map((row,index)=>{
      const source=row.sourceCoord||fallbackSource;
      if(!source)return {error:'第 '+(index+1)+' 筆任務缺少出發村座標；請確認突襲計畫的出發村座標，或重新匯入含 Start 座標的 GetterTools 計畫。'};
      let sendEpoch=Number.isFinite(Number(row.sendEpoch))?Number(row.sendEpoch):null;
      let arrivalEpoch=Number.isFinite(Number(row.arrivalEpoch))?Number(row.arrivalEpoch):null;
      if(sendEpoch===null){
        const now=Math.floor(Date.now()/1000);
        const seconds=((Math.floor(Number(row.send)||0)%86400)+86400)%86400;
        sendEpoch=Math.floor(now/86400)*86400+seconds;
        if(sendEpoch<now-60)sendEpoch+=86400;
      }
      if(arrivalEpoch===null)arrivalEpoch=sendEpoch+Math.max(0,Number(row.travel)||0);
      const sendIso=new Date(sendEpoch*1000).toISOString();
      const arrivalIso=new Date(arrivalEpoch*1000).toISOString();
      const fmt=epoch=>new Date(epoch*1000).toISOString().replace('T',' ').replace('.000Z',' UTC');
      return {
        taskId:String(row.id||('task-'+(index+1))),
        taskLabel:String(row.name||('目標 '+(index+1))),
        taskType:row.source==='gettertools'?'GetterTools 匯入':'突襲計畫',
        targetName:String(row.name||''),
        targetPlayer:String(row.player||''),
        targetAlliance:String(row.alliance||''),
        targetTribe:String(row.tribe||''),
        targetResourceDistance:row.resourceDistance??'',
        targetPopulation:row.population??'',
        attackType:row.isTrue===false?'假攻':'真波',
        role:row.isTrue===false?'假攻':'主攻',
        targetCoord:Number(row.coord.x)+'|'+Number(row.coord.y),
        sourceCoord:Number(source.x)+'|'+Number(source.y),
        sendAt:fmt(sendEpoch),
        arrivalAt:fmt(arrivalEpoch),
        sendAtIso:sendIso,
        arrivalAtIso:arrivalIso,
        arrivalOffsetSeconds:0,
        distanceFields:Number(row.distance)||0,
        travelSeconds:Math.max(0,Number(row.travel)||0),
        travelLabel:formatDuration(row.travel),
        estimated:row.source!=='gettertools',
        notes:''
      };
    });
    const invalid=tasks.find(t=>t.error);
    if(invalid)return {error:invalid.error};
    tasks.sort((a,b)=>Date.parse(a.sendAtIso)-Date.parse(b.sendAtIso));
    tasks.forEach((task,index)=>{task.attackOrder=index+1});
    const base=(()=>{try{return localStorage.getItem('travianServerBase')||'https://ts21.x2.asia.travian.com'}catch{return 'https://ts21.x2.asia.travian.com'}})();
    const speed=Number($('atkServerSpeed')?.value)||2;
    let serverLabel='Asia 21 ×'+speed;
    try{const world=new URL(base).hostname.match(/^ts(\d+)\./i)?.[1];if(world)serverLabel='Asia '+world+' ×'+speed}catch{}
    return {
      planId:ensureAttackPlanExportId(),
      operationId:attackPlanExportOperationId,
      operationName:'突襲計畫 '+new Date().toLocaleString('zh-TW',{hour12:false}),
      serverLabel,
      worldSpeed:speed,
      mapSize:401,
      serverTimezone:'UTC',
      tasks
    };
  }
  window.__ttBuildAttackPlanExportPayload=buildAttackPlanExportPayload;
  window.__ttSetAttackPlanAllianceOperationId=id=>{
    attackPlanExportOperationId=String(id||'');
    return persistAttackTasks();
  };

  function openAttackTaskSendPage(rowId){
    const row=allRows.find(r=>r.id===Number(rowId));
    if(!row||!row.wavePlan){
      alert('請先計算真假波兵力分配。');
      return;
    }
    if(!row.wavePlan.ready){
      alert('目前可用兵力不足，請調整兵力或真假波設定後重新計算。');
      return;
    }

    // 帶入此目標當前波次已計算好的棍棒兵與投石車數量。
    // 其他兵種不寫入 URL，進入 Travian 後由玩家自行填寫。
    const club=Math.max(0,Math.floor(Number(row.wavePlan.club)||0));
    const catapult=Math.max(0,Math.floor(Number(row.wavePlan.catapult)||0));
    if(club<=0){
      alert('此目標沒有可預填的棍棒兵數量，請重新檢查兵力分配。');
      return;
    }

    const base='https://ts21.x2.asia.travian.com';
    try{localStorage.setItem('travianServerBase',base);}catch(e){}
    const params=new URLSearchParams();
    params.set('gid','16');
    params.set('tt','2');
    params.set('x',String(row.coord.x));
    params.set('y',String(row.coord.y));
    params.set('c','3');
    params.set('eventType','3');
    params.set('troop[t1]',String(club));
    params.set('troop[t8]',String(catapult));
    const url=base+'/build.php?'+params.toString();
    const sendTab=window.open(url,'_blank');
    if(!sendTab){
      alert('瀏覽器可能封鎖了派兵頁面，請允許開啟彈出式視窗。\n本次沒有自動送出任何兵力。');
      return;
    }
  }

  function renderRows(){
    const card=$('atkResultCard'),result=$('atkResult');
    if(!allRows.length){
      card.style.display='none';
      result.innerHTML='';
      if(attackCountdownInterval){clearInterval(attackCountdownInterval);attackCountdownInterval=null;}
      return;
    }

    const displayTaiwan=$('useAtkSendTaiwan').checked;
    const useCountry=$('useAtkCountry')?.checked;
    const serverTime=sec=>fmtTime(sec);
    const taiwanTime=sec=>fmtTime(sec+8*3600);
    const formatTaiwanDate=epochSeconds=>{
      const taiwanDate=new Date(Math.floor(epochSeconds)*1000+8*3600*1000);
      return (taiwanDate.getUTCMonth()+1)+'/'+String(taiwanDate.getUTCDate()).padStart(2,'0');
    };
    const formatCountdownMarkup=(remain,targetEpoch)=>{
      const safeRemain=Math.max(0,Math.floor(remain));
      const days=Math.floor(safeRemain/86400);
      const h=Math.floor((safeRemain%86400)/3600);
      const m=Math.floor((safeRemain%3600)/60);
      const s=safeRemain%60;
      const timeText=[h,m,s].map(v=>String(v).padStart(2,'0')).join(':');
      const countdownText=days>0?days+'天 '+timeText:timeText;
      return '<span class="attack-countdown-date">'+formatTaiwanDate(targetEpoch)+'</span>'+
        '<span class="attack-countdown-time">'+countdownText+'</span>';
    };
    const countdownHtml=sendTaiwan=>{
      const nowEpoch=Math.floor(Date.now()/1000);
      const nowTaiwan=((nowEpoch+8*3600)%86400+86400)%86400;
      const remain=Math.floor((sendTaiwan-nowTaiwan+86400)%86400);
      return formatCountdownMarkup(remain,nowEpoch+remain);
    };
    const exactCountdownHtml=row=>{
      if(!Number.isFinite(row.sendEpoch)){
        return countdownHtml((row.send+8*3600)%86400);
      }
      const remain=Math.floor(row.sendEpoch-Date.now()/1000);
      return remain<0
        ? '<span class="attack-countdown-date">'+formatTaiwanDate(row.sendEpoch)+'</span><span class="attack-countdown-time">已到出兵時間</span>'
        : formatCountdownMarkup(remain,row.sendEpoch);
    };

    let modeText;
    let arrivalHeader='抵達時間<br><span class="attack-time-sub">伺服器｜台灣</span>';
    let sendHeader='出兵時間<br><span class="attack-time-sub">伺服器｜台灣</span>';

    const countries=useCountry?selectedCountries():[];
    const localTz=countries.length?countries[0].tz:null;
    const localTime=sec=>localTz?fmtDateTime(sec*1000,localTz):'';

    if(useCountry){
      const localName=countries.map(c=>c.zh).join('、');
      modeText='國家當地抵達時間（'+localName+'）→ 轉換時區 → 反推台灣發兵時間';
      sendHeader='出兵時間<br><span class="attack-time-sub">當地｜伺服器｜台灣</span>';
      arrivalHeader='抵達時間<br><span class="attack-time-sub">當地｜伺服器｜台灣</span>';
    }else if(displayTaiwan){
      modeText=atkTaiwanAnchorLocked
        ? '首波固定發兵 → 首波抵達鎖定 → 後續波次對齊首波抵達'
        : '首波固定發兵 → 建立首波抵達基準';
    }else{
      modeText='固定抵達時間 → 反推各波發兵時間';
    }

    result.innerHTML=
      renderAttackWaveControl()+
      '<div class="attack-result-actions">'+
        '<button id="atkSortSend" type="button" class="secondary attack-sort-btn">⏱️ 按出兵時間排序（早 → 晚）</button>'+
        '<button id="atkClearAllTasks" type="button" class="secondary attack-clear-tasks-btn">🗑️ 清除全部任務</button>'+
      '</div>'+
      '<div class="small attack-mode-note" style="margin:-2px 0 4px;color:var(--tt-theme-muted)">目前方案：'+modeText+'</div>'+
      '<div class="small attack-time-note" style="margin:0 0 8px;color:var(--tt-theme-muted)">時間同步顯示：<b>伺服器時間</b>＋<b>台灣時間（UTC+8）</b>'+
        (useCountry?'＋<b>目標國家當地時間</b>':'')+
      '</div>'+
      '<div class="attack-table-wrap"><table class="attack-table">'+
      '<thead><tr><th>#</th><th>真假</th><th>目標</th><th>座標</th><th>距離</th><th>行軍時間</th><th>'+sendHeader+'</th><th>'+arrivalHeader+'</th><th>出兵倒數<br><span class="attack-time-sub">台灣時間</span></th><th>兵力配置／出兵</th></tr></thead>'+
      '<tbody>'+
      allRows.map((r,i)=>{
        const sendHtml=useCountry
          ? '<span class="country-local-time">'+localTime(r.send)+'</span><span class="server-time">'+serverTime(r.send)+'</span><span class="taiwan-time">'+taiwanTime(r.send)+'</span>'
          : '<span class="server-time">'+serverTime(r.send)+'</span><span class="taiwan-time">'+taiwanTime(r.send)+'</span>';

        const arrivalHtml=useCountry
          ? '<span class="country-local-time">'+localTime(r.arrival)+'</span><span class="server-time">'+serverTime(r.arrival)+'</span><span class="taiwan-time">'+taiwanTime(r.arrival)+'</span>'
          : '<span class="server-time">'+serverTime(r.arrival)+'</span><span class="taiwan-time">'+taiwanTime(r.arrival)+'</span>';

        return '<tr class="'+(r.isTrue?'attack-row-real-wave':'attack-row-fake-wave')+'">'+
          '<td class="attack-row-number" data-label="#">'+(i+1)+'</td>'+
          '<td class="attack-type-cell" data-label="波次類型"><button type="button" class="attack-type-btn '+(r.isTrue?'true':'false')+'" data-id="'+r.id+'" style="'+(r.isTrue
            ? 'background:linear-gradient(135deg,var(--tt-theme-attack-real-wave-accent-deep),var(--tt-theme-attack-real-wave-accent)) !important;background-image:linear-gradient(135deg,var(--tt-theme-attack-real-wave-accent-deep),var(--tt-theme-attack-real-wave-accent)) !important;color:var(--tt-theme-attack-real-wave-ink) !important;border:2px solid var(--tt-theme-attack-real-wave-border) !important;box-shadow:0 0 10px var(--tt-theme-attack-real-wave-glow),inset 0 1px 0 rgba(255,255,255,.35) !important;text-shadow:none !important;'
            : 'background:linear-gradient(180deg,var(--tt-theme-page-panel-raised),var(--tt-theme-page-panel)) !important;background-image:linear-gradient(180deg,var(--tt-theme-page-panel-raised),var(--tt-theme-page-selected)) !important;color:var(--tt-theme-brand-text) !important;border:2px solid var(--tt-theme-page-line-strong) !important;box-shadow:inset 0 1px 0 rgba(255,237,215,.16),0 0 9px var(--tt-theme-page-glow-soft) !important;text-shadow:0 1px 2px rgba(0,0,0,.4) !important;'
          )+'">'+(r.isTrue?'🔥 真波':'❄ 假波')+'</button></td>'+
          '<td class="attack-target-cell" data-label="目標村莊">'+
            '<div class="attack-village-name">'+esc(r.name)+'</div>'+

          '</td>'+
          '<td class="attack-coordinate-cell" data-label="座標">('+r.coord.x+'|'+r.coord.y+')</td>'+
          '<td class="attack-distance" data-label="距離">'+r.distance.toFixed(2)+'</td>'+
          '<td class="attack-travel-cell" data-label="行軍時間">'+formatDuration(r.travel)+'</td>'+
          '<td class="attack-time-cell attack-send-time-cell" data-label="出兵時間">'+sendHtml+'</td>'+
          '<td class="attack-time-cell attack-arrival-time-cell" data-label="抵達時間">'+arrivalHtml+'</td>'+
          '<td class="attack-countdown-cell" data-label="出兵倒數"><strong class="attack-send-countdown" data-send-epoch="'+(Number.isFinite(r.sendEpoch)?r.sendEpoch:'')+'" data-send-taiwan="'+(((r.send+8*3600)%86400)+86400)%86400+'">'+exactCountdownHtml(r)+'</strong></td>'+
          '<td class="attack-wave-action-cell" data-label="兵力配置與派兵">'+
            (r.wavePlan
              ? '<div class="attack-row-wave-plan '+(r.wavePlan.kind==='fake'?'fake':'real')+'">'+
                  (r.wavePlan.kind==='fake'
                    ? '❄ 假波：'+fmtAttackCount(r.wavePlan.club)+' 棍棒＋'+fmtAttackCount(r.wavePlan.catapult)+' 投石／波 · '+fmtAttackCount(r.wavePlan.fakeWavesPerTarget)+' 波'
                    : '🔥 主力首波：'+fmtAttackCount(r.wavePlan.club)+' 棍棒＋'+fmtAttackCount(r.wavePlan.catapult)+' 投石'+
                      '<small>後續 '+fmtAttackCount(r.wavePlan.followWavesPerTarget)+' 波：每波 '+fmtAttackCount(r.wavePlan.followClub)+' 棍棒＋'+fmtAttackCount(r.wavePlan.followCatapult)+' 投石（與主力相同）</small>')+
                '</div>'
              : '<div class="attack-row-wave-plan pending">尚未計算兵力</div>')+
            '<div class="attack-row-send-actions">'+
              '<button type="button" class="attack-send-row-btn" data-attack-send-id="'+r.id+'" '+(r.wavePlan&&r.wavePlan.ready&&r.wavePlan.club>0?'':'disabled')+'>🚀 出兵</button>'+
            '</div>'+
            '<button type="button" class="secondary attack-delete-row-btn" data-attack-delete-id="'+r.id+'" aria-label="刪除任務：'+esc(r.name)+'" title="單獨刪除此任務">🗑 刪除此任務</button>'+
            (r.wavePlan
              ? '<div class="attack-row-send-hint">只預填本波棍棒兵；其他兵種進入遊戲後自行填寫</div>'
              : '')+
          '</td>'+
        '</tr>';
      }).join('')+
      '</tbody></table></div>';

    card.style.display='block';
    renderCountryResults();

    if(attackCountdownInterval) clearInterval(attackCountdownInterval);
    const updateAttackCountdowns=()=>{
      if(document.hidden)return;
      const nowEpoch=Math.floor(Date.now()/1000);
      const nowTaiwan=((nowEpoch+8*3600)%86400+86400)%86400;
      result.querySelectorAll('.attack-send-countdown').forEach(el=>{
        const epochValue=el.dataset.sendEpoch;
        let remain,targetEpoch;
        if(epochValue!==undefined && epochValue!==''){
          targetEpoch=Number(epochValue);
          remain=Math.floor(targetEpoch-nowEpoch);
        }else{
          const target=Number(el.dataset.sendTaiwan);
          remain=Math.floor((target-nowTaiwan+86400)%86400);
          targetEpoch=nowEpoch+remain;
        }
        if(remain<0){
          el.innerHTML='<span class="attack-countdown-date">'+formatTaiwanDate(targetEpoch)+'</span><span class="attack-countdown-time">已到出兵時間</span>';
          el.classList.add('is-imminent');
          return;
        }
        el.innerHTML=formatCountdownMarkup(remain,targetEpoch);
        el.classList.toggle('is-imminent',remain<=300);
      });
    };
    updateAttackCountdowns();
    attackCountdownInterval=setInterval(updateAttackCountdowns,1000);
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)updateAttackCountdowns();},{passive:true});

    $('atkSortSend').addEventListener('click',sortSend);
    const exportButton=$('atkExportAlliancePlan');
    exportButton?.addEventListener('click',async()=>{
      if(exportButton.disabled)return;
      const message=$('atkExportAllianceStatus');
      const payload=buildAttackPlanExportPayload();
      if(payload.error){if(message)message.textContent=payload.error;return}
      const exporter=window.__ttExportAttackPlanToAlliance;
      if(typeof exporter!=='function'){if(message)message.textContent='聯盟作戰模組尚未載入，請重新整理頁面後再試。';return}
      exportButton.disabled=true;
      if(message)message.textContent='正在匯出突襲計畫…';
      try{
        const result=await exporter(payload);
        if(message)message.textContent=result?.updated?'已同步更新聯盟作戰計畫。':'已匯出至聯盟作戰；可在聯盟作戰加入盟友並產生專屬連結。';
      }catch(e){if(message)message.textContent='匯出失敗：'+(e?.message||'請稍後再試。')}
      finally{exportButton.disabled=false}
    });

    const waveClubInput=$('attackWaveClubAvailable');
    const waveCatInput=$('attackWaveCatapultAvailable');
    const waveMainCatInput=$('attackWaveMainCatPerTarget');
    const waveCountInput=$('attackWaveWavesPerTarget');
    const waveCalcButton=$('attackWaveCalculate');
    [waveClubInput,waveCatInput,waveMainCatInput,waveCountInput].forEach(el=>{
      if(!el)return;
      el.addEventListener('change',()=>{
        attackWaveLoadout={
          club:Math.max(0,Math.floor(Number(waveClubInput?.value)||0)),
          catapult:Math.max(0,Math.floor(Number(waveCatInput?.value)||0)),
          mainCatPerTarget:Math.max(0,Math.floor(Number(waveMainCatInput?.value)||0)),
          wavesPerTarget:Math.max(1,Math.floor(Number(waveCountInput?.value)||1))
        };
        persistAttackWaveLoadout();
        if(legacyClubAvailable)legacyClubAvailable.value=String(attackWaveLoadout.club);
        if(legacyCatAvailable)legacyCatAvailable.value=String(attackWaveLoadout.catapult);
        if(legacyFakeWavesPerTarget)legacyFakeWavesPerTarget.value=String(attackWaveLoadout.wavesPerTarget);
        if(legacyRealWavesPerTarget)legacyRealWavesPerTarget.value=String(attackWaveLoadout.wavesPerTarget);
        invalidateAttackWaveAllocation('可用兵力、每個攻擊波數或主力每波投石設定已變更，請重新計算真假波分配。');
        renderRows();
      });
    });
    waveCalcButton?.addEventListener('click',calculateAttackWaveAllocation);

    result.querySelectorAll('.attack-send-row-btn').forEach(b=>{
      b.addEventListener('click',()=>{
        const rowId=Number(b.dataset.attackSendId);
        openAttackTaskSendPage(rowId);
      });
    });

    result.querySelectorAll('.attack-delete-row-btn').forEach(b=>{
      b.addEventListener('click',()=>{
        const rowId=Number(b.dataset.attackDeleteId);
        const removed=allRows.find(row=>row.id===rowId);
        if(!removed)return;
        allRows=allRows.filter(row=>row.id!==rowId);
        if(!allRows.length){
          attackPlanExportId='';
          attackPlanExportOperationId='';
          try{localStorage.removeItem(ATTACK_PLAN_EXPORT_ID_KEY)}catch{}
        }
        invalidateAttackWaveAllocation('已刪除單筆任務；剩餘任務的時間保留，兵力配置已清除，請重新計算。');
        const status=$('atkStatus');
        if(status)status.textContent='🗑️ 已刪除「'+removed.name+'」（'+removed.coord.x+'|'+removed.coord.y+'）；保留 '+allRows.length+' 筆其他任務。';
        renderRows();
      });
    });

    $('atkClearAllTasks').addEventListener('click',()=>{
      if(!allRows.length)return;
      allRows=[];
      nextId=1;
      attackPlanExportId='';
      attackPlanExportOperationId='';
      try{localStorage.removeItem(ATTACK_PLAN_EXPORT_ID_KEY)}catch{}
      resetTaiwanAnchor();
      latestWaveAllocation=null;
      persistAttackWaveSummary();
      persistAttackTasks();
      if(attackCountdownInterval){
        clearInterval(attackCountdownInterval);
        attackCountdownInterval=null;
      }
      renderRows();
    });

    result.querySelectorAll('.attack-type-btn').forEach(b=>{
      b.addEventListener('click',()=>{
        const r=allRows.find(x=>x.id===Number(b.dataset.id));
        if(!r)return;
        r.isTrue=!r.isTrue;
        invalidateAttackWaveAllocation('任務真假波標記已變更，請重新計算兵力分配。');
        persistAttackTasks();
        renderRows();
      });
    });
  }

  function recalcAll(){
    // GetterTools 匯入任務自帶發兵／抵達時間，與手動模式完全隔離。
    const manualRows=allRows.filter(r=>r.source!=='gettertools');
    if(!manualRows.length)return true;

    const src=coordFrom($('atkSourceCoord').value);
    const slow=Number($('atkSlowSpeed').value);
    const server=Number($('atkServerSpeed').value);
    const arena=Number($('atkArena').value);
    const size=401;

    const useSendTaiwan=$('useAtkSendTaiwan').checked;
    const useArrivalTaiwan=$('useAtkArrivalTaiwan').checked;
    const useCountry=$('useAtkCountry')?.checked;
    const parsedTime=parseTime(
      useSendTaiwan ? $('atkSendTaiwan').value :
      useArrivalTaiwan ? $('atkArrivalTaiwan').value : $('atkArrival').value
    );

    if(!src||parsedTime===null||!(slow>0))return false;

    if(useCountry){
      const countries=selectedCountries();
      const countryDate=$('atkCountryDate').value;
      const countryTime=parseTime($('atkCountryArrival').value);
      if(!countries.length||!countryDate||countryTime===null)return false;

      const tz=countries[0].tz;
      const localArrivalUtc=localDateTimeToUtcMs(
        countryDate,
        fmtTime(countryTime),
        tz
      )/1000;

      manualRows.forEach(r=>{
        r.distance=distance(src,r.coord,size);
        r.travel=travelSeconds(r.distance,slow,server,arena);
        r.arrivalEpoch=localArrivalUtc;
        r.sendEpoch=localArrivalUtc-r.travel;
        r.arrival=r.arrivalEpoch;
        r.send=r.sendEpoch;
      });

      return true;
    }

    if(useSendTaiwan){
      const sendDate=$('atkSendTaiwanDate').value;
      if(!sendDate)return false;
      const requestedSendEpoch=localDateTimeToUtcMs(
        sendDate,
        fmtTime(parsedTime),
        'Asia/Taipei'
      )/1000;

      manualRows.forEach(r=>{
        r.distance=distance(src,r.coord,size);
        r.travel=travelSeconds(r.distance,slow,server,arena);

        if(atkTaiwanAnchorLocked && atkTaiwanAnchorArrival!==null){
          r.arrivalEpoch=atkTaiwanAnchorArrival;
          r.sendEpoch=r.arrivalEpoch-r.travel;
        }else{
          r.sendEpoch=requestedSendEpoch;
          r.arrivalEpoch=requestedSendEpoch+r.travel;
        }
        r.send=r.sendEpoch;
        r.arrival=r.arrivalEpoch;
      });

      if(!atkTaiwanAnchorLocked && allRows.length){
        atkTaiwanAnchorArrival=Number.isFinite(allRows[0].arrivalEpoch)
          ? allRows[0].arrivalEpoch
          : allRows[0].arrival;
        atkTaiwanAnchorLocked=true;
      }
    }else{
      // 抵達日期＋時間轉成 UTC epoch。伺服器時間視為 UTC+0；台灣時間使用 Asia/Taipei。
      const arrivalDate=useArrivalTaiwan
        ? $('atkArrivalTaiwanDate').value
        : $('atkArrivalDate').value;
      if(!arrivalDate)return false;
      const arrivalZone=useArrivalTaiwan?'Asia/Taipei':'UTC';
      const arrivalEpoch=localDateTimeToUtcMs(arrivalDate,fmtTime(parsedTime),arrivalZone)/1000;

      manualRows.forEach(r=>{
        r.distance=distance(src,r.coord,size);
        r.travel=travelSeconds(r.distance,slow,server,arena);
        r.arrivalEpoch=arrivalEpoch;
        r.sendEpoch=arrivalEpoch-r.travel;
        r.arrival=r.arrivalEpoch;
        r.send=r.sendEpoch;
      });
    }

    return true;
  }

  function setCountryTimezoneEnabled(enabled){
    const list=$('atkCountryList');
    if(!list)return;
    list.classList.toggle('country-timezone-disabled',!enabled);
    list.querySelectorAll('.atk-country-group-check').forEach(cb=>{
      cb.disabled=!enabled;
      if(!enabled)cb.checked=false;
    });
  }

  function setAttackTimeMode(mode){
    const useArrival=mode==='arrival';

    $('useAtkArrival').checked=useArrival;
    $('useAtkSendTaiwan').checked=!useArrival;
    $('atkArrival').disabled=!useArrival;
    $('atkSendTaiwan').disabled=useArrival;

    // 切換計算模式時，重新建立新的首波基準
    resetTaiwanAnchor();
  }

  function setAttackTimeMode(mode){
    const useArrival=mode==='arrival';
    const useArrivalTaiwan=mode==='arrivalTaiwan';
    const useSend=mode==='send';
    const useCountry=mode==='country';

    $('useAtkArrival').checked=useArrival;
    $('useAtkArrivalTaiwan').checked=useArrivalTaiwan;
    $('useAtkSendTaiwan').checked=useSend;
    $('useAtkCountry').checked=useCountry;

    $('atkArrival').disabled=!useArrival;
    $('atkArrivalDate').disabled=!useArrival;
    $('atkArrivalTaiwan').disabled=!useArrivalTaiwan;
    $('atkArrivalTaiwanDate').disabled=!useArrivalTaiwan;
    $('atkSendTaiwan').disabled=!useSend;
    $('atkSendTaiwanDate').disabled=!useSend;
    $('atkCountryDate').disabled=!useCountry;
    $('atkCountryArrival').disabled=!useCountry;
    setCountryTimezoneEnabled(useCountry);

    resetTaiwanAnchor();
  }

  $('useAtkArrival').addEventListener('change',()=>{
    if($('useAtkArrival').checked)setAttackTimeMode('arrival');
    else setAttackTimeMode('send');
  });
  $('useAtkArrivalTaiwan').addEventListener('change',()=>{
    if($('useAtkArrivalTaiwan').checked)setAttackTimeMode('arrivalTaiwan');
    else setAttackTimeMode('send');
  });

  $('useAtkSendTaiwan').addEventListener('change',()=>{
    if($('useAtkSendTaiwan').checked)setAttackTimeMode('send');
    else setAttackTimeMode('arrival');
  });

  $('useAtkCountry').addEventListener('change',()=>{
    if($('useAtkCountry').checked)setAttackTimeMode('country');
    else setAttackTimeMode('arrival');
  });

  setAttackTimeMode('arrival');

  function calculate(){
    const src=coordFrom($('atkSourceCoord').value);
    const slow=Number($('atkSlowSpeed').value);
    const server=Number($('atkServerSpeed').value);
    const arena=Number($('atkArena').value);
    const status=$('atkStatus');

    const useSendTaiwan=$('useAtkSendTaiwan').checked;
    const useCountry=$('useAtkCountry').checked;

    if(useCountry){
      const countries=selectedCountries();
      const countryDate=$('atkCountryDate').value;
      const countryTime=parseTime($('atkCountryArrival').value);

      if(!countries.length){
        status.innerHTML='<div class="attack-error">❌ 國家時間模式請至少勾選一個時區。</div>';
        return;
      }
      if(!countryDate||countryTime===null){
        status.innerHTML='<div class="attack-error">❌ 請輸入國家當地抵達日期與時間。</div>';
        return;
      }
    }else{
      const useArrivalTaiwan=$('useAtkArrivalTaiwan').checked;
      const timeInput=useSendTaiwan ? $('atkSendTaiwan').value :
        useArrivalTaiwan ? $('atkArrivalTaiwan').value : $('atkArrival').value;
      const parsedTime=parseTime(timeInput);
      const requiredDate=useSendTaiwan
        ? $('atkSendTaiwanDate').value
        : (useArrivalTaiwan ? $('atkArrivalTaiwanDate').value : $('atkArrivalDate').value);

      if(parsedTime===null){
        status.innerHTML='<div class="attack-error">❌ 時間格式錯誤，請輸入例如 23:00:00</div>';
        return;
      }
      if(!requiredDate){
        status.innerHTML='<div class="attack-error">❌ '+(useSendTaiwan?'請先選擇希望發兵日期。':'請先選擇希望抵達日期。')+'</div>';
        return;
      }
    }

    if(!src){
      status.innerHTML='<div class="attack-error">❌ 請先輸入正確的出發村座標，例如 12/-34</div>';
      return;
    }

    if(!(slow>0)){
      status.innerHTML='<div class="attack-error">❌ 最慢兵種速度必須大於 0</div>';
      return;
    }

    const targets=parseTargets($('atkTargetPaste').value);

    if(!targets.length){
      status.innerHTML='<div class="attack-error">❌ 找不到目標座標。可貼 (X|Y)、X:-58 Y:82，或包含 x=-58&y=122 的 Travian 網址</div>';
      return;
    }

    const batch=targets.map(t=>({
      id:nextId++,
      name:t.name,
      player:t.player||'',
      alliance:t.alliance||'',
      tribe:t.tribe||'',
      population:t.population??'',
      resourceDistance:t.resourceDistance??'',
      coord:t.coord,
      sourceCoord:src,
      isTrue:true,
      distance:0,
      travel:0,
      send:0,
      arrival:0,
      source:'manual'
    }));

    if(useCountry){
      // 國家時間模式：
      // 使用勾選時區的「當地抵達日期＋時間」作為固定抵達基準，
      // 轉成 UTC/伺服器時間後，再扣掉每個目標的行軍時間，
      // 最後得到台灣應發兵時間。
      const countries=selectedCountries();
      const countryDate=$('atkCountryDate').value;
      const countryTime=parseTime($('atkCountryArrival').value);
      const tz=countries[0].tz;
      const localArrivalUtc=localDateTimeToUtcMs(
        countryDate,
        fmtTime(countryTime),
        tz
      )/1000;

      batch.forEach(r=>{
        r.distance=distance(src,r.coord,401);
        r.travel=travelSeconds(r.distance,slow,server,arena);
        r.arrivalEpoch=localArrivalUtc;
        r.sendEpoch=localArrivalUtc-r.travel;
        r.arrival=r.arrivalEpoch;
        r.send=r.sendEpoch;
      });

      // 國家時間模式每次貼上都使用同一個當地抵達時間，
      // 不套用「首波抵達鎖定」邏輯。
      atkTaiwanAnchorArrival=null;
      atkTaiwanAnchorLocked=false;

      invalidateAttackWaveAllocation('已新增任務，請重新計算真假波兵力。');
      allRows.push(...batch);
      sortDistance();

      const countryNames=countries.map(c=>c.zh).join('、');
      status.innerHTML=
        '✅ 本次加入 '+targets.length+' 個目標，總計 '+allRows.length+' 個目標。'+
        ' 已以 '+countryNames+' 的當地 '+fmtTime(countryTime)+' 抵達為基準，回推台灣發兵時間；貼上內容已清空。';
      clearManualTargetPaste();
      return;
    }

    const useArrivalTaiwan=$('useAtkArrivalTaiwan').checked;
    const parsedTime=parseTime(
      useSendTaiwan ? $('atkSendTaiwan').value :
      useArrivalTaiwan ? $('atkArrivalTaiwan').value : $('atkArrival').value
    );

    if(useSendTaiwan){
      const sendDate=$('atkSendTaiwanDate').value;
      const requestedSendEpoch=localDateTimeToUtcMs(
        sendDate,
        fmtTime(parsedTime),
        'Asia/Taipei'
      )/1000;

      batch.forEach(r=>{
        r.distance=distance(src,r.coord,401);
        r.travel=travelSeconds(r.distance,slow,server,arena);
        if(!atkTaiwanAnchorLocked){
          r.sendEpoch=requestedSendEpoch;
          r.arrivalEpoch=requestedSendEpoch+r.travel;
        }else{
          r.arrivalEpoch=atkTaiwanAnchorArrival;
          r.sendEpoch=atkTaiwanAnchorArrival-r.travel;
        }
        r.send=r.sendEpoch;
        r.arrival=r.arrivalEpoch;
      });

      if(!atkTaiwanAnchorLocked){
        atkTaiwanAnchorArrival=batch[0].arrivalEpoch;
        atkTaiwanAnchorLocked=true;
      }
    }else{
      const arrivalDate=useArrivalTaiwan
        ? $('atkArrivalTaiwanDate').value
        : $('atkArrivalDate').value;
      const arrivalZone=useArrivalTaiwan?'Asia/Taipei':'UTC';
      const arrivalEpoch=localDateTimeToUtcMs(arrivalDate,fmtTime(parsedTime),arrivalZone)/1000;

      batch.forEach(r=>{
        r.distance=distance(src,r.coord,401);
        r.travel=travelSeconds(r.distance,slow,server,arena);
        r.arrivalEpoch=arrivalEpoch;
        r.sendEpoch=arrivalEpoch-r.travel;
        r.send=r.sendEpoch;
        r.arrival=r.arrivalEpoch;
      });
    }

    invalidateAttackWaveAllocation('已新增任務，請重新計算真假波兵力。');
    allRows.push(...batch);
    sortDistance();

    status.innerHTML=
      '✅ 本次加入 '+targets.length+' 個目標，總計 '+allRows.length+' 個目標。'+
      (useSendTaiwan
        ? ' 首波抵達時間已建立，後續波次將自動對齊。'
        : ' 已依抵達時間倒推發兵時間。')+' 貼上內容已清空。';

    clearManualTargetPaste();
  }

  function formatDuration(sec){
    let s=Math.max(0,Math.round(sec));
    const h=Math.floor(s/3600);
    s%=3600;
    const m=Math.floor(s/60);
    s%=60;
    return String(h).padStart(2,'0')+':'+
           String(m).padStart(2,'0')+':'+
           String(s).padStart(2,'0');
  }

  const esc=x=>String(x??'').replace(/[&<>"']/g,m=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[m]));

  function currentDateInTimeZone(timeZone){
    const parts=new Intl.DateTimeFormat('en-CA',{
      timeZone,
      year:'numeric',
      month:'2-digit',
      day:'2-digit'
    }).formatToParts(new Date());
    const dateParts={};
    parts.forEach(part=>{if(part.type!=='literal')dateParts[part.type]=part.value;});
    return dateParts.year+'-'+dateParts.month+'-'+dateParts.day;
  }
  const taiwanToday=currentDateInTimeZone('Asia/Taipei');
  const countryDateEl=$('atkCountryDate');
  if(countryDateEl){
    countryDateEl.value=taiwanToday;
    countryDateEl.addEventListener('change',()=>initCountryList());
  }
  const sendDateEl=$('atkSendTaiwanDate');
  if(sendDateEl && !sendDateEl.value)sendDateEl.value=taiwanToday;
  initCountryList();
  setCountryTimezoneEnabled($('useAtkCountry').checked);

  // V486：GetterTools 任務表匯入。每筆任務使用自己的抵達日期時間，
  // 不覆蓋既有抵達時間／發兵時間模式，也不改動原本手動貼上流程。
  const getterPaste=$('getterTaskPaste');
  const getterImportBtn=$('getterTaskImportBtn');
  const getterClearBtn=$('getterTaskClearBtn');
  const getterStatus=$('getterTaskStatus');

  // V498：貼上區每次進入頁面都保持空白，避免把上一輪資料誤當成新任務。
  // 僅清除兩個「輸入草稿」快取；已匯入任務、出兵倒數與時區偏好使用獨立儲存，不受影響。
  const GETTER_DRAFT_KEY='travian_gettertools_task_draft_v1';
  const ATTACK_DRAFT_KEY='travian_attack_target_draft_v1';
  const manualTargetPaste=$('atkTargetPaste');
  try{
    localStorage.removeItem(GETTER_DRAFT_KEY);
    localStorage.removeItem(ATTACK_DRAFT_KEY);
  }catch(e){}
  if(getterPaste) getterPaste.value='';
  if(manualTargetPaste) manualTargetPaste.value='';

  function clearManualTargetPaste(){
    if(manualTargetPaste)manualTargetPaste.value='';
    try{localStorage.removeItem(ATTACK_DRAFT_KEY);}catch(e){}
  }

  // 貼上後等瀏覽器完成填入文字，再直接執行既有計算流程。
  // 驗證失敗時 calculate() 會保留原文；只有成功新增任務才清空。
  if(manualTargetPaste){
    manualTargetPaste.addEventListener('paste',()=>{
      setTimeout(()=>{
        if(String(manualTargetPaste.value||'').trim())calculate();
      },0);
    });
  }

  const GETTER_TZ_MODE_KEY='travian_gettertools_timezone_mode_v1';
  const getterTimezoneServer=$('getterTimezoneServer');
  const getterTimezoneTaiwan=$('getterTimezoneTaiwan');

  function readGetterTimezoneMode(){
    return getterTimezoneTaiwan&&getterTimezoneTaiwan.checked ? 'taiwan' : 'server';
  }
  function applyGetterTimezoneMode(mode){
    const selected=mode==='taiwan'?'taiwan':'server';
    if(getterTimezoneServer)getterTimezoneServer.checked=selected==='server';
    if(getterTimezoneTaiwan)getterTimezoneTaiwan.checked=selected==='taiwan';
    try{localStorage.setItem(GETTER_TZ_MODE_KEY,selected);}catch(e){}
  }
  try{
    const savedMode=localStorage.getItem(GETTER_TZ_MODE_KEY);
    applyGetterTimezoneMode(savedMode==='taiwan'?'taiwan':'server');
  }catch(e){
    applyGetterTimezoneMode('server');
  }
  if(getterTimezoneServer)getterTimezoneServer.addEventListener('change',()=>applyGetterTimezoneMode('server'));
  if(getterTimezoneTaiwan)getterTimezoneTaiwan.addEventListener('change',()=>applyGetterTimezoneMode('taiwan'));

  function getGetterToolsUtcOffset(){
    // 依使用者明確勾選的 GetterTools 顯示時區解析，不再自行猜測頁尾。
    return readGetterTimezoneMode()==='taiwan' ? 8 : 0;
  }

  function parseGetterDateTime(value,utcOffsetHours){
    const s=String(value||'').replace(/\u00a0/g,' ').trim();
    const m=s.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s*,?\s*(\d{2})\/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/i)
      || s.match(/(\d{2})\/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if(!m)return null;
    const year=2000+Number(m[1]), month=Number(m[2]), day=Number(m[3]);
    const hour=Number(m[4]), minute=Number(m[5]), second=Number(m[6]||0);
    const d=Date.UTC(year,month-1,day,hour,minute,second);
    const check=new Date(d);
    if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day||
       hour>23||minute>59||second>59)return null;
    // 將 GetterTools 顯示時區的 wall time 轉成 UTC epoch。
    return Math.floor((d-utcOffsetHours*3600*1000)/1000);
  }

  function parseGetterTaskTable(raw){
    const lines=String(raw||'').replace(/\r/g,'').split('\n');
    const utcOffsetHours=getGetterToolsUtcOffset();
    const found=[];
    for(const line of lines){
      if(!line.includes('|'))continue;
      const typeMatch=line.match(/\b(fake|attack)\b/i);
      if(!typeMatch)continue;

      // GetterTools 格式：Launch time = 頁面 Your time 時區的日期時間；Arrival = 同一時區的抵達時間。
      const launchMatch=line.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s*,?\s*\d{2}\/\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?/i)
        || line.match(/\b\d{2}\/\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2}(?::\d{2})?/);
      if(!launchMatch)continue;

      const tail=line.slice(launchMatch.index+launchMatch[0].length);
      const arrivalMatch=tail.match(/^\s*(?:\|\s*)?(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if(!arrivalMatch)continue;

      // 座標內也有 |，故從整列擷取；第一組為出發村，最後一組為目標村。
      const coordRe=/\(\s*(-?\d{1,3})\s*\|\s*(-?\d{1,3})\s*\)/g;
      const coords=[...line.matchAll(coordRe)];
      if(!coords.length)continue;
      const targetMatch=coords[coords.length-1];
      const coord={x:Number(targetMatch[1]),y:Number(targetMatch[2])};
      const sourceCoord=coords.length>=2?{x:Number(coords[0][1]),y:Number(coords[0][2])}:null;

      let name='目標村莊';
      if(coords.length>=2){
        name=line.slice(coords[0].index+coords[0][0].length,targetMatch.index)
          .replace(/[|*_`]/g,' ').replace(/\s+/g,' ').trim()||name;
      }else{
        const before=line.slice(0,targetMatch.index);
        name=(before.split('|').pop()||'').replace(/[*_`]/g,'').trim()||name;
      }

      const launchEpoch=parseGetterDateTime(launchMatch[0],utcOffsetHours);
      if(launchEpoch===null)continue;

      const arrivalH=Number(arrivalMatch[1]);
      const arrivalM=Number(arrivalMatch[2]);
      const arrivalS=Number(arrivalMatch[3]||0);
      if(arrivalH>23||arrivalM>59||arrivalS>59)continue;

      // Launch 與 Arrival 都是 GetterTools 頁面 Your time 所標示的時區。
      // 以 launch 的當地日期作為 Arrival 日期；若 Arrival 時刻早於 Launch，視為隔日抵達。
      const launchLocal=new Date(launchEpoch*1000+utcOffsetHours*3600*1000);
      const launchLocalSeconds=launchLocal.getUTCHours()*3600+
        launchLocal.getUTCMinutes()*60+launchLocal.getUTCSeconds();
      const arrivalLocalSeconds=arrivalH*3600+arrivalM*60+arrivalS;
      const arrivalLocalDay=Date.UTC(
        launchLocal.getUTCFullYear(),
        launchLocal.getUTCMonth(),
        launchLocal.getUTCDate(),
        arrivalH,arrivalM,arrivalS
      )+(arrivalLocalSeconds<launchLocalSeconds?86400000:0);
      const arrivalEpoch=Math.floor((arrivalLocalDay-utcOffsetHours*3600*1000)/1000);

      found.push({
        name:name,
        coord:coord,
        sourceCoord:sourceCoord,
        isTrue:/\battack\b/i.test(typeMatch[1]),
        launchEpoch:launchEpoch,
        arrivalEpoch:arrivalEpoch
      });
    }
    return found;
  }
  window.__ttParseGetterTasks=parseGetterTaskTable;

  if(getterImportBtn&&getterPaste&&getterStatus){
    getterImportBtn.addEventListener('click',()=>{
      // 在事件作用域取得所選時區，供解析與匯入完成訊息共同使用。
      const utcOffsetHours=getGetterToolsUtcOffset();
      const tasks=parseGetterTaskTable(getterPaste.value);
      if(!tasks.length){
        getterStatus.innerHTML='<div class="attack-error">❌ 沒有辨識到有效任務。請確認貼上內容包含目標座標、fake／Attack 及抵達時間欄位。</div>';
        return;
      }
      const srcCoord=coordFrom($('atkSourceCoord').value);
      const slow=Number($('atkSlowSpeed').value);
      const server=Number($('atkServerSpeed').value);
      const arena=Number($('atkArena').value);
      if(!srcCoord&&tasks.some(t=>!t.sourceCoord)){
        getterStatus.innerHTML='<div class="attack-error">❌ 部分 GetterTools 任務沒有 Start 座標，請先設定共用出發村座標。</div>';
        return;
      }
      if(!(slow>0)||!(server>0)){
        getterStatus.innerHTML='<div class="attack-error">❌ 請確認伺服器倍速及最慢兵種速度設定。</div>';
        return;
      }
      const batch=tasks.map(t=>{
        const taskSourceCoord=t.sourceCoord||srcCoord;
        const dist=distance(taskSourceCoord,t.coord,401);
        const travel=travelSeconds(dist,slow,server,arena);
        // GetterTools Launch time 是台灣本地日期時間；先轉為 UTC epoch，
        // 再取伺服器 UTC 的時分秒作為發兵時間。抵達時間 = 發兵時間 + 行軍時間。
        const launchDate=new Date(t.launchEpoch*1000);
        const arrivalDate=new Date(t.arrivalEpoch*1000);
        const send=launchDate.getUTCHours()*3600+launchDate.getUTCMinutes()*60+launchDate.getUTCSeconds();
        const arrival=arrivalDate.getUTCHours()*3600+arrivalDate.getUTCMinutes()*60+arrivalDate.getUTCSeconds();
        return {
          id:nextId++,
          name:t.name,
          coord:t.coord,
          sourceCoord:taskSourceCoord,
          isTrue:t.isTrue,
          distance:dist,
          travel:travel,
          send:send,
          arrival:arrival,
          sendEpoch:t.launchEpoch,
          arrivalEpoch:t.arrivalEpoch,
          source:'gettertools'
        };
      });
      invalidateAttackWaveAllocation('已新增 GetterTools 任務，請重新計算真假波兵力。');
      allRows.push(...batch);
      sortDistance();
      const trueCount=batch.filter(x=>x.isTrue).length;
      const fakeCount=batch.length-trueCount;
      getterStatus.innerHTML='✅ 成功匯入 <b>'+batch.length+'</b> 筆任務：<span style="color:var(--tt-theme-danger)">真波 '+trueCount+' 筆</span>、<span style="color:var(--tt-theme-muted-strong)">假波 '+fakeCount+' 筆</span>。依你選擇的 GetterTools 時區 UTC'+(utcOffsetHours>=0?'+':'')+utcOffsetHours+' 解析，並依每筆抵達時間計算；貼上內容已清除。';
      // 成功匯入後清空 GetterTools 原始貼上區，避免長任務表一直佔用畫面；
      // 已匯入的 allRows 與出兵倒數結果不受影響。
      getterPaste.value='';
      try{localStorage.removeItem(GETTER_DRAFT_KEY);}catch(e){}
      renderRows();
      $('atkResultCard').scrollIntoView({behavior:'smooth',block:'start'});
    });
  }
  if(getterClearBtn&&getterPaste&&getterStatus){
    getterClearBtn.addEventListener('click',()=>{
      getterPaste.value='';
      getterStatus.textContent='';
      try{localStorage.removeItem('travian_gettertools_task_draft_v1');}catch(e){}
    });
  }

  ['fakeWavesPerTarget','realWavesPerTarget','realFollowClubPerWave','realFollowCatPerWave'].forEach(id=>{
    $(id)?.addEventListener('change',()=>{
      if(id==='fakeWavesPerTarget'||id==='realWavesPerTarget'){
        const value=Math.max(1,Math.floor(Number($(id).value)||1));
        attackWaveLoadout.wavesPerTarget=value;
        persistAttackWaveLoadout();
        const commandWavesInput=$('attackWaveWavesPerTarget');
        if(commandWavesInput)commandWavesInput.value=String(value);
        if(legacyFakeWavesPerTarget)legacyFakeWavesPerTarget.value=String(value);
        if(legacyRealWavesPerTarget)legacyRealWavesPerTarget.value=String(value);
      }
      if(latestWaveAllocation){
        invalidateAttackWaveAllocation('波次設定已變更，請重新計算突襲兵力分配。');
        if(allRows.length)renderRows();
      }
    });
  });

  ['atkServerSpeed','atkArena','atkSlowSpeed','atkArrival','atkArrivalDate','atkArrivalTaiwan','atkArrivalTaiwanDate','atkSendTaiwan','atkSendTaiwanDate','atkCountryDate','atkCountryArrival','atkSourceCoord']
    .forEach(id=>{
      $(id).addEventListener('change',()=>{
        if(allRows.length&&recalcAll())sortDistance();
      });
    });
  document.querySelectorAll('.atk-country-group-check').forEach(el=>{
    el.addEventListener('change',()=>{
      if($('useAtkCountry').checked && allRows.length){ recalcAll(); sortDistance(); }
      else if($('useAtkCountry').checked){ renderCountryResults(); }
    });
  });

  // 頁面重開時先還原本機快取；手機稍後若下載到較新的雲端版本，雲端同步會再覆蓋還原。
  restoreAttackTasks();
})();
