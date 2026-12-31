/* V809 — unreported allies always use CATA Time while retaining saved frequent-roster TS and Hero Boots. */
/* V639 — compact ally private plan cards: only wave type, source, target, concise slowest-unit time and execution times. */
/* V640 — render the slowest unit label and travel duration as separate, readable lines. */
/* V641 — make the participant identity the portal headline; operation and server become supporting context. */
/* V636 — participant reports lock on first submit; commander controls one-time edit approval. */
(function(){
'use strict';
const $=id=>document.getElementById(id),page=$('allianceOpsPage');
if(!page)return;
const client=window.__travianSupabaseClient||null;
let legacyParticipantContentHtml=$('opsParticipantContent')?.innerHTML||'';
let operationId='',busy=false,dashboardSnapshot=null,planningTargets=[],planningAssignments=[],plannedArrivalAt='',legacyPlanningImported=false,planningCalculated=false,commanderUserId='',linkActionBusy=false;
let participantPlanTasks=[],participantPlanOperation={},participantPlanCountdownInterval=null;
let participantReportRecord={};
let cloudPrivateLinkIds=new Set();
let arrivalOffsetBusy=false;
const FREQUENT_ROSTER_DATA_KEY='travian_alliance_frequent_roster_v1';
let frequentRoster=[],selectedFrequentPlayers=new Set(),selectedFrequentVillages=new Set(),rosterDraft=null,rosterSaving=false;
const PRIVATE_LINK_STORE_PREFIX='ttAllianceOpsPrivateLinks:';
const linkStoreKey=()=>commanderUserId?PRIVATE_LINK_STORE_PREFIX+commanderUserId:'';
function readPrivateLinkStore(){
 try{const key=linkStoreKey();if(!key)return {};const value=JSON.parse(localStorage.getItem(key)||'{}');return value&&typeof value==='object'?value:{}}
 catch{return {}}
}
function savePrivateLinkStore(store){
 try{const key=linkStoreKey();if(!key)return false;localStorage.setItem(key,JSON.stringify(store));return true}
 catch{return false}
}
function rememberPrivateLinks(rows,opId=operationId){
 const store=readPrivateLinkStore();
 (rows||[]).forEach(p=>{
  const id=p.participant_id||p.id,token=String(p.token||'').trim();
  if(id&&/^[0-9a-f]{64}$/i.test(token))store[id]={operation_id:opId,display_name:p.display_name||'',token,url:p.url||makeUrl(token),saved_at:new Date().toISOString()};
 });
 return savePrivateLinkStore(store);
}
function savedPrivateToken(participantId,opId=operationId){
 const entry=readPrivateLinkStore()[participantId];
 if(!entry||entry.operation_id!==opId||!/^[0-9a-f]{64}$/i.test(String(entry.token||'')))return '';
 return entry.token;
}
function forgetPrivateLink(participantId){
 const store=readPrivateLinkStore();delete store[participantId];savePrivateLinkStore(store);
}
function forgetPrivateLinksForOperation(opId){
 const store=readPrivateLinkStore();
 Object.keys(store).forEach(id=>{if(store[id]?.operation_id===opId)delete store[id]});
 savePrivateLinkStore(store);
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function operationServerLabel(op={}){
 const label=String(op.server_label||'').trim();
 if(!label)return op.world_speed?'x'+op.world_speed:'伺服器未指定';
 const hasMultiplier=/[x×][ ]*[0-9]+([.][0-9]+)?[ ]*$/i.test(label);
 return hasMultiplier?label:label+' · x'+(op.world_speed||'?');
}
const num=v=>Math.max(0,Math.floor(Number(v)||0));
const coordOf=v=>{const m=String(v||'').trim().match(/^(-?\d+)\s*[|,/]\s*(-?\d+)$/);return m?{x:+m[1],y:+m[2]}:null};
const token=()=>{const m=location.hash.match(/^#alliance\/([0-9a-f]{64})$/i);return m?m[1]:''};
const playerToken=()=>{const m=location.hash.match(/^#player\/([0-9a-f]{64})$/i);return m?m[1]:''};
const makeUrl=t=>location.origin+location.pathname+location.search+'#alliance/'+t;
const makePlayerUrl=t=>location.origin+location.pathname+location.search+'#player/'+t;
const obj=d=>Array.isArray(d)?d[0]||{}:d||{};
function status(s,error=false){const n=$('opsStatus');if(!n)return;n.textContent=s||'';n.classList.toggle('is-error',!!error);n.classList.toggle('is-success',!!s&&!error)}
function mode(m){$('opsGate').hidden=m!=='gate';$('opsCommanderPanel').hidden=m!=='commander';$('opsParticipantPanel').hidden=m!=='participant';const login=$('opsOpenCloudLogin');if(login)login.hidden=m!=='gate'||!!(token()||playerToken())}
function activate(){document.querySelector('.tool-tab[data-page="allianceOpsPage"]')?.click()}
async function rpc(name,args={}){if(!client)throw Error(token()?'Cloud service is unavailable. Please refresh this page.':'雲端服務尚未載入。');const {data,error}=await client.rpc(name,args);if(error)throw Error(error.message||'Database error');return data}
async function user(){
 if(!client?.auth)return null;
 if(typeof client.auth.getSession==='function'){
  const {data,error}=await client.auth.getSession();
  if(error){if(/auth session missing/i.test(String(error.message||error)))return null;throw Error(error.message||'Unable to read login session')}
  return data?.session?.user||null;
 }
 if(typeof client.auth.getUser==='function'){
  const {data,error}=await client.auth.getUser();
  if(error){if(/auth session missing/i.test(String(error.message||error)))return null;throw Error(error.message||'Unable to read login session')}
  return data?.user||null;
 }
 return null;
}
async function loadFrequentRoster({silent=false}={}){
 if(!client?.from||!commanderUserId)return false;
 try{
  const {data,error}=await client.from('toolkit_sync_data').select('payload,updated_at').eq('user_id',commanderUserId).eq('data_key',FREQUENT_ROSTER_DATA_KEY).maybeSingle();
  if(error)throw error;
  const rows=Array.isArray(data?.payload?.players)?data.payload.players:[];
  frequentRoster=rows.slice(0,100).map((p,i)=>{
   const id=String(p?.id||('legacy-player-'+i)),name=String(p?.name||'').trim().slice(0,80);
   const villages=(Array.isArray(p?.villages)?p.villages:[]).slice(0,20).map((v,j)=>{
    const coord=String(v?.coord||'').trim(),parsed=coordOf(coord);
    return {id:String(v?.id||('legacy-village-'+i+'-'+j)),name:String(v?.name||('村莊 '+(j+1))).trim().slice(0,80),coord:parsed?parsed.x+'|'+parsed.y:'',arenaLevel:Math.min(20,num(v?.arenaLevel)),artifactBoots:['none','large','small_unique'].includes(v?.artifactBoots)?v.artifactBoots:'none',tribe:TRIBE_UNITS[v?.tribe]?v.tribe:'germanic'};
   }).filter(v=>v.coord);
   return {id,name,villages};
  }).filter(p=>p.name);
  const activeIds=new Set(frequentRoster.map(p=>p.id));
  selectedFrequentPlayers=new Set([...selectedFrequentPlayers].filter(id=>activeIds.has(id)));
  const villageKeys=new Set(frequentRoster.flatMap(p=>p.villages.map(v=>p.id+'::'+v.id)));
  selectedFrequentVillages=new Set([...selectedFrequentVillages].filter(key=>villageKeys.has(key)));
  renderFrequentRoster();return true;
 }catch(error){if(!silent)status('讀取常用發兵名單失敗：'+(error.message||error),true);return false}
}
async function saveFrequentRoster(){
 if(rosterSaving)return false;
 if(!client?.from||!commanderUserId)throw Error('請先登入雲端同步，再保存常用發兵名單。');
 rosterSaving=true;
 try{
  const payload={schemaVersion:1,players:frequentRoster};
  const {data,error}=await client.from('toolkit_sync_data').upsert({user_id:commanderUserId,data_key:FREQUENT_ROSTER_DATA_KEY,payload,updated_at:new Date().toISOString()},{onConflict:'user_id,data_key'}).select('payload').single();
  if(error)throw error;
  if(data?.payload&&Array.isArray(data.payload.players))frequentRoster=data.payload.players;
  renderFrequentRoster();return true;
 }finally{rosterSaving=false}
}
const rosterKey=(playerId,villageId)=>String(playerId)+'::'+String(villageId);
function selectedFrequentRoster(){return frequentRoster.filter(p=>selectedFrequentPlayers.has(p.id)).map(p=>({...p,villages:p.villages.filter(v=>selectedFrequentVillages.has(rosterKey(p.id,v.id)))}))}
function setFrequentRosterExpanded(expanded){
 const disclosure=$('opsFrequentRosterDisclosure');
 if(disclosure)disclosure.open=!!expanded;
}
function updateFrequentRosterSummary(){
 const selected=selectedFrequentRoster(),villageCount=selected.reduce((n,p)=>n+p.villages.length,0);
 const summary=$('opsFrequentRosterSummary');if(summary)summary.textContent='已選 '+selected.length+' 位玩家 · '+villageCount+' 個出兵村';
 const apply=$('opsFrequentRosterApply');if(apply)apply.disabled=!selected.length||busy;
}
function renderFrequentRoster(){
 const host=$('opsFrequentRosterList');if(!host)return;
 const search=String($('opsFrequentRosterSearch')?.value||'').trim().toLocaleLowerCase();
 const visible=frequentRoster.filter(p=>!search||p.name.toLocaleLowerCase().includes(search)||p.villages.some(v=>(v.name+' '+v.coord).toLocaleLowerCase().includes(search)));
 host.innerHTML=visible.length?visible.map(p=>{
  const villages=p.villages.length?p.villages.map(v=>{
   const checked=selectedFrequentVillages.has(rosterKey(p.id,v.id));
   return '<label class="ops-roster-village"><input type="checkbox" data-roster-village="'+esc(v.id)+'" data-roster-player="'+esc(p.id)+'" '+(checked?'checked':'')+'/><span><b>'+esc(v.name)+'</b><small>'+esc(v.coord)+' · 競技場 Lv.'+num(v.arenaLevel)+' · '+esc(artifactBootsLabel(v.artifactBoots))+' · '+esc(TRIBE_UNITS[v.tribe]?.label||'日耳曼')+'</small></span></label>';
  }).join(''):'<div class="ops-roster-empty-villages">尚未保存村莊資料，仍可先邀請玩家。</div>';
  return '<article class="ops-roster-player" data-roster-player-card="'+esc(p.id)+'"><div class="ops-roster-player-head"><label class="ops-roster-player-choice"><input type="checkbox" data-roster-player-choice="'+esc(p.id)+'" '+(selectedFrequentPlayers.has(p.id)?'checked':'')+'/><span><b>'+esc(p.name)+'</b><small>'+p.villages.length+' 個常用村莊</small></span></label><div class="ops-roster-player-actions"><button type="button" class="secondary" data-roster-portal="'+esc(p.id)+'">建立／複製固定網址</button><button type="button" class="secondary" data-roster-edit="'+esc(p.id)+'">編輯</button><button type="button" class="secondary" data-roster-delete="'+esc(p.id)+'">刪除</button></div></div>'+
   (p.villages.length?'<div class="ops-roster-villages">'+villages+'</div>':villages)+'</article>';
 }).join(''):'<div class="ops-roster-empty">'+(frequentRoster.length?'沒有符合搜尋條件的玩家。':'尚未建立常用玩家，按「新增玩家」開始保存。')+'</div>';
 updateFrequentRosterSummary();
}
function rosterVillageEditorHtml(v,index){
 const boots=[['none','無神器靴'],['large','大型神器靴 ×1.5'],['small_unique','小型神器靴 ×2']],tribes=[['germanic','日耳曼'],['gaul','高盧'],['roman','羅馬']];
 return '<div class="ops-roster-village-edit" data-roster-village-row="'+index+'" data-village-id="'+esc(v.id||'')+'"><div class="ops-roster-village-edit-head"><b>村莊 '+(index+1)+'</b><button type="button" class="secondary" data-roster-remove-village="'+index+'">移除</button></div><label>村莊名稱<input data-roster-village-field="name" maxlength="80" value="'+esc(v.name||'')+'" placeholder="例如：主村"/></label><label>座標<input data-roster-village-field="coord" value="'+esc(v.coord||'')+'" placeholder="-20|35"/></label><label>競技場等級<input data-roster-village-field="arenaLevel" type="number" min="0" max="20" value="'+esc(v.arenaLevel??0)+'"/></label><label>神器靴<select data-roster-village-field="artifactBoots">'+boots.map(x=>'<option value="'+x[0]+'" '+(v.artifactBoots===x[0]?'selected':'')+'>'+x[1]+'</option>').join('')+'</select></label><label>種族<select data-roster-village-field="tribe">'+tribes.map(x=>'<option value="'+x[0]+'" '+((v.tribe||'germanic')===x[0]?'selected':'')+'>'+x[1]+'</option>').join('')+'</select></label></div>';
}
function renderFrequentRosterEditor(){
 const host=$('opsFrequentRosterEditor');if(!host||!rosterDraft)return;
 host.hidden=false;
 host.innerHTML='<div class="ops-roster-editor-head"><b>'+(rosterDraft.id?'編輯常用玩家':'新增常用玩家')+'</b><button type="button" class="secondary" id="opsRosterEditorClose">關閉</button></div><label>玩家名稱<input id="opsRosterPlayerName" maxlength="80" value="'+esc(rosterDraft.name||'')+'" placeholder="輸入 Travian 玩家名稱"/></label><div class="ops-roster-editor-villages-head"><b>常用出兵村莊</b><button type="button" class="secondary" id="opsRosterAddVillage">＋ 新增村莊</button></div><div id="opsRosterVillageEdits">'+(rosterDraft.villages||[]).map(rosterVillageEditorHtml).join('')+'</div><div class="ops-roster-editor-actions"><button type="button" class="secondary" id="opsRosterCancel">取消</button><button type="button" id="opsRosterSave">保存玩家</button></div><div class="ops-roster-editor-hint">村莊資料會預填至盟友私人回報頁；兵力仍由盟友當次確認。</div>';
}
function captureFrequentRosterEditor(){
 if(!rosterDraft)return;
 rosterDraft.name=String($('opsRosterPlayerName')?.value||rosterDraft.name||'');
 rosterDraft.villages=[...document.querySelectorAll('#opsRosterVillageEdits [data-roster-village-row]')].map(row=>{
  const get=k=>row.querySelector('[data-roster-village-field="'+k+'"]')?.value;
  return {id:row.dataset.villageId||'',name:String(get('name')||''),coord:String(get('coord')||''),arenaLevel:Number(get('arenaLevel')||0),artifactBoots:String(get('artifactBoots')||'none'),tribe:String(get('tribe')||'germanic')};
 });
}
function openFrequentRosterEditor(playerId=''){
 setFrequentRosterExpanded(true);
 const current=frequentRoster.find(p=>p.id===playerId);
 rosterDraft=current?JSON.parse(JSON.stringify(current)):{id:'',name:'',villages:[{id:'',name:'主村',coord:'',arenaLevel:0,artifactBoots:'none',tribe:'germanic'}]};
 renderFrequentRosterEditor();
}
function closeFrequentRosterEditor(){rosterDraft=null;const host=$('opsFrequentRosterEditor');if(host){host.hidden=true;host.innerHTML=''}}
async function saveFrequentRosterEditor(){
 if(!rosterDraft||rosterSaving)return;
 const name=String($('opsRosterPlayerName')?.value||'').trim();
 if(!name||name.length>80){status('請輸入 1–80 個字元的玩家名稱。',true);return}
 const rows=[...document.querySelectorAll('#opsRosterVillageEdits [data-roster-village-row]')];
 if(rows.length>20){status('每位玩家最多保存 20 個村莊。',true);return}
 const villages=[];
 for(let i=0;i<rows.length;i++){
  const row=rows[i],get=k=>row.querySelector('[data-roster-village-field="'+k+'"]')?.value;
  const villageName=String(get('name')||'').trim(),coord=String(get('coord')||'').trim(),arena=Number(String(get('arenaLevel')??'0')),boots=String(get('artifactBoots')||'none'),tribe=String(get('tribe')||'germanic');
  if(!villageName&&!coord)continue;
  const parsed=coordOf(coord);
  if(!villageName||!parsed){status('第 '+(i+1)+' 個村莊請填寫名稱及有效座標（例如 -20|35）。',true);return}
  if(!Number.isInteger(arena)||arena<0||arena>20){status('第 '+(i+1)+' 個村莊的競技場等級必須介於 0–20。',true);return}
  if(!['none','large','small_unique'].includes(boots)||!TRIBE_UNITS[tribe]){status('第 '+(i+1)+' 個村莊資料格式不正確。',true);return}
  villages.push({id:row.dataset.villageId||makeRosterId(),name:villageName.slice(0,80),coord:parsed.x+'|'+parsed.y,arenaLevel:arena,artifactBoots:boots,tribe});
 }
 const duplicate=frequentRoster.find(p=>p.id!==rosterDraft.id&&p.name.toLocaleLowerCase()===name.toLocaleLowerCase());
 if(duplicate){status('常用名單已經有同名玩家，請編輯原有資料。',true);return}
 const previous=frequentRoster,player={id:rosterDraft.id||makeRosterId(),name,villages};
 frequentRoster=rosterDraft.id?frequentRoster.map(p=>p.id===rosterDraft.id?player:p):[...frequentRoster,player];
 try{await saveFrequentRoster();closeFrequentRosterEditor();renderFrequentRoster();status('已保存「'+name+'」的常用玩家與 '+villages.length+' 個村莊。')}
 catch(error){frequentRoster=previous;renderFrequentRoster();status('保存常用名單失敗：'+(error.message||error),true)}
}
async function createOrCopyFixedPlayerPortal(playerId,button){
 const player=frequentRoster.find(p=>p.id===playerId);if(!player)return;
 if(button)button.disabled=true;
 try{
  const result=obj(await rpc('owner_get_or_create_travian_player_portal',{p_roster_player_id:player.id,p_display_name:player.name}));
  const tokenValue=String(result.token||'');
  if(!/^[0-9a-f]{64}$/i.test(tokenValue))throw Error('固定個人網址建立失敗，請重試。');
  await copy(makePlayerUrl(tokenValue));
  status('已複製「'+player.name+'」的固定個人任務網址；之後每場作戰都沿用同一條網址。');
 }catch(error){status('固定個人網址建立失敗：'+(error.message||error),true)}
 finally{if(button)button.disabled=false}
}
function makeRosterId(){return window.crypto?.randomUUID?window.crypto.randomUUID():'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,10)}
async function applySelectedFrequentRoster(){
 const selected=selectedFrequentRoster();
 if(!selected.length){status('請先勾選要參加作戰的玩家。',true);return}
 await addParticipants({fromRoster:true});
}

async function copy(v){try{await navigator.clipboard.writeText(v);status('已複製專屬網址。')}catch{const t=document.createElement('textarea');t.value=v;document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();status(ok?'已複製專屬網址。':'複製失敗，請手動選取網址。',!ok)}}
function rememberCreatedParticipantLinks(rows,persist=true){
 const valid=(rows||[]).filter(p=>p&&(p.participant_id||p.id)&&(
  /^[0-9a-f]{64}$/i.test(String(p.player_token||''))||/^[0-9a-f]{64}$/i.test(String(p.token||''))
 ));
 const legacy=valid.filter(p=>!p.player_token&&p.token);
 return !persist||!legacy.length||rememberPrivateLinks(legacy,operationId);
}
async function restorePrivateLinks(participants){
 const restoreOperationId=operationId;
 const all=(participants||[]).filter(p=>!p.revoked);
 const live=all.filter(p=>!p.owner_player_portal_id);
 const legacyIds=new Set(live.map(p=>String(p.participant_id)));
 try{
  const rows=await rpc('get_travian_operation_private_links',{p_operation_id:restoreOperationId});
  if(restoreOperationId!==operationId)return;
  const valid=(Array.isArray(rows)?rows:[]).filter(p=>p&&p.participant_id&&legacyIds.has(String(p.participant_id))&&/^[0-9a-f]{64}$/i.test(String(p.token||'')));
  rememberPrivateLinks(valid,restoreOperationId);
  cloudPrivateLinkIds=new Set(valid.map(p=>String(p.participant_id)));
  const cloudIds=new Set(valid.map(p=>p.participant_id));
  // Older devices may still hold valid tokens locally. Verify and migrate them
  // to encrypted cloud storage so owners do not need to copy their own links.
  const legacy=live.filter(p=>!cloudIds.has(p.participant_id)).map(p=>({...p,token:savedPrivateToken(p.participant_id,restoreOperationId)})).filter(p=>p.token);
  const migrated=await Promise.all(legacy.map(async p=>{
   try{
    await rpc('register_travian_operation_private_link',{p_participant_id:p.participant_id,p_token:p.token});
    return String(p.participant_id);
   }catch{return ''}
  }));
  if(restoreOperationId!==operationId)return;
  migrated.filter(Boolean).forEach(id=>cloudPrivateLinkIds.add(id));
  // The invite-link panel belongs to the current create action. Restored legacy links are shown in the participant table below.
  refreshParticipantAccessCells(all);
  if(migrated.filter(Boolean).length<legacy.length)status('部分私人網址仍只保存在這台裝置；可按「同步至雲端」重試。',true);
 }catch(e){
  if(restoreOperationId!==operationId)return;
  cloudPrivateLinkIds=new Set();
  const local=live.map(p=>({...p,token:savedPrivateToken(p.participant_id,restoreOperationId)})).filter(p=>p.token);
  refreshParticipantAccessCells(all);
  if(live.length&&!local.length)status('無法從雲端載入私人網址：'+(e.message||'請重新整理後再試。'),true);
 }
}
function savedPrivateUrl(participantId,opId=operationId){
 const entry=readPrivateLinkStore()[participantId];
 if(!entry||entry.operation_id!==opId||!/^[0-9a-f]{64}$/i.test(String(entry.token||'')))return '';
 return String(entry.url||makeUrl(entry.token));
}
function participantArrivalOffsetControlHtml(p){
 const plan=dashboardSnapshot?.planning_payload;
 const tasks=Array.isArray(p?.plan_payload?.tasks)?p.plan_payload.tasks:[];
 if(p?.revoked||plan?.source!=='attackTimerExport'||!tasks.length||dashboardSnapshot?.operation?.status==='closed')return '';
 const id=esc(p.participant_id),offset=participantArrivalOffsetSeconds(p),label=(offset>=0?'+':'')+offset+' 秒';
 return '<div class="ops-arrival-tune" data-arrival-offset-player="'+id+'">'+
  '<div class="ops-arrival-tune-head"><span>個人計畫抵達微調</span><b data-arrival-offset-value>'+label+'</b></div>'+
  '<div class="ops-arrival-tune-actions">'+
   '<button type="button" class="secondary" data-arrival-offset-step="-1" data-participant-id="'+id+'" '+(offset<=-30?'disabled':'')+'>−1 秒</button>'+
   '<button type="button" class="secondary" data-arrival-offset-step="1" data-participant-id="'+id+'" '+(offset>=30?'disabled':'')+'>＋1 秒</button>'+
   '<button type="button" class="secondary" data-arrival-offset-reset data-participant-id="'+id+'" '+(offset===0?'disabled':'')+'>重設</button>'+
  '</div></div>';
}
function participantAccessHtml(p){
 if(p.revoked)return '—';
 const id=esc(p.participant_id);
 if(p.owner_player_portal_id){
  const portalId=esc(p.owner_player_portal_id);
  return '<div class="ops-participant-access"><button class="secondary" type="button" data-copy-player-portal-id="'+portalId+'" title="複製固定個人網址" aria-label="複製固定個人網址">複製網址</button><button class="secondary" type="button" data-revoke-player-portal="'+portalId+'" title="停用固定入口" aria-label="停用固定入口">停用入口</button><button class="secondary" type="button" data-revoke="'+id+'" title="撤銷此場作戰" aria-label="撤銷此場作戰">撤銷作戰</button>'+participantArrivalOffsetControlHtml(p)+'</div>';
 }
 const url=savedPrivateUrl(p.participant_id),cloudSaved=cloudPrivateLinkIds.has(String(p.participant_id));
 const linkControl=url
  ?'<button class="secondary" type="button" data-view-participant-link="'+id+'" title="查看原始網址" aria-label="查看原始網址">查看網址</button><div class="ops-participant-link-detail" data-private-link-detail hidden><code>'+esc(url)+'</code><button class="secondary" type="button" data-copy-original-link="'+id+'">複製網址</button></div><small>'+(cloudSaved?'原始網址已加密同步至雲端':'原始網址目前只保存在這台裝置')+'</small>'+(cloudSaved?'':'<button class="secondary" type="button" data-sync-private-link="'+id+'" title="同步至雲端" aria-label="同步至雲端">同步雲端</button>')
  :'<button class="secondary" type="button" data-register-original-link="'+id+'" data-participant-name="'+esc(p.display_name)+'" title="登錄原始網址" aria-label="登錄原始網址">登錄網址</button><small>舊版單場私人網址；新邀請請改用固定個人入口。</small>';
 return '<div class="ops-participant-access">'+linkControl+'<button class="secondary" type="button" data-revoke="'+id+'">撤銷網址</button>'+participantArrivalOffsetControlHtml(p)+'</div>';
}
function refreshParticipantAccessCells(participants){
 const table=$('opsParticipantsTable');
 if(!table)return;
 const byId=new Map((participants||[]).map(p=>[String(p.participant_id||''),p]));
 table.querySelectorAll('[data-private-link-cell]').forEach(cell=>{
  const participant=byId.get(String(cell.dataset.participantId||''));
  if(!participant)return;
  cell.innerHTML=participantReportEditReviewHtml(participant)+participantAccessHtml(participant);
 });
}
function toggleOriginalLink(id,button){
 const detail=button.closest('.ops-participant-access')?.querySelector('[data-private-link-detail]');
 if(!detail)return;
 detail.hidden=!detail.hidden;
 button.textContent=detail.hidden?'查看原始網址':'收起網址';
}
async function copyOriginalParticipantLink(id){
 const url=savedPrivateUrl(id);
 if(!url){status('這台裝置尚未保存該參與者的原始網址。',true);return}
 await copy(url);
}
async function copyFixedPlayerPortalLink(id,button){
 if(linkActionBusy)return;
 linkActionBusy=true;if(button)button.disabled=true;
 try{
  const result=obj(await rpc('owner_get_travian_player_portal_link',{p_player_portal_id:id}));
  const value=String(result.token||'');
  if(!/^[0-9a-f]{64}$/i.test(value))throw Error('固定個人網址無效。');
  await copy(makePlayerUrl(value));
  status('已複製「'+(result.display_name||'玩家')+'」的固定個人任務網址。');
 }catch(error){status('無法取得固定個人網址：'+(error.message||error)+'。如入口已停用，請從常用玩家名單重新建立／複製。',true)}
 finally{linkActionBusy=false;if(button)button.disabled=false}
}
async function revokeFixedPlayerPortal(id,button){
 if(!confirm('確定停用這位玩家的固定個人入口？\n\n停用後，這條固定網址會立即失效；原有作戰回報資料仍會保留。'))return;
 if(button)button.disabled=true;
 try{await rpc('owner_revoke_travian_player_portal',{p_player_portal_id:id});status('已停用固定個人入口；原有作戰資料與歷史紀錄仍保留。')}
 catch(error){status('停用固定入口失敗：'+(error.message||error),true)}
 finally{if(button)button.disabled=false}
}
async function adjustParticipantArrivalOffset(participantId,delta,button,reset=false){
 if(arrivalOffsetBusy)return;
 const snapshot=dashboardSnapshot,plan=snapshot?.planning_payload,operation=snapshot?.operation;
 if(!snapshot||!operationId||operation?.status==='closed'||plan?.source!=='attackTimerExport'){
  status('目前沒有可調整的已發布個人計畫。',true);return;
 }
 const participant=(snapshot.participants||[]).find(row=>String(row.participant_id)===String(participantId));
 if(!participant||participant.revoked||!Array.isArray(participant.plan_payload?.tasks)||!participant.plan_payload.tasks.length){
  status('找不到這位玩家已發布的個人計畫。',true);return;
 }
 const current=participantArrivalOffsetSeconds(participant);
 const next=reset?0:Math.max(-30,Math.min(30,current+Math.trunc(Number(delta)||0)));
 if(next===current){status(next===30?'已達 +30 秒上限。':next===-30?'已達 −30 秒下限。':'目前已是 0 秒，無需重設。');return}
 const updatedParticipant={...participant,plan_payload:{...(participant.plan_payload||{}),arrivalOffsetSeconds:next}};
 const generated=buildExportedParticipantPlans(plan,[updatedParticipant],operation)[0];
 if(!generated||!(generated.plan_payload.tasks||[]).length||generated.plan_payload.tasks.some(task=>!task.estimated||!task.sendAtIso||!task.arrivalAtIso)){
  status('無法重新計算這位玩家的個人時間；原計畫未變更。',true);return;
 }
 const tuner=button?.closest('.ops-arrival-tune');
 arrivalOffsetBusy=true;
 if(tuner)tuner.querySelectorAll('button').forEach(control=>control.disabled=true);
 try{
  await rpc('save_travian_operation_planning',{
   p_operation_id:operationId,
   p_planning_payload:plan,
   p_participant_plans:[generated]
  });
  dashboardSnapshot={...snapshot,participants:(snapshot.participants||[]).map(row=>
   String(row.participant_id)===String(participantId)?{...row,plan_payload:generated.plan_payload,plan_updated_at:new Date().toISOString()}:row
  )};
  const label=(next>0?'+':'')+next+' 秒';
  const verb=next>current?'順延':'提前';
  status('已將「'+participant.display_name+'」的個人計畫調整為 '+label+'；抵達與發兵時間已同步'+verb+' '+Math.abs(next-current)+' 秒，其他盟友不受影響。');
 }catch(error){
  status('個人抵達時間調整失敗：'+(error.message||error),true);
 }finally{
  arrivalOffsetBusy=false;
  refreshParticipantAccessCells(dashboardSnapshot?.participants||snapshot.participants||[]);
 }
}
async function syncParticipantPrivateLinkToCloud(id,button){
 if(linkActionBusy)return;
 const syncOperationId=operationId;
 const savedToken=savedPrivateToken(id,syncOperationId);
 if(!savedToken){status('這台裝置沒有可同步的原始私人網址。',true);return}
 linkActionBusy=true;if(button)button.disabled=true;
 try{
  await rpc('register_travian_operation_private_link',{p_participant_id:id,p_token:savedToken});
  if(syncOperationId!==operationId)return;
  cloudPrivateLinkIds.add(String(id));
  refreshParticipantAccessCells(dashboardSnapshot?.participants||[]);
  status('私人網址已驗證並加密同步至雲端。');
 }catch(e){status(e.message||'私人網址同步失敗，請稍後再試。',true)}
 finally{linkActionBusy=false;if(button)button.disabled=false}
}
async function registerOriginalParticipantLink(id,name,button){
 if(linkActionBusy)return;
 const label=String(name||'這位參與者');
 const input=window.prompt('請貼上當初傳給「'+label+'」的完整私人網址。\n\n系統會驗證這是否為該參與者原本的網址；不會產生新網址，也不會讓舊網址失效。');
 if(!input)return;
 const url=String(input).trim();
 let parsed;
 try{parsed=new URL(url)}catch{status('網址格式不正確，請貼上完整的私人網址。',true);return}
 const match=parsed.hash.match(/^#alliance\/([0-9a-f]{64})$/i);
 if(!match){status('這不是有效的聯盟作戰私人網址。',true);return}
 linkActionBusy=true;if(button)button.disabled=true;
 try{
  await rpc('verify_travian_operation_participant_token',{p_participant_id:id,p_token:match[1].toLowerCase()});
  await rpc('register_travian_operation_private_link',{p_participant_id:id,p_token:match[1].toLowerCase()});
  const stored=rememberPrivateLinks([{participant_id:id,display_name:label,token:match[1].toLowerCase(),url}],operationId);
  await dashboard(operationId,{preservePlanning:true});
  if(stored)status('已驗證並保存「'+label+'」當初的原始私人網址；網址本身沒有變更。');
  else status('網址驗證成功，但瀏覽器不允許保存。請複製並另行保存原始網址。',true);
 }catch(e){status(e.message||'網址驗證失敗。請確認貼上的網址確實屬於這位參與者。',true)}
 finally{linkActionBusy=false;if(button)button.disabled=false}
}
const TRIBE_UNITS={
germanic:{label:'日耳曼',units:[{key:'club1',label:'棍棒兵'},{key:'axeman',label:'斧頭兵'},{key:'knight1',label:'條頓騎士'}]},
gaul:{label:'高盧',units:[{key:'swordsman',label:'劍士'},{key:'theutates',label:'雷法師'},{key:'haeduan',label:'海頓聖騎'}]},
roman:{label:'羅馬',units:[{key:'imperian',label:'帝國兵'},{key:'imperatoris',label:'帝國騎士'},{key:'caesaris',label:'將軍騎士'}]}
};
function normaliseVillage(v={}){
const tribe=TRIBE_UNITS[v.tribe]?v.tribe:'germanic';
const attackTroops={...(v.attackTroops||{})};
if(!Object.keys(attackTroops).length){
if(v.clubmen!=null)attackTroops.club1=num(v.clubmen);
if(v.teutonic!=null)attackTroops.knight1=num(v.teutonic);
}
const validBoots=['none','large','small_unique','unspecified'];
const artifactBoots=validBoots.includes(v.artifactBoots)?v.artifactBoots:(v.hasArtifactBoots===true?'unspecified':'none');
return {...v,tribe,attackTroops,artifactBoots,hasArtifactBoots:artifactBoots!=='none'};
}
function artifactBootsLabel(value){
return ({none:'無神器靴',large:'大型神器靴 ×1.5',small_unique:'小型神器靴 ×2',unspecified:'舊回報待確認'})[value]||'舊回報待確認';
}
function mergeProfileAndArmyVillages(profileRows,armyRows){
 const profile=Array.isArray(profileRows)?profileRows:[];
 const army=Array.isArray(armyRows)?armyRows:[];
 const source=profile.length?profile:army;
 return source.map((v,i)=>({...v,...(army.find(a=>a?.coord&&a.coord===v.coord)||army[i]||{})}));
}
function renderParticipantHeaderSettings(rows){
 const host=$('opsParticipantProfileSummary');
 if(!host)return;
 const source=(Array.isArray(rows)?rows:[]).filter(v=>v&&(
  String(v.coord||'').trim()||
  v.arenaLevel!==undefined&&v.arenaLevel!==null&&v.arenaLevel!==''||
  v.artifactBoots!==undefined&&v.artifactBoots!==null||
  v.hasArtifactBoots===true
 ));
 const villages=source.map(normaliseVillage);
 const villageMarkup=villages.length?villages.map((v,i)=>{
  const coord=String(v.coord||'').trim();
  const arena=v.arenaLevel===undefined||v.arenaLevel===null||v.arenaLevel===''?'TS not set':'TS Lv.'+Math.min(20,num(v.arenaLevel));
  const boots=({none:'No Boots',large:'Large Boots ×1.5',small_unique:'Small Boots ×2',unspecified:'Boots not set'})[v.artifactBoots]||'Boots not set';
  return '<span class="ops-participant-profile-village"><b>SEND FROM</b><strong>'+esc(coord||'Coordinates not set')+'</strong><span class="ops-profile-setting">'+esc(arena)+'</span><span class="ops-profile-setting">'+esc(boots)+'</span></span>';
 }).join(''):'<span class="ops-participant-profile-village"><b>SEND FROM</b><strong>Not set</strong><span class="ops-profile-setting">TS not set</span><span class="ops-profile-setting">Boots not set</span></span>';
 host.innerHTML=villageMarkup+'<span class="ops-participant-profile-timer"><b>TIMER</b><strong>CataTime</strong></span>';
 host.hidden=false;
}
const EN_UNIT_LABELS={club1:'Club Swingers',axeman:'Axemen',knight1:'Teutonic Knights',swordsman:'Swordsmen',theutates:'Theutates Thunder',haeduan:'Haeduans',imperian:'Imperians',imperatoris:'Equites Imperatoris',caesaris:'Equites Caesaris',rams:'Rams',catapults:'Catapults'};
function attackFields(tribe,values={}){
return (TRIBE_UNITS[tribe]||TRIBE_UNITS.germanic).units.map(u=>'<label>'+esc(EN_UNIT_LABELS[u.key]||u.label)+'<input data-attack-unit="'+u.key+'" type="number" min="0" inputmode="numeric" value="'+esc(values[u.key]??0)+'"/></label>').join('');
}
function villageCard(v={}){
v=normaliseVillage(v);
const select=(key,items,value)=>'<select data-village="'+key+'">'+items.map(a=>'<option value="'+a[0]+'" '+(String(value??a[0])===String(a[0])?'selected':'')+'>'+a[1]+'</option>').join('')+'</select>';
return '<section class="ops-village-card" data-village-card data-village-name="'+esc(v.villageName||'')+'" data-current-tribe="'+esc(v.tribe)+'" data-tribe-troops="{}">'+
(v.villageName?'<div class="ops-village-prefill-name">'+esc(v.villageName)+'</div>':'')+
'<div class="ops-village-grid">'+
'<label>Attack Village Coordinates (x|y)<input data-village="coord" value="'+esc(v.coord||'')+'" placeholder="-20|35"/></label>'+
'<label>Tournament Square Level<input data-village="arena" type="number" min="0" max="20" inputmode="numeric" value="'+esc(v.arenaLevel??0)+'"/></label>'+
'<label>Hero Boots'+select('artifactBoots',[['unspecified','Please select'],['none','No Boots'],['large','Large Boots ×1.5'],['small_unique','Small Boots ×2']],v.artifactBoots)+'</label>'+
'<label>Tribe'+select('tribe',[['germanic','Teutons'],['gaul','Gauls'],['roman','Romans']],v.tribe)+'</label>'+
'</div><div class="ops-subsection-title">Attack Troop Counts</div><div class="ops-army-grid" data-attack-grid>'+attackFields(v.tribe,v.attackTroops)+'</div>'+
'<div class="ops-subsection-title">Siege Engine Counts</div><div class="ops-siege-grid">'+
'<label>Rams<input data-village="rams" type="number" min="0" inputmode="numeric" value="'+esc(v.rams||0)+'"/></label>'+
'<label>Catapults<input data-village="catapults" type="number" min="0" inputmode="numeric" value="'+esc(v.catapults||0)+'"/></label>'+
'</div></section>';
}
function cardValues(card){
const g=k=>card.querySelector('[data-village="'+k+'"]');
const c=coordOf(g('coord')?.value),tribe=TRIBE_UNITS[g('tribe')?.value]?g('tribe').value:'germanic';
const attackTroops={};
TRIBE_UNITS[tribe].units.forEach(u=>{attackTroops[u.key]=num(card.querySelector('[data-attack-unit="'+u.key+'"]')?.value)});
return {villageName:String(card.dataset.villageName||''),coord:String(g('coord')?.value||'').trim(),x:c?.x??null,y:c?.y??null,
arenaLevel:Math.min(20,num(g('arena')?.value)),artifactBoots:g('artifactBoots')?.value||'unspecified',
hasArtifactBoots:g('artifactBoots')?.value!=='none'&&g('artifactBoots')?.value!=='unspecified',
tribe,attackTroops,rams:num(g('rams')?.value),catapults:num(g('catapults')?.value)};
}
function readVillagesFromHost(host){
if(!host)return [];
return [...host.querySelectorAll('[data-village-card]')].map(cardValues)
.filter(v=>v.coord||v.arenaLevel||v.hasArtifactBoots||Object.values(v.attackTroops).some(Boolean)||v.rams||v.catapults);
}
function readVillages(){
return readVillagesFromHost($('opsVillageCards'));
}
function showVillages(rows){
const host=$('opsVillageCards');
const items=Array.isArray(rows)&&rows.length?rows:[{}];
host.innerHTML=items.map(villageCard).join('');
}
function setParticipantReportAccess(member={}){
 participantReportRecord={...member};
 const submitted=!!member.report_updated_at;
 const hasApprovalState=Object.prototype.hasOwnProperty.call(member,'report_edit_status');
 const editState=hasApprovalState?String(member.report_edit_status||'none'):(submitted?'migration-required':'none');
 const canEdit=!submitted||editState==='approved';
 const collapsed=submitted&&editState!=='approved';
 const editor=$('opsParticipantReportEditor'),heading=$('opsParticipantReportHeading'),compact=$('opsParticipantReportCompact');
 const compactStatus=$('opsParticipantReportCompactStatus');
 if(editor)editor.hidden=collapsed;
 if(heading)heading.hidden=collapsed;
 if(compact)compact.hidden=!collapsed;
 if(compactStatus){
  compactStatus.hidden=!(editState==='pending'||!hasApprovalState);
  compactStatus.textContent=editState==='pending'
   ?'Change request pending approval'
   :'Report submitted · locked';
 }
 document.querySelectorAll('#opsVillageCards input,#opsVillageCards select,#opsVillageCards textarea').forEach(control=>{control.disabled=!canEdit});
 const submit=$('opsSubmitReport'),request=$('opsRequestReportEdit'),notice=$('opsParticipantReportNotice');
 if(submit){submit.disabled=!canEdit;submit.textContent=!submitted?'Submit Report':'Submit Approved Changes'}
 if(request){
  request.hidden=!collapsed||!hasApprovalState||editState==='pending'||editState==='approved';
  request.disabled=false;
  request.textContent=editState==='rejected'?'Request Another Edit Approval':'Request Permission to Edit';
 }
 if(notice){
  notice.hidden=false;
  notice.classList.toggle('is-pending',editState==='pending');
  notice.classList.toggle('is-approved',editState==='approved');
  notice.classList.toggle('is-locked',submitted&&editState!=='approved');
  if(!submitted)notice.textContent='You can submit your village and troop report once. After submission, it will be locked. Any change requires your commander’s approval.';
  else if(!hasApprovalState)notice.textContent='This report is locked. The approval system update is not yet installed; contact your commander before requesting changes.';
  else if(editState==='pending')notice.textContent='Your report is locked. Your request to change it is waiting for your commander’s approval.';
  else if(editState==='approved')notice.textContent='Your commander approved one change. You may edit and submit once; the report will lock again after submission.';
  else if(editState==='rejected')notice.textContent='Your report remains locked. Your previous request was declined; you may request permission again.';
  else notice.textContent='Your report has been submitted and is locked. Request your commander’s approval before editing.';
 }
}
async function requestParticipantReportEdit(){
 if(busy)return;
 if(!participantReportRecord.report_updated_at){status('Submit your first report before requesting a change.',true);return}
 const button=$('opsRequestReportEdit');
 busy=true;if(button)button.disabled=true;
 try{
  const result=obj(await rpc('request_travian_operation_participant_report_edit',{p_token:token()}));
  setParticipantReportAccess({...participantReportRecord,report_edit_status:result.status||'pending',report_edit_requested_at:result.requested_at||new Date().toISOString()});
  status('Your edit request has been sent. Your report remains locked until your commander approves it.');
 }catch(e){status(e.message,true);if(button)button.disabled=false}
 finally{busy=false}
}
const EN_ROLE_LABELS={'破牆':'Wall Breaker','主攻':'Main Attack','後續攻擊':'Follow-up Attack','清兵':'Clear Defenders','攻城':'Siege','支援':'Support','假攻':'Fake Attack'};
function participantPlanIso(task,key,timezone){
 const iso=task?.[key+'Iso'];
 if(iso&&Number.isFinite(Date.parse(iso)))return new Date(iso).toISOString();
 const label=String(task?.[key]||'');
 if(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(label)){
  const converted=localServerTimeToIso(label.replace(' ','T'),timezone);
  return converted&&Number.isFinite(Date.parse(converted))?converted:'';
 }
 return '';
}
function participantCountdownText(epochMs){
 const remaining=Math.ceil((epochMs-Date.now())/1000);
 if(remaining<=0)return 'Send time reached';
 const safe=Math.max(0,remaining),days=Math.floor(safe/86400),hours=Math.floor(safe%86400/3600),
  minutes=Math.floor(safe%3600/60),seconds=safe%60;
 const clock=[hours,minutes,seconds].map(v=>String(v).padStart(2,'0')).join(':');
 return days>0?days+'d '+clock:clock;
}
function updateParticipantPlanCountdowns(){
 document.querySelectorAll('#opsParticipantPlan [data-plan-send-countdown], [data-player-plan] [data-plan-send-countdown]').forEach(node=>{
  const rawEpoch=node.dataset.sendEpoch;
  const epoch=Number(rawEpoch);
  if(rawEpoch===''||!Number.isFinite(epoch)){node.textContent='Not scheduled';node.classList.remove('is-imminent','is-reached');return}
  const remaining=Math.ceil(epoch-Date.now()/1000);
  node.textContent=participantCountdownText(epoch*1000);
  node.classList.toggle('is-imminent',remaining>0&&remaining<=300);
  node.classList.toggle('is-reached',remaining<=0);
 });
}
function participantGameServerBase(operation){
 const fallback='https://ts21.x2.asia.travian.com';
 const candidates=[];
 if(operation?.server_url)candidates.push(operation.server_url);
 if(operation?.serverUrl)candidates.push(operation.serverUrl);
 try{const saved=localStorage.getItem('travianServerBase');if(saved)candidates.push(saved)}catch{}
 for(const candidate of candidates){
  try{
   const url=new URL(String(candidate));
   if(url.protocol==='https:'&&(url.hostname==='travian.com'||url.hostname.endsWith('.travian.com')))return url.origin;
  }catch{}
 }
 return fallback;
}
function openParticipantPlanSendPage(index){
 const task=participantPlanTasks[Number(index)];
 if(!task){status('This operation task is unavailable.',true);return}
 const target=coordOf(task.targetCoord);
 if(!target){status('The target coordinates are invalid. Please contact your commander.',true);return}
 const base=participantGameServerBase(participantPlanOperation);
 const params=new URLSearchParams();
 params.set('gid','16');params.set('tt','2');
 params.set('x',String(target.x));params.set('y',String(target.y));
 params.set('c','3');params.set('eventType','3');
 const url=base+'/build.php?'+params.toString();
 try{localStorage.setItem('travianServerBase',base)}catch{}
 const popup=window.open(url,'_blank');
 if(!popup)status('The browser blocked the game send page. Allow pop-ups and press Send again.',true);
}
function renderPlan(plan,operation={},fallbackSourceCoord='',targetHostId='opsParticipantPlan'){
 if(participantPlanCountdownInterval){clearInterval(participantPlanCountdownInterval);participantPlanCountdownInterval=null}
 participantPlanTasks=Array.isArray(plan?.tasks)?plan.tasks:[];
 participantPlanOperation=operation||{};
 const timezone=operation?.server_timezone||'UTC';
 const tasks=participantPlanTasks;
 const planHost=$(targetHostId);
 if(planHost)planHost.innerHTML=tasks.length?'<div class="ops-plan-list">'+tasks.map((t,index)=>{
  const isFake=t.attackType==='假攻';
  const attackType=isFake?'FAKE ATTACK':'REAL WAVE';
  const role=EN_ROLE_LABELS[t.role]||EN_ROLE_LABELS[t.taskType]||t.role||t.taskType||'Unassigned';
  const showRole=role!==(isFake?'Fake Attack':'Real Wave')&&role!=='Unassigned';
  const unitKey=Object.keys(UNIT_SPEEDS).find(k=>UNIT_SPEEDS[k].label===t.slowestUnitLabel);
  const slowest=EN_UNIT_LABELS[unitKey]||t.slowestUnitLabel||'Unit';
  const slowestTimeLabel=({club1:'CLUB TIME',axeman:'AXEMAN TIME',knight1:'TK TIME',swordsman:'SWORD TIME',theutates:'TT TIME',haeduan:'HAEDUAN TIME',imperian:'IMPERIAN TIME',imperatoris:'EI TIME',caesaris:'EC TIME',rams:'RAM TIME',catapults:'CATA TIME'})[unitKey]||String(slowest).toUpperCase()+' TIME';
  const target=t.targetName||t.taskLabel||'Attack Target';
  const targetCoord=coordOf(t.targetCoord);
  const targetLabel=targetCoord?targetCoord.x+'|'+targetCoord.y:t.targetCoord||'—';
  const sourceCoord=t.sourceCoord||fallbackSourceCoord||'—';
  const sendIso=participantPlanIso(t,'sendAt',timezone);
  const arrivalIso=participantPlanIso(t,'arrivalAt',timezone);
  const sendServer=sendIso?formatServerDateTime(sendIso,timezone):'Not scheduled';
  const arrivalServer=arrivalIso?formatServerDateTime(arrivalIso,timezone):'Not scheduled';
  const sendParts=sendServer.split(' ');
  const arrivalParts=arrivalServer.split(' ');
  const offset=Number(t.arrivalOffsetSeconds)||0;
  const sendEpoch=sendIso?Math.floor(Date.parse(sendIso)/1000):'';
  return '<article class="ops-plan-task '+(isFake?'is-fake-attack':'is-real-wave')+'" data-participant-plan-task="'+index+'">'+
   '<div class="ops-plan-card-topline">'+
    '<span class="ops-plan-type-badge '+(isFake?'is-fake':'is-real')+'"><b>'+(isFake?'⚠ FAKE ATTACK':'⚔ REAL WAVE')+'</b></span>'+
    (showRole?'<span class="ops-plan-role-badge">ROLE · '+esc(role)+'</span>':'')+
   '</div>'+
   '<div class="ops-plan-target-block"><small>TARGET VILLAGE</small><strong>'+esc(target)+'</strong><b class="ops-plan-target-coordinate">'+esc(targetLabel)+'</b></div>'+
   '<div class="ops-plan-route-block">'+
    '<div class="ops-plan-source-block"><small>SOURCE VILLAGE</small><b>'+esc(sourceCoord)+'</b></div>'+
    '<div class="ops-plan-unit-block"><small class="ops-plan-unit-label">'+esc(slowestTimeLabel)+'</small><b class="ops-plan-unit-time">'+esc(t.estimated&&t.travelLabel?t.travelLabel:'—')+'</b></div>'+
   '</div>'+
   (t.troopDataBasis==='cata-default'?'<div class="ops-plan-task-notes">Timing estimate: CATA Time is used when no troop report is submitted. Tournament Square and Hero Boots follow the saved frequent-roster settings. Confirm your actual slowest unit before sending.</div>':'')+
   '<div class="ops-plan-times">'+
    '<div class="ops-plan-time-cell is-send"><small>🚀 SEND AT · SERVER TIME</small><b>'+esc(sendParts[0]||'—')+'</b><strong>'+esc(sendParts[1]||'Not scheduled')+'</strong></div>'+
    '<div class="ops-plan-time-cell is-arrival"><small>🏁 ARRIVE AT · SERVER TIME</small><b>'+esc(arrivalParts[0]||'—')+'</b><strong>'+esc(arrivalParts[1]||'Not scheduled')+'</strong>'+(offset<0?'<small class="ops-plan-breach-note">'+esc(participantArrivalOffsetCopy(offset))+'</small>':offset>0?'<small class="ops-plan-breach-note">+'+offset+' sec personal arrival adjustment</small>':'')+'</div>'+
   '</div>'+
   '<div class="ops-plan-countdown-row"><div><small>TIME UNTIL SEND</small><span>SERVER CLOCK</span></div><strong data-plan-send-countdown data-send-epoch="'+esc(sendEpoch)+'">'+(sendEpoch!==''?participantCountdownText(sendEpoch*1000):'Not scheduled')+'</strong></div>'+
   (t.notes?'<div class="ops-plan-task-notes">'+esc(t.notes)+'</div>':'')+
   '<div class="ops-plan-send-actions"><button type="button" class="ops-plan-send-btn" data-participant-plan-send="'+index+'" '+(!targetCoord?'disabled':'')+'>🚀 OPEN TRAVIAN SEND FORM</button></div>'+
  '</article>';
 }).join('')+'</div>':'<div class="ops-empty">The commander has not published your personal operation plan yet.</div>';
 if(tasks.length){
  participantPlanCountdownInterval=setInterval(updateParticipantPlanCountdowns,1000);
  updateParticipantPlanCountdowns();
 }
}
async function loadPortal(t){
if($('opsParticipantContent')&&!$('opsParticipantContent').querySelector('#opsVillageCards'))$('opsParticipantContent').innerHTML=legacyParticipantContentHtml;
const bootstrap=$('opsPortalBootstrap');
mode('gate');
if(bootstrap){bootstrap.hidden=false;bootstrap.removeAttribute('data-state');bootstrap.textContent='Loading your private alliance portal…'}
$('opsParticipantLoading').hidden=false;$('opsParticipantContent').hidden=true;
status('');
try{
const p=obj(await rpc('get_travian_operation_participant',{p_token:t})),member=p.participant||{},op=p.operation||{};
$('opsParticipantTitle').textContent=member.display_name||'Participant';
$('opsParticipantMeta').textContent=String(op.operation_name||'Alliance Operation').replaceAll('聯盟作戰','Alliance Operation').replaceAll('聯盟戰役','Alliance Campaign');
$('opsParticipantServerMeta').textContent=operationServerLabel(op)+' · '+(op.server_timezone||'UTC');
const profile=member.profile_payload||{},army=member.army_payload||{};
const mergedVillages=mergeProfileAndArmyVillages(profile.villages,army.villages);
renderParticipantHeaderSettings(mergedVillages);
showVillages(mergedVillages);
const participantSourceCoord=mergedVillages[0]?.coord||'';
$('opsParticipantReportTime').textContent=member.report_updated_at?'Last submitted: '+new Date(member.report_updated_at).toLocaleString('en-US'):'Not submitted yet';
setParticipantReportAccess(member);
renderPlan(member.plan_payload,op,participantSourceCoord);
$('opsParticipantLoading').hidden=true;$('opsParticipantContent').hidden=false;
mode('participant');
if(bootstrap)bootstrap.hidden=true;
status('Your private page is ready. Other participants’ information is not visible here.');
}catch(e){
const message='This private link is invalid, revoked, or the operation has ended. Please contact your commander.';
if(bootstrap){bootstrap.hidden=false;bootstrap.dataset.state='error';bootstrap.textContent=message}
status(e.message,true)
}
}

function playerOperationCardHtml(item,scratch,members,contexts){
 const participantId=String(item.participant_id||'');
 const closed=String(item.status||'')==='closed';
 const profile=item.profile_payload||{},army=item.army_payload||{};
 const profileVillages=Array.isArray(profile.villages)?profile.villages:[];
 const armyVillages=Array.isArray(army.villages)?army.villages:[];
 const sourceVillages=profileVillages.length?profileVillages:armyVillages;
 const mergedVillages=sourceVillages.map((v,i)=>({...v,...(armyVillages.find(a=>a.coord&&a.coord===v.coord)||armyVillages[i]||{})}));
 const sourceCoord=sourceVillages[0]?.coord||'';
 const villageMarkup=(mergedVillages.length?mergedVillages:[{}]).map(villageCard).join('');
 renderPlan(item.plan_payload||{},item,sourceCoord,scratch.id);
 const planMarkup=scratch.innerHTML;
 members[participantId]=item;
 contexts[participantId]={operation:item,plan_payload:item.plan_payload||{}};
 const reportTime=item.report_updated_at?'Last submitted: '+new Date(item.report_updated_at).toLocaleString('en-US'):'Not submitted yet';
 return '<article class="card ops-player-operation-card" data-player-operation-card="'+esc(participantId)+'" data-operation-closed="'+(closed?'true':'false')+'">'+
  '<div class="ops-dashboard-heading"><div><div class="title">'+esc(item.operation_name||'Alliance Operation')+'</div><div class="small">'+esc(operationServerLabel(item))+' · '+esc(item.server_timezone||'UTC')+'</div></div><span class="ops-muted">'+(closed?'HISTORY':'ACTIVE')+'</span></div>'+
  '<div class="ops-dashboard-heading" data-player-report-heading><div><div class="title">Report Your Village & Troops</div><div class="small">Enter your village and troop details for this operation.</div></div><span class="ops-muted" data-player-report-time>'+esc(reportTime)+'</span></div>'+
  '<div data-player-report-editor>'+
   '<div class="ops-report-lock-notice" data-player-report-notice role="status" aria-live="polite"></div>'+
   '<div data-player-villages="'+esc(participantId)+'">'+villageMarkup+'</div>'+
   '<div class="ops-form-actions"><button type="button" data-player-submit-report="'+esc(participantId)+'">Submit Report</button></div>'+
  '</div>'+
  '<div class="ops-player-report-compact" data-player-report-compact hidden><span class="ops-player-report-compact-status" data-player-report-compact-status>Report submitted · locked</span><button type="button" class="secondary" data-player-request-report-edit="'+esc(participantId)+'" hidden>Request Permission to Edit</button></div>'+
  '<div class="ops-dashboard-heading"><div class="title">Personal Operation Plan</div></div>'+
  '<div class="ops-player-plan" data-player-plan="'+esc(participantId)+'">'+planMarkup+'</div>'+
 '</article>';
}
function setPlayerOperationReportAccess(card,member){
 if(!card||!member)return;
 const closed=card.dataset.operationClosed==='true';
 const submitted=!!member.report_updated_at;
 const editState=String(member.report_edit_status||'none');
 const canEdit=!closed&&(!submitted||editState==='approved');
 const collapsed=submitted&&editState!=='approved'&&!closed;
 const villageHost=card.querySelector('[data-player-villages]');
 villageHost?.querySelectorAll('input,select,textarea').forEach(control=>{control.disabled=!canEdit});
 const reportHeading=card.querySelector('[data-player-report-heading]');
 const reportEditor=card.querySelector('[data-player-report-editor]');
 const compact=card.querySelector('[data-player-report-compact]');
 const compactStatus=card.querySelector('[data-player-report-compact-status]');
 const submit=card.querySelector('[data-player-submit-report]');
 const request=card.querySelector('[data-player-request-report-edit]');
 const notice=card.querySelector('[data-player-report-notice]');
 if(reportHeading)reportHeading.hidden=collapsed;
 if(reportEditor)reportEditor.hidden=collapsed;
 if(compact)compact.hidden=!collapsed;
 if(compactStatus){
  compactStatus.hidden=editState!=='pending';
  compactStatus.textContent='Change request pending approval';
 }
 if(submit){submit.hidden=closed;submit.disabled=!canEdit;submit.textContent=!submitted?'Submit Report':'Submit Approved Changes'}
 if(request){
  request.hidden=closed||!collapsed||!['none','rejected'].includes(editState);
  request.textContent=editState==='rejected'?'Request Another Edit Approval':'Request Permission to Edit';
 }
 if(notice){
  notice.hidden=false;
  notice.classList.toggle('is-pending',editState==='pending');
  notice.classList.toggle('is-approved',editState==='approved');
  notice.classList.toggle('is-locked',closed||(submitted&&editState!=='approved'));
  if(closed)notice.textContent='This operation is closed. Your report and task history are kept here for reference.';
  else if(!submitted)notice.textContent='You can submit your village and troop report once. After submission, it will be locked. Any change requires your commander’s approval.';
  else if(editState==='pending')notice.textContent='Your report is locked. Your request to change it is waiting for your commander’s approval.';
  else if(editState==='approved')notice.textContent='Your commander approved one change. You may edit and submit once; the report will lock again after submission.';
  else if(editState==='rejected')notice.textContent='Your report remains locked. Your previous request was declined; you may request permission again.';
  else notice.textContent='Your report has been submitted and is locked. Request your commander’s approval before editing.';
 }
}
async function loadPlayerPortal(t){
 const bootstrap=$('opsPortalBootstrap');
 mode('gate');
 if(bootstrap){bootstrap.hidden=false;bootstrap.removeAttribute('data-state');bootstrap.textContent='Loading your personal mission hub…'}
 $('opsParticipantLoading').hidden=false;$('opsParticipantContent').hidden=true;
 status('');
 try{
  const data=obj(await rpc('get_travian_player_portal',{p_token:t}));
  const player=data.player||{},operations=Array.isArray(data.operations)?data.operations:[];
  // The personal page is a live mission inbox: show only current operations, never closed-operation history.
  const current=operations.filter(o=>String(o.status||'')!=='closed');
  const settingsSource=current.find(item=>
   (Array.isArray(item.profile_payload?.villages)&&item.profile_payload.villages.length)||
   (Array.isArray(item.army_payload?.villages)&&item.army_payload.villages.length)
  );
  renderParticipantHeaderSettings(settingsSource?mergeProfileAndArmyVillages(settingsSource.profile_payload?.villages,settingsSource.army_payload?.villages):[]);
  $('opsParticipantTitle').textContent=player.display_name||'Alliance Member';
  $('opsParticipantMeta').textContent='Personal Mission Hub';
  $('opsParticipantServerMeta').textContent=current.length+' current operation'+(current.length===1?'':'s');
  const scratch=document.createElement('div');scratch.id='opsPlayerPlanScratch';scratch.hidden=true;
  $('opsParticipantPanel').appendChild(scratch);
  const members={},contexts={};
  const currentMarkup=current.length?current.map(item=>playerOperationCardHtml(item,scratch,members,contexts)).join(''):'<div class="ops-empty">No current mission has been assigned to you yet.</div>';
  scratch.remove();
  if(participantPlanCountdownInterval){clearInterval(participantPlanCountdownInterval);participantPlanCountdownInterval=null}
  $('opsParticipantContent').innerHTML=
   '<section class="ops-player-portal-section"><div class="ops-dashboard-heading"><div class="title">Current Missions</div><span class="ops-muted">'+current.length+'</span></div>'+currentMarkup+'</section>';
  window.__opsPlayerPortalMembers=members;
  window.__opsPlayerPortalContexts=contexts;
  Object.keys(members).forEach(id=>{
   const card=[...document.querySelectorAll('[data-player-operation-card]')].find(node=>node.dataset.playerOperationCard===id);
   setPlayerOperationReportAccess(card,members[id]);
  });
  if(current.some(o=>Array.isArray(o.plan_payload?.tasks)&&o.plan_payload.tasks.length)){
   participantPlanCountdownInterval=setInterval(updateParticipantPlanCountdowns,1000);
   updateParticipantPlanCountdowns();
  }
  $('opsParticipantLoading').hidden=true;$('opsParticipantContent').hidden=false;
  mode('participant');
  if(bootstrap)bootstrap.hidden=true;
  status('Your personal mission hub is ready. Only current operations and the latest synchronized plan for each operation are shown.');
 }catch(error){
  const message='This personal link is invalid, revoked, or unavailable. Please contact your commander.';
  if(bootstrap){bootstrap.hidden=false;bootstrap.dataset.state='error';bootstrap.textContent=message}
  status(error.message||message,true);
 }
}
async function submitPlayerPortalReport(participantId,button){
 if(busy)return;
 const members=window.__opsPlayerPortalMembers||{},member=members[participantId];
 const card=[...document.querySelectorAll('[data-player-operation-card]')].find(node=>node.dataset.playerOperationCard===participantId);
 const host=card?.querySelector('[data-player-villages]');
 if(!member||!card||!host||card.dataset.operationClosed==='true')return;
 const submitted=!!member.report_updated_at,editState=String(member.report_edit_status||'none');
 if(submitted&&editState!=='approved'){
  status('Your report is locked. Request your commander’s approval before changing it.',true);
  setPlayerOperationReportAccess(card,member);return;
 }
 const rows=readVillagesFromHost(host);
 if(!rows.length){status('Please enter your village information.',true);return}
 for(let i=0;i<rows.length;i++){
  const v=rows[i];
  if(!coordOf(v.coord)){status('Enter valid coordinates for village '+(i+1)+', for example -20|35.',true);return}
  if(v.artifactBoots==='unspecified'){status('Please select Hero Boots for village '+(i+1)+'.',true);return}
 }
 busy=true;if(button)button.disabled=true;
 try{
  const profile={villages:rows.map(v=>({...(v.villageName?{villageName:v.villageName}:{}),coord:v.coord,x:v.x,y:v.y,arenaLevel:v.arenaLevel,artifactBoots:v.artifactBoots,hasArtifactBoots:v.hasArtifactBoots}))};
  const army={villages:rows.map(v=>({...(v.villageName?{villageName:v.villageName}:{}),coord:v.coord,tribe:v.tribe,attackTroops:v.attackTroops,rams:v.rams,catapults:v.catapults})),submittedAt:new Date().toISOString()};
  const saved=obj(await rpc('submit_travian_player_portal_report',{p_token:playerToken(),p_participant_id:participantId,p_profile:profile,p_army:army}));
  member.profile_payload=profile;member.army_payload=army;
  renderParticipantHeaderSettings(rows);
  member.report_updated_at=saved.updated_at||new Date().toISOString();
  member.report_edit_status='none';member.report_edit_requested_at=null;member.report_edit_reviewed_at=null;
  const stamp=card.querySelector('[data-player-report-time]');
  if(stamp)stamp.textContent='Last submitted: '+new Date(member.report_updated_at).toLocaleString('en-US');
  setPlayerOperationReportAccess(card,member);
  status(submitted?'Your approved changes have been submitted. This operation report is locked again.':'Your report for this operation has been submitted successfully and is now locked.');
 }catch(error){status(error.message||'Report submission failed.',true);if(button)button.disabled=false}
 finally{busy=false;setPlayerOperationReportAccess(card,member)}
}
async function requestPlayerPortalReportEdit(participantId,button){
 if(busy)return;
 const members=window.__opsPlayerPortalMembers||{},member=members[participantId];
 const card=[...document.querySelectorAll('[data-player-operation-card]')].find(node=>node.dataset.playerOperationCard===participantId);
 if(!member||!card||card.dataset.operationClosed==='true')return;
 if(!member.report_updated_at){status('Submit your first report before requesting a change.',true);return}
 busy=true;if(button)button.disabled=true;
 try{
  const result=obj(await rpc('request_travian_player_portal_report_edit',{p_token:playerToken(),p_participant_id:participantId}));
  member.report_edit_status=result.status||'pending';
  member.report_edit_requested_at=result.requested_at||new Date().toISOString();
  member.report_edit_reviewed_at=null;
  setPlayerOperationReportAccess(card,member);
  status('Your edit request has been sent. Your report remains locked until your commander approves it.');
 }catch(error){status(error.message||'Edit request failed.',true);if(button)button.disabled=false}
 finally{busy=false;setPlayerOperationReportAccess(card,member)}
}
function handlePlayerPortalVillageChange(e){
 const tribeSelect=e.target.closest('[data-village="tribe"]');
 if(!tribeSelect||!tribeSelect.closest('[data-player-villages]'))return;
 const card=tribeSelect.closest('[data-village-card]'),previous=card.dataset.currentTribe||'germanic';
 let saved={};try{saved=JSON.parse(card.dataset.tribeTroops||'{}')}catch{}
 saved[previous]=Object.fromEntries([...card.querySelectorAll('[data-attack-unit]')].map(input=>[input.dataset.attackUnit,num(input.value)]));
 const next=tribeSelect.value,host=card.querySelector('[data-attack-grid]');
 host.innerHTML=attackFields(next,saved[next]||{});
 card.dataset.tribeTroops=JSON.stringify(saved);card.dataset.currentTribe=next;
}

async function submitReport(){
if(busy)return;
const isExistingReport=!!participantReportRecord.report_updated_at;
const editState=String(participantReportRecord.report_edit_status||'none');
if(isExistingReport&&editState!=='approved'){
 status('Your report is locked. Request your commander’s approval before changing it.',true);
 setParticipantReportAccess(participantReportRecord);
 return;
}
const rows=readVillages();
if(!rows.length){status('Please enter your village information.',true);return}
for(let i=0;i<rows.length;i++){const v=rows[i];if(!coordOf(v.coord)){status('Enter valid coordinates for village '+(i+1)+', for example -20|35.',true);return}if(v.artifactBoots==='unspecified'){status('Please select Hero Boots for village '+(i+1)+'.',true);return}}
busy=true;$('opsSubmitReport').disabled=true;
try{
 const profile={villages:rows.map(v=>({...(v.villageName?{villageName:v.villageName}:{}),coord:v.coord,x:v.x,y:v.y,arenaLevel:v.arenaLevel,artifactBoots:v.artifactBoots,hasArtifactBoots:v.hasArtifactBoots}))};
 const army={villages:rows.map(v=>({...(v.villageName?{villageName:v.villageName}:{}),coord:v.coord,tribe:v.tribe,attackTroops:v.attackTroops,rams:v.rams,catapults:v.catapults})),submittedAt:new Date().toISOString()};
 const saved=obj(await rpc('submit_travian_operation_participant_report',{p_token:token(),p_profile:profile,p_army:army}));
 const updatedAt=saved.updated_at||new Date().toISOString();
 renderParticipantHeaderSettings(rows);
 $('opsParticipantReportTime').textContent='Last submitted: '+new Date(updatedAt).toLocaleString('en-US');
 setParticipantReportAccess({...participantReportRecord,report_updated_at:updatedAt,report_edit_status:'none',report_edit_requested_at:null,report_edit_reviewed_at:null});
 status(isExistingReport?'Your approved changes have been submitted. The report is locked again.':'Your village and troop report has been submitted successfully and is now locked.');
}catch(e){status(e.message,true)}
finally{busy=false;setParticipantReportAccess(participantReportRecord)}
}
function reportVillages(p){
const profileRows=Array.isArray(p.profile_payload?.villages)?p.profile_payload.villages:[];
const armyRows=Array.isArray(p.army_payload?.villages)?p.army_payload.villages:[];
const rows=profileRows.length?profileRows:armyRows;
return rows.map((v,i)=>normaliseVillage({...v,...(armyRows[i]||{})}));
}

function sourceCoordKey(value){
if(value&&typeof value==='object'&&Number.isFinite(Number(value.x))&&Number.isFinite(Number(value.y)))return Number(value.x)+'|'+Number(value.y);
const c=coordOf(value);return c?c.x+'|'+c.y:'';
}
function reportedSourceVillage(participant){
if(!participant||participant.revoked||!participant.report_updated_at)return null;
return reportVillages(participant).find(v=>{
 const hasTroops=Object.values(v.attackTroops||{}).some(count=>num(count)>0)||num(v.rams)>0||num(v.catapults)>0;
 return !!coordOf(v.coord)&&v.artifactBoots!=='unspecified'&&hasTroops;
})||null;
}
// Commander can publish using saved village profile data even when the ally has
// not submitted troop counts. In that case, estimate with the tribe's default
// slow unit and no hero boots when the boots type is still unspecified.
function commanderSourceVillage(participant){
 if(!participant||participant.revoked)return null;
 const reported=reportedSourceVillage(participant);
 if(reported)return {...reported,planningBasis:'reported'};
 const saved=reportVillages(participant).find(v=>!!coordOf(v.coord)&&!!TRIBE_UNITS[v.tribe]);
 if(!saved)return null;
 return {
  ...saved,
  attackTroops:{},
  rams:0,
  catapults:0,
  artifactBoots:saved.artifactBoots==='unspecified'?'none':saved.artifactBoots,
  planningSlowestUnitKey:'catapults',
  planningBasis:'cata-default'
 };
}
function reportVillageTroopSummary(village){
const units=(TRIBE_UNITS[village.tribe]?.units||[]).filter(unit=>num(village.attackTroops?.[unit.key])>0)
 .map(unit=>unit.label+' '+num(village.attackTroops[unit.key]).toLocaleString());
if(num(village.rams)>0)units.push('衝撞車 '+num(village.rams).toLocaleString());
if(num(village.catapults)>0)units.push('投石車 '+num(village.catapults).toLocaleString());
return units.join(' · ')||'尚未填寫有效兵量';
}
function calculateExportTaskForVillage(task,village,plan,operation){
const sourceCoord=sourceCoordKey(village?.coord),source=coordOf(sourceCoord),target=coordOf(task.targetCoord);
const originalSourceCoord=sourceCoordKey(task.originalSourceCoord||task.sourceCoord);
const slowestUnitKey=village?.planningSlowestUnitKey||defaultSlowestUnit(village||{}),slowestUnit=UNIT_SPEEDS[slowestUnitKey]||UNIT_SPEEDS.catapults;
if(!source||!target)return {...task,sourceCoord,originalSourceCoord,slowestUnitKey,slowestUnitLabel:slowestUnit.label,estimated:false,notes:'出發村或目標座標無效，請檢查座標。'};
const mapSize=Number(operation?.map_size)||Number(plan?.mapSize)||401,limit=(mapSize-1)/2;
if(Math.abs(source.x)>limit||Math.abs(source.y)>limit||Math.abs(target.x)>limit||Math.abs(target.y)>limit)
 return {...task,sourceCoord,originalSourceCoord,slowestUnitKey,slowestUnitLabel:slowestUnit.label,estimated:false,notes:'出兵村或目標座標超出地圖範圍。'};
const dx0=Math.abs(source.x-target.x),dy0=Math.abs(source.y-target.y);
const dx=Math.min(dx0,Math.max(0,mapSize-dx0)),dy=Math.min(dy0,Math.max(0,mapSize-dy0));
const distance=Math.hypot(dx,dy);
const world=worldMovementMultiplier(operation?.world_speed||plan?.worldSpeed||2);
const boots=village.artifactBoots==='large'?1.5:village.artifactBoots==='small_unique'?2:1;
const arena=Math.min(20,num(village.arenaLevel));
const effectiveSpeed=slowestUnit.speed*world*boots;
const hours=Math.min(distance,20)/effectiveSpeed+Math.max(distance-20,0)/(effectiveSpeed*(1+.2*arena));
const travelSeconds=Math.round(hours*3600);
const arrivalEpoch=Date.parse(task.arrivalAtIso||task.arrivalAt||'');
if(!Number.isFinite(arrivalEpoch))return {...task,sourceCoord,originalSourceCoord,slowestUnitKey,slowestUnitLabel:slowestUnit.label,estimated:false,notes:'缺少有效抵達時間，請回突襲計畫重新匯出。'};
const arrivalIso=new Date(arrivalEpoch).toISOString();
const sendIso=new Date(arrivalEpoch-travelSeconds*1000).toISOString();
const timezone=operation?.server_timezone||plan?.arrivalTimezone||'UTC';
return {
 ...task,
 taskId:String(task.taskId||task.id||''),
 taskLabel:task.taskLabel||task.targetName||'Attack target',
 targetCoord:target.x+'|'+target.y,
 sourceCoord,
 originalSourceCoord,
 slowestUnitKey,
 slowestUnitLabel:slowestUnit.label,
 distanceFields:Math.round(distance*1000)/1000,
 travelSeconds,
 travelLabel:formatDurationSeconds(travelSeconds),
 sendAtIso:sendIso,
 arrivalAtIso:arrivalIso,
 sendAt:formatServerDateTime(sendIso,timezone),
 arrivalAt:formatServerDateTime(arrivalIso,timezone),
 arenaLevel:arena,
 artifactBoots:village.artifactBoots||'none',
 estimated:true,
 notes:''
};
}
function buildExportTaskMappingSummary(plan,participants){
const tasks=Array.isArray(plan?.tasks)?plan.tasks:[];
const live=(participants||[]).filter(p=>!p.revoked);
const ready=live.filter(p=>commanderSourceVillage(p));
const estimatedDefaults=ready.filter(p=>!reportedSourceVillage(p)).length;
return {
 participants:ready.length,
 targets:tasks.length,
 totalPersonalTasks:ready.length*tasks.length,
 unconfigured:Math.max(0,live.length-ready.length),
 estimatedDefaults
};
}
function renderExportTaskMappings(data){
const wrap=$('opsExportTaskMappingWrap'),list=$('opsExportTaskMappingList'),plan=data?.planning_payload;
if(!wrap||!list)return;
if(plan?.source!=='attackTimerExport'){wrap.hidden=true;list.innerHTML='';return}
wrap.hidden=false;
const tasks=Array.isArray(plan.tasks)?plan.tasks:[];
const ready=(data.participants||[]).map(participant=>({participant,village:commanderSourceVillage(participant)})).filter(row=>row.village);
list.innerHTML=ready.length?ready.map(({participant,village})=>{
 const hasReport=village.planningBasis==='reported';
 const slowestKey=village.planningSlowestUnitKey||defaultSlowestUnit(village),slowest=UNIT_SPEEDS[slowestKey]||UNIT_SPEEDS.catapults;
 const tribe=TRIBE_UNITS[village.tribe]?.label||'未指定種族';
 const troopLine=hasReport?reportVillageTroopSummary(village):'未回報兵量（統一使用 CATA Time）';
 const speedLine=hasReport?'最慢兵種：':'未回報預設：';
 return '<article class="ops-export-task-map-row" data-troop-basis="'+(hasReport?'reported':'cata-default')+'">'+
  '<div class="ops-export-task-map-info"><b>'+esc(participant.display_name||'盟友')+'</b>'+
  '<small>出兵村：'+esc(sourceCoordKey(village.coord))+' · '+esc(tribe)+' · 競技場 Lv.'+num(village.arenaLevel)+'</small>'+
  '<small>兵量：'+esc(troopLine)+'</small>'+
  '<small>神器靴：'+esc(artifactBootsLabel(village.artifactBoots))+' · '+speedLine+esc(slowest.label)+'（'+slowest.speed+' 格／小時）</small></div>'+
  '<div class="ops-export-task-map-mode">'+esc(tasks.length)+' 個目標全部套用至此盟友<br/><small>依已保存的村莊條件逐筆計算發兵時間</small></div>'+
 '</article>';
}).join(''):'<div class="ops-empty">目前沒有可自動計時的盟友。請先在常用發兵名單保存有效出兵村座標；不必回報兵量。</div>';
}
function participantArrivalOffsetSeconds(participant){
 const value=Number(participant?.plan_payload?.arrivalOffsetSeconds);
 return Number.isFinite(value)?Math.max(-30,Math.min(30,Math.trunc(value))):0;
}
function participantArrivalOffsetCopy(offset){
 const seconds=Math.abs(Math.trunc(Number(offset)||0));
 return seconds+' sec'+(seconds===1?'':'s')+' before main attack';
}
function shiftParticipantTaskSchedule(task,offsetSeconds,timezone){
 const delta=Math.trunc(Number(offsetSeconds)||0);
 if(!delta||!task?.estimated)return {...task,arrivalOffsetSeconds:(Number(task?.arrivalOffsetSeconds)||0)+delta};
 const sendEpoch=Date.parse(task.sendAtIso||task.sendAt||'');
 const arrivalEpoch=Date.parse(task.arrivalAtIso||task.arrivalAt||'');
 if(!Number.isFinite(sendEpoch)||!Number.isFinite(arrivalEpoch))return {...task,arrivalOffsetSeconds:(Number(task?.arrivalOffsetSeconds)||0)+delta};
 const sendAtIso=new Date(sendEpoch+delta*1000).toISOString();
 const arrivalAtIso=new Date(arrivalEpoch+delta*1000).toISOString();
 return {
  ...task,
  sendAtIso,
  arrivalAtIso,
  sendAt:formatServerDateTime(sendAtIso,timezone),
  arrivalAt:formatServerDateTime(arrivalAtIso,timezone),
  arrivalOffsetSeconds:(Number(task.arrivalOffsetSeconds)||0)+delta
 };
}
function buildExportedParticipantPlans(plan,participants,operation={}){
const tasks=Array.isArray(plan?.tasks)?plan.tasks:[];
return (participants||[]).filter(p=>!p.revoked).map(participant=>{
 const village=commanderSourceVillage(participant);
 if(!village)return null;
 const personalOffset=participantArrivalOffsetSeconds(participant);
 const timezone=operation?.server_timezone||plan?.arrivalTimezone||'UTC';
 const assigned=tasks.map(task=>{
  const calculated=calculateExportTaskForVillage(task,village,plan,operation);
  const shifted=shiftParticipantTaskSchedule(calculated,personalOffset,timezone);
  return {
   ...shifted,
   attackType:task.attackType==='假攻'?'假攻':'真波',
   role:task.role||(task.attackType==='假攻'?'假攻':'主攻'),
   troopDataBasis:village.planningBasis||'cata-default',
   estimated:calculated.estimated===true
  };
 }).sort((a,b)=>{
  const ae=Date.parse(a.sendAtIso||'')||0,be=Date.parse(b.sendAtIso||'')||0;
  return ae-be||Number(a.attackOrder||0)-Number(b.attackOrder||0);
 });
 return {participant_id:participant.participant_id,plan_payload:{schemaVersion:1,sourcePlanId:plan.sourcePlanId||'',arrivalOffsetSeconds:personalOffset,tasks:assigned}};
}).filter(Boolean);
}
function attackPlanParticipantSyncChanged(participants,plans){
const byId=new Map((participants||[]).map(p=>[p.participant_id,p]));
return (plans||[]).some(item=>{
 const current=byId.get(item.participant_id)?.plan_payload||{};
 const currentTasks=Array.isArray(current.tasks)?current.tasks:[];
 return Number(current.arrivalOffsetSeconds||0)!==Number(item.plan_payload.arrivalOffsetSeconds||0)||JSON.stringify(currentTasks)!==JSON.stringify(item.plan_payload.tasks||[]);
});
}
async function syncExportedPlanToParticipants(data){
const plan=data?.planning_payload;
if(plan?.source!=='attackTimerExport'||data?.operation?.status==='closed')return data;
const participants=Array.isArray(data.participants)?data.participants:[];
const plans=buildExportedParticipantPlans(plan,participants,data.operation||{});
await rpc('save_travian_operation_planning',{
 p_operation_id:data.operation?.id,
 p_planning_payload:plan,
 p_participant_plans:plans
});
const byId=new Map(plans.map(p=>[p.participant_id,p.plan_payload]));
data.participants=participants.map(p=>byId.has(p.participant_id)?{...p,plan_payload:byId.get(p.participant_id)}:p);
return data;
}
function renderImportedPlanSummary(data){
const node=$('opsImportedPlanSummary');if(!node)return;
const plan=data?.planning_payload;
const button=$('opsPublishExportedPlan');
const actionStatus=$('opsPublishExportedStatus');
const actionWrap=$('opsPublishExportedPlanWrap');
if(plan?.source!=='attackTimerExport'){
 node.hidden=true;node.textContent='';
 if(actionWrap)actionWrap.hidden=true;
 if(button)button.disabled=true;
 if(actionStatus)actionStatus.textContent='';
 $('opsExportTaskMappingWrap')?.setAttribute('hidden','');
 return;
}
if(actionWrap)actionWrap.hidden=false;
const tasks=Array.isArray(plan.tasks)?plan.tasks:[];
const people=(data.participants||[]).filter(p=>!p.revoked);
renderExportTaskMappings(data);
const counts=buildExportTaskMappingSummary(plan,people);
const proposedPlans=buildExportedParticipantPlans(plan,people,data.operation||{});
const matchedPeople=proposedPlans.filter(item=>(item.plan_payload.tasks||[]).length>0).length;
const pending=attackPlanParticipantSyncChanged(people,proposedPlans);
const invalidRoutes=proposedPlans.reduce((count,item)=>count+(item.plan_payload.tasks||[]).filter(task=>!task.estimated||!task.sendAtIso||!task.arrivalAtIso).length,0);
node.hidden=false;
const releaseState=!tasks.length?'尚未匯入共同目標。':(!counts.participants?'等待盟友保存出兵村基本資料。':(pending?'待確認配對／發布。':'已發布。'));
node.textContent='匯入 '+tasks.length+' 個共同目標；可發布盟友 '+counts.participants+' 位；將自動建立 '+counts.totalPersonalTasks+' 筆個人任務（每位盟友收到全部 '+tasks.length+' 個目標）。'+(counts.unconfigured?'另有 '+counts.unconfigured+' 位尚未保存有效出兵村座標，暫時無法自動計時。':'')+(counts.estimatedDefaults?'其中 '+counts.estimatedDefaults+' 位未回報兵量，一律使用 CATA Time；TS 與神器靴沿用常用名單設定。':'')+(invalidRoutes?'另有 '+invalidRoutes+' 筆任務時間無法計算。':'')+'目前狀態：'+releaseState;
if(button)button.disabled=counts.totalPersonalTasks===0||invalidRoutes>0||data?.operation?.status==='closed';
if(actionStatus)actionStatus.textContent=invalidRoutes
 ?'有 '+invalidRoutes+' 筆個人任務無法計算完整發兵時間，請檢查座標及抵達時間，修正後再發布。'
 :counts.totalPersonalTasks
  ?'不必等待盟友回報兵量即可發布。已回報兵量者依實際最慢兵種計算；未回報兵量者一律使用 CATA Time，TS 與神器靴直接套用常用名單設定。請盟友出兵前確認實際兵種及時間，再按一次「直接發布行動計劃給盟友」。'
  :'目前沒有可發布的個人任務。請先在常用發兵名單保存盟友的出兵村座標；不必回報兵量。';
}
const ROLE_OPTIONS=['破牆','主攻','後續攻擊','清兵','攻城','支援'];
const ATTACK_TYPE_OPTIONS=['真波','假攻'];
const UNIT_SPEEDS={
club1:{label:'棍棒兵',speed:7,tribe:'germanic'},axeman:{label:'斧頭兵',speed:6,tribe:'germanic'},knight1:{label:'條頓騎士',speed:9,tribe:'germanic'},
swordsman:{label:'劍士',speed:6,tribe:'gaul'},theutates:{label:'雷法師',speed:19,tribe:'gaul'},haeduan:{label:'海頓聖騎',speed:13,tribe:'gaul'},
imperian:{label:'帝國兵',speed:7,tribe:'roman'},imperatoris:{label:'帝國騎士',speed:14,tribe:'roman'},caesaris:{label:'將軍騎士',speed:10,tribe:'roman'},
rams:{label:'衝撞車',speed:4,tribe:'siege'},catapults:{label:'投石車',speed:3,tribe:'siege'}
};
const uid=()=>window.crypto?.randomUUID?.()||('task-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9));
function unitOptions(tribe,selected){
const allowed=[...(TRIBE_UNITS[tribe]?.units||TRIBE_UNITS.germanic.units).map(u=>u.key),'rams','catapults'];
return allowed.map(k=>'<option value="'+k+'" '+(k===selected?'selected':'')+'>'+UNIT_SPEEDS[k].label+'（'+UNIT_SPEEDS[k].speed+'格／時）</option>').join('');
}
function roleOptions(selected){
return ROLE_OPTIONS.map(r=>'<option value="'+esc(r)+'" '+(r===selected?'selected':'')+'>'+esc(r)+'</option>').join('');
}
function localServerTimeToIso(value,timezone){
const m=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
if(!m)return '';
const target=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0));
let guess=target;
for(let i=0;i<4;i++){
const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(guess)).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
const represented=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second);
const delta=represented-target;
if(!delta)break;
guess-=delta;
}
return new Date(guess).toISOString();
}
function isoToServerInput(iso,timezone){
if(!iso)return '';
try{
const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso)).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second;
}catch{return ''}
}
function formatServerDateTime(iso,timezone){
if(!iso)return 'Not scheduled';
try{
const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso)).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute+':'+p.second;
}catch{return 'Timezone error'}
}
function formatDurationSeconds(seconds){
const s=Math.max(0,Math.round(Number(seconds)||0));
return String(Math.floor(s/3600)).padStart(2,'0')+':'+String(Math.floor(s%3600/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}
function worldMovementMultiplier(speed){
const n=Number(speed)||1;
return n===1?1:(n>=10?4:(n>=2?2:1));
}
function sourceVillageFor(participantId,coord,data=dashboardSnapshot){
const p=(data?.participants||[]).find(x=>x.participant_id===participantId);
return p?reportVillages(p).find(v=>v.coord===coord):null;
}
function sourceOptions(data){
return (data?.participants||[]).filter(p=>!p.revoked&&p.report_updated_at).flatMap(p=>reportVillages(p).filter(v=>coordOf(v.coord)&&v.artifactBoots!=='unspecified').map(v=>'<option value="'+esc(p.participant_id+'::'+v.coord)+'">'+esc(p.display_name+' · '+v.coord+' · '+(TRIBE_UNITS[v.tribe]?.label||'來源村莊'))+'</option>')).join('');
}
function invalidatePlanningPreview(message='作戰內容已變更，請重新試算後再發布。'){
 planningCalculated=false;
 const publish=$('opsPublishPlanning');if(publish)publish.disabled=true;
 const statusNode=$('opsPlanningStatus');if(statusNode)statusNode.textContent=message;
}
function updateWorkflowCounts(data=dashboardSnapshot){
 const live=(data?.participants||[]).filter(p=>!p.revoked);
 const reported=live.filter(p=>reportedSourceVillage(p));
 const invite=$('opsInviteCount');if(invite)invite.textContent=String(live.length);
 const ready=$('opsReportReadyCount');if(ready)ready.textContent=String(reported.length);
}
function defaultSlowestUnit(v){
const choices=[];
Object.entries(v.attackTroops||{}).forEach(([key,count])=>{if(num(count)>0&&UNIT_SPEEDS[key])choices.push(key)});
if(num(v.rams)>0)choices.push('rams');
if(num(v.catapults)>0)choices.push('catapults');
return choices.sort((a,b)=>UNIT_SPEEDS[a].speed-UNIT_SPEEDS[b].speed)[0]||(v.tribe==='gaul'?'swordsman':v.tribe==='roman'?'imperian':'club1');
}
function normalisePlanningPayload(payload){
const p=payload&&typeof payload==='object'?payload:{};
if(Number(p.schemaVersion)>=2){
 const storedAssignments=Array.isArray(p.assignments)?p.assignments:[];
 const inferredType=ATTACK_TYPE_OPTIONS.includes(p.attackType)?p.attackType:
  storedAssignments.find(a=>ATTACK_TYPE_OPTIONS.includes(a.attackType))?.attackType||
  (storedAssignments.some(a=>a.role==='假攻')?'假攻':'真波');
 return {
  targets:Array.isArray(p.targets)?p.targets.map((t,i)=>{
   const coord=typeof t.coord==='string'?coordOf(t.coord):t.coord;
   const isTrue=typeof t.isTrue==='boolean'?t.isTrue:
    ATTACK_TYPE_OPTIONS.includes(t.attackType)?t.attackType==='真波':inferredType==='真波';
   const {attackType:_legacyTargetType,...rest}=t;
   return {...rest,id:t.id||uid(),coord,order:i+1,isTrue};
  }).filter(t=>t.coord&&Number.isFinite(Number(t.coord.x))&&Number.isFinite(Number(t.coord.y))):[],
  assignments:storedAssignments.map(a=>{
   const {attackType:_oldPerSourceType,...rest}=a;
   const legacyFake=a.role==='假攻';
   return {...rest,role:legacyFake?'主攻':(a.role||'主攻')};
  }),
  desiredArrivalAt:p.desiredArrivalAt||'',
  importedLegacy:false
 };
}
const oldTasks=Array.isArray(p.tasks)?p.tasks:[];
const legacyExplicitType=oldTasks.flatMap(t=>[t.attackType,...(Array.isArray(t.assignments)?t.assignments.map(a=>a.attackType):[])]).find(type=>ATTACK_TYPE_OPTIONS.includes(type));
const legacyAttackType=legacyExplicitType||(oldTasks.some(t=>t.role==='假攻'||(t.assignments||[]).some(a=>a.role==='假攻'))?'假攻':'真波');
const targets=[],targetByCoord=new Map(),assignments=[],assignmentByKey=new Map();
oldTasks.forEach((t,index)=>{
 const parsed=coordOf(t.targetCoord);
 if(parsed){
  const key=parsed.x+'|'+parsed.y;
  if(!targetByCoord.has(key)){
   const targetType=ATTACK_TYPE_OPTIONS.includes(t.attackType)?t.attackType:
    typeof t.isTrue==='boolean'?(t.isTrue?'真波':'假攻'):
    (t.role==='假攻'||(t.assignments||[]).some(a=>a.attackType==='假攻'||a.role==='假攻'))?'假攻':legacyAttackType;
   const target={id:uid(),name:t.taskLabel||('目標 '+(targets.length+1)),player:'',population:'',coord:parsed,order:targets.length+1,isTrue:targetType!=='假攻'};
   targetByCoord.set(key,target);targets.push(target);
  }
 }
 (t.assignments||[]).forEach(a=>{
  const key=(a.participantId||'')+'::'+(a.sourceCoord||'');
  const existing=assignmentByKey.get(key);
  if(existing){
   if(a.role==='破牆')existing.role='破牆';
   return;
  }
  const legacyRole=a.role||'主攻';
  const item={id:uid(),participantId:a.participantId,participantName:a.participantName||'參與者',sourceCoord:a.sourceCoord,tribe:a.tribe||'germanic',role:legacyRole==='假攻'?'主攻':legacyRole,slowestUnitKey:a.slowestUnitKey||'club1'};
  assignmentByKey.set(key,item);assignments.push(item);
 });
});
return {targets,assignments,desiredArrivalAt:oldTasks.find(t=>t.desiredArrivalAt)?.desiredArrivalAt||'',importedLegacy:oldTasks.length>0};
}
function parseSharedTargets(raw){
 const parser=window.__ttParseAttackTargets;
 if(typeof parser!=='function')throw Error('突襲任務目標解析器尚未載入，請重新整理頁面。');
 const parsed=parser(raw);
 return (parsed||[]).map(t=>{
  const coord=t.coord&&Number.isFinite(Number(t.coord.x))&&Number.isFinite(Number(t.coord.y))?{x:Number(t.coord.x),y:Number(t.coord.y)}:null;
  return coord?{id:uid(),name:String(t.name||''),player:String(t.player||''),alliance:String(t.alliance||''),tribe:String(t.tribe||''),population:String(t.population||''),resourceDistance:String(t.resourceDistance||''),coord,isTrue:true}:null;
 }).filter(Boolean);
}
function targetHtml(target,index){
 const coord=target.coord.x+'|'+target.coord.y;
 const details=[target.player,target.alliance,target.tribe,target.population?('Pop '+target.population):'',target.resourceDistance?('Resource-field distance '+target.resourceDistance):''].filter(Boolean).join(' · ');
 const isTrue=target.isTrue!==false;
 const typeLabel=isTrue?'🔥 真波':'❄ 假攻';
 return '<article class="ops-shared-target-row" data-shared-target="'+esc(target.id)+'"><span class="ops-target-order">'+String(index+1).padStart(2,'0')+'</span><button type="button" class="ops-target-type-btn '+(isTrue?'true':'false')+'" data-toggle-target-type data-target-id="'+esc(target.id)+'" aria-pressed="'+(isTrue?'true':'false')+'" title="點擊切換真波／假攻" aria-label="切換 '+esc(target.name||('目標 '+(index+1)))+' 真假波">'+typeLabel+'</button><div class="ops-shared-target-main"><b>'+esc(target.name||('Target '+(index+1)))+'</b>'+(details?'<small>'+esc(details)+'</small>':'')+'<small>('+esc(coord)+')</small></div><div class="ops-target-order-actions"><button type="button" class="secondary" data-move-target="up" data-target-id="'+esc(target.id)+'" '+(index===0?'disabled':'')+' aria-label="Move target up">↑</button><button type="button" class="secondary" data-move-target="down" data-target-id="'+esc(target.id)+'" '+(index===planningTargets.length-1?'disabled':'')+' aria-label="Move target down">↓</button><button type="button" class="secondary" data-remove-target="'+esc(target.id)+'" aria-label="Remove target">×</button></div></article>';
}
function renderTargets(){
const host=$('opsSharedTargetsList');
if(!host)return;
$('opsSharedTargetCount').textContent=String(planningTargets.length);
host.innerHTML=planningTargets.length?planningTargets.map(targetHtml).join(''):'<div class="ops-empty">Paste enemy village data above to build the shared attack order.</div>';
}
function renderSourcePicker(){
const select=$('opsPlanSource');
if(!select)return;
const current=select.value;
select.innerHTML='<option value="">Select a player and source village</option>'+sourceOptions(dashboardSnapshot);
if(current&&[...select.options].some(o=>o.value===current))select.value=current;
updateSlowestPicker();
}
function updateSlowestPicker(){
const sourceSelect=$('opsPlanSource'),unitSelect=$('opsPlanSlowest');
if(!sourceSelect||!unitSelect)return;
const raw=sourceSelect.value,split=raw.indexOf('::');
const village=split>0?sourceVillageFor(raw.slice(0,split),raw.slice(split+2)):null;
const selected=unitSelect.value;
const tribe=village?.tribe||'germanic';
unitSelect.innerHTML=unitOptions(tribe,selected||defaultSlowestUnit(village||{tribe}));
if(!unitSelect.value&&unitSelect.options.length)unitSelect.selectedIndex=0;
}
function scheduleForTarget(target,assignment){
const op=dashboardSnapshot?.operation||{};
const source=sourceVillageFor(assignment.participantId,assignment.sourceCoord);
const src=coordOf(assignment.sourceCoord),dst=target?.coord,unit=UNIT_SPEEDS[assignment.slowestUnitKey];
if(!source||!src||!dst||!unit)return {error:'來源、目標或兵種資料不完整'};
if(unit.tribe!=='siege'&&unit.tribe!==source.tribe)return {error:'最慢兵種與來源村莊種族不符'};
if(source.artifactBoots==='unspecified')return {error:'盟友尚未確認神器靴種類'};
const mapSize=Number(op.map_size)||401,limit=(mapSize-1)/2;
if(Math.abs(src.x)>limit||Math.abs(src.y)>limit||Math.abs(dst.x)>limit||Math.abs(dst.y)>limit)return {error:'座標超出地圖範圍'};
const dx0=Math.abs(src.x-dst.x),dy0=Math.abs(src.y-dst.y);
const dx=Math.min(dx0,Math.max(0,mapSize-dx0)),dy=Math.min(dy0,Math.max(0,mapSize-dy0));
const distance=Math.hypot(dx,dy);
const world=worldMovementMultiplier(op.world_speed);
const boots=source.artifactBoots==='large'?1.5:source.artifactBoots==='small_unique'?2:1;
const speed=unit.speed*world*boots,arena=Math.min(20,num(source.arenaLevel));
const hours=Math.min(distance,20)/speed+Math.max(distance-20,0)/(speed*(1+.2*arena));
const travelSeconds=Math.round(hours*3600);
if(!plannedArrivalAt||!Number.isFinite(Date.parse(plannedArrivalAt)))return {error:'尚未設定共同抵達時間'};
const arrivalOffsetSeconds=assignment.role==='破牆'?-1:0;
const arrivalEpoch=(Date.parse(plannedArrivalAt)/1000)+arrivalOffsetSeconds;
const sendEpoch=arrivalEpoch-travelSeconds;
const arrivalAt=new Date(arrivalEpoch*1000).toISOString(),sendAt=new Date(sendEpoch*1000).toISOString();
const timezone=op.server_timezone||'UTC';
return {
 distanceFields:Math.round(distance*1000)/1000,
 travelSeconds,
 arrivalOffsetSeconds,
 arrivalAt,sendAt,
 sendLabel:formatServerDateTime(sendAt,timezone),
 arrivalLabel:formatServerDateTime(arrivalAt,timezone),
 travelLabel:formatDurationSeconds(travelSeconds),
 unitLabel:unit.label,
 estimated:true
};
}
function assignmentHtml(assignment,index){
const source=sourceVillageFor(assignment.participantId,assignment.sourceCoord);
const participant=(dashboardSnapshot?.participants||[]).find(p=>p.participant_id===assignment.participantId);
const tribe=source?.tribe||assignment.tribe||'germanic';
const assignmentId=esc(assignment.id);
const schedules=planningTargets.map((target,targetIndex)=>{
 const calc=scheduleForTarget(target,assignment);
 return '<tr data-schedule-target="'+esc(target.id)+'"><td><b>'+(targetIndex+1)+'. '+esc(target.name||'Target')+'</b><small>('+esc(target.coord.x+'|'+target.coord.y)+')</small></td><td>'+ (calc.error?'<span class="ops-schedule-error">'+esc(calc.error)+'</span>':esc(calc.sendLabel))+'</td><td>'+ (calc.error?'—':esc(calc.arrivalLabel)+(calc.arrivalOffsetSeconds<0?'<small class="ops-breach-offset">'+esc(participantArrivalOffsetCopy(calc.arrivalOffsetSeconds))+'</small>':''))+'</td></tr>';
}).join('');
return '<article class="ops-plan-assignment" data-plan-assignment="'+assignmentId+'"><div class="ops-plan-assignment-head"><div><b>'+esc(participant?.display_name||assignment.participantName||'Participant')+' · '+esc(assignment.sourceCoord)+'</b><small>'+esc(artifactBootsLabel(source?.artifactBoots||'unspecified'))+' · 競技場 Lv.'+num(source?.arenaLevel)+'</small></div><button type="button" class="secondary" data-remove-plan-assignment="'+assignmentId+'">移除</button></div>'+
'<div class="ops-assignment-controls"><label>作戰角色<select data-plan-assignment-field="role" data-assignment-id="'+assignmentId+'">'+roleOptions(assignment.role)+'</select></label><label>本村最慢兵種<select data-plan-assignment-field="slowestUnitKey" data-assignment-id="'+assignmentId+'">'+unitOptions(tribe,assignment.slowestUnitKey)+'</select></label></div>'+
'<div class="ops-assignment-schedule-wrap"><table class="ops-assignment-schedule"><thead><tr><th>攻擊順序／目標</th><th>發兵時間（伺服器 24h）</th><th>抵達時間（伺服器 24h）</th></tr></thead><tbody>'+schedules+'</tbody></table></div></article>';
}
function renderAssignments(){
 $('opsSharedAssignmentsCount').textContent=String(planningAssignments.length);
 $('opsPlanAssignments').innerHTML=planningAssignments.length
  ?planningAssignments.map(assignmentHtml).join('')
  :'<div class="ops-empty">尚未加入盟友來源村莊。</div>';
}
function renderPlanner(data=dashboardSnapshot){
if(data&&data!==dashboardSnapshot)dashboardSnapshot=data;
if(!$('opsPlannerPanel'))return;
$('opsPlannerPanel').hidden=false;
if($('opsPlannerTimezone'))$('opsPlannerTimezone').textContent='伺服器時區：'+(dashboardSnapshot?.operation?.server_timezone||'UTC');
$('opsPlanArrival').value=plannedArrivalAt?isoToServerInput(plannedArrivalAt,dashboardSnapshot?.operation?.server_timezone||'UTC'):'';
$('opsPlanLegacyNotice').hidden=!legacyPlanningImported;
renderTargets();
renderSourcePicker();
renderAssignments();
}
function addPlanAssignment(){
const raw=$('opsPlanSource')?.value||'',split=raw.indexOf('::');
if(split<1){status('請先選擇已完成回報的盟友來源村。',true);return}
const participantId=raw.slice(0,split),sourceCoord=raw.slice(split+2);
const participant=(dashboardSnapshot?.participants||[]).find(p=>p.participant_id===participantId);
const source=sourceVillageFor(participantId,sourceCoord);
if(!participant||participant.revoked||!participant.report_updated_at||!source||source.artifactBoots==='unspecified'){
 status('這位盟友尚未完成可排程的資料回報，請先更新回報清單。',true);return;
}
if(planningAssignments.some(a=>a.participantId===participantId&&a.sourceCoord===sourceCoord)){status('這個盟友的來源村已經加入計畫。',true);return}
const role=$('opsPlanRole')?.value||'主攻';
const slowestUnitKey=$('opsPlanSlowest')?.value||defaultSlowestUnit(source);
planningAssignments.push({id:uid(),participantId,participantName:participant.display_name,sourceCoord,tribe:source.tribe,role,slowestUnitKey});
invalidatePlanningPreview();renderPlanner();
status('已將 '+participant.display_name+' 的來源村加入作戰計畫；系統會自動套用全部共同目標。');
}
function setPlanAssignmentField(e){
const select=e.target.closest('[data-plan-assignment-field]');if(!select)return;
const assignment=planningAssignments.find(a=>a.id===select.dataset.assignmentId);if(!assignment)return;
assignment[select.dataset.planAssignmentField]=select.value;
invalidatePlanningPreview();renderPlanner();
}
function buildParticipantPlans(){
const timezone=dashboardSnapshot?.operation?.server_timezone||'UTC';
return (dashboardSnapshot?.participants||[]).filter(p=>!p.revoked).map(p=>{
const tasks=[];
planningAssignments.filter(a=>a.participantId===p.participant_id).forEach(a=>{
planningTargets.forEach((target,index)=>{
 const calc=scheduleForTarget(target,a);
 const source=sourceVillageFor(a.participantId,a.sourceCoord);
 tasks.push({
  taskId:target.id,taskLabel:target.name||('Target '+(index+1)),taskType:'聯盟共同目標',
  attackOrder:index+1,targetName:target.name||'',targetPlayer:target.player||'',targetPopulation:target.population||'',
  attackType:target.isTrue===false?'假攻':'真波',
  role:a.role,targetCoord:target.coord.x+'|'+target.coord.y,sourceCoord:a.sourceCoord,
  slowestUnitKey:a.slowestUnitKey,slowestUnitLabel:UNIT_SPEEDS[a.slowestUnitKey]?.label||a.slowestUnitKey,
  sendAt:calc.error?'待確認':calc.sendLabel,arrivalAt:calc.error?'待確認':calc.arrivalLabel,
  arrivalOffsetSeconds:calc.arrivalOffsetSeconds||0,
  sendAtIso:calc.sendAt||null,arrivalAtIso:calc.arrivalAt||null,
  distanceFields:calc.distanceFields??null,travelSeconds:calc.travelSeconds??null,
  travelLabel:calc.travelLabel||'',estimated:!calc.error,notes:calc.error||'',
  artifactBoots:source?.artifactBoots||'unspecified',arenaLevel:num(source?.arenaLevel)
 });
});
});
return {participant_id:p.participant_id,plan_payload:{tasks}};
});
}
function calculatePlanning(){
if(busy)return;
if(!operationId||!dashboardSnapshot){status('請先開啟一份作戰計畫。',true);return}
plannedArrivalAt=localServerTimeToIso($('opsPlanArrival')?.value,dashboardSnapshot?.operation?.server_timezone||'UTC');
if(!planningTargets.length){status('請先建立並確認完整的共同攻擊目標清單。',true);return}
if(!plannedArrivalAt){status('請設定有效的共同抵達時間（伺服器時間）。',true);return}
if(!planningAssignments.length){status('請至少把一個已回報的盟友來源村加入計畫。',true);return}
for(const target of planningTargets){
 const coord=coordOf(target.coord.x+'|'+target.coord.y);
 if(!coord){status('目標 '+target.name+' 的座標不正確。',true);return}
}
let scheduleCount=0;
for(const assignment of planningAssignments){
 const participant=(dashboardSnapshot.participants||[]).find(p=>p.participant_id===assignment.participantId);
 const source=sourceVillageFor(assignment.participantId,assignment.sourceCoord);
 const unit=UNIT_SPEEDS[assignment.slowestUnitKey];
 if(!participant||participant.revoked||!participant.report_updated_at||!source){status('盟友 '+assignment.participantName+' 尚未完成有效回報，請更新名單。',true);return}
 if(source.artifactBoots==='unspecified'){status('玩家 '+assignment.participantName+' 尚未確認神器靴種類。',true);return}
 if(!unit||(unit.tribe!=='siege'&&unit.tribe!==source.tribe)){status('請確認 '+assignment.participantName+' 的最慢兵種符合來源村種族。',true);return}
 for(const target of planningTargets){
  const result=scheduleForTarget(target,assignment);
  if(result.error){status(assignment.participantName+' · '+target.coord.x+'|'+target.coord.y+'：'+result.error,true);return}
  scheduleCount++;
 }
}
planningCalculated=true;
$('opsPublishPlanning').disabled=false;
$('opsPlanningStatus').textContent='試算完成：'+planningAssignments.length+' 個盟友來源村 × '+planningTargets.length+' 個共同目標，共 '+scheduleCount+' 筆發兵時間。請檢查下方時間表，確認無誤後再發布／更新盟友計畫。';
status('自動試算完成，共 '+scheduleCount+' 筆出兵排程；尚未發布給盟友。');
}
async function savePlanning(){
if(busy)return;
if(!planningCalculated){status('請先按「自動試算所有出兵時間」，確認時間無誤後再發布。',true);return}
if(!operationId||!dashboardSnapshot){status('請先開啟一場作戰。',true);return}
plannedArrivalAt=localServerTimeToIso($('opsPlanArrival')?.value,dashboardSnapshot?.operation?.server_timezone||'UTC');
if(!planningTargets.length){status('請先貼上並解析所有敵方村莊目標。',true);return}
if(!plannedArrivalAt){status('請設定有效的共同抵達時間（伺服器時間）。',true);return}
if(!planningAssignments.length){status('請至少加入一個盟友來源村莊。',true);return}
for(const target of planningTargets){const c=coordOf(target.coord.x+'|'+target.coord.y);if(!c){status('目標 '+target.name+' 的座標不正確。',true);return}}
for(const a of planningAssignments){
const participant=(dashboardSnapshot.participants||[]).find(p=>p.participant_id===a.participantId);
const source=sourceVillageFor(a.participantId,a.sourceCoord),unit=UNIT_SPEEDS[a.slowestUnitKey];
if(!participant||participant.revoked||!source){status('來源村不存在或參與者私人網址已撤銷，請重新選擇。',true);return}
if(source.artifactBoots==='unspecified'){status('玩家 '+a.participantName+' 的 '+a.sourceCoord+' 尚未確認神器靴種類。',true);return}
if(!unit||(unit.tribe!=='siege'&&unit.tribe!==source.tribe)){status('請確認 '+a.participantName+' 的最慢兵種符合來源村種族。',true);return}
for(const target of planningTargets){const calc=scheduleForTarget(target,a);if(calc.error){status(a.participantName+' · '+target.coord.x+'|'+target.coord.y+'：'+calc.error,true);return}}
}
busy=true;$('opsPublishPlanning').disabled=true;
try{
const payload={
 schemaVersion:2,
 desiredArrivalAt:plannedArrivalAt,
 arrivalTimezone:dashboardSnapshot.operation?.server_timezone||'UTC',
 breachLeadSeconds:1,
 targetOrder:planningTargets.map((t,i)=>t.id),
 targets:planningTargets.map((t,i)=>({id:t.id,order:i+1,name:t.name,player:t.player,population:t.population,coord:t.coord,isTrue:t.isTrue!==false})),
 assignments:planningAssignments.map(a=>({...a,targets:planningTargets.map(t=>{
  const calc=scheduleForTarget(t,a);
  return {targetId:t.id,distanceFields:calc.distanceFields,travelSeconds:calc.travelSeconds,sendAt:calc.sendAt,arrivalAt:calc.arrivalAt,arrivalOffsetSeconds:calc.arrivalOffsetSeconds,estimated:true};
 })}))
};
const plans=buildParticipantPlans();
await rpc('save_travian_operation_planning',{p_operation_id:operationId,p_planning_payload:payload,p_participant_plans:plans});
legacyPlanningImported=false;
planningCalculated=false;
await dashboard(operationId);
$('opsPublishPlanning').disabled=true;
$('opsPlanningStatus').textContent='已發布最新計畫。盟友打開或重新整理自己的專屬連結，即可查看最新出兵順序與時間。';
status('已更新 '+planningAssignments.length+' 個盟友來源村的個人作戰計畫；盟友重新整理專屬連結即可執行。');
}catch(e){status(e.message,true)}finally{busy=false;$('opsPublishPlanning').disabled=!planningCalculated}
}
function participantReportEditReviewHtml(p){
 if(p.revoked||!p.report_updated_at)return '';
 const id=esc(p.participant_id),editState=String(p.report_edit_status||'none');
 if(editState==='pending'){
  const requested=p.report_edit_requested_at?' · '+esc(new Date(p.report_edit_requested_at).toLocaleString()):'';
  return '<div class="ops-report-edit-review is-pending"><small>盟友申請修改'+requested+'</small><div><button type="button" class="secondary" data-review-report-edit="approve" data-participant-id="'+id+'">核准一次修改</button><button type="button" class="secondary" data-review-report-edit="reject" data-participant-id="'+id+'">拒絕</button></div></div>';
 }
 if(editState==='approved')return '<small class="ops-report-edit-state is-approved">已核准一次修改，等待盟友重新提交</small>';
 if(editState==='rejected')return '<small class="ops-report-edit-state is-rejected">修改申請已拒絕</small>';
 return '<small class="ops-report-edit-state">回報已鎖定</small>';
}
async function reviewParticipantReportEdit(participantId,approve,button){
 if(busy)return;
 const participant=(dashboardSnapshot?.participants||[]).find(p=>String(p.participant_id)===String(participantId));
 if(!participant||participant.report_edit_status!=='pending')return;
 const name=participant.display_name||'這位盟友';
 const message=approve
  ?'核准「'+name+'」的一次修改？\n\n盟友重新提交一次後，回報會再次鎖定。'
  :'拒絕「'+name+'」的修改申請？\n\n盟友目前已提交的資料不會改變。';
 if(!confirm(message))return;
 busy=true;if(button)button.disabled=true;
 try{
  await rpc('review_travian_operation_participant_report_edit',{p_participant_id:participantId,p_approve:!!approve});
  const fresh=obj(await rpc('get_travian_operation_dashboard',{p_operation_id:operationId}));
  renderDashboard(fresh,{preservePlanning:true});
  status(approve?'已核准 '+name+' 一次修改；盟友重新整理私人頁面後即可編輯。':'已拒絕 '+name+' 的修改申請；原回報維持鎖定。');
 }catch(e){status(e.message,true)}
 finally{busy=false}
}
function renderTroopOverview(participants=[]){
 const live=(participants||[]).filter(p=>!p.revoked);
 const validReported=live.filter(p=>reportedSourceVillage(p));
 const submitted=live.filter(p=>!!p.report_updated_at);
 const villages=submitted.flatMap(p=>reportVillages(p).map(v=>({participant:p,village:v})));
 const troopTotal=villages.reduce((sum,row)=>{
  const units=TRIBE_UNITS[row.village.tribe]?.units||[];
  return sum+units.reduce((n,u)=>n+num(row.village.attackTroops?.[u.key]),0);
 },0);
 const ramTotal=villages.reduce((sum,row)=>sum+num(row.village.rams),0);
 const catapultTotal=villages.reduce((sum,row)=>sum+num(row.village.catapults),0);
 const set=(id,value)=>{const node=$(id);if(node)node.textContent=value};
 set('opsTroopMetricReported',validReported.length+' / '+live.length);
 set('opsTroopMetricVillages',villages.length.toLocaleString());
 set('opsTroopMetricArmy',troopTotal.toLocaleString());
 set('opsTroopMetricSiege',(ramTotal+catapultTotal).toLocaleString());
 set('opsTroopMetricSiegeDetail','衝撞車 '+ramTotal.toLocaleString()+' · 投石車 '+catapultTotal.toLocaleString());

 const html=[];
 live.forEach(participant=>{
  const name=esc(participant.display_name||'未命名盟友');
  if(!participant.report_updated_at){
   html.push('<tr class="ops-troop-pending-row"><td><b>'+name+'</b></td><td colspan="8">尚未回報兵力</td></tr>');
   return;
  }
  const sourceRows=reportVillages(participant);
  if(!sourceRows.length){
   html.push('<tr class="ops-troop-pending-row"><td><b>'+name+'</b></td><td colspan="8">已回報，但尚未填寫出兵村資料</td></tr>');
   return;
  }
  sourceRows.forEach(village=>{
   const tribe=TRIBE_UNITS[village.tribe]||TRIBE_UNITS.germanic;
   const units=tribe.units;
   const span=units.length||1;
   const shared='<td rowspan="'+span+'"><b>'+esc(village.coord||'座標未填')+'</b></td>'+
    '<td rowspan="'+span+'">'+esc(tribe.label)+'</td>';
   const siege='<td rowspan="'+span+'" class="ops-troop-number">'+num(village.rams).toLocaleString()+'</td>'+
    '<td rowspan="'+span+'" class="ops-troop-number">'+num(village.catapults).toLocaleString()+'</td>'+
    '<td rowspan="'+span+'" class="ops-troop-number">Lv. '+num(village.arenaLevel)+'</td>'+
    '<td rowspan="'+span+'">'+esc(artifactBootsLabel(village.artifactBoots))+'</td>';
   if(!units.length){
    html.push('<tr><td>'+name+'</td>'+shared+'<td>—</td><td class="ops-troop-number">0</td>'+siege+'</tr>');
    return;
   }
   units.forEach((unit,index)=>{
    html.push('<tr class="'+(index===0?'ops-troop-village-start':'')+'">'+
     (index===0?'<td rowspan="'+span+'"><b>'+name+'</b></td>'+shared:'')+
     '<td>'+esc(unit.label)+'</td>'+
     '<td class="ops-troop-number">'+num(village.attackTroops?.[unit.key]).toLocaleString()+'</td>'+
     (index===0?siege:'')+
    '</tr>');
   });
  });
 });
 const body=$('opsTroopOverviewTable');
 if(body)body.innerHTML=html.length?html.join(''):'<tr><td colspan="9">尚未新增參戰者。</td></tr>';
 set('opsTroopTotalArmy',troopTotal.toLocaleString());
 set('opsTroopTotalRams',ramTotal.toLocaleString());
 set('opsTroopTotalCatapults',catapultTotal.toLocaleString());
}

function renderDashboard(data,{preservePlanning=false}={}){
dashboardSnapshot=data||{};
cloudPrivateLinkIds=new Set();
planningCalculated=false;
if(!preservePlanning){
 const migrated=normalisePlanningPayload(data.planning_payload);
 planningTargets=migrated.targets;
 planningAssignments=migrated.assignments;
 plannedArrivalAt=migrated.desiredArrivalAt;
 legacyPlanningImported=migrated.importedLegacy;
}
const op=data.operation||{},ps=Array.isArray(data.participants)?data.participants:[];
const live=ps.filter(p=>!p.revoked),done=live.filter(p=>reportedSourceVillage(p));
const villageCount=live.reduce((n,p)=>n+reportVillages(p).length,0);
const assignedCount=planningAssignments.length;
const importedTasks=Array.isArray(data.planning_payload?.tasks)?data.planning_payload.tasks:[];
const isAttackTimerExport=data.planning_payload?.source==='attackTimerExport';
const exportedAssignmentCount=live.filter(p=>(p.plan_payload?.tasks||[]).length>0).length;
$('opsDashboardTitle').textContent=op.operation_name||'作戰計畫';
$('opsDashboardMeta').textContent=operationServerLabel(op)+' · '+(op.server_timezone||'UTC')+' · '+live.length+' 位盟友';
const opSummary=$('opsOperationSummary');
if(opSummary)opSummary.textContent=operationServerLabel(op)+' · '+(op.map_size||401)+' × '+(op.map_size||401)+' · '+(op.server_timezone||'UTC');
updateWorkflowCounts(data);
$('opsMetricReported').textContent=done.length+' / '+live.length;
$('opsMetricVillages').textContent=villageCount.toLocaleString();
$('opsMetricTasks').textContent=(isAttackTimerExport?importedTasks.length:planningTargets.length).toLocaleString();
$('opsMetricAssignments').textContent=(isAttackTimerExport?exportedAssignmentCount:assignedCount).toLocaleString();
$('opsMetricPending').textContent=Math.max(0,live.length-done.length).toLocaleString();
if($('opsPlannerTimezone'))$('opsPlannerTimezone').textContent='時間基準：'+(op.server_timezone||'UTC');
const tribeName=v=>TRIBE_UNITS[v.tribe]?.label||'日耳曼';
renderTroopOverview(ps);
$('opsParticipantsTable').innerHTML=live.length?live.map(p=>{
const rows=reportVillages(p);
const villageHtml=rows.length?rows.map(v=>'<div class="ops-report-village-meta"><b class="ops-report-village-coordinate">'+esc(v.coord||'座標未填')+'</b><div class="ops-report-village-facts"><span>競技場 Lv.'+num(v.arenaLevel)+'</span><span>'+esc(artifactBootsLabel(v.artifactBoots))+'</span><span>'+esc(tribeName(v))+'</span></div></div>').join(''):'<span class="ops-report-no-village">尚無出兵村資料</span>';
const reportCell=p.report_updated_at?'<div class="ops-report-status"><span class="ops-report-status-pill is-reported">已回報</span><time class="ops-report-status-time" datetime="'+esc(p.report_updated_at)+'">'+esc(new Date(p.report_updated_at).toLocaleString())+'</time></div>':'<div class="ops-report-status"><span class="ops-report-status-pill is-pending">尚未回報</span></div>';
return '<tr class="ops-participant-row"><td class="ops-participant-name-cell" data-label="盟友"><b class="ops-participant-name">'+esc(p.display_name)+'</b></td><td class="ops-participant-villages-cell" data-label="出兵村／基本資料">'+villageHtml+'</td><td class="ops-participant-status-cell" data-label="回報狀態">'+reportCell+'</td><td class="ops-participant-access-cell" data-label="專屬連結／權限" data-private-link-cell data-participant-id="'+esc(p.participant_id)+'">'+participantReportEditReviewHtml(p)+participantAccessHtml(p)+'</td></tr>';
}).join(''):'<tr class="ops-participant-empty-row"><td colspan="4">尚未新增參與者。</td></tr>';
$('opsDashboardPanel').hidden=false;
$('opsPlannerPanel').hidden=true;
if($('opsTargetStep'))$('opsTargetStep').hidden=true;
$('opsPlanningStatus').textContent=isAttackTimerExport?'突襲計畫提供共同目標；所有已保存有效出兵村資料的盟友都會自動取得整份目標清單。未回報兵量者一律以 CATA Time 估算，TS 與神器靴沿用常用名單設定。':'此作戰保留舊版計畫資料；新計畫請從突襲計畫匯出。';
$('opsPublishPlanning').disabled=true;
updateWorkflowCounts(data);
restorePrivateLinks(ps);
renderImportedPlanSummary(data);
}
async function publishExportedPlan(){
if(busy)return;
const data=dashboardSnapshot,plan=data?.planning_payload;
if(!operationId||!data||plan?.source!=='attackTimerExport'){status('目前沒有可發布的突襲計畫匯入資料。',true);return}
if(data.operation?.status==='closed'){status('這場作戰已關閉，無法再發布更新。',true);return}
const plans=buildExportedParticipantPlans(plan,(data.participants||[]).filter(p=>!p.revoked),data.operation||{});
const matched=plans.reduce((count,item)=>count+(item.plan_payload.tasks||[]).length,0);
if(!matched){status('目前沒有保存有效出兵村基本資料的盟友，無法計算個人行動時間。請先在常用發兵名單設定出兵村座標；不必回報兵量。',true);return}
const invalid=plans.flatMap(item=>item.plan_payload.tasks).find(task=>!task.estimated||!task.sendAtIso||!task.arrivalAtIso);
if(invalid){status('有任務無法計算發兵時間：'+(invalid.notes||invalid.taskLabel||'請檢查出兵村與目標座標。'),true);return}
const button=$('opsPublishExportedPlan');
busy=true;if(button)button.disabled=true;
if($('opsPublishExportedStatus'))$('opsPublishExportedStatus').textContent='正在為 '+plans.length+' 位盟友建立 '+matched+' 筆個人任務…';
status('正在發布／更新盟友的私人作戰計畫…');
try{
 await syncExportedPlanToParticipants(data);
 renderDashboard(dashboardSnapshot||data,{preservePlanning:true});
 status('已確認配對並發布 '+plans.length+' 位盟友、共 '+matched+' 筆個人任務（每位盟友收到完整目標清單）。');
 if($('opsPublishExportedStatus'))$('opsPublishExportedStatus').textContent='發布成功；盟友重新整理自己的私人連結即可看到最新作戰任務。';
}catch(e){
 status('發布失敗：'+e.message,true);
 if($('opsPublishExportedStatus'))$('opsPublishExportedStatus').textContent='發布失敗，盟友目前仍會看到上一版計畫。請修正後重試。';
}finally{
 busy=false;
 renderImportedPlanSummary(dashboardSnapshot||data);
}
}
async function dashboard(id,{preservePlanning=false}={}){
operationId=id;
if(preservePlanning){
 const timezone=dashboardSnapshot?.operation?.server_timezone||'UTC';
 const arrivalInput=$('opsPlanArrival')?.value;
 plannedArrivalAt=arrivalInput?localServerTimeToIso(arrivalInput,timezone):'';
}
status(preservePlanning?'正在更新盟友回報（保留目前作戰草稿）…':'正在讀取作戰總覽…');
try{
 const data=obj(await rpc('get_travian_operation_dashboard',{p_operation_id:id}));
 renderDashboard(data,{preservePlanning});
 status(preservePlanning
  ?'盟友回報已更新；請檢查每位盟友的出兵村與兵量摘要，再按「確認配對並發布到盟友個人頁」。'
  :'作戰資料已更新。');
}catch(e){status(e.message,true)}
}
async function refreshOps(){
try{
const rows=await rpc('list_travian_operations');
$('opsOperationsList').innerHTML=(rows||[]).length?rows.map(o=>{
const name=esc(o.operation_name),id=esc(o.id);
return '<div class="ops-operation-row"><div><b>'+name+'</b><small>'+esc(operationServerLabel(o))+' · '+num(o.participant_count)+' 人</small></div>'+
'<div class="ops-operation-actions"><button type="button" data-open-operation="'+id+'">管理</button>'+
'<button type="button" class="secondary ops-delete-operation" data-delete-operation="'+id+'" data-operation-name="'+name+'" aria-label="刪除整場作戰 '+name+'" title="永久刪除整場作戰">🗑 刪除作戰</button></div></div>';
}).join(''):'<div class="ops-empty">尚未建立作戰計畫。</div>'}
catch(e){$('opsOperationsList').innerHTML='<div class="ops-empty">無法取得作戰清單。</div>';status(e.message,true)}
}

function attackPlanOperationStorageKey(planId){return 'travianAttackPlanAllianceOperation:'+String(planId||'')}
async function exportAttackPlanToAlliance(plan){
if(busy)throw Error('另一項聯盟作戰操作正在執行，請稍後再試。');
const tasks=Array.isArray(plan?.tasks)?plan.tasks:[];
if(!tasks.length)throw Error('突襲計畫沒有可匯出的任務。');
if(!plan.planId)throw Error('突襲計畫識別碼遺失，請重新整理突襲計畫後再匯出。');
const currentUser=await user();
if(!currentUser){
 activate();mode('gate');
 $('opsGateMessage').textContent='請先使用頁面上方「雲端同步」登入，再從突襲計畫按「匯出至聯盟作戰」。';
 throw Error('請先登入雲端同步，再匯出聯盟作戰。');
}
const invalid=tasks.find(t=>!sourceCoordKey(t.sourceCoord)||!sourceCoordKey(t.targetCoord)||!t.sendAtIso||!t.arrivalAtIso);
if(invalid)throw Error('有任務缺少出發座標、目標座標或完整時間，請回突襲計畫確認後再匯出。');
busy=true;
let opId='',createdNew=false;
try{
 const key=attackPlanOperationStorageKey(plan.planId);
 opId=String(plan.operationId||'');
 if(!opId){try{opId=localStorage.getItem(key)||''}catch{}}
 let existing=null;
 if(opId){
  try{existing=obj(await rpc('get_travian_operation_dashboard',{p_operation_id:opId}));if(!existing.operation?.id||existing.operation.status==='closed')opId=''}catch{opId=''}
 }
 if(!opId){
  const created=obj(await rpc('create_travian_operation',{
   p_operation_name:String(plan.operationName||('OPERATION NIGHTFALL · '+new Date().toLocaleString('zh-TW',{hour12:false}))).slice(0,100),
   p_server_label:String(plan.serverLabel||'Asia 21 ×2').slice(0,80),
   p_world_speed:Number(plan.worldSpeed)||2,
   p_map_size:[401,801].includes(Number(plan.mapSize))?Number(plan.mapSize):401,
   p_server_timezone:String(plan.serverTimezone||'UTC'),
   p_participants:[]
  }));
  opId=String(created.operation_id||'');
  if(!opId)throw Error('建立聯盟作戰失敗：伺服器沒有回傳作戰 ID。');
  createdNew=true;existing={operation:{id:opId},participants:[]};
 }
 const payload={
  schemaVersion:3,source:'attackTimerExport',sourcePlanId:String(plan.planId),
  operationName:String(plan.operationName||('OPERATION NIGHTFALL · '+new Date().toLocaleString('zh-TW',{hour12:false}))),serverLabel:String(plan.serverLabel||''),
  worldSpeed:Number(plan.worldSpeed)||2,mapSize:[401,801].includes(Number(plan.mapSize))?Number(plan.mapSize):401,
  arrivalTimezone:String(plan.serverTimezone||'UTC'),assignmentMode:'allTargetsForEachConfiguredAlly',exportedAt:new Date().toISOString(),
  tasks:tasks.map((t,index)=>({...t,taskId:String(t.taskId||('task-'+(index+1))),attackOrder:index+1}))
 };
 const participants=Array.isArray(existing.participants)?existing.participants:[];
 const matchOperation=existing.operation||{world_speed:payload.worldSpeed,map_size:payload.mapSize,server_timezone:payload.arrivalTimezone};
 const participantPlans=buildExportedParticipantPlans(payload,participants,matchOperation);
 await rpc('save_travian_operation_planning',{p_operation_id:opId,p_planning_payload:payload,p_participant_plans:participantPlans});
 try{localStorage.setItem(key,opId)}catch{}
 window.__ttSetAttackPlanAllianceOperationId?.(opId);
 operationId=opId;
 await refreshOps();
 await dashboard(opId);
 activate();
 status(createdNew?'突襲計畫已匯出，請加入盟友並發送私人連結。':'突襲計畫已同步更新；原有盟友、私人連結與回報資料均保留。');
 return {operationId:opId,updated:!createdNew,taskCount:tasks.length,matchedParticipants:participantPlans.filter(p=>p.plan_payload.tasks.length).length};
}catch(e){
 if(createdNew&&opId){try{await rpc('delete_travian_operation',{p_operation_id:opId})}catch{}}
 throw e;
}finally{busy=false}
}
window.__ttExportAttackPlanToAlliance=exportAttackPlanToAlliance;

async function createOperation(e){
e.preventDefault();if(busy)return;
busy=true;$('opsCreateOperation').disabled=true;
try{
const data=obj(await rpc('create_travian_operation',{
p_operation_name:$('opsOperationName').value.trim(),p_server_label:$('opsServerLabel').value.trim(),
p_world_speed:Number($('opsWorldSpeed').value)||2,p_map_size:Number($('opsMapSize').value)||401,
p_server_timezone:$('opsServerTimezone').value,p_participants:[]
}));
operationId=data.operation_id||'';
await refreshOps();
if(operationId)await dashboard(operationId);
status('作戰計畫已建立。下一步請輸入盟友名稱；新增後可在下方回報總表複製固定個人網址。');
}catch(e2){status(e2.message,true)}
finally{busy=false;$('opsCreateOperation').disabled=false}
}
async function addParticipants({fromRoster=false}={}){
if(busy)return;
if(!operationId){status('請先建立並開啟一份作戰計畫。',true);return}
const raw=$('opsNewParticipantNames')?.value||'';
const typedNames=fromRoster?[]:[...new Map(raw.split(/[\n,，;；]+/).map(s=>s.replace(/^\s*[-*•\d.]+\s*/,'').trim()).filter(Boolean).map(name=>[name.toLocaleLowerCase(),name])).values()];
const selectedPlayers=selectedFrequentRoster();
const names=(fromRoster?selectedPlayers.map(p=>p.name):[...new Map([...typedNames,...selectedPlayers.map(p=>p.name)].map(name=>[name.toLocaleLowerCase(),name])).values()]).slice(0,100);
if(!names.length){status('請先勾選常用玩家，或輸入至少一位盟友名稱。',true);return}
busy=true;$('opsAddParticipants').disabled=true;
updateFrequentRosterSummary();
const created=[],previousRoster=frequentRoster;
try{
 const selectedByName=new Map(selectedPlayers.map(p=>[p.name.toLocaleLowerCase(),p]));
 let rosterChanged=false;
 for(const name of names){
  if(!frequentRoster.some(p=>p.name.toLocaleLowerCase()===name.toLocaleLowerCase())){
   frequentRoster=[...frequentRoster,{id:makeRosterId(),name,villages:[]}];
   rosterChanged=true;
  }
 }
 if(rosterChanged)await saveFrequentRoster();
 const rosterByName=new Map(frequentRoster.map(p=>[p.name.toLocaleLowerCase(),p]));
 for(const name of names){
  const savedPlayer=rosterByName.get(name.toLocaleLowerCase());
  const favorite=selectedByName.get(name.toLocaleLowerCase())||savedPlayer;
  const villages=(favorite?.villages||[]).map(v=>({villageName:v.name,coord:v.coord,arenaLevel:v.arenaLevel,artifactBoots:v.artifactBoots,hasArtifactBoots:v.artifactBoots!=='none',tribe:v.tribe}));
  const participant=obj(await rpc('add_travian_operation_player',{p_operation_id:operationId,p_roster_player_id:favorite.id,p_display_name:name,p_profile:{villages}}));
  created.push(participant);
 }
 if(!fromRoster)$('opsNewParticipantNames').value='';
 selectedFrequentPlayers.clear();selectedFrequentVillages.clear();renderFrequentRoster();
 await dashboard(operationId,{preservePlanning:true});
 rememberCreatedParticipantLinks(created);
 status(fromRoster?'已套用常用名單，並建立／更新 '+created.length+' 位盟友的專屬連結。':'已加入／更新 '+created.length+' 位盟友；每位玩家都使用固定個人網址，往後新增作戰會自動累積到同一個入口。');

}catch(e){
 if(!created.length&&frequentRoster!==previousRoster){frequentRoster=previousRoster;renderFrequentRoster()}
 if(created.length)rememberCreatedParticipantLinks(created);
 status((created.length?'已成功處理 '+created.length+' 位盟友；後續處理失敗：':'固定個人名單建立失敗：')+e.message,true);
 if(created.length)await dashboard(operationId,{preservePlanning:true});

}finally{busy=false;$('opsAddParticipants').disabled=false;updateFrequentRosterSummary()}
}
async function revoke(id){
if(!confirm('撤銷此參與者的專屬網址？撤銷後無法再讀取或提交。'))return;
try{await rpc('revoke_travian_operation_participant',{p_participant_id:id});forgetPrivateLink(id);await dashboard(operationId,{preservePlanning:true});status('已撤銷專屬網址。')}catch(e){status(e.message,true)}
}
async function deleteOperation(id,name,button){
if(busy)return;
const label=String(name||'這場作戰');
if(!confirm('確定要刪除整場「'+label+'」？\n\n這會永久刪除所有參與者、村莊與兵力回報、私人網址，以及全部任務／波次計畫。\n\n刪除後無法復原，所有專屬網址將立即失效。'))return;
busy=true;
if(button)button.disabled=true;
status('正在刪除整場作戰…');
try{
await rpc('delete_travian_operation',{p_operation_id:id});
forgetPrivateLinksForOperation(id);
if(operationId===id){
operationId='';dashboardSnapshot=null;planningTargets=[];planningAssignments=[];plannedArrivalAt='';legacyPlanningImported=false;planningCalculated=false;
$('opsDashboardPanel').hidden=true;

}
await refreshOps();
status('整場作戰「'+label+'」已永久刪除。');
}catch(e){status(e.message,true)}
finally{busy=false}
}
async function initCommander(){
 if(token()||playerToken())return;
 if(!client){if(token()||playerToken())return;mode('gate');$('opsGateMessage').textContent='雲端服務尚未載入，請重新整理頁面。';return}
 try{
  const u=await user();
  // A participant may open a private URL while commander auth is still resolving.
  // Never let a late auth response overwrite that participant portal.
  if(token()||playerToken())return;
  if(!u){mode('gate');$('opsGateMessage').textContent='尚未登入。請按「前往雲端登入」登入 Toolkit 雲端帳號；盟友參與者不需要登入，使用個人專屬網址即可。';return}
  commanderUserId=u.id||'';mode('commander');await loadFrequentRoster({silent:true});await refreshOps();
 }catch(e){
  if(token()||playerToken())return;
  mode('gate');$('opsGateMessage').textContent=e.message;
 }
}

// Keep the commander view in sync with cloud login/logout without requiring a page reload.
try{
 client?.auth?.onAuthStateChange?.((event,session)=>{
  if(!['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event))return;
  setTimeout(()=>{
   if(token()||playerToken())return;
   if(event==='SIGNED_OUT'||!session?.user){
    commanderUserId='';
    mode('gate');
    const message=$('opsGateMessage');
    if(message)message.textContent='尚未登入。請按「前往雲端登入」登入 Toolkit 雲端帳號；盟友參與者不需要登入，使用個人專屬網址即可。';
    return;
   }
   initCommander();
  },0);
 });
}catch(error){console.warn('[Alliance Operations] Auth state listener unavailable:',error)}
// 作戰資料只能由突襲計畫匯出建立；此頁不再提供獨立建立計畫入口。
$('opsOpenCloudLogin')?.addEventListener('click',()=>{$('v288-login-open')?.click()});
$('opsAddParticipants')?.addEventListener('click',addParticipants);
$('opsFrequentRosterAdd')?.addEventListener('click',()=>openFrequentRosterEditor());
$('opsFrequentRosterSearch')?.addEventListener('input',renderFrequentRoster);
$('opsFrequentRosterApply')?.addEventListener('click',applySelectedFrequentRoster);
$('opsFrequentRosterList')?.addEventListener('change',e=>{
 const player=e.target.closest('[data-roster-player-choice]');
 if(player){const id=player.dataset.rosterPlayerChoice;if(player.checked){selectedFrequentPlayers.add(id);const person=frequentRoster.find(p=>p.id===id);(person?.villages||[]).forEach(v=>selectedFrequentVillages.add(rosterKey(id,v.id)))}else{selectedFrequentPlayers.delete(id);const person=frequentRoster.find(p=>p.id===id);(person?.villages||[]).forEach(v=>selectedFrequentVillages.delete(rosterKey(id,v.id)))}renderFrequentRoster();return}
 const village=e.target.closest('[data-roster-village]');
 if(village){
  const playerId=village.dataset.rosterPlayer,key=rosterKey(playerId,village.dataset.rosterVillage);
  if(village.checked){selectedFrequentVillages.add(key);selectedFrequentPlayers.add(playerId)}
  else{selectedFrequentVillages.delete(key);if(![...selectedFrequentVillages].some(k=>k.startsWith(playerId+'::')))selectedFrequentPlayers.delete(playerId)}
  renderFrequentRoster();
 }
});
$('opsFrequentRosterList')?.addEventListener('click',async e=>{
 const portal=e.target.closest('[data-roster-portal]');
 if(portal){await createOrCopyFixedPlayerPortal(portal.dataset.rosterPortal,portal);return}
 const edit=e.target.closest('[data-roster-edit]'),remove=e.target.closest('[data-roster-delete]');
 if(edit){openFrequentRosterEditor(edit.dataset.rosterEdit);return}
 if(remove){const player=frequentRoster.find(p=>p.id===remove.dataset.rosterDelete);if(!player)return;if(!confirm('從常用名單刪除「'+player.name+'」及其保存的村莊？不會影響已建立的作戰或私人連結。'))return;const previous=frequentRoster;frequentRoster=frequentRoster.filter(p=>p.id!==player.id);selectedFrequentPlayers.delete(player.id);player.villages.forEach(v=>selectedFrequentVillages.delete(rosterKey(player.id,v.id)));try{await saveFrequentRoster();status('已從常用名單刪除「'+player.name+'」。')}catch(error){frequentRoster=previous;renderFrequentRoster();status('刪除常用玩家失敗：'+error.message,true)}}
});
$('opsFrequentRosterEditor')?.addEventListener('click',async e=>{
 if(e.target.closest('#opsRosterEditorClose')||e.target.closest('#opsRosterCancel')){closeFrequentRosterEditor();return}
 if(e.target.closest('#opsRosterAddVillage')){if(!rosterDraft)return;captureFrequentRosterEditor();rosterDraft.villages.push({id:'',name:'',coord:'',arenaLevel:0,artifactBoots:'none',tribe:'germanic'});renderFrequentRosterEditor();return}
 const remove=e.target.closest('[data-roster-remove-village]');if(remove&&rosterDraft){captureFrequentRosterEditor();rosterDraft.villages.splice(Number(remove.dataset.rosterRemoveVillage),1);renderFrequentRosterEditor();return}
 if(e.target.closest('#opsRosterSave'))await saveFrequentRosterEditor();
});
$('opsParticipantContent')?.addEventListener('click',async e=>{
 const submit=e.target.closest('[data-player-submit-report]');
 if(submit){await submitPlayerPortalReport(submit.dataset.playerSubmitReport,submit);return}
 const request=e.target.closest('[data-player-request-report-edit]');
 if(request){await requestPlayerPortalReportEdit(request.dataset.playerRequestReportEdit,request);return}
 const send=e.target.closest('[data-participant-plan-send]'),planHost=send?.closest('[data-player-plan]');
 if(send&&planHost){const context=window.__opsPlayerPortalContexts?.[planHost.dataset.playerPlan];if(!context)return;participantPlanTasks=Array.isArray(context.plan_payload?.tasks)?context.plan_payload.tasks:[];participantPlanOperation=context.operation||{};openParticipantPlanSendPage(send.dataset.participantPlanSend)}
});
$('opsParticipantContent')?.addEventListener('change',handlePlayerPortalVillageChange);
$('opsCalculatePlan')?.addEventListener('click',calculatePlanning);
$('opsSubmitReport')?.addEventListener('click',submitReport);
$('opsRequestReportEdit')?.addEventListener('click',requestParticipantReportEdit);
$('opsParticipantPlan')?.addEventListener('click',e=>{
 const send=e.target.closest('[data-participant-plan-send]');
 if(send)openParticipantPlanSendPage(send.dataset.participantPlanSend);
});
$('opsRefreshDashboard')?.addEventListener('click',()=>{if(operationId)dashboard(operationId,{preservePlanning:true})});
$('opsPublishExportedPlan')?.addEventListener('click',publishExportedPlan);
$('opsVillageCards')?.addEventListener('change',e=>{
const tribeSelect=e.target.closest('[data-village="tribe"]');if(!tribeSelect)return;
const card=tribeSelect.closest('[data-village-card]'),previous=card.dataset.currentTribe||'germanic';
let saved={};try{saved=JSON.parse(card.dataset.tribeTroops||'{}')}catch{}
saved[previous]=Object.fromEntries([...card.querySelectorAll('[data-attack-unit]')].map(input=>[input.dataset.attackUnit,num(input.value)]));
const next=tribeSelect.value,host=card.querySelector('[data-attack-grid]');
host.innerHTML=attackFields(next,saved[next]||{});
card.dataset.tribeTroops=JSON.stringify(saved);card.dataset.currentTribe=next;
});
$('opsOperationsList')?.addEventListener('click',e=>{const remove=e.target.closest('[data-delete-operation]');if(remove){deleteOperation(remove.dataset.deleteOperation,remove.dataset.operationName,remove);return}const b=e.target.closest('[data-open-operation]');if(b)dashboard(b.dataset.openOperation)});

$('opsParticipantsTable')?.addEventListener('click',e=>{
 const offsetStep=e.target.closest('[data-arrival-offset-step]');
 if(offsetStep){adjustParticipantArrivalOffset(offsetStep.dataset.participantId,Number(offsetStep.dataset.arrivalOffsetStep),offsetStep,false);return}
 const offsetReset=e.target.closest('[data-arrival-offset-reset]');
 if(offsetReset){adjustParticipantArrivalOffset(offsetReset.dataset.participantId,0,offsetReset,true);return}
 const fixedCopy=e.target.closest('[data-copy-player-portal-id]');
 if(fixedCopy){copyFixedPlayerPortalLink(fixedCopy.dataset.copyPlayerPortalId,fixedCopy);return}
 const fixedRevoke=e.target.closest('[data-revoke-player-portal]');
 if(fixedRevoke){revokeFixedPlayerPortal(fixedRevoke.dataset.revokePlayerPortal,fixedRevoke);return}
 const review=e.target.closest('[data-review-report-edit]');
 if(review){reviewParticipantReportEdit(review.dataset.participantId,review.dataset.reviewReportEdit==='approve',review);return}
 const view=e.target.closest('[data-view-participant-link]');
 if(view){toggleOriginalLink(view.dataset.viewParticipantLink,view);return}
 const copyButton=e.target.closest('[data-copy-original-link]');
 if(copyButton){copyOriginalParticipantLink(copyButton.dataset.copyOriginalLink);return}
 const syncLink=e.target.closest('[data-sync-private-link]');
 if(syncLink){syncParticipantPrivateLinkToCloud(syncLink.dataset.syncPrivateLink,syncLink);return}
 const register=e.target.closest('[data-register-original-link]');
 if(register){registerOriginalParticipantLink(register.dataset.registerOriginalLink,register.dataset.participantName,register);return}
 const b=e.target.closest('[data-revoke]');if(b)revoke(b.dataset.revoke);
});
$('opsParseTargets')?.addEventListener('click',()=>{
try{
 const parsed=parseSharedTargets($('opsTargetPaste')?.value||'');
 if(!parsed.length){status('突襲解析器沒有找到任何敵方村莊座標。',true);return}
 const existing=new Set(planningTargets.map(t=>t.coord.x+'|'+t.coord.y));
 const fresh=parsed.filter(t=>{const key=t.coord.x+'|'+t.coord.y;if(existing.has(key))return false;existing.add(key);return true});
 if(!fresh.length){status('貼上的目標都已存在，沒有重複加入。',true);return}
 planningTargets.push(...fresh);
 invalidatePlanningPreview();
 $('opsTargetPaste').value='';
 renderPlanner();
 status('已加入 '+fresh.length+' 個敵方村莊，攻擊順序已建立。');
}catch(e){status(e.message,true)}
});
$('opsClearTargetPaste')?.addEventListener('click',()=>{$('opsTargetPaste').value='';status('已清空目標貼上區。')});
$('opsClearTargets')?.addEventListener('click',()=>{
 if(!planningTargets.length)return;
 if(!confirm('確定清空整份共同目標清單？'))return;
 planningTargets=[];invalidatePlanningPreview();renderPlanner();status('共同目標清單已清空。');
});
$('opsSharedTargetsList')?.addEventListener('click',e=>{
 const typeToggle=e.target.closest('[data-toggle-target-type]');
 if(typeToggle){
  const target=planningTargets.find(item=>item.id===typeToggle.dataset.targetId);
  if(!target)return;
  target.isTrue=target.isTrue===false;
  invalidatePlanningPreview();
  renderTargets();
  renderAssignments();
  status('「'+(target.name||'目標村莊')+'」已標記為'+(target.isTrue?'真波':'假攻')+'；此標記會套用到所有盟友來源村。');
  return;
 }
 const move=e.target.closest('[data-move-target]');
 if(move){
  const index=planningTargets.findIndex(t=>t.id===move.dataset.targetId);
  const next=index+(move.dataset.moveTarget==='up'?-1:1);
  if(index<0||next<0||next>=planningTargets.length)return;
  [planningTargets[index],planningTargets[next]]=[planningTargets[next],planningTargets[index]];
  invalidatePlanningPreview();renderTargets();renderAssignments();return;
 }
 const remove=e.target.closest('[data-remove-target]');
 if(remove){planningTargets=planningTargets.filter(t=>t.id!==remove.dataset.removeTarget);invalidatePlanningPreview();renderTargets();renderAssignments();}
});
$('opsPlanArrival')?.addEventListener('change',()=>{
 const timezone=dashboardSnapshot?.operation?.server_timezone||'UTC';
 plannedArrivalAt=localServerTimeToIso($('opsPlanArrival').value,timezone);
 invalidatePlanningPreview();renderAssignments();
});
$('opsPlanSource')?.addEventListener('change',updateSlowestPicker);
$('opsAddPlanSource')?.addEventListener('click',addPlanAssignment);
$('opsPlanAssignments')?.addEventListener('click',e=>{
 const remove=e.target.closest('[data-remove-plan-assignment]');
 if(remove){planningAssignments=planningAssignments.filter(a=>a.id!==remove.dataset.removePlanAssignment);invalidatePlanningPreview();renderPlanner();}
});
$('opsPlanAssignments')?.addEventListener('change',setPlanAssignmentField);
$('opsPublishPlanning')?.addEventListener('click',savePlanning);
function setParticipantPortalShell(enabled){
 document.documentElement.classList.toggle('alliance-participant-portal',!!enabled);
 document.documentElement.lang=enabled?'en':'zh-Hant';
 const shellSelectors=['.v494-feature-grid','#ttCommandCenter','#v288-cloud-bar','.tool-tabs','.tool-tabs-hint','#v288-auth-modal','.tool-page:not(#allianceOpsPage)'];
 shellSelectors.forEach(selector=>document.querySelectorAll(selector).forEach(node=>{
  if(enabled)node.style.setProperty('display','none','important');
  else node.style.removeProperty('display');
 }));
}
function boot(){const t=token(),p=playerToken(),portal=!!(t||p);setParticipantPortalShell(portal);if(p){activate();loadPlayerPortal(p)}else if(t){activate();loadPortal(t)}else initCommander()}
window.addEventListener('hashchange',()=>{const t=token(),p=playerToken(),portal=!!(t||p);setParticipantPortalShell(portal);if(p){activate();loadPlayerPortal(p)}else if(t){activate();loadPortal(t)}else initCommander()});
boot();
})();
