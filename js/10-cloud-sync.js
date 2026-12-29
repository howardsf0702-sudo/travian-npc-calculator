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
 // V595：聯盟作戰獨立頁共用登入 session，不讀取或覆蓋個人同步資料。
 window.__travianSupabaseClient = client;
 let activeUser = null;
 let busy = false;
 const META_KEY = 'travian_cloud_sync_meta_v291';
 const STATS_KEY = '_v305_cloud_sync_stats';
 const AUTO_SYNC_KEY = 'tt_auto_cloud_sync_enabled_v306';
 const LEGACY_BATTLE_DB_KEY = 'travian_oasis_battle_database_v1';
 const LEGACY_BATTLE_CLEANUP_MARKER = 'tt_v799_oasis_battle_storage_retired';
 const LEGACY_BATTLE_CLOUD_MARKER_PREFIX = 'tt_v799_oasis_battle_cloud_retired_'
 // 只同步跨裝置真正需要的遊戲資料；外觀、表單記憶與暫存草稿留在各裝置。
 const SYNCABLE_KEYS = new Set([
   'travianEnemyPopulationV99','travianEnemyPopulationV98','travianEnemyPopulationV97','travianEnemyPopulationV96','travianEnemyPopulationV92',
   'travianOasisDispatchLogV1','travianToolkitOasisCoordinateRosterV1','travianServerBase','travian_attack_tasks_v1','travian_attack_wave_loadout_v1',
   'travian_attack_wave_summary_v1','travian_battle_memoir_v1',
   'travian_player_profile_v1','travian_training_available_resources_v1',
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
     let raw=null;try{raw=localStorage.getItem(key);}catch(e){continue;}
     if(raw===null)continue;
     try{payload[key]=JSON.parse(raw);}catch(e){payload[key]=raw;}
   }
   return payload;
 }
 function applyLocalData(payload){
   if(!payload || typeof payload!=='object' || Array.isArray(payload))throw new Error('雲端資料格式不正確。');
   applyingCloud=true;
   try{Object.entries(payload).forEach(([key,value])=>{
     if(!isSyncableKey(key))return;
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

 }
 async function allLocalKeys(){
   const keys=[];
   for(let i=0;i<localStorage.length;i++){
     let key=null;try{key=localStorage.key(i);}catch(e){}
     if(key&&isSyncableKey(key))keys.push(key);
   }
   return keys;
 }
 async function applyCloudValue(key,value){
   if(!isSyncableKey(key))return;
   applyLocalData({[key]:value});
 }
 async function readSyncValue(key){
   if(!isSyncableKey(key))return {exists:false,value:null,snapshot:null};
   return localValue(key);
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
 function isLegacyBattleCloudKey(key){
   const value=String(key||'');
   return value===LEGACY_BATTLE_DB_KEY ||
     (value.startsWith('__v291_backup_') && value.endsWith('_'+LEGACY_BATTLE_DB_KEY));
 }
 function deleteIndexedDatabase(name){
   if(!window.indexedDB)return Promise.resolve(false);
   return new Promise((resolve,reject)=>{
     let blockedTimer=null;
     const req=indexedDB.deleteDatabase(name);
     req.onsuccess=()=>{if(blockedTimer)clearTimeout(blockedTimer);resolve(true);};
     req.onerror=()=>{if(blockedTimer)clearTimeout(blockedTimer);reject(req.error||new Error('刪除舊資料庫失敗：'+name));};
     req.onblocked=()=>{
       if(!blockedTimer)blockedTimer=setTimeout(()=>reject(new Error('舊版工具箱分頁仍開啟，資料庫刪除被阻擋：'+name+'。請關閉其他 Toolkit 分頁後重新整理。')),8000);
     };
   });
 }
 async function scrubLegacyBattleFromCloudBackupDb(){
   if(!window.indexedDB||typeof indexedDB.databases!=='function')return {skipped:true,changed:0};
   const databases=await indexedDB.databases();
   if(!databases.some(db=>db&&db.name==='TravianCloudSyncBackupDB'))return {skipped:false,changed:0};
   const db=await new Promise((resolve,reject)=>{
     const req=indexedDB.open('TravianCloudSyncBackupDB');
     req.onsuccess=()=>resolve(req.result);
     req.onerror=()=>reject(req.error||new Error('無法讀取本機雲端同步備份資料庫'));
     req.onblocked=()=>reject(new Error('本機雲端備份資料庫正被其他分頁使用。'));
   });
   if(!db.objectStoreNames.contains('backups')){db.close();return {skipped:false,changed:0};}
   const rows=await new Promise((resolve,reject)=>{
     const tx=db.transaction('backups','readonly'),req=tx.objectStore('backups').getAll();
     req.onsuccess=()=>resolve(req.result||[]);
     req.onerror=()=>reject(req.error||new Error('讀取本機雲端備份失敗'));
   });
   const changed=rows.filter(row=>row&&row.data&&typeof row.data==='object'&&Object.prototype.hasOwnProperty.call(row.data,LEGACY_BATTLE_DB_KEY));
   if(changed.length){
     await new Promise((resolve,reject)=>{
       const tx=db.transaction('backups','readwrite'),store=tx.objectStore('backups');
       changed.forEach(row=>{delete row.data[LEGACY_BATTLE_DB_KEY];store.put(row);});
       tx.oncomplete=resolve;
       tx.onerror=()=>reject(tx.error||new Error('清理雲端同步備份中的舊戰報失敗'));
       tx.onabort=()=>reject(tx.error||new Error('清理雲端同步備份中的舊戰報已中止'));
     });
   }
   const verified=await new Promise((resolve,reject)=>{
     const tx=db.transaction('backups','readonly'),req=tx.objectStore('backups').getAll();
     req.onsuccess=()=>resolve(req.result||[]);
     req.onerror=()=>reject(req.error||new Error('驗證本機雲端備份失敗'));
   });
   const stillPresent=verified.some(row=>row&&row.data&&typeof row.data==='object'&&Object.prototype.hasOwnProperty.call(row.data,LEGACY_BATTLE_DB_KEY));
   db.close();
   if(stillPresent)throw new Error('本機雲端備份清理後仍發現舊戰報欄位。');
   return {skipped:false,changed:changed.length};
 }
 async function retireLegacyOasisBattleLocalData(){
   try{
     if(localStorage.getItem(LEGACY_BATTLE_CLEANUP_MARKER)==='1'&&localStorage.getItem(LEGACY_BATTLE_DB_KEY)===null){
       return {ok:true,removedLocalCache:false,deletedMain:false,deletedSafety:false,prunedBackups:{changed:0,alreadyDone:true}};
     }
   }catch(error){}
   let removedLocalCache=false;
   try{
     removedLocalCache=localStorage.getItem(LEGACY_BATTLE_DB_KEY)!==null;
     localStorage.removeItem(LEGACY_BATTLE_DB_KEY);
   }catch(error){throw new Error('無法移除舊戰報 LocalStorage 快取：'+(error.message||error));}
   // 舊雲端同步基準可能把整份戰報再保存一次；只移除舊戰報及其歷史備份索引。
   try{
     const meta=readMeta();
     Object.keys(meta).forEach(key=>{if(isLegacyBattleCloudKey(key))delete meta[key];});
     writeMeta(meta);
   }catch(error){console.warn('清理舊戰報雲端同步索引失敗',error);}
   const deletedMain=await deleteIndexedDatabase('TravianOasisBattleDB');
   const deletedSafety=await deleteIndexedDatabase('TravianOasisBattleSafetyBackupDB');
   const prunedBackups=await scrubLegacyBattleFromCloudBackupDb();
   try{localStorage.setItem(LEGACY_BATTLE_CLEANUP_MARKER,'1');}catch(error){}
   return {ok:true,removedLocalCache,deletedMain,deletedSafety,prunedBackups};
 }
 async function cleanupLegacyOasisBattleCloudRows(){
   if(IS_MOBILE_READER||!client||!activeUser)return {skipped:true,deleted:0};
   const marker=LEGACY_BATTLE_CLOUD_MARKER_PREFIX+String(activeUser.id);
   try{if(localStorage.getItem(marker)==='1')return {skipped:false,deleted:0,alreadyDone:true};}catch(error){}
   const {data,error}=await client.from(TABLE).select('data_key').eq('user_id',activeUser.id);
   if(error)throw error;
   const keys=[...new Set((data||[]).map(row=>String(row.data_key||'')).filter(isLegacyBattleCloudKey))];
   let deleted=0;
   for(const key of keys){
     const result=await client.from(TABLE).delete().eq('user_id',activeUser.id).eq('data_key',key);
     if(result.error)throw result.error;
     deleted++;
   }
   try{localStorage.setItem(marker,'1');}catch(error){}
   return {skipped:false,deleted};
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
   if(!confirm('這台裝置缺少共同同步基準，無法安全判斷本機與雲端哪一份較新。\n\n接下來會先將這台裝置目前的 Travian 資料完整備份到本機資料庫，再以雲端版本更新同名資料。電腦上的雲端資料不會被覆蓋。\n\n確定繼續？'))return;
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
   if(!IS_MOBILE_READER){
     try{
       const retired=await cleanupLegacyOasisBattleCloudRows();
       if(retired.deleted)status('已移除雲端 '+retired.deleted+' 組舊綠洲戰報資料。');
     }catch(error){
       status('本機舊戰報已退役；雲端舊戰報清理將於下次同步重試：'+(error.message||error),true);
     }
   }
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
   try{if(!IS_MOBILE_READER)await cleanupLegacyOasisBattleCloudRows();}catch(error){status('雲端舊戰報清理未完成：'+(error.message||error),true);return;}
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
       if(!row.data_key || isLegacyBattleCloudKey(row.data_key) || row.data_key.startsWith('__v291_backup_'))continue;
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
     if(!IS_MOBILE_READER)await cleanupLegacyOasisBattleCloudRows();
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
     if(!IS_MOBILE_READER)await cleanupLegacyOasisBattleCloudRows();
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
   
   const downloadedMeta=readMeta();toolkitRows.forEach(row=>{downloadedMeta[row.data_key]={updated_at:row.updated_at,snapshot:stable(row.payload)};});writeMeta(downloadedMeta);
     status('✓ 手動下載完成：'+count+' 組資料已寫入本機。');
   }catch(e){status('下載失敗：'+(e.message||e),true);}
   finally{setBusy(false);setSession({user:activeUser});}
 }
 async function init(){
   try{
     const retired=await retireLegacyOasisBattleLocalData();
     if(retired.removedLocalCache||retired.deletedMain||retired.deletedSafety||retired.prunedBackups.changed){
       status('舊版綠洲戰報資料已退役；座標、兵力帳本與其他 Toolkit 資料均保留。');
     }
   }catch(error){
     status('已開始清理舊綠洲戰報，但部分 IndexedDB 仍被其他分頁占用。請關閉所有舊 Toolkit 分頁，再重新整理。原因：'+(error.message||error),true);
   }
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
