(function(){
  'use strict';
  const $ = id => document.getElementById(id);
  const STORAGE_KEY = 'travian_oasis_battle_database_v1';
  let parsedDraft = null;

  const clean = value => String(value ?? '')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'')
    .replace(/[−﹣－]/g,'-')
    .replace(/\u00a0/g,' ')
    .trim();

  const linesOf = raw => String(raw || '').replace(/\r/g,'').split('\n').map(clean);
  const num = value => {
    const n = Number(String(value ?? '').replace(/[,\s]/g,''));
    return Number.isFinite(n) ? n : 0;
  };
  const fmt = n => Number(n || 0).toLocaleString('en-US');
  const firstMatch = (text, re) => {
    const m = text.match(re);
    return m ? m[1] : '';
  };
  const isNumLine = line => /^\s*[\d,\s]+$/.test(line) && /\d/.test(line);
  const parseCoord = text => {
    const m = clean(text).match(/[（(]\s*(-?\d+)\s*[|｜]\s*(-?\d+)\s*[）)]/);
    return m ? {x:Number(m[1]), y:Number(m[2])} : null;
  };
  const parseDate = line => {
    const m = clean(line).match(/\b(\d{2})\/(\d{2})\/(\d{2,4}),?\s+(\d{2}):(\d{2}):(\d{2})/);
    if(!m) return '';
    let year = Number(m[1]);
    if(year < 100) year += 2000;
    return `${year}-${m[2]}-${m[3].length===2?m[3]:'0'+m[3]}T${m[4]}:${m[5]}:${m[6]}`;
  };
  const parseTroopBlock = (lines, sectionName) => {
    const start = lines.findIndex(x => x === sectionName);
    if(start < 0) return {units:[], sent:0, lost:0};
    let headerIndex = -1;
    const knownHeaders = sectionName==='攻擊者'
      ? ['棍棒兵','矛兵','斧頭兵','偵察兵','遊俠','條頓騎士','破城槌','弩炮','司令官','開拓者','英雄','方陣兵','劍士','雷法師','德魯伊騎兵','海頓聖騎','帝國兵','古羅馬步兵','禁衛兵','帝國騎士','將軍騎士']
      : ['鼠','蜘蛛','毒蛇','蝙蝠','野豬','野狼','灰熊','鱷魚','老虎','大象'];
    for(let i=start+1;i<Math.min(lines.length,start+10);i++){
      if(lines[i] && !parseCoord(lines[i]) && !/從村莊|自然界|統計|資訊|收獲|收穫/.test(lines[i]) && knownHeaders.some(name=>lines[i].includes(name))){
        headerIndex=i; break;
      }
    }
    if(headerIndex<0) return {units:[],sent:0,lost:0};
    const names=lines[headerIndex].split(/\s+/).filter(Boolean);
    const numeric=[];
    for(let i=headerIndex+1;i<Math.min(lines.length,headerIndex+5);i++){
      if(isNumLine(lines[i])){
        const vals=lines[i].split(/\s+/).map(num);
        if(vals.length>=Math.min(3,names.length)){numeric.push(vals);if(numeric.length===2)break;}
      } else if(numeric.length && lines[i]) break;
    }
    const sent=numeric[0]||[], lost=numeric[1]||[];
    const units=names.map((name,i)=>({name,sent:sent[i]||0,lost:lost[i]||0})).filter(u=>u.sent||u.lost);
    return {units,sent:units.reduce((a,u)=>a+u.sent,0),lost:units.reduce((a,u)=>a+u.lost,0)};
  };
  const parseReport = raw => {
    const lines=linesOf(raw), text=lines.join('\n');
    if(lines.length<8) throw new Error('戰報內容太短，請貼上完整戰報。');
    const coord=parseCoord(text);
    if(!coord) throw new Error('找不到綠洲座標，請確認貼上的是完整戰報。');

    const titleLine=lines.find(x=>/搶奪|攻擊|偵察/.test(x))||'Travian 戰報';
    const dateLine=lines.find(x=>/\b\d{2}\/\d{2}\/\d{2,4},?\s+\d{2}:\d{2}:\d{2}/.test(x))||'';
    const attackerIdx=lines.findIndex(x=>x==='攻擊者');
    const defenderIdx=lines.findIndex(x=>x==='防禦者');
    const attackerInfo=attackerIdx>=0?lines.slice(attackerIdx+1,defenderIdx>attackerIdx?defenderIdx:attackerIdx+8):[];
    const attackerLine=attackerInfo.find(x=>/從村莊/.test(x))||'';
    const player=firstMatch(attackerLine,/\[([^\]]+)\]\s*([^\s]+)\s+從村莊/) ? (attackerLine.match(/\[([^\]]+)\]\s*([^\s]+)\s+從村莊/)||[])[2] : '';
    const alliance=(attackerLine.match(/\[([^\]]+)\]/)||[])[1]||'';
    const village=(attackerLine.match(/從村莊\s+(.+?)(?:\s+[（(]\s*-?\d+\s*[|｜]|$)/)||[])[1]||'';
    const attacker=parseTroopBlock(lines,'攻擊者');
    const defender=parseTroopBlock(lines,'防禦者');

    const beastNames=['鼠','蜘蛛','毒蛇','蝙蝠','野豬','野狼','灰熊','鱷魚','老虎','大象'];
    let beasts=[];
    if(defenderIdx>=0){
      const beastHeader=lines.findIndex((x,i)=>i>defenderIdx && beastNames.every(n=>x.includes(n)));
      if(beastHeader>=0){
        const row=lines.slice(beastHeader+1).find(isNumLine);
        if(row){
          const vals=row.split(/\s+/).map(num);
          beasts=beastNames.map((name,i)=>({name,count:vals[i]||0})).filter(x=>x.count);
        }
      }
    }
    // Travian 部分戰報會把攻擊者與防禦者的數值分成上下兩行，
    // 也有版本會把兩個數值放在同一行。統一擷取標題後的前兩個數字。
    const readTwoSideStat = labels => {
      const normalize = value => clean(value).replace(/\s/g,'').replace(/[：:。．]/g,'');
      const wanted = labels.map(normalize);
      const idx = lines.findIndex(x => {
        const line = normalize(x);
        return wanted.some(label => line.includes(label));
      });
      if(idx < 0) return [0,0];
      const values = [];
      for(let i=idx+1; i<Math.min(lines.length,idx+7) && values.length<2; i++){
        const line=clean(lines[i]);
        if(!line) continue;
        const matches=line.match(/-?\d[\d,]*/g);
        if(matches){
          for(const value of matches){
            if(values.length<2) values.push(num(value));
          }
        }else if(values.length) break;
      }
      return [values[0]||0,values[1]||0];
    };
    const combat=readTwoSideStat(['戰斗力量','戰鬥力量','戰力力量']);
    const suppliesBefore=readTwoSideStat(['在...之前供給','在…之前供給','戰前供給']);
    const suppliesLost=readTwoSideStat(['供給丟失','供給損失']);
    const resourceLost=readTwoSideStat(['資源丟失','資源損失']);
    const lootIdx=lines.findIndex(x=>x==='收獲'||x==='收穫');
    let loot={wood:0,clay:0,iron:0,crop:0};
    if(lootIdx>=0){
      const vals=[];
      for(let i=lootIdx+1;i<Math.min(lines.length,lootIdx+8)&&vals.length<4;i++){
        if(isNumLine(lines[i])) vals.push(num(lines[i]));
        else if(vals.length) break;
      }
      if(vals.length>=4) loot={wood:vals[0],clay:vals[1],iron:vals[2],crop:vals[3]};
    }
    // 英雄擊殺野怪後加入英雄道具庫的四種資源，與一般掠奪分開記錄。
    const heroMarkerIdx=lines.findIndex(x=>/其他資源已添加至英雄道具庫|其他資源已加入英雄道具庫/.test(x));
    let heroLoot={wood:0,clay:0,iron:0,crop:0,found:false};
    if(heroMarkerIdx>=0){
      const vals=[];
      for(let i=heroMarkerIdx+1;i<Math.min(lines.length,heroMarkerIdx+8)&&vals.length<4;i++){
        const line=clean(lines[i]);
        if(!line)continue;
        if(isNumLine(line)) vals.push(num(line));
        else if(vals.length) break;
      }
      if(vals.length===4) heroLoot={wood:vals[0],clay:vals[1],iron:vals[2],crop:vals[3],found:true};
    }
    const totalLoot={
      wood:loot.wood+heroLoot.wood,
      clay:loot.clay+heroLoot.clay,
      iron:loot.iron+heroLoot.iron,
      crop:loot.crop+heroLoot.crop
    };

    const tribeText=attackerInfo.join(' ');
    let tribe='unknown';
    if(/棍棒兵|矛兵|斧頭兵|條頓騎士/.test(tribeText)) tribe='germanic';
    else if(/方陣兵|劍士|雷法師|德魯伊騎兵|海頓/.test(tribeText)) tribe='gaul';
    else if(/帝國兵|古羅馬步兵|禁衛兵|帝國騎士/.test(tribeText)) tribe='roman';

    return {
      id:'obd_'+Date.now()+'_'+Math.random().toString(36).slice(2,8),
      savedAt:new Date().toISOString(),
      date:parseDate(dateLine),
      title:titleLine,
      coord,
      player,alliance,village,tribe,
      attacker,defender,beasts,combat,
      suppliesBefore,suppliesLost,resourceLost,
      loot,heroLoot,totalLoot,parserVersion:2,raw:String(raw)
    };
  };

  let battleDb=null;
  let idbReady=false;
  let idbInitializationComplete=false;
  let storageMutationBlocked=false;
  let battleRecordsCache=null;
  let idbWriteQueue=Promise.resolve();
  window.__travianBattleDbReady=false;
  const setStorageStatus = message => {
    const el=$('obdStorageStatus');
    if(el)el.textContent=message;
  };
  const setIntegrityStatus = message => {
    const el=$('obdIntegrityStatus');
    if(el)el.textContent=message;
  };
  const setBattleMutationLock = locked => {
    ['obdParseBtn','obdImportFile','obdImportMode','obdDeleteBadRecordBtn'].forEach(id=>{
      const el=$(id);if(el)el.disabled=!!locked;
    });
    const importLabel=document.querySelector('label[for="obdImportFile"]');
    if(importLabel){importLabel.style.pointerEvents=locked?'none':'';importLabel.style.opacity=locked?'.45':'';importLabel.title=locked?'資料庫尚未完成驗收或需要先處理安全備份':'';}
  };
  setBattleMutationLock(true);
  const upgradeRecords = data => {
    let migrated=false;
    const upgraded=data.map(old=>{
      if(old && typeof old==='object' && old.raw && old.parserVersion!==2){
        try{
          const fresh=parseReport(old.raw);
          migrated=true;
          return {...fresh,id:old.id||fresh.id,savedAt:old.savedAt||fresh.savedAt};
        }catch(e){return old;}
      }
      return old;
    });
    return {records:upgraded,migrated};
  };
  const readLocalBattleCacheSnapshot = () => {
    let raw=null;
    try{raw=localStorage.getItem(STORAGE_KEY);}catch(e){return {raw:null,records:[],error:'無法讀取 LocalStorage 快取'};}
    if(raw===null)return {raw:null,records:[],error:null};
    try{
      const data=JSON.parse(raw);
      if(!Array.isArray(data))return {raw,records:[],error:'快取內容不是戰報陣列'};
      return {raw,records:data,error:null};
    }catch(e){return {raw,records:[],error:'快取 JSON 無法解析'};}
  };
  const readLocalBattleCache = () => {
    const snapshot=readLocalBattleCacheSnapshot();
    return snapshot.error?[]:upgradeRecords(snapshot.records).records;
  };
  const tryWriteLocalBattleCache = records => {try{localStorage.setItem(STORAGE_KEY,JSON.stringify(records));return true;}catch(e){return false;}};
  const fnvHash = value => {const textValue=typeof value==='string'?value:JSON.stringify(value);let h=2166136261;for(let i=0;i<textValue.length;i++){h^=textValue.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0');};
  const choosePreferredRecord = (a,b) => {
    const av=Number(a?.parserVersion)||0,bv=Number(b?.parserVersion)||0;
    if(av!==bv)return av>bv?a:b;
    const at=Date.parse(a?.savedAt)||0,bt=Date.parse(b?.savedAt)||0;
    return at>bt?a:b; // 同版本、同時間時優先保留 IndexedDB 的既有版本。
  };
  const normalizeBattleRecords = records => {
    if(!Array.isArray(records))return {records:[],ok:false,invalid:1,duplicates:0,missingIds:0};
    const map=new Map();let invalid=0,duplicates=0,missingIds=0;
    for(const value of records){
      if(!value||typeof value!=='object'||Array.isArray(value)){invalid++;continue;}
      const record={...value};
      if(!String(record.id||'').trim()){
        missingIds++;
        record.id='obd_recovered_'+fnvHash(JSON.stringify(record));
      }else record.id=String(record.id);
      const id=record.id;
      if(map.has(id)){
        duplicates++;
        map.set(id,choosePreferredRecord(record,map.get(id)));
      }else map.set(id,record);
    }
    return {records:Array.from(map.values()),ok:invalid===0,invalid,duplicates,missingIds};
  };
  const mapBattleRecords = records => new Map(records.map(record=>[String(record.id),record]));
  const sameBattleRecords = (a,b) => {
    if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
    const am=mapBattleRecords(a),bm=mapBattleRecords(b);
    if(am.size!==bm.size)return false;
    for(const [id,record] of am){if(!bm.has(id)||JSON.stringify(record)!==JSON.stringify(bm.get(id)))return false;}
    return true;
  };
  const mergeBattleSources = (idbRecords,cacheRecords) => {
    const idb=normalizeBattleRecords(idbRecords),cache=normalizeBattleRecords(cacheRecords);
    const idbMap=mapBattleRecords(idb.records),merged=new Map(idbMap);
    let cacheOnly=0,conflicts=0,cachePreferred=0;
    for(const record of cache.records){
      const id=String(record.id);
      if(!merged.has(id)){merged.set(id,record);cacheOnly++;continue;}
      const existing=merged.get(id);
      if(JSON.stringify(existing)!==JSON.stringify(record)){
        conflicts++;
        const preferred=choosePreferredRecord(record,existing);
        if(preferred===record){merged.set(id,record);cachePreferred++;}
      }
    }
    return {
      records:Array.from(merged.values()),idb,cache,cacheOnly,conflicts,cachePreferred,
      idbOnly:Array.from(idbMap.keys()).filter(id=>!mapBattleRecords(cache.records).has(id)).length,
      same:sameBattleRecords(idb.records,cache.records)
    };
  };
  const load = () => {
    if(Array.isArray(battleRecordsCache))return battleRecordsCache.slice();
    const snapshot=readLocalBattleCacheSnapshot();
    const result=snapshot.error?{records:[],migrated:false}:upgradeRecords(snapshot.records);
    const normalized=normalizeBattleRecords(result.records);
    battleRecordsCache=normalized.records;
    if(result.migrated||normalized.missingIds||normalized.duplicates)tryWriteLocalBattleCache(normalized.records);
    return normalized.records.slice();
  };
  const refreshBattleDashboard = () => {if(typeof window.__refreshTravianDashboard==='function'){try{window.__refreshTravianDashboard();}catch(err){console.warn('V516 戰報儀表板更新失敗',err);}}};
  const openBattleDb = () => new Promise((resolve,reject)=>{
    if(!('indexedDB' in window)){reject(new Error('瀏覽器不支援 IndexedDB'));return;}
    const request=indexedDB.open('TravianOasisBattleDB',1);
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains('reports')){
        const store=db.createObjectStore('reports',{keyPath:'id'});
        store.createIndex('date','date',{unique:false});
        store.createIndex('tribe','tribe',{unique:false});
        store.createIndex('coordX','coord.x',{unique:false});
      }
    };
    request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db);};
    request.onerror=()=>reject(request.error||new Error('無法開啟 IndexedDB'));
    request.onblocked=()=>reject(new Error('資料庫升級被其他分頁阻擋，請關閉其他工具箱分頁後重試'));
  });
  const readAllFromIdb = db => new Promise((resolve,reject)=>{
    const tx=db.transaction('reports','readonly');
    const request=tx.objectStore('reports').getAll();
    let rows=[];
    request.onsuccess=()=>{rows=request.result||[];};
    request.onerror=()=>reject(request.error||new Error('讀取 IndexedDB 失敗'));
    tx.oncomplete=()=>resolve(rows);
    tx.onerror=()=>reject(tx.error||new Error('讀取 IndexedDB 交易失敗'));
    tx.onabort=()=>reject(tx.error||new Error('讀取 IndexedDB 交易已中止'));
  });
  const writeAllToIdb = async (db,records) => {
    const normalized=normalizeBattleRecords(records);
    if(!normalized.ok)throw new Error('戰報中含有非物件資料，為避免遺失已取消搬遷。');
    if(normalized.records.length!==records.length)throw new Error('戰報有重複 ID，已先停止搬遷以避免靜默合併。');
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('reports','readwrite'),store=tx.objectStore('reports');
      try{store.clear();records.forEach(record=>store.put(record));}
      catch(err){try{tx.abort();}catch(e){}reject(err);return;}
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('資料搬遷寫入失敗'));tx.onabort=()=>reject(tx.error||new Error('資料搬遷已中止'));
    });
    const verify=await readAllFromIdb(db);
    if(!sameBattleRecords(verify,records))throw new Error('搬遷後筆數、ID 或資料內容核對不一致；來源快照已保留。');
    return verify;
  };
  const writeBattleDeltaToIdb = (db,previous,next) => new Promise((resolve,reject)=>{
    const prevMap=mapBattleRecords(previous),nextMap=mapBattleRecords(next);
    let settled=false,count=null,keys=null;
    const tx=db.transaction('reports','readwrite'),store=tx.objectStore('reports');
    const finish=error=>{
      if(settled)return;settled=true;
      if(error){reject(error);return;}
      const expectedIds=new Set(nextMap.keys());
      const actualIds=new Set((keys||[]).map(String));
      if(count!==nextMap.size||actualIds.size!==expectedIds.size||Array.from(expectedIds).some(id=>!actualIds.has(id))){reject(new Error('IndexedDB 寫入後筆數或 ID 驗證失敗。'));return;}
      // After the write transaction commits, read every row back and compare full contents.
      readAllFromIdb(db).then(verified=>{
        if(!sameBattleRecords(verified,next)){
          reject(new Error('IndexedDB 寫入後內容核對不一致；本次不回報保存成功。'));
          return;
        }
        resolve({count,changed:changedCount,contentVerified:true});
      }).catch(reject);
    };
    let changedCount=0;
    try{
      for(const id of prevMap.keys())if(!nextMap.has(id)){store.delete(id);changedCount++;}
      for(const [id,record] of nextMap){
        const old=prevMap.get(id);
        if(!old||JSON.stringify(old)!==JSON.stringify(record)){store.put(record);changedCount++;}
      }
      const countReq=store.count(),keysReq=store.getAllKeys();
      countReq.onsuccess=()=>{count=countReq.result;};
      countReq.onerror=()=>{try{tx.abort();}catch(e){}finish(countReq.error||new Error('資料筆數驗證失敗'));};
      keysReq.onsuccess=()=>{keys=keysReq.result||[];};
      keysReq.onerror=()=>{try{tx.abort();}catch(e){}finish(keysReq.error||new Error('資料 ID 驗證失敗'));};
    }catch(err){try{tx.abort();}catch(e){}finish(err);return;}
    tx.oncomplete=()=>finish();
    tx.onerror=()=>finish(tx.error||new Error('IndexedDB 寫入失敗'));
    tx.onabort=()=>finish(tx.error||new Error('IndexedDB 寫入中止'));
  });
  const enqueueBattleDbWrite = (snapshot,previous) => {
    if(storageMutationBlocked)return Promise.reject(new Error('資料庫驗收尚未完成，已暫停修改。請先匯出雙來源備份並處理提示。'));
    if(!idbInitializationComplete)return Promise.reject(new Error('戰報資料庫仍在初始化，請稍後再試。'));
    if(!battleDb||!idbReady){
      const ok=tryWriteLocalBattleCache(snapshot);
      if(!ok){battleRecordsCache=previous.slice();if(typeof requestAnimationFrame==='function')requestAnimationFrame(refreshBattleDashboard);else setTimeout(refreshBattleDashboard,0);setStorageStatus('⛔ IndexedDB 不可用，且 LocalStorage 備援也無法寫入。請先下載備份。');return Promise.reject(new Error('本機資料庫與備援快取都無法保存資料。'));}
      setStorageStatus('⚠ IndexedDB 暫不可用；本次已存入 LocalStorage 備援，請立即匯出完整備份。');
      try{window.__travianCloudSyncBattleDb?.(snapshot);}catch(e){}
      return Promise.resolve({ok:false,mode:'localStorage-fallback'});
    }
    const operation=idbWriteQueue.catch(()=>{}).then(async()=>{
      try{
        const result=await writeBattleDeltaToIdb(battleDb,previous,snapshot);
        const cacheOk=tryWriteLocalBattleCache(snapshot);
        setStorageStatus(`✓ IndexedDB 已驗證保存 ${result.count.toLocaleString('en-US')} 份戰報；本次寫入／刪除 ${result.changed} 筆。`+(cacheOk?' 快取同步完成。':' LocalStorage 空間不足，已保留 IndexedDB 主資料。'));
        try{window.__travianCloudSyncBattleDb?.(snapshot);}catch(syncErr){console.warn('V515 戰報雲端同步通知失敗',syncErr);}
        return {ok:true,mode:'indexeddb',count:result.count,changed:result.changed};
      }catch(err){
        const cacheOk=tryWriteLocalBattleCache(snapshot);
        try{battleDb?.close();}catch(e){}
        battleDb=null;idbReady=false;window.__travianBattleDbReady=false;
        setStorageStatus(cacheOk?'⚠ IndexedDB 寫入失敗；本次資料已暫存至 LocalStorage，請立即匯出備份並稍後重試。':'⛔ IndexedDB 與 LocalStorage 均未能保存本次變更，請先停止操作並檢查儲存空間。');
        console.error('V516 戰報保存失敗',err);
        if(cacheOk){try{window.__travianCloudSyncBattleDb?.(snapshot);}catch(e){}return {ok:false,mode:'localStorage-fallback',error:err.message};}
        battleRecordsCache=previous.slice();
        if(typeof requestAnimationFrame==='function')requestAnimationFrame(refreshBattleDashboard);else setTimeout(refreshBattleDashboard,0);
        throw err;
      }
    });
    idbWriteQueue=operation.catch(()=>{});
    return operation;
  };
  const save = data => {
    if(storageMutationBlocked)return Promise.reject(new Error('資料庫安全驗收未完成，暫停修改以保護現有戰報。'));
    if(!idbInitializationComplete)return Promise.reject(new Error('戰報資料庫仍在初始化，請稍後再試。'));
    const raw=JSON.parse(JSON.stringify(Array.isArray(data)?data:[]));
    const normalized=normalizeBattleRecords(raw);
    if(!normalized.ok) return Promise.reject(new Error('戰報資料含有非物件項目，已取消保存。'));
    const previous=Array.isArray(battleRecordsCache)?battleRecordsCache.slice():load();
    const snapshot=normalized.records;
    battleRecordsCache=snapshot;
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(refreshBattleDashboard);else setTimeout(refreshBattleDashboard,0);
    return enqueueBattleDbWrite(snapshot,previous);
  };
  window.__travianSetBattleRecordsCache = records => {if(!Array.isArray(records))return;const normalized=normalizeBattleRecords(records);if(!normalized.ok)return;battleRecordsCache=normalized.records;tryWriteLocalBattleCache(battleRecordsCache);refreshBattleDashboard();};
  const loadBundledOasisReports = async () => {
    const globalKey='__TT_BUNDLED_OASIS_DATA_V287';
    try{delete window[globalKey];}catch(e){window[globalKey]=undefined;}
    const assetUrl=new URL('./data/oasis-battle-reports-v287.js',document.baseURI).href;
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=assetUrl;
      script.async=true;
      script.onload=()=>resolve();
      script.onerror=()=>reject(new Error('外部預載戰報資料檔載入失敗：'+assetUrl));
      (document.head||document.documentElement).appendChild(script);
    });
    const bundle=window[globalKey];
    try{delete window[globalKey];}catch(e){window[globalKey]=undefined;}
    if(!bundle||bundle.schemaVersion!==1||bundle.bundleVersion!==287||!Array.isArray(bundle.records)){
      throw new Error('外部預載戰報資料格式或版本不正確。');
    }
    if(bundle.recordCount!==543||bundle.records.length!==bundle.recordCount){
      throw new Error('外部預載戰報筆數驗證失敗，預期 543 份。');
    }
    const normalized=normalizeBattleRecords(bundle.records);
    if(!normalized.ok||normalized.duplicates||normalized.missingIds||normalized.records.length!==543){
      throw new Error('外部預載戰報 ID 或資料完整性驗證失敗。');
    }
    if(normalized.records.some(r=>typeof r.raw!=='string'||!r.coord||!r.attacker)){
      throw new Error('外部預載戰報欄位驗證失敗。');
    }
    return normalized.records;
  };
  const initializeBattleDb = async () => {
    setBattleMutationLock(true);
    const localSnapshot=readLocalBattleCacheSnapshot();
    let skipBundled=false;
    try{
      battleDb=await openBattleDb();
      const idbRaw=await readAllFromIdb(battleDb);
      const idbUp=upgradeRecords(idbRaw);
      const localUp=localSnapshot.error?{records:[],migrated:false}:upgradeRecords(localSnapshot.records);
      const inspected=mergeBattleSources(idbUp.records,localUp.records);
      const hasUnreadableCache=!!(localSnapshot.raw&&localSnapshot.error);
      const cacheUnavailableWithEmptyDb=!!(localSnapshot.error&&!localSnapshot.raw&&idbRaw.length===0);
      const invalidSource=!inspected.idb.ok||!inspected.cache.ok;
      if(invalidSource||hasUnreadableCache||cacheUnavailableWithEmptyDb){
        battleRecordsCache=inspected.idb.records.length?inspected.idb.records:inspected.cache.records;
        idbReady=true;window.__travianBattleDbReady=true;storageMutationBlocked=true;skipBundled=true;
        setIntegrityStatus('⛔ 發現無法安全解析的戰報來源；沒有覆寫任何資料。請先按「匯出雙來源備份」保存 IndexedDB 與 LocalStorage 原始內容，再回傳檢查。');
        setStorageStatus('⚠ 資料庫驗收暫停：來源含有格式異常資料，為避免遺失已鎖定新增、匯入及刪除。');
      }else{
        const needsBackup=(idbRaw.length===0&&localUp.records.length>0)||inspected.cacheOnly>0||inspected.conflicts>0||inspected.idb.duplicates>0||inspected.cache.duplicates>0||inspected.idb.missingIds>0||inspected.cache.missingIds>0||idbUp.migrated||localUp.migrated;
        if(needsBackup){
          try{
            if(typeof window.__travianCreateBattleSafetyBackup!=='function')throw new Error('安全快照模組尚未載入。');
            await window.__travianCreateBattleSafetyBackup(idbRaw.length===0?'before-first-idb-migration':'before-idb-reconciliation',idbRaw,localSnapshot.records,localSnapshot.raw);
          }catch(backupError){
            battleRecordsCache=inspected.idb.records.length?inspected.idb.records:inspected.cache.records;
            idbReady=true;window.__travianBattleDbReady=true;storageMutationBlocked=true;skipBundled=true;
            setIntegrityStatus('⛔ 找到資料差異，但安全快照建立失敗；沒有覆寫任何來源。請先按「匯出雙來源備份」下載兩份資料，再重新開啟工具。原因：'+(backupError?.message||backupError));
            setStorageStatus('⚠ 安全備份未完成，已暫停戰報修改；目前資料仍保留在原始來源。');
          }
        }
        if(!storageMutationBlocked){
          let finalRecords=inspected.records;
          // Compare against the raw IDB rows, not only the parser-upgraded in-memory rows.
          // This ensures parser migrations and ID recovery are actually committed to IndexedDB.
          if(!sameBattleRecords(idbRaw,finalRecords)){
            const verified=await writeAllToIdb(battleDb,finalRecords);
            finalRecords=verified;
          }else finalRecords=idbRaw;
          battleRecordsCache=finalRecords;
          idbReady=true;window.__travianBattleDbReady=true;
          const cacheOk=tryWriteLocalBattleCache(finalRecords);
          const migrated= idbRaw.length===0&&localUp.records.length>0;
          const differences=inspected.cacheOnly+inspected.conflicts+inspected.idb.duplicates+inspected.cache.duplicates+inspected.idb.missingIds+inspected.cache.missingIds;
          if(migrated){
            setIntegrityStatus(`✓ 首次搬遷驗證通過：${finalRecords.length.toLocaleString('en-US')} 份戰報；已先建立雙來源安全快照，並完成筆數與 ID 核對。`);
            setStorageStatus(`✓ 已將 ${finalRecords.length.toLocaleString('en-US')} 份舊戰報安全搬入 IndexedDB。`+(cacheOk?' 本機快取同步完成。':' LocalStorage 空間不足，主資料庫仍正常。'));
          }else if(differences||idbUp.migrated||localUp.migrated){
            setIntegrityStatus(`✓ 資料庫修復驗證通過：主資料 ${finalRecords.length.toLocaleString('en-US')} 份；快取差異 ${differences} 項；修復前已保存雙來源快照。`);
            setStorageStatus(`✓ IndexedDB 與 LocalStorage 已完成安全比對及合併；保留所有不同 ID 的戰報。`+(cacheOk?'':' LocalStorage 快取空間不足，主資料庫仍正常。'));
          }else if(localSnapshot.error){
            setIntegrityStatus(`⚠ IndexedDB 主資料庫驗證通過：${finalRecords.length.toLocaleString('en-US')} 份；但 LocalStorage 快取無法讀取，未將其視為空資料，也未用它覆蓋主資料。`);
            setStorageStatus('⚠ IndexedDB 主資料庫正常；LocalStorage 快取目前無法讀取，請檢查瀏覽器儲存權限。');
          }else if(localSnapshot.raw===null){
            setIntegrityStatus(`✓ 資料完整性通過：IndexedDB ${finalRecords.length.toLocaleString('en-US')} 份、唯一 ID ${inspected.idb.records.length.toLocaleString('en-US')} 個；本機快取原先不存在，已由主資料庫重建。`);
            setStorageStatus('✓ IndexedDB 主資料庫正常。LocalStorage 快取已重建。');
          }else{
            setIntegrityStatus(`✓ 資料完整性通過：IndexedDB ${finalRecords.length.toLocaleString('en-US')} 份；本機快取與主資料庫 ID／內容一致；重複 ID 0、缺少 ID 0。`);
            setStorageStatus(`✓ 已連線 IndexedDB：${finalRecords.length.toLocaleString('en-US')} 份戰報，筆數與 ID 核對通過。`+(cacheOk?'':' LocalStorage 空間不足，主資料庫仍正常。'));
          }
        }
      }
    }catch(err){
      idbReady=false;window.__travianBattleDbReady=false;
      try{battleDb?.close();}catch(e){}
      battleDb=null;
      const fallback=localSnapshot.error?[]:upgradeRecords(localSnapshot.records).records;
      battleRecordsCache=fallback;
      setIntegrityStatus('⚠ IndexedDB 無法完成驗收；目前保留舊快取作為備援。請先匯出完整備份。');
      setStorageStatus('⚠ IndexedDB 暫不可用，暫以 LocalStorage 備援；舊資料不會刪除。原因：'+(err?.message||err));
      console.error(err);
    }finally{
      idbInitializationComplete=true;
      setBattleMutationLock(storageMutationBlocked);
    }
    if(skipBundled||storageMutationBlocked){renderDatabase();refreshBadRecordCleanup();return;}
    // V516：預載戰報改由獨立、版本化且可快取的資料檔載入。
    // 一個 bundle 版本成功整合後記錄版本號；後續啟動直接使用 IndexedDB，不再載入 1.77 MB 資料檔。
    const BUNDLE_VERSION=287;
    const BUNDLE_VERSION_KEY='travian_oasis_bundled_version';
    let appliedBundleVersion=0;
    try{appliedBundleVersion=Number(localStorage.getItem(BUNDLE_VERSION_KEY))||0;}catch(e){}
    let V287_BUNDLED_REPORTS=[];
    let bundledReportsReady=false;
    const v286Current = load();
    if(appliedBundleVersion>=BUNDLE_VERSION){
      setStorageStatus(`✓ 預載戰報 V${BUNDLE_VERSION} 已完成整合；本次直接使用本機 IndexedDB，不需重新載入資料檔。`);
    }else{
      try{
        V287_BUNDLED_REPORTS=await loadBundledOasisReports();
        bundledReportsReady=true;
      }catch(bundleError){
        console.warn('V516 預載戰報資料未載入；保留現有本機戰報。',bundleError);
        setStorageStatus('⚠ 預載戰報資料檔暫時無法載入；現有本機戰報不受影響，請確認 data/oasis-battle-reports-v287.js 已部署後重新整理。');
      }
      if(bundledReportsReady){
        const v286Ids = new Set(v286Current.map(r => String(r.id || "")));
        const v286New = V287_BUNDLED_REPORTS.filter(r => r.id && !v286Ids.has(String(r.id)));
        let bundleIntegrated=false;
        if(v286New.length){
          const v286Merged = v286Current.concat(v286New);
          const saved=await save(v286Merged);
          bundleIntegrated=!!saved?.ok&&idbReady;
          setStorageStatus(saved?.ok===false?'⚠ V287 預載戰報已暫存至 LocalStorage 備援；尚未記錄整合版本，請確認 IndexedDB 後再重試。':`✓ V287 新增 ${v286New.length.toLocaleString('en-US')} 份預載戰報；IndexedDB 已完成保存驗證，共 ${v286Merged.length.toLocaleString('en-US')} 份。`);
        }else{
          bundleIntegrated=!!idbReady;
          setStorageStatus(`✓ V287 預載戰報已存在，未重複匯入；資料庫共 ${v286Current.length.toLocaleString('en-US')} 份。`);
        }
        if(bundleIntegrated){
          try{localStorage.setItem(BUNDLE_VERSION_KEY,String(BUNDLE_VERSION));}
          catch(e){console.warn('V516 無法保存預載戰報版本標記；下次啟動會重新檢查資料檔。',e);}
        }
      }
    }
    renderDatabase();
    refreshBadRecordCleanup();

    // V218：由 Travian 戰報頁的一鍵匯入按鈕帶入原始文字，資料庫初始化完成後再解析入庫。
    const importParams = new URLSearchParams(location.search);
    const importedRaw = importParams.get('battleReportImport');
    if(importedRaw){
      try{
        const importedRecord = parseReport(importedRaw);
        const currentRecords = load();
        const signature = [importedRecord.date,importedRecord.coord.x,importedRecord.coord.y,importedRecord.attacker.sent,importedRecord.attacker.lost,importedRecord.raw.length].join('|');
        const duplicate = currentRecords.some(r=>[r.date,r.coord?.x,r.coord?.y,r.attacker?.sent,r.attacker?.lost,r.raw?.length].join('|')===signature);
        if(duplicate){
          $('obdParseStatus').textContent='⚠ 一鍵匯入完成：這份戰報已存在資料庫，未重複新增。';
          $('obdParseStatus').style.color='var(--tt-theme-warning)';
        }else{
          currentRecords.push(importedRecord);
          const saved=await save(currentRecords);
          renderDatabase();
          refreshBadRecordCleanup();
          $('obdParseStatus').textContent=saved?.ok===false?'⚠ 戰報已暫存於 LocalStorage 備援，請立即匯出 JSON 備份。':'✓ Travian 戰報已一鍵解析並完成資料庫保存驗證！目前共 '+currentRecords.length+' 份戰報。';
          $('obdParseStatus').style.color='var(--tt-theme-success)';
        }
        $('obdRawInput').value='';
        const cleanUrl = new URL(location.href);
        cleanUrl.searchParams.delete('battleReportImport');
        history.replaceState(null,'',cleanUrl.pathname+cleanUrl.hash);
        $('oasisDatabasePage')?.scrollIntoView({behavior:'smooth',block:'start'});
      }catch(err){
        $('obdRawInput').value=importedRaw;
        $('obdParseStatus').textContent='⚠ 一鍵匯入但解析失敗：'+err.message+'。原始文字已放入輸入框，請檢查後再按解析。';
        $('obdParseStatus').style.color='var(--tt-theme-danger)';
        const cleanUrl = new URL(location.href);
        cleanUrl.searchParams.delete('battleReportImport');
        history.replaceState(null,'',cleanUrl.pathname+cleanUrl.hash);
        $('oasisDatabasePage')?.scrollIntoView({behavior:'smooth',block:'start'});
      }
    }
  };
  const escapeHtml = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tribeName = t => ({germanic:'日耳曼',gaul:'高盧',roman:'羅馬',unknown:'未辨識'}[t]||'未辨識');
  const beastText = list => list.length?list.map(x=>`${x.name} ${fmt(x.count)}`).join('、'):'未解析';
  const attackerText = r => r.attacker.units.filter(x=>x.sent||x.lost).map(x=>`${x.name} ${fmt(x.sent)}（損失 ${fmt(x.lost)}）`).join('、')||'未解析';

  function renderPreview(r){
    const box=$('obdPreview');
    const items=[
      ['時間',r.date?new Date(r.date).toLocaleString('zh-TW',{hour12:false}):'未辨識'],
      ['座標',`(${r.coord.x}|${r.coord.y})`],
      ['玩家／村莊',`${r.player||'未辨識'}／${r.village||'未辨識'}`],
      ['攻擊部族',tribeName(r.tribe)],
      ['攻擊投入',fmt(r.attacker.sent)],
      ['攻擊損失',fmt(r.attacker.lost)],
      ['野怪總數',fmt(r.defender.sent)],
      ['攻守戰鬥力',`${fmt(r.combat[0])}／${fmt(r.combat[1])}`],
      ['戰前供給',`${fmt(r.suppliesBefore?.[0])}／${fmt(r.suppliesBefore?.[1])}`],
      ['供給損失',`${fmt(r.suppliesLost?.[0])}／${fmt(r.suppliesLost?.[1])}`],
      ['資源損失',`${fmt(r.resourceLost?.[0])}／${fmt(r.resourceLost?.[1])}`]
    ];
    box.innerHTML='<h4>解析預覽</h4><div class="obd-preview-grid">'+items.map(x=>`<div class="obd-preview-item"><div class="k">${x[0]}</div><div class="v">${escapeHtml(x[1])}</div></div>`).join('')+'</div>'+
      `<div class="obd-preview-sub"><b>攻擊兵種：</b>${escapeHtml(attackerText(r))}\n<b>野怪組成：</b>${escapeHtml(beastText(r.beasts))}\n<b>一般掠奪：</b>木 ${fmt(r.loot.wood)}／泥 ${fmt(r.loot.clay)}／鐵 ${fmt(r.loot.iron)}／糧 ${fmt(r.loot.crop)}（合計 ${fmt(r.loot.wood+r.loot.clay+r.loot.iron+r.loot.crop)}）\n<b>英雄擊殺獎勵：</b>${r.heroLoot?.found?'木 '+fmt(r.heroLoot.wood)+'／泥 '+fmt(r.heroLoot.clay)+'／鐵 '+fmt(r.heroLoot.iron)+'／糧 '+fmt(r.heroLoot.crop)+'（合計 '+fmt(r.heroLoot.wood+r.heroLoot.clay+r.heroLoot.iron+r.heroLoot.crop)+'）':'未辨識／戰報未提供'}\n<b>總收益：</b>木 ${fmt((r.totalLoot||r.loot).wood)}／泥 ${fmt((r.totalLoot||r.loot).clay)}／鐵 ${fmt((r.totalLoot||r.loot).iron)}／糧 ${fmt((r.totalLoot||r.loot).crop)}（合計 ${fmt(Object.values(r.totalLoot||r.loot).reduce((a,v)=>a+v,0))}）</div>`;
    box.style.display='block';
  }

  function renderDatabase(){
    // V220：精簡模式只更新統計數字，不再讀取已移除的搜尋、篩選與逐筆清單元素。
    const records=load();
    $('obdMetrics').innerHTML=[
      ['戰報總數',records.length],
      ['攻擊總兵力',fmt(records.reduce((a,r)=>a+(r.attacker?.sent||0),0))],
      ['實際總損失',fmt(records.reduce((a,r)=>a+(r.attacker?.lost||0),0))]
    ].map(x=>`<div class="obd-metric"><div class="v">${x[1]}</div><div class="k">${x[0]}</div></div>`).join('');
  }


  // V283：針對使用者誤貼的綠洲頁面文字提供單筆清理。
  // 條件刻意收窄：座標 -65|82、無日期、無攻擊兵力、無野怪與玩家／村莊資料。
  // 若符合多筆，拒絕自動刪除，避免誤刪正常資料。
  const isTheAccidentalPageRecord = r =>
    Number(r?.coord?.x)===-65 &&
    Number(r?.coord?.y)===82 &&
    !r?.date &&
    Number(r?.attacker?.sent||0)===0 &&
    !(Array.isArray(r?.beasts)&&r.beasts.length) &&
    !String(r?.player||'').trim() &&
    !String(r?.village||'').trim() &&
    /未被佔領的綠州|掠奪荒廢之綠州/.test(String(r?.raw||''));

  const refreshBadRecordCleanup = () => {
    const box=$('obdBadRecordCleanup');
    const label=$('obdBadRecordCleanupText');
    if(!box||!label)return;
    const matches=load().filter(isTheAccidentalPageRecord);
    box.style.display=matches.length?'block':'none';
    label.textContent=matches.length===1
      ? '已找到 1 筆誤收錄資料：(-65|82)，時間及戰報兵力均未辨識。刪除後其餘資料會完整保留。'
      : `找到 ${matches.length} 筆符合條件的資料。為避免誤刪，請先匯出備份並聯絡我確認，不會自動刪除。`;
    $('obdDeleteBadRecordBtn').disabled=matches.length!==1||storageMutationBlocked;
    $('obdDeleteBadRecordBtn').style.opacity=matches.length===1&&!storageMutationBlocked?'1':'.5';
  };

  $('obdDeleteBadRecordBtn')?.addEventListener('click',async()=>{
    const current=load();
    const matches=current.filter(isTheAccidentalPageRecord);
    if(matches.length!==1){
      refreshBadRecordCleanup();
      alert('目前符合條件的資料不是剛好 1 筆，為避免誤刪，已取消操作。');
      return;
    }
    const target=matches[0];
    if(!confirm('確定刪除這筆誤收錄的非戰報資料（座標 -65|82）？\\n\\n其他戰報不會受到影響。')){
      return;
    }
    const next=current.filter(r=>r!==target && r.id!==target.id);
    try{
      const saved=await save(next);
      renderDatabase();
      refreshBadRecordCleanup();
      $('obdParseStatus').textContent=saved?.ok===false?'⚠ 已暫存刪除結果至 LocalStorage 備援；請立即匯出 JSON 備份。':'✓ 已刪除這筆誤收錄資料，IndexedDB 已完成保存驗證；其他戰報均已保留。';
      $('obdParseStatus').style.color=saved?.ok===false?'var(--tt-theme-warning)':'var(--tt-theme-success)';
    }catch(err){$('obdParseStatus').textContent='⚠ 刪除未完成：'+(err?.message||err);$('obdParseStatus').style.color='var(--tt-theme-danger)';}
  });

  $('obdParseBtn').addEventListener('click',async()=>{
    try{
      parsedDraft=parseReport($('obdRawInput').value);
      renderPreview(parsedDraft);
      const records=load();
      const signature=[parsedDraft.date,parsedDraft.coord.x,parsedDraft.coord.y,parsedDraft.attacker.sent,parsedDraft.attacker.lost,parsedDraft.raw.length].join('|');
      const duplicate=records.some(r=>[r.date,r.coord?.x,r.coord?.y,r.attacker?.sent,r.attacker?.lost,r.raw?.length].join('|')===signature);
      if(duplicate){
        $('obdParseStatus').textContent='⚠ 解析完成，但這份戰報已存在資料庫，沒有重複新增。';
        $('obdParseStatus').style.color='var(--tt-theme-warning)';
        return;
      }
      records.push(parsedDraft);
      const saved=await save(records);
      renderDatabase();
      refreshBadRecordCleanup();
      // 只有在 IndexedDB 交易完成後，才顯示已保存。
      $('obdRawInput').value='';
      parsedDraft=null;
      $('obdParseStatus').textContent=saved?.ok===false?'⚠ 戰報已暫存於 LocalStorage 備援；請立即匯出 JSON 備份。':'✓ 解析成功並完成 IndexedDB 保存驗證！目前共 '+records.length+' 份戰報。可以直接貼上下一份戰報。';
      $('obdParseStatus').style.color=saved?.ok===false?'var(--tt-theme-warning)':'var(--tt-theme-success)';
    }catch(e){
      parsedDraft=null;
      $('obdPreview').style.display='none';
      $('obdParseStatus').textContent='⚠ '+e.message;
      $('obdParseStatus').style.color='var(--tt-theme-danger)';
    }
  });
  $('obdClearInputBtn').addEventListener('click',()=>{
    $('obdRawInput').value='';parsedDraft=null;$('obdPreview').style.display='none';
    $('obdParseStatus').textContent='';
  });
  $('obdExportBtn').addEventListener('click',()=>{
    const payload={format:'travian-oasis-battle-database',version:1,exportedAt:new Date().toISOString(),records:load()};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='travian-oasis-battle-database.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  $('obdExportSafetyBackupBtn')?.addEventListener('click',async()=>{
    const btn=$('obdExportSafetyBackupBtn');
    const original=btn.textContent;btn.disabled=true;btn.textContent='正在整理雙來源備份…';
    try{
      if(typeof window.__travianDownloadBattleSafetyBackup!=='function')throw new Error('安全備份功能尚未載入。');
      await window.__travianDownloadBattleSafetyBackup();
      $('obdParseStatus').textContent='✓ 已匯出戰報雙來源安全備份，請確認下載資料夾內有 JSON 檔。';
      $('obdParseStatus').style.color='var(--tt-theme-success)';
    }catch(err){
      $('obdParseStatus').textContent='⚠ 雙來源備份匯出失敗：'+(err?.message||err);
      $('obdParseStatus').style.color='var(--tt-theme-danger)';
    }finally{btn.disabled=false;btn.textContent=original;}
  });
  const downloadBattleBackup = (records, suffix='before-import') => {
    const payload={format:'travian-oasis-battle-database',version:1,exportedAt:new Date().toISOString(),records};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    const stamp=new Date().toISOString().replace(/[:.]/g,'-');
    a.href=url;a.download=`travian-oasis-battle-database-${suffix}-${stamp}.json`;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  };
  $('obdImportFile').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    const mode=$('obdImportMode')?.value||'merge';
    try{
      const obj=JSON.parse(await file.text());
      const incoming=Array.isArray(obj)?obj:obj.records;
      if(!Array.isArray(incoming))throw new Error('JSON 格式不正確，找不到 records 陣列。');
      const valid=incoming.filter(r=>r&&r.coord&&r.attacker&&r.raw);
      if(!valid.length)throw new Error('檔案中沒有可匯入的有效戰報。');
      const current=load();
      let result=[],added=0;
      if(mode==='replace'){
        const confirmed=confirm(`⚠️ 完整覆蓋確認\n\n目前資料庫：${current.length} 份\n匯入檔案：${valid.length} 份\n\n系統會先自動下載目前資料庫備份，再以這 ${valid.length} 份戰報完全取代現有資料。\n\n確定要完整覆蓋嗎？`);
        if(!confirmed)return;
        // 先備份現有資料；只有確認後才寫入匯入內容。
        downloadBattleBackup(current,'backup-before-replace');
        const ids=new Set();
        result=valid.map(record=>{
          const copy=JSON.parse(JSON.stringify(record));
          if(!copy.id||ids.has(copy.id))copy.id='obd_replace_'+Date.now()+'_'+Math.random().toString(36).slice(2,9);
          ids.add(copy.id);return copy;
        });
        added=result.length;
        const saved=await save(result);renderDatabase();refreshBadRecordCleanup();
        $('obdParseStatus').textContent=saved?.ok===false?'⚠ 已覆蓋至 LocalStorage 備援，但 IndexedDB 寫入未通過；請立即匯出備份。':`✓ 完整覆蓋成功！IndexedDB 已完成保存驗證；原本 ${current.length} 份，現在共 ${result.length} 份。已先下載覆蓋前備份。`;
      }else{
        result=current.slice();
        const seen=new Set(result.map(r=>r.id));
        valid.forEach(record=>{
          const copy=JSON.parse(JSON.stringify(record));
          if(!copy.id||seen.has(copy.id))copy.id='obd_import_'+Date.now()+'_'+Math.random().toString(36).slice(2,9);
          seen.add(copy.id);result.push(copy);added++;
        });
        const saved=await save(result);renderDatabase();refreshBadRecordCleanup();
        $('obdParseStatus').textContent=saved?.ok===false?'⚠ 已合併至 LocalStorage 備援，但 IndexedDB 寫入未通過；請立即匯出備份。':`✓ 合併匯入完成並通過 IndexedDB 保存驗證，新增 ${added} 份戰報；原有資料保留，目前共 ${result.length} 份。`;
      }
      $('obdParseStatus').style.color='var(--tt-theme-success)';
    }catch(err){
      $('obdParseStatus').textContent='⚠ 匯入失敗：'+err.message;
      $('obdParseStatus').style.color='var(--tt-theme-danger)';
    }
    e.target.value='';
  });

  initializeBattleDb();
})();
