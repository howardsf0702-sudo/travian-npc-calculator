/* V609 — English single-village participant reporting portal. */
(function(){
'use strict';
const $=id=>document.getElementById(id),page=$('allianceOpsPage');
if(!page)return;
const client=window.__travianSupabaseClient||null;
let operationId='',busy=false,dashboardSnapshot=null,planningTasks=[],editingTaskId='',commanderUserId='',linkActionBusy=false;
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
  await dashboard(operationId);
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
const EN_ROLE_LABELS={'破牆':'Wall Breaker','主攻':'Main Attack','後續攻擊':'Follow-up Attack','清兵':'Clear Defenders','假攻':'Fake Attack','攻城':'Siege','支援':'Support'};
function renderPlan(plan){
const tasks=Array.isArray(plan?.tasks)?plan.tasks:[];
$('opsParticipantPlan').innerHTML=tasks.length?'<div class="ops-plan-list">'+tasks.map(t=>{
 const role=EN_ROLE_LABELS[t.role]||EN_ROLE_LABELS[t.taskType]||t.role||t.taskType||'Unassigned';
 const unitKey=Object.keys(UNIT_SPEEDS).find(k=>UNIT_SPEEDS[k].label===t.slowestUnitLabel);
 const slowest=EN_UNIT_LABELS[unitKey]||t.slowestUnitLabel||'Not specified';
 return '<article class="ops-plan-task"><b>'+esc(t.taskLabel||t.waveLabel||'Attack Task')+' · '+esc(role)+'</b><div>Source Village: '+esc(t.sourceCoord||'—')+' → Target: '+esc(t.targetCoord||'—')+'</div><div>Slowest Unit: '+esc(slowest)+(t.estimated?' · Travel time estimated':'')+'</div><div class="ops-plan-times"><span>Send: '+esc(t.sendAt||'Not scheduled')+'</span><span>Arrival: '+esc(t.arrivalAt||'Not scheduled')+'</span></div>'+(t.notes?'<small>'+esc(t.notes)+'</small>':'')+'</article>';
}).join('')+'</div>':'<div class="ops-empty">The commander has not published your personal operation plan yet.</div>';
}
async function loadPortal(t){
mode('participant');$('opsParticipantLoading').hidden=false;$('opsParticipantContent').hidden=true;
status('Loading your private operation portal…');
try{
const p=obj(await rpc('get_travian_operation_participant',{p_token:t})),member=p.participant||{},op=p.operation||{};
$('opsParticipantTitle').textContent=String(op.operation_name||'Alliance Operation').replaceAll('聯盟作戰','Alliance Operation').replaceAll('聯盟戰役','Alliance Campaign');
$('opsParticipantMeta').textContent=(member.display_name||'Participant')+' · '+(op.server_label||'Server not specified')+' · x'+(op.world_speed||'?')+' · '+(op.server_timezone||'UTC');
const profile=member.profile_payload||{},army=member.army_payload||{},pv=Array.isArray(profile.villages)?profile.villages:[],av=Array.isArray(army.villages)?army.villages:[];
const firstProfile=pv[0]||{},firstArmy=av.find(v=>v.coord&&v.coord===firstProfile.coord)||av[0]||{};
showVillages([{...firstProfile,...firstArmy}]);
$('opsParticipantReportTime').textContent=member.report_updated_at?'Last submitted: '+new Date(member.report_updated_at).toLocaleString('en-US'):'Not submitted yet';
renderPlan(member.plan_payload);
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
const ROLE_OPTIONS=['破牆','主攻','後續攻擊','清兵','假攻','攻城','支援'];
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
const m=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
if(!m)return '';
const target=Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],0);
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
const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso)).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
return p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute;
}catch{return ''}
}
function formatServerTime(iso,timezone){
if(!iso)return '待排程';
try{return new Intl.DateTimeFormat('zh-TW',{timeZone:timezone,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(iso))}catch{return '時區設定錯誤'}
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
return (data?.participants||[]).filter(p=>!p.revoked).flatMap(p=>reportVillages(p).filter(v=>coordOf(v.coord)).map(v=>'<option value="'+esc(p.participant_id+'::'+v.coord)+'">'+esc(p.display_name+' · '+v.coord+' · '+(TRIBE_UNITS[v.tribe]?.label||'來源村莊'))+'</option>')).join('');
}
function defaultSlowestUnit(v){
const choices=[];
Object.entries(v.attackTroops||{}).forEach(([key,count])=>{if(num(count)>0&&UNIT_SPEEDS[key])choices.push(key)});
if(num(v.rams)>0)choices.push('rams');
if(num(v.catapults)>0)choices.push('catapults');
return choices.sort((a,b)=>UNIT_SPEEDS[a].speed-UNIT_SPEEDS[b].speed)[0]||(v.tribe==='gaul'?'swordsman':v.tribe==='roman'?'imperian':'club1');
}
function calculateAssignment(task,assignment){
const op=dashboardSnapshot?.operation||{};
const source=sourceVillageFor(assignment.participantId,assignment.sourceCoord);
const src=coordOf(assignment.sourceCoord),dst=coordOf(task.targetCoord),unit=UNIT_SPEEDS[assignment.slowestUnitKey];
if(!source||!src||!dst||!unit)return {error:'來源或目標資料不完整'};
if(unit.tribe!=='siege'&&unit.tribe!==source.tribe)return {error:'所選兵種與來源村莊種族不符'};
if(source.artifactBoots==='unspecified')return {error:'盟友尚未確認神器靴種類'};
const mapSize=Number(op.map_size)||401;
const coordinateLimit=(mapSize-1)/2;
if(Math.abs(src.x)>coordinateLimit||Math.abs(src.y)>coordinateLimit||Math.abs(dst.x)>coordinateLimit||Math.abs(dst.y)>coordinateLimit)return {error:'座標超出目前地圖範圍'};
const dx0=Math.abs(src.x-dst.x),dy0=Math.abs(src.y-dst.y);
const dx=Math.min(dx0,Math.max(0,mapSize-dx0)),dy=Math.min(dy0,Math.max(0,mapSize-dy0));
const distance=Math.hypot(dx,dy);
const world=worldMovementMultiplier(op.world_speed);
const boots=source.artifactBoots==='large'?1.5:source.artifactBoots==='small_unique'?2:1;
const speed=unit.speed*world*boots;
const arena=Math.min(20,num(source.arenaLevel));
const hours=Math.min(distance,20)/speed+Math.max(distance-20,0)/(speed*(1+.2*arena));
const travelSeconds=Math.round(hours*3600);
const arrivalAt=task.desiredArrivalAt;
if(!arrivalAt)return {error:'尚未設定抵達時間'};
const sendAt=new Date(Date.parse(arrivalAt)-travelSeconds*1000).toISOString();
return {distanceFields:Math.round(distance*1000)/1000,travelSeconds,sendAt,arrivalAt,
distanceLabel:(Math.round(distance*100)/100).toFixed(2)+' 格',travelLabel:Math.floor(travelSeconds/3600)+' 小時 '+Math.floor(travelSeconds%3600/60)+' 分 '+travelSeconds%60+' 秒',
sendLabel:formatServerTime(sendAt,op.server_timezone||'UTC'),arrivalLabel:formatServerTime(arrivalAt,op.server_timezone||'UTC'),unitLabel:unit.label,estimated:true};
}
function assignmentHtml(task,a){
const source=sourceVillageFor(a.participantId,a.sourceCoord),p=(dashboardSnapshot?.participants||[]).find(x=>x.participant_id===a.participantId);
const tribe=source?.tribe||a.tribe||'germanic',calc=calculateAssignment(task,a);
const taskId=esc(task.id),assignmentId=esc(a.id);
return '<div class="ops-assignment-row"><div class="ops-assignment-main"><b>'+esc(p?.display_name||a.participantName||'參與者')+' · '+esc(a.sourceCoord)+'</b>'+
'<div class="ops-muted">'+esc(artifactBootsLabel(source?.artifactBoots||'unspecified'))+' · 競技場 Lv.'+num(source?.arenaLevel)+'</div>'+
'<div class="ops-assignment-controls"><label>作戰角色<select data-assignment-field="role" data-task-id="'+taskId+'" data-assignment-id="'+assignmentId+'">'+roleOptions(a.role)+'</select></label>'+
'<label>本波最慢兵種<select data-assignment-field="slowestUnitKey" data-task-id="'+taskId+'" data-assignment-id="'+assignmentId+'">'+unitOptions(tribe,a.slowestUnitKey)+'</select></label></div>'+
'<div class="ops-muted">'+(calc.error?esc(calc.error):'距離 '+calc.distanceLabel+' · 行軍 '+calc.travelLabel+' · 發兵 '+calc.sendLabel+' → 抵達 '+calc.arrivalLabel+'（估算）')+'</div></div>'+
'<button type="button" class="secondary" data-remove-assignment="'+assignmentId+'" data-task-id="'+taskId+'">移除</button></div>';
}
function renderPlanner(data=dashboardSnapshot){
dashboardSnapshot=data||dashboardSnapshot;
if(!$('opsPlannerPanel'))return;
const host=$('opsTasksList'),tasks=planningTasks;
$('opsPlannerPanel').hidden=false;
if(!tasks.length){host.innerHTML='<div class="ops-empty">尚未建立任務。先建立目標與抵達時間，再為不同村莊安排破牆、主攻或後續波次。</div>';return}
host.innerHTML=tasks.map((t,index)=>{
const assignments=(t.assignments||[]).map(a=>assignmentHtml(t,a)).join('')||'<div class="ops-empty">尚未安排出兵村莊。</div>';
const options=sourceOptions(data);
return '<article class="ops-task-card" data-task-card="'+esc(t.id)+'"><div class="ops-task-card-head"><div><span class="ops-task-index">W'+String(index+1).padStart(2,'0')+'</span><b>'+esc(t.taskLabel||'未命名任務')+'</b><small>'+esc(t.taskType||'攻擊任務')+' · 目標 '+esc(t.targetCoord)+'</small></div><div class="ops-task-actions"><button class="secondary" type="button" data-edit-task="'+esc(t.id)+'">編輯</button><button class="secondary" type="button" data-remove-task="'+esc(t.id)+'">刪除</button></div></div>'+
'<div class="ops-task-meta"><span>預定抵達：'+esc(formatServerTime(t.desiredArrivalAt,data?.operation?.server_timezone||'UTC'))+'</span>'+(t.notes?'<span>'+esc(t.notes)+'</span>':'')+'</div>'+
'<div class="ops-assignment-list">'+assignments+'</div>'+
'<div class="ops-add-assignment"><label>新增來源村莊<select data-add-source="'+esc(t.id)+'"><option value="">選擇玩家與來源座標</option>'+options+'</select></label>'+
'<label>作戰角色<select data-add-role="'+esc(t.id)+'">'+roleOptions('破牆')+'</select></label>'+
'<label>本波最慢兵種<select data-add-unit="'+esc(t.id)+'"><option value="club1">棍棒兵（7）</option><option value="knight1">條頓騎士（9）</option><option value="swordsman">劍士（6）</option><option value="theutates">雷法師（19）</option><option value="haeduan">海頓聖騎（13）</option><option value="imperian">帝國兵（7）</option><option value="imperatoris">帝國騎士（14）</option><option value="caesaris">將軍騎士（10）</option><option value="rams">衝撞車（4）</option><option value="catapults">投石車（3）</option></select></label>'+
'<button type="button" data-add-assignment="'+esc(t.id)+'">＋ 加入這一波</button></div></article>';
}).join('');
}
function resetTaskForm(){
editingTaskId='';
$('opsTaskForm')?.reset();
$('opsTaskSubmit').textContent='＋ 新增任務／波次';
$('opsCancelTaskEdit').hidden=true;
}
function editTask(id){
const t=planningTasks.find(x=>x.id===id);if(!t)return;
editingTaskId=id;
$('opsTaskLabel').value=t.taskLabel||'';
$('opsTaskType').value=t.taskType||'後續攻擊';
$('opsTaskTarget').value=t.targetCoord||'';
$('opsTaskArrival').value=isoToServerInput(t.desiredArrivalAt,dashboardSnapshot?.operation?.server_timezone||'UTC');
$('opsTaskNotes').value=t.notes||'';
$('opsTaskSubmit').textContent='儲存任務修改';
$('opsCancelTaskEdit').hidden=false;
$('opsTaskLabel').focus();
}
function addTaskAssignment(taskId,card){
const task=planningTasks.find(x=>x.id===taskId);if(!task)return;
const raw=card.querySelector('[data-add-source]')?.value||'',split=raw.indexOf('::');
if(split<1){status('請先選擇玩家與來源村莊座標。',true);return}
const participantId=raw.slice(0,split),sourceCoord=raw.slice(split+2);
const participant=(dashboardSnapshot?.participants||[]).find(p=>p.participant_id===participantId);
const village=sourceVillageFor(participantId,sourceCoord);
if(!participant||!village){status('找不到該來源村莊的最新回報。',true);return}
task.assignments=Array.isArray(task.assignments)?task.assignments:[];
if(task.assignments.some(a=>a.participantId===participantId&&a.sourceCoord===sourceCoord)){status('這個村莊已加入目前波次。',true);return}
const role=card.querySelector('[data-add-role]')?.value||'後續攻擊';
const slowestUnitKey=card.querySelector('[data-add-unit]')?.value||defaultSlowestUnit(village);
task.assignments.push({id:uid(),participantId,participantName:participant.display_name,sourceCoord,tribe:village.tribe,role,slowestUnitKey});
renderPlanner();
status('已加入這個波次；不會扣除或鎖定任何回報兵力。');
}
function saveAssignmentField(e){
const select=e.target.closest('[data-assignment-field]');if(!select)return;
const task=planningTasks.find(x=>x.id===select.dataset.taskId),a=task?.assignments?.find(x=>x.id===select.dataset.assignmentId);if(!a)return;
a[select.dataset.assignmentField]=select.value;
renderPlanner();
}
function buildParticipantPlans(){
return (dashboardSnapshot?.participants||[]).filter(p=>!p.revoked).map(p=>{
const tasks=[];
planningTasks.forEach(t=>(t.assignments||[]).filter(a=>a.participantId===p.participant_id).forEach(a=>{
const calc=calculateAssignment(t,a);
const source=sourceVillageFor(a.participantId,a.sourceCoord);
tasks.push({
taskId:t.id,taskLabel:t.taskLabel,taskType:t.taskType,role:a.role,
targetCoord:t.targetCoord,sourceCoord:a.sourceCoord,slowestUnitKey:a.slowestUnitKey,
slowestUnitLabel:UNIT_SPEEDS[a.slowestUnitKey]?.label||a.slowestUnitKey,
sendAt:calc.error?'待確認':calc.sendLabel,
arrivalAt:formatServerTime(t.desiredArrivalAt,dashboardSnapshot?.operation?.server_timezone||'UTC'),
distanceFields:calc.distanceFields??null,travelSeconds:calc.travelSeconds??null,
estimated:!calc.error,notes:[t.notes,calc.error].filter(Boolean).join(' · '),
artifactBoots:source?.artifactBoots||'unspecified',arenaLevel:num(source?.arenaLevel)
});
}));
return {participant_id:p.participant_id,plan_payload:{tasks}};
});
}
async function savePlanning(){
if(busy)return;
if(!operationId||!dashboardSnapshot){status('請先開啟一場作戰。',true);return}
if(!planningTasks.length){status('請至少建立一個任務／波次。',true);return}
for(const t of planningTasks){
if(!coordOf(t.targetCoord)||!t.desiredArrivalAt){status('任務 '+(t.taskLabel||'未命名')+' 缺少正確目標座標或抵達時間。',true);return}
if(!(t.assignments||[]).length){status('任務 '+t.taskLabel+' 尚未安排任何出兵村莊。',true);return}
for(const a of t.assignments||[]){
const participant=(dashboardSnapshot.participants||[]).find(p=>p.participant_id===a.participantId);
const source=sourceVillageFor(a.participantId,a.sourceCoord);
if(!participant||participant.revoked||!source){status('任務 '+t.taskLabel+' 有來源村莊不存在或私人網址已撤銷，請重新選擇。',true);return}
if(source.artifactBoots==='unspecified'){status('玩家 '+a.participantName+' 的 '+a.sourceCoord+' 尚未確認神器靴種類，請先完成回報。',true);return}
if(!UNIT_SPEEDS[a.slowestUnitKey]){status('請為每個波次選擇最慢兵種。',true);return}
}
}
busy=true;$('opsPublishPlanning').disabled=true;
try{
const payload={schemaVersion:1,tasks:planningTasks.map(t=>({...t,assignments:(t.assignments||[]).map(a=>{
const calc=calculateAssignment(t,a);
return {...a,distanceFields:calc.distanceFields??null,travelSeconds:calc.travelSeconds??null,sendAt:calc.sendAt||null,arrivalAt:t.desiredArrivalAt,estimated:!calc.error};
})}))};
const plans=buildParticipantPlans();
await rpc('save_travian_operation_planning',{p_operation_id:operationId,p_planning_payload:payload,p_participant_plans:plans});
status('作戰任務已儲存並發布；每位盟友只會看到分配給自己的村莊與波次。');
await dashboard(operationId);
}catch(e){status(e.message,true)}finally{busy=false;$('opsPublishPlanning').disabled=false}
}

function renderDashboard(data){
dashboardSnapshot=data||{};
planningTasks=Array.isArray(data.planning_payload?.tasks)?data.planning_payload.tasks:[];
const op=data.operation||{},ps=Array.isArray(data.participants)?data.participants:[];
const live=ps.filter(p=>!p.revoked),done=live.filter(p=>p.report_updated_at);
const villageCount=live.reduce((n,p)=>n+reportVillages(p).length,0);
const assignedCount=planningTasks.reduce((n,t)=>n+(Array.isArray(t.assignments)?t.assignments.length:0),0);
$('opsDashboardTitle').textContent=op.operation_name||'作戰總覽';
$('opsDashboardMeta').textContent=(op.server_label||'')+' · x'+op.world_speed+' · '+(op.server_timezone||'UTC')+' · '+live.length+' 位參與者';
$('opsMetricReported').textContent=done.length+' / '+live.length;
$('opsMetricVillages').textContent=villageCount.toLocaleString();
$('opsMetricTasks').textContent=planningTasks.length.toLocaleString();
$('opsMetricAssignments').textContent=assignedCount.toLocaleString();
$('opsMetricPending').textContent=Math.max(0,live.length-done.length).toLocaleString();
$('opsPlannerTimezone').textContent='時間基準：'+(op.server_timezone||'UTC');
const tribeName=v=>TRIBE_UNITS[v.tribe]?.label||'日耳曼';
const unitSummary=v=>TRIBE_UNITS[v.tribe].units.map(u=>u.label+' '+num(v.attackTroops?.[u.key]).toLocaleString()).join(' · ');
$('opsParticipantsTable').innerHTML=ps.length?ps.map(p=>{
const rows=reportVillages(p);
const villageHtml=rows.length?rows.map(v=>'<div class="ops-report-village"><b>'+esc(v.coord||'座標未填')+'</b><small>競技場 Lv.'+num(v.arenaLevel)+' · '+esc(artifactBootsLabel(v.artifactBoots))+' · '+esc(tribeName(v))+'</small><small>'+esc(unitSummary(v))+' · 衝撞車 '+num(v.rams).toLocaleString()+' · 投石車 '+num(v.catapults).toLocaleString()+'</small></div>').join(''):'—';
return '<tr><td><b>'+esc(p.display_name)+'</b>'+(p.revoked?'<small>已撤銷</small>':'')+'</td><td>'+villageHtml+'</td><td>'+(p.report_updated_at?esc(new Date(p.report_updated_at).toLocaleString()):'尚未回報')+'</td><td>'+participantAccessHtml(p)+'</td></tr>';
}).join(''):'<tr><td colspan="4">尚未新增參與者。</td></tr>';
$('opsDashboardPanel').hidden=false;
restorePrivateLinks(ps);
renderPlanner(data);
}
async function dashboard(id){
operationId=id;status('正在讀取作戰總覽…');
try{renderDashboard(obj(await rpc('get_travian_operation_dashboard',{p_operation_id:id})));status('作戰資料已更新。')}
catch(e){status(e.message,true)}
}
async function refreshOps(){
try{
const rows=await rpc('list_travian_operations');
$('opsOperationsList').innerHTML=(rows||[]).length?rows.map(o=>{
const name=esc(o.operation_name),id=esc(o.id);
return '<div class="ops-operation-row"><div><b>'+name+'</b><small>'+esc(o.server_label||'未指定伺服器')+' · x'+esc(o.world_speed)+' · '+num(o.participant_count)+' 人</small></div>'+
'<div class="ops-operation-actions"><button type="button" data-open-operation="'+id+'">管理</button>'+
'<button type="button" class="secondary ops-delete-operation" data-delete-operation="'+id+'" data-operation-name="'+name+'" aria-label="刪除整場作戰 '+name+'" title="永久刪除整場作戰">🗑 刪除作戰</button></div></div>';
}).join(''):'<div class="ops-empty">尚未建立作戰計畫。</div>'}
catch(e){$('opsOperationsList').innerHTML='<div class="ops-empty">無法取得作戰清單。</div>';status(e.message,true)}
}
async function createOperation(e){
e.preventDefault();if(busy)return;
const names=$('opsParticipantNames').value.split(/[\n,，;；]+/).map(s=>s.replace(/^\s*[-*•\d.]+\s*/,'').trim()).filter(Boolean).slice(0,100);
busy=true;$('opsCreateOperation').disabled=true;
try{
const data=obj(await rpc('create_travian_operation',{
p_operation_name:$('opsOperationName').value.trim(),p_server_label:$('opsServerLabel').value.trim(),
p_world_speed:Number($('opsWorldSpeed').value)||2,p_map_size:Number($('opsMapSize').value)||401,
p_server_timezone:$('opsServerTimezone').value,p_participants:names.map(display_name=>({display_name}))
}));
operationId=data.operation_id||'';const linksStored=linkList(data.participants||[]);await refreshOps();if(operationId)await dashboard(operationId);
status(linksStored?'作戰建立完成。參與者私人網址已保存於這台裝置；請複製並發送給對應盟友。':'作戰建立完成，但瀏覽器未允許保存私人網址，請立即複製並另行保存。',!linksStored);
}catch(e2){status(e2.message,true)}finally{busy=false;$('opsCreateOperation').disabled=false}
}
async function addParticipant(){
if(!operationId){status('請先開啟一場作戰。',true);return}
const name=$('opsNewParticipantName').value.trim();if(!name){status('請輸入參與者名稱。',true);return}
try{const p=obj(await rpc('add_travian_operation_participant',{p_operation_id:operationId,p_display_name:name}));const linksStored=linkList([p]);$('opsNewParticipantName').value='';await dashboard(operationId);status(linksStored?'已新增參與者；私人網址已保存於這台裝置，請複製並發送給本人。':'已新增參與者，但瀏覽器未允許保存私人網址，請立即複製並另行保存。',!linksStored)}
catch(e){status(e.message,true)}
}
async function revoke(id){
if(!confirm('撤銷此參與者的專屬網址？撤銷後無法再讀取或提交。'))return;
try{await rpc('revoke_travian_operation_participant',{p_participant_id:id});forgetPrivateLink(id);await dashboard(operationId);status('已撤銷專屬網址。')}catch(e){status(e.message,true)}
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
operationId='';dashboardSnapshot=null;planningTasks=[];editingTaskId='';
$('opsDashboardPanel').hidden=true;
$('opsGeneratedLinks').innerHTML='';$('opsGeneratedLinksWrap').hidden=true;
resetTaskForm();
}
await refreshOps();
status('整場作戰「'+label+'」已永久刪除。');
}catch(e){status(e.message,true)}
finally{busy=false}
}
async function initCommander(){
if(!client){mode('gate');$('opsGateMessage').textContent='雲端服務尚未載入，請重新整理頁面。';return}
try{const u=await user();if(!u){mode('gate');$('opsGateMessage').textContent='請先使用頁面上方「雲端同步」登入。參與者不需要登入，使用個人專屬網址即可。';return}
commanderUserId=u.id||'';mode('commander');await refreshOps()}catch(e){mode('gate');$('opsGateMessage').textContent=e.message}
}
$('opsCreateForm')?.addEventListener('submit',createOperation);
$('opsAddParticipant')?.addEventListener('click',addParticipant);
$('opsSubmitReport')?.addEventListener('click',submitReport);
$('opsRefreshOperations')?.addEventListener('click',refreshOps);
$('opsRefreshDashboard')?.addEventListener('click',()=>{if(operationId)dashboard(operationId)});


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
$('opsTaskForm')?.addEventListener('submit',e=>{
e.preventDefault();
const timezone=dashboardSnapshot?.operation?.server_timezone||'UTC';
const arrival=localServerTimeToIso($('opsTaskArrival').value,timezone),coord=$('opsTaskTarget').value.trim();
if(!coordOf(coord)||!arrival){status('請輸入正確目標座標與伺服器抵達時間。',true);return}
const item={id:editingTaskId||uid(),taskLabel:$('opsTaskLabel').value.trim()||'未命名任務',taskType:$('opsTaskType').value,targetCoord:coord,desiredArrivalAt:arrival,notes:$('opsTaskNotes').value.trim(),assignments:[]};
const existing=planningTasks.find(t=>t.id===editingTaskId);
if(existing){item.assignments=existing.assignments||[];planningTasks=planningTasks.map(t=>t.id===editingTaskId?item:t)}
else planningTasks.push(item);
resetTaskForm();renderPlanner();status(existing?'任務已更新。':'已新增任務／波次。');
});
$('opsCancelTaskEdit')?.addEventListener('click',resetTaskForm);
$('opsTasksList')?.addEventListener('click',e=>{
const card=e.target.closest('[data-task-card]');if(!card)return;
const edit=e.target.closest('[data-edit-task]');if(edit){editTask(edit.dataset.editTask);return}
const removeTask=e.target.closest('[data-remove-task]');if(removeTask){if(!confirm('刪除此任務及其所有村莊安排？'))return;planningTasks=planningTasks.filter(t=>t.id!==removeTask.dataset.removeTask);renderPlanner();return}
const add=e.target.closest('[data-add-assignment]');if(add){addTaskAssignment(add.dataset.addAssignment,card);return}
const remove=e.target.closest('[data-remove-assignment]');if(remove){const t=planningTasks.find(x=>x.id===remove.dataset.taskId);if(t)t.assignments=(t.assignments||[]).filter(a=>a.id!==remove.dataset.removeAssignment);renderPlanner()}
});
$('opsTasksList')?.addEventListener('change',e=>{
const sourceSelect=e.target.closest('[data-add-source]');
if(sourceSelect){
const raw=sourceSelect.value,split=raw.indexOf('::');
if(split>0){
const village=sourceVillageFor(raw.slice(0,split),raw.slice(split+2));
const card=sourceSelect.closest('[data-task-card]'),unitSelect=card?.querySelector('[data-add-unit]');
if(village&&unitSelect){unitSelect.innerHTML=unitOptions(village.tribe,defaultSlowestUnit(village));}
}
return;
}
saveAssignmentField(e);
});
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
