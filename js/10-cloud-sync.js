// V293: IndexedDB-backed oasis battle reports are synchronized after committed writes.
(function(){
 'use strict';
 const SUPABASE_URL = 'https://vfyogsyitqgfsrlfqnnj.supabase.co';
 const SUPABASE_ANON_KEY = 'sb_publishable_jLz4ik9M70OB5oxCzn-OLA_R-84-9KM';
 const TABLE = 'toolkit_sync_data';
 // V299：電腦為唯一主控端；手機／平板只讀取雲端，不回傳覆蓋主資料。
 const IS_MOBILE_READER = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
   (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
 const $ = id => document.getElementById(id);
 const client = window.supabase && window.supabase.createClient
   ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
   : null;
 let activeUser = null;
 let busy = false;
 const META_KEY = 'travian_cloud_sync_meta_v291';
 const STATS_KEY = '_v305_cloud_sync_stats';
 const AUTO_SYNC_KEY = 'tt_auto_cloud_sync_enabled_v306';
 const BATTLE_DB_KEY = 'travian_oasis_battle_database_v1';
 // 只同步跨裝置真正需要的遊戲資料；外觀、表單記憶與暫存草稿留在各裝置。
 const SYNCABLE_KEYS = new Set([
   'travianEnemyPopulationV99','travianEnemyPopulationV98','travianEnemyPopulationV97','travianEnemyPopulationV96','travianEnemyPopulationV92',
   'travianOasisDispatchLogV1','travianServerBase','travian_attack_tasks_v1','travian_attack_wave_loadout_v1',
   'travian_attack_wave_summary_v1','travian_battle_memoir_v1','travian_inputs','travian_npc_history',
   BATTLE_DB_KEY,'travian_player_profile_v1','travian_training_available_resources_v1',
   'travian_training_history_v89','travian_training_templates_v344','travian_tribe'
 ]);
 const isSyncableKey = key => SYNCABLE_KEYS.has(String(key || ''));
 // 既有使用者預設維持原本自動同步；可在介面關閉，之後仍可手動下載／上傳。
 const autoSyncEnabled = () => { try { return localStorage.getItem(AUTO_SYNC_KEY) !== '0'; } catch(e) { return true; } };
 let applyingCloud = false;
 let syncTimer = null;
 let pollTimer = null;
 const dirtyKeys = new Set();
 const conflicts = new Set();
 const stable = value => JSON.stringify(value);
 const readMeta = () => { try { return JSON.parse(localStorage.getItem(META_KEY)||'{}')||{}; } catch(e) { return {}; } };
 const writeMeta = meta => { try { localStorage.setItem(META_KEY,JSON.stringify(meta)); } catch(e) {} };
 const byteSize = value => { try{return new TextEncoder().encode(typeof value==='string'?value:JSON.stringify(value)).length;}catch(e){return String(value||'').length*2;} };
 const todayKey = () => new Date().toLocaleDateString('en-CA');
 function getDailyStats(){const m=readMeta();let x=m[STATS_KEY];if(!x||x.day!==todayKey())x={day:todayKey(),syncs:0,bytes:0,uploads:0,downloads:0};return x;}
 function renderDailyStats(){const el=$('v305-sync-stats');if(!el)return;const x=getDailyStats();const b=x.bytes;const size=b>=1048576?(b/1048576).toFixed(2)+' MB':b>=1024?(b/1024).toFixed(1)+' KB':b+' B';el.textContent='📊 今日資料同步：'+x.syncs+' 次 · 上傳 '+x.uploads+' 組／下載 '+x.downloads+' 組 · 傳輸量約 '+size+'（含資料與索引估算）';}
 function recordTransfer(direction,items,bytes){if(!items&&!bytes)return;const m=readMeta(),x=getDailyStats();x.syncs+=items?1:0;x.bytes+=(bytes||0);if(direction==='up')x.uploads+=(items||0);if(direction==='down')x.downloads+=(items||0);m[STATS_KEY]=x;writeMeta(m);renderDailyStats();}
 const localValue = key => { const raw=localStorage.getItem(key); if(raw===null)return {exists:false,value:null,snapshot:null}; try { const value=JSON.parse(raw); return {exists:true,value,snapshot:stable(value)}; } catch(e) { return {exists:true,value:raw,snapshot:stable(raw)}; } };
 const stamp = () => new Date().toISOString();
 const newer = (a,b) => !!a && (!b || Date.parse(a)>Date.parse(b));

 const status = (msg, error=false) => {
   const el=$('v288-cloud-status');
   if(el){el.textContent=msg;el.style.color=error?'var(--tt-theme-danger)':'';}
   const initBtn=$('v291-primary-init');
   if(initBtn && !busy) initBtn.style.display=(error && String(msg).includes('衝突') && !String(msg).includes('缺少共同同步基準'))?'inline-block':'none';
   const cloudBtn=$('v294-cloud-primary');
   if(cloudBtn && !busy) cloudBtn.style.display=(error && String(msg).includes('缺少共同同步基準'))?'inline-block':'none';
 };
 const authMessage = msg => { if($('v288-auth-message')) $('v288-auth-message').textContent=msg; };
 const setBusy = value => {
   busy=value;
   ['v288-push','v288-pull','v288-signin','v288-signup'].forEach(id=>{
     const el=$(id); if(el)el.disabled=value || (id==='v288-push'&&IS_MOBILE_READER) || ((id==='v288-push'||id==='v288-pull')&&!activeUser);
   });
 };
 const setSession = session => {
   activeUser=session?.user||null;
   $('v288-account-label').textContent=activeUser ? '已登入：'+activeUser.email : '尚未登入';
   $('v288-login-open').style.display=activeUser?'none':'inline-block';
   $('v288-push').disabled=!activeUser||busy||IS_MOBILE_READER;
   $('v288-pull').disabled=!activeUser||busy;
   $('v288-logout').disabled=!activeUser||busy;
   if(IS_MOBILE_READER && $('v288-push'))$('v288-push').title='手機為唯讀端，資料只從電腦雲端下載';
 };
 const openModal=()=>{$('v288-auth-modal').style.display='flex';authMessage('');};
 const closeModal=()=>{$('v288-auth-modal').style.display='none';};

 // Include toolkit-owned localStorage keys, excluding transient UI preferences and credentials.
 async function collectLocalData(){
   const payload={};
   for(const key of SYNCABLE_KEYS){
     if(key===BATTLE_DB_KEY)continue;
     let raw=null;try{raw=localStorage.getItem(key);}catch(e){continue;}
     if(raw===null)continue;
     try{payload[key]=JSON.parse(raw);}catch(e){payload[key]=raw;}
   }
   const battle=await readSyncValue(BATTLE_DB_KEY);
   if(battle.exists)payload[BATTLE_DB_KEY]=battle.value;
   return payload;
 }
 function applyLocalData(payload){
   if(!payload || typeof payload!=='object' || Array.isArray(payload))throw new Error('雲端資料格式不正確。');
   applyingCloud=true;
   try{Object.entries(payload).forEach(([key,value])=>{
     if(!isSyncableKey(key) || key===BATTLE_DB_KEY)return;
     localStorage.setItem(key,JSON.stringify(value));
   });}finally{applyingCloud=false;}
   // 下載雲端任務至手機／本機後，將 LocalStorage 資料載回出兵順序表。
   if(Object.prototype.hasOwnProperty.call(payload,'travian_attack_tasks_v1') &&
      typeof window.__travianRestoreAttackTasks==='function'){
     try{window.__travianRestoreAttackTasks();}catch(e){console.warn('雲端出兵任務還原失敗：',e);}
   }
   if(Object.prototype.hasOwnProperty.call(payload,'travian_training_templates_v344') &&
      typeof window.__travianRestoreTrainingTemplates==='function'){
     try{window.__travianRestoreTrainingTemplates();}catch(e){console.warn('雲端訓練模板還原失敗：',e);}
   }
   if(Object.prototype.hasOwnProperty.call(payload,'travian_npc_history') &&
      typeof window.__travianRestoreNpcHistory==='function'){
     try{window.__travianRestoreNpcHistory();}catch(e){console.warn('雲端 NPC 計算紀錄還原失敗：',e);}
   }
 }
 async function writeBattleRecordsToIndexedDB(records){
   if(!Array.isArray(records))throw new Error('雲端戰報資料格式不正確。');
   if(!window.indexedDB)throw new Error('瀏覽器不支援 IndexedDB。');
   const ids=new Set();
   for(const record of records){
     if(!record||typeof record!=='object'||Array.isArray(record)||!String(record.id||'').trim())throw new Error('雲端戰報含有缺少 ID 或格式錯誤的資料；為避免遺失，已取消覆寫。');
     const id=String(record.id);
     if(ids.has(id))throw new Error('雲端戰報出現重複 ID：'+id+'；為避免覆寫錯誤，已取消同步。');
     ids.add(id);
   }
   await new Promise((resolve,reject)=>{
     const req=indexedDB.open('TravianOasisBattleDB',1);
     req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('reports')){const store=db.createObjectStore('reports',{keyPath:'id'});store.createIndex('date','date',{unique:false});store.createIndex('tribe','tribe',{unique:false});store.createIndex('coordX','coord.x',{unique:false});}};
     req.onsuccess=()=>{
       const db=req.result;
       if(!db.objectStoreNames.contains('reports')){db.close();reject(new Error('戰報資料表不存在。'));return;}
       let count=null,keys=null,settled=false;
       const tx=db.transaction('reports','readwrite'),store=tx.objectStore('reports');
       const finish=(error)=>{
         if(settled)return;settled=true;
         if(error){db.close();reject(error);return;}
         if(count!==records.length||!Array.isArray(keys)||keys.length!==records.length||keys.some(k=>!ids.has(String(k)))){db.close();reject(new Error('雲端戰報寫入後筆數或 ID 核對不一致；已停止後續同步。'));return;}
         const verifyTx=db.transaction('reports','readonly'),verifyReq=verifyTx.objectStore('reports').getAll();
         let verifiedRows=[];
         verifyReq.onsuccess=()=>{verifiedRows=verifyReq.result||[];};
         verifyReq.onerror=()=>{try{verifyTx.abort();}catch(e){}db.close();reject(verifyReq.error||new Error('雲端戰報寫入後內容讀回失敗。'));};
         verifyTx.oncomplete=()=>{
           const canonical=rows=>JSON.stringify((rows||[]).slice().sort((a,b)=>String(a.id).localeCompare(String(b.id))));
           const ok=verifiedRows.length===records.length&&canonical(verifiedRows)===canonical(records);
           db.close();
           if(!ok)reject(new Error('雲端戰報寫入後完整內容核對不一致；已停止後續同步。'));
           else resolve();
         };
         verifyTx.onerror=()=>{db.close();reject(verifyTx.error||new Error('雲端戰報內容驗證交易失敗。'));};
         verifyTx.onabort=()=>{db.close();reject(verifyTx.error||new Error('雲端戰報內容驗證交易中止。'));};
       };
       try{
         store.clear();
         records.forEach(record=>store.put(record));
         const countReq=store.count(),keysReq=store.getAllKeys();
         countReq.onsuccess=()=>{count=countReq.result;};
         countReq.onerror=()=>{try{tx.abort();}catch(e){}finish(countReq.error||new Error('戰報筆數核對失敗'));};
         keysReq.onsuccess=()=>{keys=keysReq.result||[];};
         keysReq.onerror=()=>{try{tx.abort();}catch(e){}finish(keysReq.error||new Error('戰報 ID 核對失敗'));};
       }catch(err){try{tx.abort();}catch(e){}finish(err);return;}
       tx.oncomplete=()=>finish();
       tx.onerror=()=>finish(tx.error||new Error('IndexedDB 戰報更新失敗'));
       tx.onabort=()=>finish(tx.error||new Error('IndexedDB 戰報更新已中止'));
     };
     req.onerror=()=>reject(req.error||new Error('無法開啟本機戰報資料庫'));
     req.onblocked=()=>reject(new Error('戰報資料庫升級被其他分頁阻擋。'));
   });
   try{window.__travianSetBattleRecordsCache?.(records);}catch(e){console.warn('更新戰報記憶體快取失敗',e);}
   try{localStorage.setItem(BATTLE_DB_KEY,JSON.stringify(records));}catch(e){/* IndexedDB 已提交，快取容量不足不影響主資料 */}
 }
 async function applyCloudValue(key,value){
   if(!isSyncableKey(key))return;
   if(key===BATTLE_DB_KEY){
     if(!Array.isArray(value))throw new Error('雲端戰報格式不正確，已取消覆寫。');
     await backupBeforeCloudBattleOverwrite(value);
     await writeBattleRecordsToIndexedDB(value);
     return;
   }
   applyLocalData({[key]:value});
 }
 async function readSyncValue(key){
   if(!isSyncableKey(key))return {exists:false,value:null,snapshot:null};
   if(key===BATTLE_DB_KEY && window.__travianBattleDbReady===true){
     try{const records=await readBattleDbRecords();if(Array.isArray(records))return {exists:true,value:records,snapshot:stable(records)};}
     catch(e){console.warn('讀取 IndexedDB 戰報失敗，改讀快取',e);}
   }
   return localValue(key);
 }
 async function allLocalKeys(){
   const keys=[];
   for(let i=0;i<localStorage.length;i++){let key=null;try{key=localStorage.key(i);}catch(e){}if(key&&isSyncableKey(key)&&key!==BATTLE_DB_KEY)keys.push(key);}
   const battle=await readSyncValue(BATTLE_DB_KEY);if(battle.exists&&!keys.includes(BATTLE_DB_KEY))keys.push(BATTLE_DB_KEY);
   return keys;
 }
 async function fetchCloudRows(){const {data,error}=await client.from(TABLE).select('data_key,payload,updated_at').eq('user_id',activeUser.id);if(error)throw error;const rows=data||[];recordTransfer('down',rows.length,byteSize(rows));return rows;}
 async function fetchCloudIndex(){const {data,error}=await client.from(TABLE).select('data_key,updated_at').eq('user_id',activeUser.id);if(error)throw error;const rows=data||[];recordTransfer(null,0,byteSize(rows));return rows;}
 async function fetchCloudRowsForKeys(keys){if(!keys.length)return [];const {data,error}=await client.from(TABLE).select('data_key,payload,updated_at').eq('user_id',activeUser.id).in('data_key',keys);if(error)throw error;const rows=data||[];recordTransfer('down',rows.length,byteSize(rows));return rows;}
 function setBaseline(key,value,updatedAt){const meta=readMeta();meta[key]={updated_at:updatedAt||stamp(),snapshot:stable(value)};writeMeta(meta);}
 async function autoPushKey(key){
   // 電腦是唯一主控端：任何本機資料變更都直接上傳，不再套用雙向衝突判斷。
   if(IS_MOBILE_READER||!client||!activeUser||!autoSyncEnabled()||applyingCloud||!isSyncableKey(key))return;
   const current=await readSyncValue(key);if(!current.exists)return;
   const meta=readMeta();if(meta[key]?.snapshot===current.snapshot){dirtyKeys.delete(key);return;}
   const updatedAt=stamp();
   await upsertKey(key,current.value,updatedAt);
   setBaseline(key,current.value,updatedAt);
   conflicts.delete(key);dirtyKeys.delete(key);
   const now=new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
   status('✓ 電腦主控同步完成 · 已上傳本機變更 · '+now);
 }
 function queueAutoPush(key){if(IS_MOBILE_READER||!autoSyncEnabled()||applyingCloud||!activeUser||!isSyncableKey(key))return;dirtyKeys.add(key);clearTimeout(syncTimer);syncTimer=setTimeout(async()=>{for(const k of [...dirtyKeys]){try{await autoPushKey(k);}catch(e){status('自動同步失敗：'+(e.message||e),true);}}},1400);}
 // V293：IndexedDB 是戰報主資料庫。戰報寫入交易完成後，由主資料庫通知雲端同步。
 window.__travianCloudSyncBattleDb = function(records){
   if(!Array.isArray(records))return;
   try{localStorage.setItem(BATTLE_DB_KEY,JSON.stringify(records));}catch(e){status('戰報已保存於 IndexedDB；LocalStorage 快取空間不足，仍會繼續同步雲端。',true);}
   queueAutoPush(BATTLE_DB_KEY);
 };
 async function readBattleDbRecords(){
   if(!window.indexedDB)return null;
   return await new Promise((resolve,reject)=>{
     const req=indexedDB.open('TravianOasisBattleDB',1);
     req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('reports')){const store=db.createObjectStore('reports',{keyPath:'id'});store.createIndex('date','date',{unique:false});store.createIndex('tribe','tribe',{unique:false});store.createIndex('coordX','coord.x',{unique:false});}};
     req.onsuccess=()=>{
       const db=req.result;
       if(!db.objectStoreNames.contains('reports')){db.close();resolve(null);return;}
       const tx=db.transaction('reports','readonly');
       const get=tx.objectStore('reports').getAll();
       get.onsuccess=()=>{const records=get.result||[];db.close();resolve(records);};
       get.onerror=()=>{db.close();reject(get.error||new Error('讀取戰報主資料庫失敗'));};
     };
     req.onerror=()=>reject(req.error||new Error('開啟戰報主資料庫失敗'));
   });
 }
 async function readBattleCacheSnapshot(){
   let raw=null;
   try{raw=localStorage.getItem(BATTLE_DB_KEY);}catch(e){return {raw:null,records:[],error:'LocalStorage 無法讀取'};}
   if(raw===null)return {raw:null,records:[],error:null};
   try{const data=JSON.parse(raw);return {raw,records:Array.isArray(data)?data:[],error:Array.isArray(data)?null:'快取內容不是陣列'};}
   catch(e){return {raw,records:[],error:'快取 JSON 無法解析'};}
 }
 const battleRecordsCanonical = records => Array.isArray(records)
   ? JSON.stringify(records.map(r=>[String(r?.id||''),stable(r)]).sort((a,b)=>a[0].localeCompare(b[0])))
   : 'null';
 const battleHash = value => {const textValue=typeof value==='string'?value:stable(value);let h=2166136261;for(let i=0;i<textValue.length;i++){h^=textValue.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0');};
 async function openBattleSafetyBackupDb(){
   return await new Promise((resolve,reject)=>{
     const req=indexedDB.open('TravianOasisBattleSafetyBackupDB',1);
     req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('snapshots'))db.createObjectStore('snapshots',{keyPath:'id'});};
     req.onsuccess=()=>resolve(req.result);
     req.onerror=()=>reject(req.error||new Error('無法建立戰報安全備份資料庫'));
     req.onblocked=()=>reject(new Error('安全備份資料庫被其他分頁阻擋，請關閉其他工具箱分頁後重試。'));
   });
 }
 window.__travianCreateBattleSafetyBackup = async function(reason,idbRecords,cacheRecords,cacheRaw){
   if(!window.indexedDB)throw new Error('瀏覽器不支援 IndexedDB，無法建立安全快照。');
   const db=await openBattleSafetyBackupDb();
   const id='battle-snapshot-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);
   const snapshot={
     id,savedAt:new Date().toISOString(),reason:String(reason||'before-repair'),
     indexedDBRecords:Array.isArray(idbRecords)?JSON.parse(JSON.stringify(idbRecords)):[],
     localCacheRecords:Array.isArray(cacheRecords)?JSON.parse(JSON.stringify(cacheRecords)):[],
     localCacheRaw:typeof cacheRaw==='string'?cacheRaw:null,
     indexedDBCount:Array.isArray(idbRecords)?idbRecords.length:0,
     localCacheCount:Array.isArray(cacheRecords)?cacheRecords.length:0,
     indexedDBHash:battleHash(battleRecordsCanonical(idbRecords||[])),
     localCacheHash:battleHash(battleRecordsCanonical(cacheRecords||[]))
   };
   await new Promise((resolve,reject)=>{
     const tx=db.transaction('snapshots','readwrite');
     tx.objectStore('snapshots').put(snapshot);
     tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('安全快照寫入失敗'));tx.onabort=()=>reject(tx.error||new Error('安全快照寫入中止'));
   });
   const verified=await new Promise((resolve,reject)=>{
     const tx=db.transaction('snapshots','readonly'),req=tx.objectStore('snapshots').get(id);
     req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error||new Error('安全快照讀回失敗'));
   });
   if(!verified||verified.indexedDBCount!==snapshot.indexedDBCount||verified.localCacheCount!==snapshot.localCacheCount||verified.indexedDBHash!==snapshot.indexedDBHash||verified.localCacheHash!==snapshot.localCacheHash){db.close();throw new Error('安全快照寫入後核對不一致，已停止資料整理。');}
   // 保留最近 3 份安全快照，避免備份資料無限制成長。
   const all=await new Promise((resolve,reject)=>{const tx=db.transaction('snapshots','readonly'),req=tx.objectStore('snapshots').getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error||new Error('讀取安全快照清單失敗'));});
   all.sort((a,b)=>String(b.savedAt).localeCompare(String(a.savedAt)));
   const obsolete=all.slice(3).map(x=>x.id);
   if(obsolete.length)await new Promise((resolve,reject)=>{const tx=db.transaction('snapshots','readwrite'),store=tx.objectStore('snapshots');obsolete.forEach(key=>store.delete(key));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('清理舊安全快照失敗'));});
   db.close();
   window.__travianLastBattleSafetyBackupId=id;
   return {id,savedAt:snapshot.savedAt,indexedDBCount:snapshot.indexedDBCount,localCacheCount:snapshot.localCacheCount};
 };
 window.__travianDownloadBattleSafetyBackup = async function(){
   // 每次手動匯出都讀取「現在」的兩個來源，不能誤把較早的修復快照當成最新備份。
   const current=await readBattleDbRecords();
   if(!Array.isArray(current))throw new Error('無法讀取目前的 IndexedDB 主資料庫；為避免產生不完整備份，已取消下載。');
   const cache=await readBattleCacheSnapshot();
   const snapshot={
     id:'manual-current-snapshot',savedAt:new Date().toISOString(),reason:'manual-current-export',
     indexedDBRecords:JSON.parse(JSON.stringify(current)),
     localCacheRecords:Array.isArray(cache.records)?JSON.parse(JSON.stringify(cache.records)):[],
     localCacheRaw:typeof cache.raw==='string'?cache.raw:null,
     indexedDBCount:current.length,
     localCacheCount:Array.isArray(cache.records)?cache.records.length:0,
     indexedDBHash:battleHash(battleRecordsCanonical(current)),
     localCacheHash:battleHash(battleRecordsCanonical(cache.records||[])),
     localCacheError:cache.error||null
   };
   const payload={format:'travian-oasis-battle-db-safety-backup',version:1,exportedAt:new Date().toISOString(),...snapshot};
   const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download='Travian_Oasis_DB_Safety_Backup_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
   return payload;
 };
 async function backupBeforeCloudBattleOverwrite(incoming){
   const current=await readBattleDbRecords();
   const cache=await readBattleCacheSnapshot();
   const dbRows=Array.isArray(current)?current:[];
   const cacheRows=Array.isArray(cache.records)?cache.records:[];
   const hasLocal=dbRows.length>0||cacheRows.length>0||!!cache.raw;
   const remoteSig=battleRecordsCanonical(incoming);
   const dbDiff=battleRecordsCanonical(dbRows)!==remoteSig;
   const cacheDiff=battleRecordsCanonical(cacheRows)!==remoteSig||!!cache.error;
   if(hasLocal&&(dbDiff||cacheDiff)){
     if(typeof window.__travianCreateBattleSafetyBackup!=='function')throw new Error('戰報安全備份模組尚未就緒，為避免覆寫本機資料，已暫停雲端下載。');
     await window.__travianCreateBattleSafetyBackup('before-cloud-overwrite',dbRows,cacheRows,cache.raw);
   }
 }
 async function refreshBattleCacheFromIndexedDB(){
   const records=await readBattleDbRecords();
   if(Array.isArray(records)){
     const key='travian_oasis_battle_database_v1';
     const raw=JSON.stringify(records);
     let cached=null;try{cached=localStorage.getItem(key);}catch(e){}
     if(cached!==raw){applyingCloud=true;try{localStorage.setItem(key,raw);}catch(e){status('戰報主資料庫正常；LocalStorage 快取空間不足，已略過快取更新。',true);}finally{applyingCloud=false;}}
   }
 }
 async function reconcileCloudRows(rows,initial=false){
   const meta=readMeta();let pulled=0,uploaded=0;const remoteKeys=new Set();
   // 手機／平板：只接受雲端版本。即使本機有不同資料，也先保留本機備份（不回傳雲端）。
   if(IS_MOBILE_READER){
     for(const row of rows){
       const key=row.data_key;
       if(!isSyncableKey(key))continue;
       remoteKeys.add(key);
       const cur=await readSyncValue(key),remoteSnapshot=stable(row.payload);
       if(!cur.exists||cur.snapshot!==remoteSnapshot){
         await applyCloudValue(key,row.payload);
         pulled++;
       }
       meta[key]={updated_at:row.updated_at,snapshot:remoteSnapshot};
       conflicts.delete(key);
     }
     writeMeta(meta);
     conflicts.clear();
     // 等 LocalStorage 與 IndexedDB 都完成更新後，再立即重算戰況總覽。
     if(typeof window.__refreshTravianDashboard==='function'){
       requestAnimationFrame(()=>window.__refreshTravianDashboard());
     }
     const now=new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
     status('✓ 手機唯讀同步完成 · 從電腦雲端更新 '+pulled+' 組資料 · '+now);
     return;
   }

   // 電腦主控端：本機有資料時一律以本機為準；雲端缺少的資料則補回本機。
   for(const row of rows){
     const key=row.data_key;
     if(!isSyncableKey(key))continue;
     remoteKeys.add(key);
     const cur=await readSyncValue(key),remoteSnapshot=stable(row.payload);
     if(!cur.exists){
       await applyCloudValue(key,row.payload);
       meta[key]={updated_at:row.updated_at,snapshot:remoteSnapshot};
       conflicts.delete(key);pulled++;continue;
     }
     if(cur.snapshot!==remoteSnapshot){
       const updatedAt=stamp();
       await upsertKey(key,cur.value,updatedAt);
       meta[key]={updated_at:updatedAt,snapshot:cur.snapshot};
       conflicts.delete(key);uploaded++;continue;
     }
     meta[key]={updated_at:row.updated_at,snapshot:remoteSnapshot};
     conflicts.delete(key);
   }
   for(const key of await allLocalKeys()){
     if(remoteKeys.has(key))continue;
     const cur=await readSyncValue(key);if(!cur.exists)continue;
     const updatedAt=stamp();
     await upsertKey(key,cur.value,updatedAt);
     meta[key]={updated_at:updatedAt,snapshot:cur.snapshot};
     conflicts.delete(key);uploaded++;
   }
   writeMeta(meta);
   conflicts.clear();
   const now=new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
   status('✓ 電腦主控同步完成 · 上傳 '+uploaded+' 組、補下載 '+pulled+' 組 · '+now);
 }
 async function initializeThisDeviceFromCloud(){
   if(!client||!activeUser||busy)return;
   if(!confirm('這台裝置缺少共同同步基準，無法安全判斷本機與雲端哪一份較新。\n\n接下來會先將這台裝置目前的 Travian 資料完整備份到本機資料庫，再以雲端版本更新同名資料（包括戰報）。電腦上的雲端資料不會被覆蓋。\n\n確定繼續？'))return;
   setBusy(true);
   try{
     const local=await collectLocalData();
     const backupDb=await new Promise((resolve,reject)=>{
       const req=indexedDB.open('TravianCloudSyncBackupDB',1);
       req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('backups'))db.createObjectStore('backups',{keyPath:'id'});};
       req.onsuccess=()=>resolve(req.result);
       req.onerror=()=>reject(req.error||new Error('無法建立本機備份資料庫'));
     });
     await new Promise((resolve,reject)=>{
       const tx=backupDb.transaction('backups','readwrite');
       tx.objectStore('backups').put({id:'before-cloud-init-'+Date.now(),savedAt:new Date().toISOString(),data:local});
       tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||new Error('本機備份寫入失敗'));
     });
     backupDb.close();
     const rows=await fetchCloudRows();
     const toolkitRows=rows.filter(row=>isSyncableKey(row.data_key));
     if(!toolkitRows.length)throw new Error('雲端沒有可還原的 Travian 資料；本機備份已保留。');
     const meta=readMeta();
     for(const row of toolkitRows){
       await applyCloudValue(row.data_key,row.payload);
       meta[row.data_key]={updated_at:row.updated_at,snapshot:stable(row.payload)};
     }
     writeMeta(meta);
     conflicts.clear();dirtyKeys.clear();
     if($('v294-cloud-primary'))$('v294-cloud-primary').style.display='none';
     status('✓ 雲端初始化完成：已備份本機 '+Object.keys(local).length+' 組資料，並從雲端更新 '+toolkitRows.length+' 組資料。請重新整理頁面。');
   }catch(e){status('雲端初始化未完成：'+(e.message||e)+'。本機備份若已完成會保留。',true);}
   finally{setBusy(false);setSession({user:activeUser});}
 }
 function stopAutoPolling(){if(pollTimer){clearInterval(pollTimer);pollTimer=null;}}
 function startAutoPolling(){
   stopAutoPolling();
   if(!autoSyncEnabled()||!activeUser)return;
   pollTimer=setInterval(async()=>{
     if(!autoSyncEnabled()||!activeUser||busy)return;
     try{
       const indexRows=await fetchCloudIndex();
       const meta=readMeta();
       if(IS_MOBILE_READER){
         const changed=indexRows.filter(row=>isSyncableKey(row.data_key)&&(!meta[row.data_key]||meta[row.data_key].updated_at!==row.updated_at)).map(row=>row.data_key);
         const rows=await fetchCloudRowsForKeys(changed);
         if(rows.length)await reconcileCloudRows(rows,false);
       }else{
         await refreshBattleCacheFromIndexedDB();
         const localKeys=new Set(await allLocalKeys());
         const missing=indexRows.filter(row=>isSyncableKey(row.data_key)&&!localKeys.has(row.data_key)).map(row=>row.data_key);
         const rows=await fetchCloudRowsForKeys(missing);
         if(rows.length)await reconcileCloudRows(rows,false);
       }
     }catch(e){status('雲端檢查失敗：'+(e.message||e),true);}
   },30000);
 }
 async function bootstrapSync(){
   if(!client||!activeUser)return;
   if(!autoSyncEnabled()){stopAutoPolling();status('自動雲端同步已關閉；需要更新時請手動按「下載雲端資料」。');return;}
   try{
     const rows=await fetchCloudRows();
     if(IS_MOBILE_READER){
       if(!rows.length){
         status('手機唯讀模式：雲端目前沒有主控電腦資料。請先在家裡電腦登入並上傳。',true);
       }else{
         await reconcileCloudRows(rows,true);
       }
     }else{
       await refreshBattleCacheFromIndexedDB();
       const freshRows=rows.length?rows:await fetchCloudRows();
       if(!freshRows.length){
         status('電腦主控端：雲端尚無資料，正在首次上傳本機資料…');
         for(const key of await allLocalKeys()){
           const cur=await readSyncValue(key);if(cur.exists){const updatedAt=await upsertKey(key,cur.value);setBaseline(key,cur.value,updatedAt);}
         }
         status('✓ 電腦主控端首次上傳完成。');
       }else{
         await reconcileCloudRows(freshRows,true);
       }
     }
   }catch(e){status('自動同步啟動失敗：'+(e.message||e),true);}
   startAutoPolling();
 }
 // One-time, user-confirmed initialization: preserve every existing cloud row under
 // a non-toolkit backup key, then make this device's local Travian keys canonical.
 async function initializeThisDeviceAsPrimary(){
   if(!client||!activeUser||busy)return;
   const local=await collectLocalData();
   const entries=Object.entries(local);
   if(!entries.length){status('這台電腦沒有可初始化的 Travian 資料。',true);return;}
   if(!confirm('將以這台電腦的 '+entries.length+' 組資料作為主要版本。\n\n系統會先把雲端目前所有資料另存為備份，再更新同名雲端資料。雲端原有資料不會直接刪除。\n\n確定執行？'))return;
   setBusy(true);
   try{
     const rows=await fetchCloudRows();
     const tag=new Date().toISOString().replace(/[-:.TZ]/g,'').slice(0,14);
     let backed=0;
     for(const row of rows){
       if(!row.data_key || row.data_key.startsWith('__v291_backup_'))continue;
       const backupKey='__v291_backup_'+tag+'_'+row.data_key;
       await upsertKey(backupKey,row.payload);
       backed++;
     }
     const nextMeta=readMeta();
     for(const [key,value] of entries){
       await upsertKey(key,value);
       nextMeta[key]={updated_at:stamp(),snapshot:stable(value)};
     }
     writeMeta(nextMeta);
     conflicts.clear();
     dirtyKeys.clear();
     if($('v291-primary-init'))$('v291-primary-init').style.display='none';
     status('✓ 電腦優先初始化完成：'+entries.length+' 組本機資料已設為主要版本；雲端 '+backed+' 組舊資料已另存備份。');
   }catch(e){status('初始化未完成：'+(e.message||e)+'。已完成的雲端備份會保留，請勿重複覆蓋。',true);}
   finally{setBusy(false);setSession({user:activeUser});}
 }
 // Observe toolkit LocalStorage writes so additions/edits sync automatically.
 try{const originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){originalSet.call(this,key,value);if(this===localStorage&&isSyncableKey(String(key)))queueAutoPush(String(key));};}catch(e){}
 async function upsertKey(key,payload,updatedAt=stamp()){
   const rowPayload={user_id:activeUser.id,data_key:key,payload:payload,updated_at:updatedAt};
   const {error}=await client.from(TABLE).upsert(rowPayload,{onConflict:'user_id,data_key'});
   if(error)throw error;
   recordTransfer('up',1,byteSize(rowPayload));
   return updatedAt;
 }
 async function uploadAll(){
   if(!client||!activeUser||busy)return;
   setBusy(true);
   try{
     const data=await collectLocalData();
     const entries=Object.entries(data);
     if(!entries.length)throw new Error('這台裝置沒有找到可同步的 Travian 資料。');
     for(const [key,value] of entries){const updatedAt=stamp();await upsertKey(key,value,updatedAt);setBaseline(key,value,updatedAt);}
     status('✓ 手動上傳完成：'+entries.length+' 組資料已保存至雲端。');
   }catch(e){status('上傳失敗：'+(e.message||e),true);}
   finally{setBusy(false);setSession({user:activeUser});}
 }
 async function downloadAll(){
   if(!client||!activeUser||busy)return;
   setBusy(true);
   try{
     const {data,error}=await client.from(TABLE).select('data_key,payload,updated_at').eq('user_id',activeUser.id);
     if(error)throw error;
     if(!data||!data.length)throw new Error('雲端目前沒有資料。請先在有完整資料的裝置按「上傳本機資料」。');
     const toolkitRows=data.filter(row=>isSyncableKey(row.data_key));
     const incoming={};
     toolkitRows.forEach(row=>incoming[row.data_key]=row.payload);
     const count=Object.keys(incoming).length;
     const hasLocal=Object.keys(await collectLocalData()).length>0;
     if(hasLocal && !confirm('即將下載 '+count+' 組雲端資料並覆蓋這台裝置相同名稱的本機資料。\n\n不同名稱的本機資料會保留。建議先在本機匯出備份。\n\n確定繼續？'))return;
     applyLocalData(incoming);
   if(Array.isArray(incoming[BATTLE_DB_KEY]))await applyCloudValue(BATTLE_DB_KEY,incoming[BATTLE_DB_KEY]);
   const downloadedMeta=readMeta();toolkitRows.forEach(row=>{downloadedMeta[row.data_key]={updated_at:row.updated_at,snapshot:stable(row.payload)};});writeMeta(downloadedMeta);
     status('✓ 手動下載完成：'+count+' 組資料已寫入本機。');
   }catch(e){status('下載失敗：'+(e.message||e),true);}
   finally{setBusy(false);setSession({user:activeUser});}
 }
 async function init(){
   renderDailyStats();
   const autoToggle=$('v306-auto-sync');if(autoToggle){autoToggle.checked=autoSyncEnabled();autoToggle.addEventListener('change',()=>{try{localStorage.setItem(AUTO_SYNC_KEY,autoToggle.checked?'1':'0');}catch(e){autoToggle.checked=autoSyncEnabled();status('無法保存自動同步偏好：瀏覽器儲存空間不可用。',true);return;}if(!autoToggle.checked){stopAutoPolling();clearTimeout(syncTimer);dirtyKeys.clear();status('自動雲端同步已關閉；仍可手動下載雲端資料或由電腦手動上傳。');}else if(activeUser){status('已開啟自動雲端同步，正在檢查資料…');bootstrapSync();}else{status('已開啟自動雲端同步；登入後開始同步。');}});}
   if(!client){status('Supabase SDK 載入失敗，請確認網路連線。',true);return;}
   const {data,error}=await client.auth.getSession();
   if(error)status('登入狀態讀取失敗：'+error.message,true);
   setSession(data?.session);
   client.auth.onAuthStateChange((_event,session)=>{const was=!!activeUser;setSession(session);if(session?.user&&!was)setTimeout(()=>bootstrapSync(),0);if(!session?.user){stopAutoPolling();}});
   if(activeUser)await bootstrapSync();else status('雲端同步已就緒，請先登入。');
 }
 $('v288-login-open').addEventListener('click',openModal);
 $('v288-auth-close').addEventListener('click',closeModal);
 $('v288-auth-modal').addEventListener('click',e=>{if(e.target===$('v288-auth-modal'))closeModal();});
 $('v288-signin').addEventListener('click',async()=>{
   if(!client)return;
   const email=$('v288-email').value.trim(),password=$('v288-password').value;
   if(!email||!password){authMessage('請輸入 Email 和密碼。');return;}
   // V303：密碼只在本次 Auth 請求中短暫使用，送出前立即清空輸入欄位。
   $('v288-password').value='';
   setBusy(true);
   const {data,error}=await client.auth.signInWithPassword({email,password});
   setBusy(false);
   if(error){authMessage('登入失敗：'+error.message);return;}
   setSession(data.session);closeModal();status(autoSyncEnabled()?'✓ 登入成功，正在檢查雲端資料並啟動自動同步…':'✓ 登入成功；自動同步已關閉，可手動下載雲端資料。');
 });
 $('v288-signup').addEventListener('click',async()=>{
   if(!client)return;
   const email=$('v288-email').value.trim(),password=$('v288-password').value;
   if(!email||!password){authMessage('請輸入 Email 和密碼。');return;}
   if(password.length<6){authMessage('密碼至少需要 6 個字元。');return;}
   // V303：註冊密碼同樣只用於本次 Auth 請求，不保留在頁面輸入欄位。
   $('v288-password').value='';
   setBusy(true);
   const {data,error}=await client.auth.signUp({email,password});
   setBusy(false);
   if(error){authMessage('註冊失敗：'+error.message);return;}
   authMessage(data.session?'註冊成功並已登入。':'註冊成功！請先到 Email 收取驗證信，再回來登入。');
   if(data.session){setSession(data.session);closeModal();}
 });
 $('v288-push').addEventListener('click',()=>{
   if(IS_MOBILE_READER){status('手機是唯讀端，不能上傳覆蓋電腦主資料。',true);return;}
   if(confirm('將這台電腦目前的 Travian 資料上傳到雲端，作為所有裝置的主版本。確定嗎？'))uploadAll();
 });
 $('v288-pull').addEventListener('click',downloadAll);
 $('v291-primary-init').addEventListener('click',initializeThisDeviceAsPrimary);
 $('v294-cloud-primary').addEventListener('click',initializeThisDeviceFromCloud);
 $('v288-logout').addEventListener('click',async()=>{
   if(!client)return;
   const {error}=await client.auth.signOut();
   if(error){status('登出失敗：'+error.message,true);return;}
   setSession(null);status('已登出。');
 });
 init();
})();
