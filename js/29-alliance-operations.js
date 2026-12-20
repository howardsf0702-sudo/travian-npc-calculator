/* V628 — manual task-to-village matching, source-aware timing and clean server labels. */
(function(){
'use strict';
const $=id=>document.getElementById(id),page=$('allianceOpsPage');
if(!page)return;
const client=window.__travianSupabaseClient||null;
let operationId='',busy=false,mappingDraftDirty=false,dashboardSnapshot=null,planningTargets=[],planningAssignments=[],plannedArrivalAt='',legacyPlanningImported=false,planningCalculated=false,commanderUserId='',linkActionBusy=false;
let participantPlanTasks=[],participantPlanOperation={},participantPlanCountdownInterval=null;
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
const makeUrl=t=>location.origin+location.pathname+location.search+'#alliance/'+t;
const obj=d=>Array.isArray(d)?d[0]||{}:d||{};
function status(s,error=false){const n=$('opsStatus');if(!n)return;n.textContent=s||'';n.classList.toggle('is-error',!!error);n.classList.toggle('is-success',!!s&&!error)}
function mode(m){$('opsGate').hidden=m!=='gate';$('opsCommanderPanel').hidden=m!=='commander';$('opsParticipantPanel').hidden=m!=='participant'}
function activate(){document.querySelector('.tool-tab[data-page="allianceOpsPage"]')?.click()}
async function rpc(name,args={}){if(!client)throw Error(token()?'Cloud service is unavailable. Please refresh this page.':'雲端服務尚未載入。');const {data,error}=await client.rpc(name,args);if(error)throw Error(error.message||'Database error');return data}
async function user(){if(!client?.auth?.getUser)return null;const {data,error}=await client.auth.getUser();if(error)throw Error(error.message);return data?.user||null}
async function copy(v){try{await navigator.clipboard.writeText(v);status('已複製專屬網址。')}catch{const t=document.createElement('textarea');t.value=v;document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();status(ok?'已複製專屬網址。':'複製失敗，請手動選取網址。',!ok)}}
function linkList(rows,persist=true){
 const valid=(rows||[]).filter(p=>p&&(p.participant_id||p.id)&&/^[0-9a-f]{64}$/i.test(String(p.token||'')));
 const stored=!persist||!valid.length||rememberPrivateLinks(valid,operationId);
 $('opsGeneratedLinks').innerHTML=valid.map(p=>{const u=makeUrl(p.token);return '<div class="ops-link-row"><div><b>'+esc(p.display_name)+'</b><small>'+esc(u)+'</small></div><button type="button" class="secondary" data-copy-link="'+esc(u)+'">複製網址</button></div>'}).join('');
 $('opsGeneratedLinksWrap').hidden=!valid.length;
 return stored;
}
function restorePrivateLinks(participants){
 const rows=(participants||[]).filter(p=>!p.revoked).map(p=>({...p,token:savedPrivateToken(p.participant_id)})).filter(p=>p.token);
 linkList(rows,false);
}
function savedPrivateUrl(participantId,opId=operationId){
 const entry=readPrivateLinkStore()[participantId];
 if(!entry||entry.operation_id!==opId||!/^[0-9a-f]{64}$/i.test(String(entry.token||'')))return '';
 return String(entry.url||makeUrl(entry.token));
}
function participantAccessHtml(p){
 if(p.revoked)return '—';
 const id=esc(p.participant_id),url=savedPrivateUrl(p.participant_id);
 const linkControl=url
  ?'<button class="secondary" type="button" data-view-participant-link="'+id+'">查看原始網址</button><div class="ops-participant-link-detail" data-private-link-detail hidden><code>'+esc(url)+'</code><button class="secondary" type="button" data-copy-original-link="'+id+'">複製網址</button></div><small>原始網址已保存在這台裝置</small>'
  :'<button class="secondary" type="button" data-register-original-link="'+id+'" data-participant-name="'+esc(p.display_name)+'">登錄原始網址</button><small>貼上當初傳給盟友的網址；不會更換或撤銷舊網址</small>';
 return '<div class="ops-participant-access">'+linkControl+'<button class="secondary" type="button" data-revoke="'+id+'">撤銷網址</button></div>';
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
  const stored=rememberPrivateLinks([{participant_id:id,display_name:label,token:match[1].toLowerCase(),url}],operationId);
  await dashboard(operationId,{preservePlanning:true});
  if(stored)status('已驗證並保存「'+label+'」當初的原始私人網址；網址本身沒有變更。');
  else status('網址驗證成功，但瀏覽器不允許保存。請複製並另行保存原始網址。',true);
 }catch(e){status(e.message||'網址驗證失敗。請確認貼上的網址確實屬於這位參與者。',true)}
 finally{linkActionBusy=false;if(button)button.disabled=false}
}
const TRIBE_UNITS={
germanic:{label:'日耳曼',units:[{key:'club1',label:'棍棒兵'},{key:'knight1',label:'條頓騎士'}]},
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
return ({none:'無神器靴',large:'大型神器靴 ×1.5',small_unique:'小型／唯一神器靴 ×2',unspecified:'舊回報待確認'})[value]||'舊回報待確認';
}
const EN_UNIT_LABELS={club1:'Club Swingers',knight1:'Teutonic Knights',swordsman:'Swordsmen',theutates:'Theutates Thunder',haeduan:'Haeduans',imperian:'Imperians',imperatoris:'Equites Imperatoris',caesaris:'Equites Caesaris',rams:'Rams',catapults:'Catapults'};
function attackFields(tribe,values={}){
return (TRIBE_UNITS[tribe]||TRIBE_UNITS.germanic).units.map(u=>'<label>'+esc(EN_UNIT_LABELS[u.key]||u.label)+'<input data-attack-unit="'+u.key+'" type="number" min="0" inputmode="numeric" value="'+esc(values[u.key]??0)+'"/></label>').join('');
}
function villageCard(v={}){
v=normaliseVillage(v);
const select=(key,items,value)=>'<select data-village="'+key+'">'+items.map(a=>'<option value="'+a[0]+'" '+(String(value??a[0])===String(a[0])?'selected':'')+'>'+a[1]+'</option>').join('')+'</select>';
return '<section class="ops-village-card" data-village-card data-current-tribe="'+esc(v.tribe)+'" data-tribe-troops="{}">'+
'<div class="ops-village-grid">'+
'<label>Attack Village Coordinates (x|y)<input data-village="coord" value="'+esc(v.coord||'')+'" placeholder="-20|35"/></label>'+
'<label>Tournament Square Level<input data-village="arena" type="number" min="0" max="20" inputmode="numeric" value="'+esc(v.arenaLevel??0)+'"/></label>'+
'<label>Hero Boots'+select('artifactBoots',[['unspecified','Please select'],['none','No Boots'],['large','Large Boots ×1.5'],['small_unique','Small / Unique Boots ×2']],v.artifactBoots)+'</label>'+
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
return {coord:String(g('coord')?.value||'').trim(),x:c?.x??null,y:c?.y??null,
arenaLevel:Math.min(20,num(g('arena')?.value)),artifactBoots:g('artifactBoots')?.value||'unspecified',
hasArtifactBoots:g('artifactBoots')?.value!=='none'&&g('artifactBoots')?.value!=='unspecified',
tribe,attackTroops,rams:num(g('rams')?.value),catapults:num(g('catapults')?.value)};
}
function readVillages(){
return [...document.querySelectorAll('#opsVillageCards [data-village-card]')].map(cardValues)
.filter(v=>v.coord||v.arenaLevel||v.hasArtifactBoots||Object.values(v.attackTroops).some(Boolean)||v.rams||v.catapults);
}
function showVillages(rows){
const host=$('opsVillageCards');
host.innerHTML=villageCard((rows||[])[0]||{});
}
const EN_ROLE_LABELS={'破牆':'Wall Breaker','主攻':'Main Attack','後續攻擊':'Follow-up Attack','清兵':'Clear Defenders','攻城':'Siege','支援':'Support'};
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
 const host=$('opsParticipantPlan');if(!host)return;
 host.querySelectorAll('[data-plan-send-countdown]').forEach(node=>{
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
function renderPlan(plan,operation={},fallbackSourceCoord=''){
 if(participantPlanCountdownInterval){clearInterval(participantPlanCountdownInterval);participantPlanCountdownInterval=null}
 participantPlanTasks=Array.isArray(plan?.tasks)?plan.tasks:[];
 participantPlanOperation=operation||{};
 const timezone=operation?.server_timezone||'UTC';
 const tasks=participantPlanTasks;
 $('opsParticipantPlan').innerHTML=tasks.length?'<div class="ops-plan-list">'+tasks.map((t,index)=>{
  const role=EN_ROLE_LABELS[t.role]||EN_ROLE_LABELS[t.taskType]||t.role||t.taskType||'Unassigned';
  const attackType=t.attackType==='假攻'?'Fake Attack':'Real Wave';
  const unitKey=Object.keys(UNIT_SPEEDS).find(k=>UNIT_SPEEDS[k].label===t.slowestUnitLabel);
  const slowest=EN_UNIT_LABELS[unitKey]||t.slowestUnitLabel||'Not specified';
  const order=t.attackOrder?'#'+String(t.attackOrder).padStart(2,'0')+' · ':'';
  const target=t.targetName||t.taskLabel||'Attack Target';
  const targetCoord=coordOf(t.targetCoord);
  const sourceCoord=t.sourceCoord||fallbackSourceCoord||'';
  const sendIso=participantPlanIso(t,'sendAt',timezone);
  const arrivalIso=participantPlanIso(t,'arrivalAt',timezone);
  const sendServer=sendIso?formatServerDateTime(sendIso,timezone):'Not scheduled';
  const arrivalServer=arrivalIso?formatServerDateTime(arrivalIso,timezone):'Not scheduled';
  const sendParts=sendServer.split(' ');
  const arrivalParts=arrivalServer.split(' ');
  const offset=Number(t.arrivalOffsetSeconds)||0;
  const sendEpoch=sendIso?Math.floor(Date.parse(sendIso)/1000):'';
  return '<article class="ops-plan-task" data-participant-plan-task="'+index+'">'+
   '<div class="ops-plan-task-heading"><b>'+esc(order+target)+' · '+esc(attackType)+' · '+esc(role)+'</b></div>'+
   '<div class="ops-plan-task-meta"><span>Target: '+esc(targetCoord?targetCoord.x+'|'+targetCoord.y:t.targetCoord||'—')+'</span><span>Source Village: '+esc(sourceCoord||'—')+'</span></div>'+
   '<div class="ops-plan-task-meta"><span>Slowest Unit: '+esc(slowest)+'</span>'+(t.estimated?'<span>Travel: '+esc(t.travelLabel||'')+'</span>':'')+'</div>'+
   '<div class="ops-plan-times">'+
    '<div class="ops-plan-time-cell"><small>Send Date (Server)</small><b>'+esc(sendParts[0]||'—')+'</b><strong>'+esc(sendParts[1]||'Not scheduled')+'</strong></div>'+
    '<div class="ops-plan-time-cell"><small>Arrival Date (Server)</small><b>'+esc(arrivalParts[0]||'—')+'</b><strong>'+esc(arrivalParts[1]||'Not scheduled')+'</strong>'+(offset<0?'<small class="ops-plan-breach-note">1 sec before main attack</small>':'')+'</div>'+
   '</div>'+
   '<div class="ops-plan-countdown-row"><span>Time until send (Server)</span><strong data-plan-send-countdown data-send-epoch="'+esc(sendEpoch)+'">'+(sendEpoch!==''?participantCountdownText(sendEpoch*1000):'Not scheduled')+'</strong></div>'+
   (t.notes?'<small class="ops-plan-task-notes">'+esc(t.notes)+'</small>':'')+
   '<div class="ops-plan-send-actions"><button type="button" class="ops-plan-send-btn" data-participant-plan-send="'+index+'" '+(!targetCoord?'disabled':'')+'>🚀 Send</button><small>Target coordinates are prefilled. Confirm the source village and troop quantities in the game before sending.</small></div>'+
  '</article>';
 }).join('')+'</div>':'<div class="ops-empty">The commander has not published your personal operation plan yet.</div>';
 if(tasks.length){
  participantPlanCountdownInterval=setInterval(updateParticipantPlanCountdowns,1000);
  updateParticipantPlanCountdowns();
 }
}

async function loadPortal(t){
mode('participant');$('opsParticipantLoading').hidden=false;$('opsParticipantContent').hidden=true;
status('Loading your private operation portal…');
try{
const p=obj(await rpc('get_travian_operation_participant',{p_token:t})),member=p.participant||{},op=p.operation||{};
$('opsParticipantTitle').textContent=String(op.operation_name||'Alliance Operation').replaceAll('聯盟作戰','Alliance Operation').replaceAll('聯盟戰役','Alliance Campaign');
$('opsParticipantMeta').textContent=(member.display_name||'Participant')+' · '+operationServerLabel(op)+' · '+(op.server_timezone||'UTC');
const profile=member.profile_payload||{},army=member.army_payload||{},pv=Array.isArray(profile.villages)?profile.villages:[],av=Array.isArray(army.villages)?army.villages:[];
const firstProfile=pv[0]||{},firstArmy=av.find(v=>v.coord&&v.coord===firstProfile.coord)||av[0]||{};
showVillages([{...firstProfile,...firstArmy}]);
const participantSourceCoord=pv[0]?.coord||av[0]?.coord||'';
$('opsParticipantReportTime').textContent=member.report_updated_at?'Last submitted: '+new Date(member.report_updated_at).toLocaleString('en-US'):'Not submitted yet';
renderPlan(member.plan_payload,op,participantSourceCoord);
$('opsParticipantLoading').hidden=true;$('opsParticipantContent').hidden=false;
status('Your private page is ready. Other participants’ information is not visible here.');
}catch(e){$('opsParticipantLoading').textContent='This private link is invalid, revoked, or the operation has ended. Please contact your commander.';status(e.message,true)}
}
async function submitReport(){
if(busy)return;
const rows=readVillages();
if(!rows.length){status('Please enter your village information.',true);return}
if(!coordOf(rows[0].coord)){status('Enter valid village coordinates, for example -20|35.',true);return}
if(rows[0].artifactBoots==='unspecified'){status('Please select your Hero Boots option.',true);return}
busy=true;$('opsSubmitReport').disabled=true;
try{
const v=rows[0];
const profile={villages:[{coord:v.coord,x:v.x,y:v.y,arenaLevel:v.arenaLevel,artifactBoots:v.artifactBoots,hasArtifactBoots:v.hasArtifactBoots}]};
const army={villages:[{coord:v.coord,tribe:v.tribe,attackTroops:v.attackTroops,rams:v.rams,catapults:v.catapults}],submittedAt:new Date().toISOString()};
await rpc('submit_travian_operation_participant_report',{p_token:token(),p_profile:profile,p_army:army});
$('opsParticipantReportTime').textContent='Last submitted: '+new Date().toLocaleString('en-US');
status('Your village and troop report has been submitted successfully.');
}catch(e){status(e.message,true)}finally{busy=false;$('opsSubmitReport').disabled=false}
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
function taskManualMapping(plan,taskId){
return (Array.isArray(plan?.manualAssignments)?plan.manualAssignments:[]).find(m=>String(m.taskId)===String(taskId))||null;
}
function findAutomaticTaskMatch(task,participants){
const key=sourceCoordKey(task.sourceCoord);if(!key)return null;
for(const participant of (participants||[]).filter(p=>!p.revoked&&p.report_updated_at)){
 const village=reportVillages(participant).find(v=>sourceCoordKey(v.coord)===key&&v.artifactBoots!=='unspecified');
 if(village)return {participant,village,manual:false};
}
return null;
}
function resolveExportTaskMapping(task,plan,participants){
const manual=taskManualMapping(plan,String(task.taskId||task.id||''));
if(manual){
 if(!manual.participant_id)return null;
 const participant=(participants||[]).find(p=>p.participant_id===manual.participant_id&&!p.revoked&&p.report_updated_at);
 if(!participant)return null;
 const key=sourceCoordKey(manual.sourceCoord);
 const village=reportVillages(participant).find(v=>sourceCoordKey(v.coord)===key&&v.artifactBoots!=='unspecified');
 return village?{participant,village,manual:true}:null;
}
return findAutomaticTaskMatch(task,participants);
}
function calculateExportTaskForVillage(task,village,plan,operation,manual){
const sourceCoord=sourceCoordKey(village?.coord),source=coordOf(sourceCoord),target=coordOf(task.targetCoord);
const originalSourceCoord=sourceCoordKey(task.originalSourceCoord||task.sourceCoord);
if(!source||!target)return {...task,sourceCoord,originalSourceCoord,manuallyAssigned:!!manual,notes:'出發村或目標座標無效，請回突襲計畫檢查。'};
const mapSize=Number(operation?.map_size)||Number(plan?.mapSize)||401,limit=(mapSize-1)/2;
if(Math.abs(source.x)>limit||Math.abs(source.y)>limit||Math.abs(target.x)>limit||Math.abs(target.y)>limit)
 return {...task,sourceCoord,originalSourceCoord,manuallyAssigned:!!manual,notes:'出兵村或目標座標超出地圖範圍，請確認座標。'};
const dx0=Math.abs(source.x-target.x),dy0=Math.abs(source.y-target.y);
const dx=Math.min(dx0,Math.max(0,mapSize-dx0)),dy=Math.min(dy0,Math.max(0,mapSize-dy0));
const distance=Math.hypot(dx,dy);
const slowSpeed=Number(plan?.matchingSlowSpeed||task.slowestUnitSpeed)||3;
const world=worldMovementMultiplier(operation?.world_speed||plan?.worldSpeed||2);
const boots=village.artifactBoots==='large'?1.5:village.artifactBoots==='small_unique'?2:1;
const arena=Math.min(20,num(village.arenaLevel));
const effectiveSpeed=slowSpeed*world*boots;
const hours=Math.min(distance,20)/effectiveSpeed+Math.max(distance-20,0)/(effectiveSpeed*(1+.2*arena));
const travelSeconds=Math.round(hours*3600);
const arrivalEpoch=Date.parse(task.arrivalAtIso||task.arrivalAt||'');
if(!Number.isFinite(arrivalEpoch))return {...task,sourceCoord,originalSourceCoord,manuallyAssigned:!!manual,notes:'缺少有效抵達時間，請回突襲計畫重新匯出。'};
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
 manuallyAssigned:!!manual,
 distanceFields:Math.round(distance*1000)/1000,
 travelSeconds,
 travelLabel:formatDurationSeconds(travelSeconds),
 sendAtIso:sendIso,
 arrivalAtIso:arrivalIso,
 sendAt:formatServerDateTime(sendIso,timezone),
 arrivalAt:formatServerDateTime(arrivalIso,timezone),
 arenaLevel:arena,
 artifactBoots:village.artifactBoots||'none',
 matchingSlowSpeed:slowSpeed,
 estimated:true,
 notes:''
};
}
function buildExportTaskMappingSummary(plan,participants){
const tasks=Array.isArray(plan?.tasks)?plan.tasks:[];
let automatic=0,manual=0,unmatched=0;
const people=(participants||[]).filter(p=>!p.revoked);
tasks.forEach(task=>{
 const mapping=resolveExportTaskMapping(task,plan,people);
 if(!mapping)unmatched++;
 else if(mapping.manual)manual++;
 else automatic++;
});
return {automatic,manual,assigned:automatic+manual,unmatched};
}
function exportTaskMappingOptions(participants,selectedValue){
const options=(participants||[]).filter(p=>!p.revoked&&p.report_updated_at).flatMap(p=>
 reportVillages(p).filter(v=>sourceCoordKey(v.coord)&&v.artifactBoots!=='unspecified').map(v=>{
  const value=p.participant_id+'::'+sourceCoordKey(v.coord);
  const label=p.display_name+' · '+sourceCoordKey(v.coord)+' · 競技場 Lv.'+num(v.arenaLevel)+' · '+artifactBootsLabel(v.artifactBoots);
  return '<option value="'+esc(value)+'" '+(value===selectedValue?'selected':'')+'>'+esc(label)+'</option>';
 })
).join('');
return '<option value="" '+(!selectedValue?'selected':'')+'>未配對／暫不發布</option>'+options;
}
function renderExportTaskMappings(data){
const wrap=$('opsExportTaskMappingWrap'),list=$('opsExportTaskMappingList'),speedInput=$('opsExportMappingSlowSpeed');
const plan=data?.planning_payload;
if(!wrap||!list)return;
if(plan?.source!=='attackTimerExport'){wrap.hidden=true;list.innerHTML='';return}
wrap.hidden=false;
const tasks=Array.isArray(plan.tasks)?plan.tasks:[];
const participants=(data.participants||[]).filter(p=>!p.revoked&&p.report_updated_at);
const mappingRows=tasks.map((task,index)=>{
 const taskId=String(task.taskId||task.id||('task-'+(index+1)));
 const manual=taskManualMapping(plan,taskId);
 const automatic=manual?null:findAutomaticTaskMatch(task,participants);
 const selected=manual?(manual.participant_id?manual.participant_id+'::'+sourceCoordKey(manual.sourceCoord):''):(automatic?automatic.participant.participant_id+'::'+sourceCoordKey(automatic.village.coord):'');
 const mode=manual?(manual.participant_id?'手動指定':'暫不分配'):(automatic?'座標自動配對':'尚未配對');
 return '<article class="ops-export-task-map-row">'+
  '<div class="ops-export-task-map-info"><b>'+(index+1)+'. '+esc(task.taskLabel||task.targetName||'目標任務')+'</b>'+
  '<small>GT Start：'+esc(sourceCoordKey(task.originalSourceCoord||task.sourceCoord)||'未辨識')+'　→　目標：'+esc(sourceCoordKey(task.targetCoord)||task.targetCoord||'—')+'</small>'+
  '<small class="ops-export-task-map-mode">'+mode+'</small></div>'+
  '<label>負責盟友／實際出兵村<select data-export-task-mapping="'+esc(taskId)+'">'+exportTaskMappingOptions(participants,selected)+'</select></label>'+
 '</article>';
}).join('');
list.innerHTML=mappingRows||'<div class="ops-empty">目前沒有可配對的任務。</div>';
if(speedInput){
 const suggested=Number(plan.matchingSlowSpeed||tasks.find(t=>Number(t.slowestUnitSpeed)>0)?.slowestUnitSpeed)||3;
 if(document.activeElement!==speedInput)speedInput.value=String(plan.matchingSlowSpeed||suggested);
}
}
function buildExportedParticipantPlans(plan,participants,operation={}){
const tasks=Array.isArray(plan?.tasks)?plan.tasks:[];
const assignments=tasks.map(task=>{
 const resolved=resolveExportTaskMapping(task,plan,participants);
 if(!resolved)return null;
 return {participant_id:resolved.participant.participant_id,task:calculateExportTaskForVillage(task,resolved.village,plan,operation,resolved.manual)};
}).filter(Boolean);
return (participants||[]).filter(p=>!p.revoked).map(p=>{
 const assigned=assignments.filter(item=>item.participant_id===p.participant_id).map(item=>({
  ...item.task,
  taskId:String(item.task.taskId||item.task.id||uid()),
  attackType:item.task.attackType==='假攻'?'假攻':'真波',
  role:item.task.role|| (item.task.attackType==='假攻'?'假攻':'主攻'),
  estimated:item.task.estimated===true
 })).sort((a,b)=>{
  const ae=Date.parse(a.sendAtIso||'')||0,be=Date.parse(b.sendAtIso||'')||0;
  return ae-be||Number(a.attackOrder||0)-Number(b.attackOrder||0);
 });
 return {participant_id:p.participant_id,plan_payload:{schemaVersion:1,sourcePlanId:plan.sourcePlanId||'',tasks:assigned}};
});
}
function attackPlanParticipantSyncChanged(participants,plans){
const byId=new Map((participants||[]).map(p=>[p.participant_id,p]));
return (plans||[]).some(item=>{
 const current=byId.get(item.participant_id)?.plan_payload||{};
 const currentTasks=Array.isArray(current.tasks)?current.tasks:[];
 return JSON.stringify(currentTasks)!==JSON.stringify(item.plan_payload.tasks||[]);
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
const pending=mappingDraftDirty||attackPlanParticipantSyncChanged(people,proposedPlans);
node.hidden=false;
node.textContent='已匯入 '+tasks.length+' 筆任務；自動配對 '+counts.automatic+' 筆、手動配對 '+counts.manual+' 筆；已分配 '+counts.assigned+' 筆至 '+matchedPeople+' 位盟友；尚有 '+counts.unmatched+' 筆未配對。'+(pending?'目前狀態：待發布。':'目前狀態：已發布。');
if(button)button.disabled=counts.assigned===0||data?.operation?.status==='closed';
if(actionStatus)actionStatus.textContent=counts.assigned
 ?'已配對 '+counts.assigned+' 筆。確認每筆任務的盟友與出兵村後，按「發布／更新盟友作戰計畫」。更換出兵村時，系統會依該村競技場與神器靴重新計算發兵時間，保留原定抵達時間。'
 :'請在「任務配對／出兵村指派」區，為每筆任務選擇已回報的盟友與實際出兵村；目前沒有已分配任務。';
}
const ROLE_OPTIONS=['破牆','主攻','後續攻擊','清兵','攻城','支援'];
const ATTACK_TYPE_OPTIONS=['真波','假攻'];
const UNIT_SPEEDS={
club1:{label:'棍棒兵',speed:7,tribe:'germanic'},knight1:{label:'條頓騎士',speed:9,tribe:'germanic'},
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
 const reported=live.filter(p=>p.report_updated_at&&reportVillages(p).some(v=>coordOf(v.coord)&&v.artifactBoots!=='unspecified'));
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
  return coord?{id:uid(),name:String(t.name||''),player:String(t.player||''),population:String(t.population||''),coord,isTrue:true}:null;
 }).filter(Boolean);
}
function targetHtml(target,index){
 const coord=target.coord.x+'|'+target.coord.y;
 const details=[target.player,target.population?('Pop '+target.population):''].filter(Boolean).join(' · ');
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
 return '<tr data-schedule-target="'+esc(target.id)+'"><td><b>'+(targetIndex+1)+'. '+esc(target.name||'Target')+'</b><small>('+esc(target.coord.x+'|'+target.coord.y)+')</small></td><td>'+ (calc.error?'<span class="ops-schedule-error">'+esc(calc.error)+'</span>':esc(calc.sendLabel))+'</td><td>'+ (calc.error?'—':esc(calc.arrivalLabel)+(calc.arrivalOffsetSeconds<0?'<small class="ops-breach-offset">1 second before main attack</small>':''))+'</td></tr>';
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
function renderDashboard(data,{preservePlanning=false}={}){
dashboardSnapshot=data||{};
planningCalculated=false;
if(!preservePlanning){
 const migrated=normalisePlanningPayload(data.planning_payload);
 planningTargets=migrated.targets;
 planningAssignments=migrated.assignments;
 plannedArrivalAt=migrated.desiredArrivalAt;
 legacyPlanningImported=migrated.importedLegacy;
}
const op=data.operation||{},ps=Array.isArray(data.participants)?data.participants:[];
const live=ps.filter(p=>!p.revoked),done=live.filter(p=>p.report_updated_at);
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
const unitSummary=v=>TRIBE_UNITS[v.tribe].units.map(u=>u.label+' '+num(v.attackTroops?.[u.key]).toLocaleString()).join(' · ');
$('opsParticipantsTable').innerHTML=ps.length?ps.map(p=>{
const rows=reportVillages(p);
const villageHtml=rows.length?rows.map(v=>'<div class="ops-report-village"><b>'+esc(v.coord||'座標未填')+'</b><small>競技場 Lv.'+num(v.arenaLevel)+' · '+esc(artifactBootsLabel(v.artifactBoots))+' · '+esc(tribeName(v))+'</small><small>'+esc(unitSummary(v))+' · 衝撞車 '+num(v.rams).toLocaleString()+' · 投石車 '+num(v.catapults).toLocaleString()+'</small></div>').join(''):'—';
return '<tr><td><b>'+esc(p.display_name)+'</b>'+(p.revoked?'<small>已撤銷</small>':'')+'</td><td>'+villageHtml+'</td><td>'+(p.report_updated_at?esc(new Date(p.report_updated_at).toLocaleString()):'尚未回報')+'</td><td>'+participantAccessHtml(p)+'</td></tr>';
}).join(''):'<tr><td colspan="4">尚未新增參與者。</td></tr>';
$('opsDashboardPanel').hidden=false;
$('opsPlannerPanel').hidden=true;
if($('opsTargetStep'))$('opsTargetStep').hidden=true;
$('opsPlanningStatus').textContent=isAttackTimerExport?'計畫內容由突襲計畫匯入；盟友回報後會依來源村座標自動配對任務。':'此作戰保留舊版計畫資料；新計畫請從突襲計畫匯出。';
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
if(!matched){status('目前沒有任何任務能配對到已回報盟友的出發村。請先更新盟友回報並檢查座標。',true);return}
const button=$('opsPublishExportedPlan');
busy=true;if(button)button.disabled=true;
if($('opsPublishExportedStatus'))$('opsPublishExportedStatus').textContent='正在發布 '+matched+' 筆已配對任務…';
status('正在發布／更新盟友的私人作戰計畫…');
try{
 await syncExportedPlanToParticipants(data);
 mappingDraftDirty=false;
 renderDashboard(dashboardSnapshot||data,{preservePlanning:true});
 status('已成功發布／更新 '+matched+' 筆任務至 '+plans.filter(item=>(item.plan_payload.tasks||[]).length).length+' 位盟友。');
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
const preserveMappingDraft=dashboardSnapshot?.operation?.id===id&&mappingDraftDirty?{
 manualAssignments:(dashboardSnapshot.planning_payload?.manualAssignments||[]).map(item=>({...item})),
 matchingSlowSpeed:dashboardSnapshot.planning_payload?.matchingSlowSpeed
}:null;
if(!preserveMappingDraft)mappingDraftDirty=false;
operationId=id;
if(preservePlanning){
 const timezone=dashboardSnapshot?.operation?.server_timezone||'UTC';
 const arrivalInput=$('opsPlanArrival')?.value;
 plannedArrivalAt=arrivalInput?localServerTimeToIso(arrivalInput,timezone):'';
}
status(preservePlanning?'正在更新盟友回報（保留目前作戰草稿）…':'正在讀取作戰總覽…');
try{
 const data=obj(await rpc('get_travian_operation_dashboard',{p_operation_id:id}));
 if(preserveMappingDraft&&data.planning_payload?.source==='attackTimerExport')data.planning_payload={...data.planning_payload,...preserveMappingDraft};
 renderDashboard(data,{preservePlanning});
 status(preservePlanning
  ?'盟友回報已更新；請確認下方自動配對摘要，再按「發布／更新盟友作戰計畫」。'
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
   p_operation_name:String(plan.operationName||('突襲計畫 '+new Date().toLocaleString('zh-TW',{hour12:false}))).slice(0,100),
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
  operationName:String(plan.operationName||'突襲計畫'),serverLabel:String(plan.serverLabel||''),
  worldSpeed:Number(plan.worldSpeed)||2,mapSize:[401,801].includes(Number(plan.mapSize))?Number(plan.mapSize):401,
  arrivalTimezone:String(plan.serverTimezone||'UTC'),matchingSlowSpeed:Number(plan.matchingSlowSpeed)||3,exportedAt:new Date().toISOString(),
  tasks:tasks.map((t,index)=>({...t,taskId:String(t.taskId||('task-'+(index+1))),attackOrder:index+1}))
 };
 const exportTaskIds=new Set(payload.tasks.map(t=>String(t.taskId)));
 const existingMappings=Array.isArray(existing?.planning_payload?.manualAssignments)?existing.planning_payload.manualAssignments:[];
 payload.manualAssignments=existingMappings.filter(m=>exportTaskIds.has(String(m.taskId)));
 payload.matchingSlowSpeed=payload.manualAssignments.length
  ?(Number(existing?.planning_payload?.matchingSlowSpeed)||Number(plan.matchingSlowSpeed)||3)
  :(Number(plan.matchingSlowSpeed)||3);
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
status('作戰計畫已建立。下一步請輸入盟友名稱，逐一產生專屬連結。');
}catch(e2){status(e2.message,true)}
finally{busy=false;$('opsCreateOperation').disabled=false}
}
async function addParticipants(){
if(busy)return;
if(!operationId){status('請先建立並開啟一份作戰計畫。',true);return}
const raw=$('opsNewParticipantNames')?.value||'';
const names=[...new Set(raw.split(/[\n,，;；]+/).map(s=>s.replace(/^\s*[-*•\d.]+\s*/,'').trim()).filter(Boolean))].slice(0,100);
if(!names.length){status('請輸入至少一位盟友名稱，每行一位。',true);return}
const existing=new Set((dashboardSnapshot?.participants||[]).filter(p=>!p.revoked).map(p=>String(p.display_name||'').trim().toLocaleLowerCase()));
const addNames=names.filter(name=>!existing.has(name.toLocaleLowerCase()));
if(!addNames.length){status('這些盟友都已在本場名單中，沒有重複建立連結。',true);return}
busy=true;$('opsAddParticipants').disabled=true;
const created=[];
try{
for(const name of addNames){
 const participant=obj(await rpc('add_travian_operation_participant',{p_operation_id:operationId,p_display_name:name}));
 created.push(participant);
}
const linksStored=linkList(created);
$('opsNewParticipantNames').value='';
await dashboard(operationId,{preservePlanning:true});
status(linksStored?'已新增 '+created.length+' 位盟友並產生專屬連結；請複製各自連結發送。':'已新增盟友，但瀏覽器未允許保存私人網址，請立即複製並另行保存。',!linksStored);
}catch(e){
 if(created.length)linkList(created);
 status('已成功建立 '+created.length+' 位盟友；後續新增失敗：'+e.message,true);
 if(created.length)await dashboard(operationId,{preservePlanning:true});
}finally{busy=false;$('opsAddParticipants').disabled=false}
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
$('opsGeneratedLinks').innerHTML='';$('opsGeneratedLinksWrap').hidden=true;

}
await refreshOps();
status('整場作戰「'+label+'」已永久刪除。');
}catch(e){status(e.message,true)}
finally{busy=false}
}
async function initCommander(){
 if(token())return;
 if(!client){if(token())return;mode('gate');$('opsGateMessage').textContent='雲端服務尚未載入，請重新整理頁面。';return}
 try{
  const u=await user();
  // A participant may open a private URL while commander auth is still resolving.
  // Never let a late auth response overwrite that participant portal.
  if(token())return;
  if(!u){mode('gate');$('opsGateMessage').textContent='請先使用頁面上方「雲端同步」登入。參與者不需要登入，使用個人專屬網址即可。';return}
  commanderUserId=u.id||'';mode('commander');await refreshOps();
 }catch(e){
  if(token())return;
  mode('gate');$('opsGateMessage').textContent=e.message;
 }
}
// 作戰資料只能由突襲計畫匯出建立；此頁不再提供獨立建立計畫入口。
$('opsAddParticipants')?.addEventListener('click',addParticipants);
$('opsCalculatePlan')?.addEventListener('click',calculatePlanning);
$('opsSubmitReport')?.addEventListener('click',submitReport);
$('opsParticipantPlan')?.addEventListener('click',e=>{
 const send=e.target.closest('[data-participant-plan-send]');
 if(send)openParticipantPlanSendPage(send.dataset.participantPlanSend);
});
$('opsRefreshOperations')?.addEventListener('click',refreshOps);
$('opsRefreshDashboard')?.addEventListener('click',()=>{if(operationId)dashboard(operationId,{preservePlanning:true})});
$('opsPublishExportedPlan')?.addEventListener('click',publishExportedPlan);
$('opsExportTaskMappingWrap')?.addEventListener('change',e=>{
 const plan=dashboardSnapshot?.planning_payload;if(plan?.source!=='attackTimerExport')return;
 const select=e.target.closest('[data-export-task-mapping]');
 if(select){
  const taskId=String(select.dataset.exportTaskMapping||'');
  const mappings=(Array.isArray(plan.manualAssignments)?plan.manualAssignments:[]).filter(m=>String(m.taskId)!==taskId);
  if(select.value){const split=select.value.indexOf('::');if(split>0)mappings.push({taskId,participant_id:select.value.slice(0,split),sourceCoord:select.value.slice(split+2)})}
  else mappings.push({taskId,participant_id:'',sourceCoord:''});
  plan.manualAssignments=mappings;
  mappingDraftDirty=true;
  renderImportedPlanSummary(dashboardSnapshot);
  status('已更新任務配對草稿；確認後按「發布／更新盟友作戰計畫」才會送到盟友私人頁。');
  return;
 }
 if(e.target.id==='opsExportMappingSlowSpeed'){
  const speed=Number(e.target.value);
  if(!(speed>0)){status('最慢兵種速度必須大於 0。',true);return}
  plan.matchingSlowSpeed=speed;
  mappingDraftDirty=true;
  renderImportedPlanSummary(dashboardSnapshot);
  status('已更新行軍速度設定；請確認配對後發布。');
 }
});
$('opsDashboardPanel')?.addEventListener('click',e=>{
 const jump=e.target.closest('[data-ops-jump]');
 if(jump){const target=$(jump.dataset.opsJump);target?.scrollIntoView({behavior:'smooth',block:'start'});}
});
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
$('opsGeneratedLinks')?.addEventListener('click',e=>{const b=e.target.closest('[data-copy-link]');if(b)copy(b.dataset.copyLink)});
$('opsParticipantsTable')?.addEventListener('click',e=>{
 const view=e.target.closest('[data-view-participant-link]');
 if(view){toggleOriginalLink(view.dataset.viewParticipantLink,view);return}
 const copyButton=e.target.closest('[data-copy-original-link]');
 if(copyButton){copyOriginalParticipantLink(copyButton.dataset.copyOriginalLink);return}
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
function boot(){const t=token();setParticipantPortalShell(!!t);if(t){activate();loadPortal(t)}else initCommander()}
window.addEventListener('hashchange',()=>{const t=token();setParticipantPortalShell(!!t);if(t){activate();loadPortal(t)}else initCommander()});
boot();
})();
