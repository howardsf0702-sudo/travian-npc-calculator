/* V595 — independent Alliance Operations page with private member portals. */
(function(){
'use strict';
const $=id=>document.getElementById(id),page=$('allianceOpsPage');
if(!page)return;
const client=window.__travianSupabaseClient||null;
let operationId='',busy=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>Math.max(0,Math.floor(Number(v)||0));
const coordOf=v=>{const m=String(v||'').trim().match(/^(-?\d+)\s*[|,/]\s*(-?\d+)$/);return m?{x:+m[1],y:+m[2]}:null};
const token=()=>{const m=location.hash.match(/^#alliance\/([0-9a-f]{64})$/i);return m?m[1]:''};
const makeUrl=t=>location.origin+location.pathname+location.search+'#alliance/'+t;
const obj=d=>Array.isArray(d)?d[0]||{}:d||{};
function status(s,error=false){const n=$('opsStatus');if(!n)return;n.textContent=s||'';n.classList.toggle('is-error',!!error);n.classList.toggle('is-success',!!s&&!error)}
function mode(m){$('opsGate').hidden=m!=='gate';$('opsCommanderPanel').hidden=m!=='commander';$('opsParticipantPanel').hidden=m!=='participant'}
function activate(){document.querySelector('.tool-tab[data-page="allianceOpsPage"]')?.click()}
async function rpc(name,args={}){if(!client)throw Error('雲端服務尚未載入。');const {data,error}=await client.rpc(name,args);if(error)throw Error(error.message||'資料庫錯誤');return data}
async function user(){if(!client?.auth?.getUser)return null;const {data,error}=await client.auth.getUser();if(error)throw Error(error.message);return data?.user||null}
async function copy(v){try{await navigator.clipboard.writeText(v);status('已複製專屬網址。')}catch{const t=document.createElement('textarea');t.value=v;document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();status(ok?'已複製專屬網址。':'複製失敗，請手動選取網址。',!ok)}}
function linkList(rows){$('opsGeneratedLinks').innerHTML=(rows||[]).map(p=>{const u=makeUrl(p.token);return '<div class="ops-link-row"><div><b>'+esc(p.display_name)+'</b><small>'+esc(u)+'</small></div><button type="button" class="secondary" data-copy-link="'+esc(u)+'">複製網址</button></div>'}).join('');$('opsGeneratedLinksWrap').hidden=!(rows||[]).length}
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
return {...v,tribe,attackTroops,hasArtifactBoots:v.hasArtifactBoots??!!(v.titanBoots&&v.titanBoots!=='none')};
}
function attackFields(tribe,values={}){
return (TRIBE_UNITS[tribe]||TRIBE_UNITS.germanic).units.map(u=>'<label>'+u.label+'<input data-attack-unit="'+u.key+'" type="number" min="0" inputmode="numeric" value="'+esc(values[u.key]??0)+'"/></label>').join('');
}
function villageCard(v={},i=0){
v=normaliseVillage(v);
const select=(key,items,value)=>'<select data-village="'+key+'">'+items.map(a=>'<option value="'+a[0]+'" '+(String(value??a[0])===String(a[0])?'selected':'')+'>'+a[1]+'</option>').join('')+'</select>';
return '<section class="ops-village-card" data-village-card data-current-tribe="'+esc(v.tribe)+'" data-tribe-troops="{}"><div class="ops-village-card-head"><b>出兵村莊 '+(i+1)+'</b><button type="button" class="secondary" data-remove-village>移除</button></div>'+
'<div class="ops-village-grid">'+
'<label>進攻村莊座標（x|y）<input data-village="coord" value="'+esc(v.coord||'')+'" placeholder="-20|35"/></label>'+
'<label>競技場等級<input data-village="arena" type="number" min="0" max="20" inputmode="numeric" value="'+esc(v.arenaLevel??0)+'"/></label>'+
'<label>是否有神器靴'+select('artifactBoots',[['no','沒有'],['yes','有']],v.hasArtifactBoots?'yes':'no')+'</label>'+
'<label>種族選擇'+select('tribe',[['germanic','日耳曼'],['gaul','高盧'],['roman','羅馬']],v.tribe)+'</label>'+
'</div><div class="ops-subsection-title">對應攻擊兵種數量</div><div class="ops-army-grid" data-attack-grid>'+attackFields(v.tribe,v.attackTroops)+'</div>'+
'<div class="ops-subsection-title">攻城兵器數量</div><div class="ops-siege-grid">'+
'<label>衝撞車<input data-village="rams" type="number" min="0" inputmode="numeric" value="'+esc(v.rams||0)+'"/></label>'+
'<label>投石車<input data-village="catapults" type="number" min="0" inputmode="numeric" value="'+esc(v.catapults||0)+'"/></label>'+
'</div></section>';
}
function cardValues(card){
const g=k=>card.querySelector('[data-village="'+k+'"]');
const c=coordOf(g('coord')?.value),tribe=TRIBE_UNITS[g('tribe')?.value]?g('tribe').value:'germanic';
const attackTroops={};
TRIBE_UNITS[tribe].units.forEach(u=>{attackTroops[u.key]=num(card.querySelector('[data-attack-unit="'+u.key+'"]')?.value)});
return {coord:String(g('coord')?.value||'').trim(),x:c?.x??null,y:c?.y??null,
arenaLevel:Math.min(20,num(g('arena')?.value)),hasArtifactBoots:g('artifactBoots')?.value==='yes',
tribe,attackTroops,rams:num(g('rams')?.value),catapults:num(g('catapults')?.value)};
}
function readVillages(){
return [...document.querySelectorAll('#opsVillageCards [data-village-card]')].map(cardValues)
.filter(v=>v.coord||v.arenaLevel||v.hasArtifactBoots||Object.values(v.attackTroops).some(Boolean)||v.rams||v.catapults);
}
function showVillages(rows){
const host=$('opsVillageCards');
host.innerHTML=(rows?.length?rows:[{}]).map((v,i)=>villageCard(v,i)).join('');
}
function renderPlan(plan){
const tasks=Array.isArray(plan?.tasks)?plan.tasks:[];
$('opsParticipantPlan').innerHTML=tasks.length?'<div class="ops-plan-list">'+tasks.map(t=>'<article class="ops-plan-task"><b>'+esc(t.waveLabel||t.wave||'攻擊任務')+' · '+esc(t.targetName||'未命名目標')+'</b><div>目標：'+esc(t.targetCoord||'—')+'</div><div>兵力：'+esc(t.troopSummary||'待確認')+'</div><div class="ops-plan-times"><span>發兵：'+esc(t.sendAt||'待排程')+'</span><span>抵達：'+esc(t.arrivalAt||'待排程')+'</span></div>'+(t.notes?'<small>'+esc(t.notes)+'</small>':'')+'</article>').join('')+'</div>':'<div class="ops-empty">指揮官尚未發布你的個人作戰計畫。</div>';
}
async function loadPortal(t){
mode('participant');$('opsParticipantLoading').hidden=false;$('opsParticipantContent').hidden=true;
status('正在載入你的專屬作戰頁面…');
try{
const p=obj(await rpc('get_travian_operation_participant',{p_token:t})),member=p.participant||{},op=p.operation||{};
$('opsParticipantTitle').textContent=op.operation_name||'聯盟作戰';
$('opsParticipantMeta').textContent=(member.display_name||'參與者')+' · '+(op.server_label||'伺服器未指定')+' · x'+(op.world_speed||'?')+' · '+(op.server_timezone||'UTC');
const profile=member.profile_payload||{},army=member.army_payload||{},pv=Array.isArray(profile.villages)?profile.villages:[],av=Array.isArray(army.villages)?army.villages:[];
showVillages(pv.map((v,i)=>({...v,...(av[i]||{})})));

$('opsParticipantReportTime').textContent=member.report_updated_at?'上次回報：'+new Date(member.report_updated_at).toLocaleString():'尚未提交回報';
renderPlan(member.plan_payload);
$('opsParticipantLoading').hidden=true;$('opsParticipantContent').hidden=false;
status('已載入你的專屬頁面；其他參與者的資料不會顯示在這裡。');
}catch(e){$('opsParticipantLoading').textContent='專屬網址無效、已撤銷，或作戰已結束。請向指揮官索取新網址。';status(e.message,true)}
}
async function submitReport(){
if(busy)return;
const rows=readVillages();
if(!rows.length){status('請至少填寫一個出兵村莊。',true);return}
if(rows.some(v=>!coordOf(v.coord))){status('每個出兵村莊都需要正確座標，例如 -20|35。',true);return}
busy=true;$('opsSubmitReport').disabled=true;
try{
const profile={villages:rows.map(v=>({coord:v.coord,x:v.x,y:v.y,arenaLevel:v.arenaLevel,hasArtifactBoots:v.hasArtifactBoots}))};
const army={villages:rows.map(v=>({coord:v.coord,tribe:v.tribe,attackTroops:v.attackTroops,rams:v.rams,catapults:v.catapults})),submittedAt:new Date().toISOString()};
await rpc('submit_travian_operation_participant_report',{p_token:token(),p_profile:profile,p_army:army});
$('opsParticipantReportTime').textContent='上次回報：'+new Date().toLocaleString();status('村莊座標、競技場、神器靴與兵力資料已成功回報指揮官。');
}catch(e){status(e.message,true)}finally{busy=false;$('opsSubmitReport').disabled=false}
}
function reportVillages(p){
const profileRows=Array.isArray(p.profile_payload?.villages)?p.profile_payload.villages:[];
const armyRows=Array.isArray(p.army_payload?.villages)?p.army_payload.villages:[];
const rows=profileRows.length?profileRows:armyRows;
return rows.map((v,i)=>normaliseVillage({...v,...(armyRows[i]||{})}));
}
function totals(p){
return reportVillages(p).reduce((a,v)=>{
Object.entries(v.attackTroops||{}).forEach(([key,value])=>a.attackTroops[key]=(a.attackTroops[key]||0)+num(value));
a.attackUnits+=Object.values(v.attackTroops||{}).reduce((n,value)=>n+num(value),0);
a.rams+=num(v.rams);a.catapults+=num(v.catapults);
return a;
},{attackTroops:{},attackUnits:0,rams:0,catapults:0});
}
function renderDashboard(data){
const op=data.operation||{},ps=Array.isArray(data.participants)?data.participants:[];
const live=ps.filter(p=>!p.revoked),done=live.filter(p=>p.report_updated_at);
const total=live.reduce((a,p)=>{const t=totals(p);a.attackUnits+=t.attackUnits;a.rams+=t.rams;a.catapults+=t.catapults;return a},{attackUnits:0,rams:0,catapults:0});
const villageCount=live.reduce((n,p)=>n+reportVillages(p).length,0);
$('opsDashboardTitle').textContent=op.operation_name||'作戰總覽';
$('opsDashboardMeta').textContent=(op.server_label||'')+' · x'+op.world_speed+' · '+(op.server_timezone||'UTC')+' · '+live.length+' 位參與者';
$('opsMetricReported').textContent=done.length+' / '+live.length;
$('opsMetricVillages').textContent=villageCount.toLocaleString();
$('opsMetricAttackUnits').textContent=total.attackUnits.toLocaleString();
$('opsMetricRams').textContent=total.rams.toLocaleString();
$('opsMetricCatapults').textContent=total.catapults.toLocaleString();
const tribeName=v=>TRIBE_UNITS[v.tribe]?.label||'日耳曼';
const unitSummary=v=>TRIBE_UNITS[v.tribe].units.map(u=>u.label+' '+num(v.attackTroops?.[u.key]).toLocaleString()).join(' · ');
$('opsParticipantsTable').innerHTML=ps.length?ps.map(p=>{
const rows=reportVillages(p);
const villageHtml=rows.length?rows.map(v=>'<div class="ops-report-village"><b>'+esc(v.coord||'座標未填')+'</b><small>競技場 Lv.'+num(v.arenaLevel)+' · 神器靴：'+(v.hasArtifactBoots?'有':'無')+' · '+esc(tribeName(v))+'</small><small>'+esc(unitSummary(v))+' · 衝撞車 '+num(v.rams).toLocaleString()+' · 投石車 '+num(v.catapults).toLocaleString()+'</small></div>').join(''):'—';
return '<tr><td><b>'+esc(p.display_name)+'</b>'+(p.revoked?'<small>已撤銷</small>':'')+'</td><td>'+villageHtml+'</td><td>'+(p.report_updated_at?esc(new Date(p.report_updated_at).toLocaleString()):'尚未回報')+'</td><td>'+(p.revoked?'—':'<button class="secondary" type="button" data-revoke="'+esc(p.participant_id)+'">撤銷網址</button>')+'</td></tr>';
}).join(''):'<tr><td colspan="4">尚未新增參與者。</td></tr>';
$('opsDashboardPanel').hidden=false;
}
async function dashboard(id){
operationId=id;status('正在讀取作戰總覽…');
try{renderDashboard(obj(await rpc('get_travian_operation_dashboard',{p_operation_id:id})));status('作戰資料已更新。')}
catch(e){status(e.message,true)}
}
async function refreshOps(){
try{const rows=await rpc('list_travian_operations');$('opsOperationsList').innerHTML=(rows||[]).length?rows.map(o=>'<div class="ops-operation-row"><div><b>'+esc(o.operation_name)+'</b><small>'+esc(o.server_label||'未指定伺服器')+' · x'+esc(o.world_speed)+' · '+num(o.participant_count)+' 人</small></div><button type="button" data-open-operation="'+esc(o.id)+'">管理</button></div>').join(''):'<div class="ops-empty">尚未建立作戰計畫。</div>'}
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
operationId=data.operation_id||'';linkList(data.participants||[]);await refreshOps();if(operationId)await dashboard(operationId);
status('作戰建立完成。請先複製並保存所有參與者網址；原始憑證不會再次顯示。');
}catch(e2){status(e2.message,true)}finally{busy=false;$('opsCreateOperation').disabled=false}
}
async function addParticipant(){
if(!operationId){status('請先開啟一場作戰。',true);return}
const name=$('opsNewParticipantName').value.trim();if(!name){status('請輸入參與者名稱。',true);return}
try{const p=obj(await rpc('add_travian_operation_participant',{p_operation_id:operationId,p_display_name:name}));linkList([p]);$('opsNewParticipantName').value='';await dashboard(operationId);status('已新增參與者，請立即複製專屬網址。')}
catch(e){status(e.message,true)}
}
async function revoke(id){
if(!confirm('撤銷此參與者的專屬網址？撤銷後無法再讀取或提交。'))return;
try{await rpc('revoke_travian_operation_participant',{p_participant_id:id});await dashboard(operationId);status('已撤銷專屬網址。')}catch(e){status(e.message,true)}
}
async function initCommander(){
if(!client){mode('gate');$('opsGateMessage').textContent='雲端服務尚未載入，請重新整理頁面。';return}
try{const u=await user();if(!u){mode('gate');$('opsGateMessage').textContent='請先使用頁面上方「雲端同步」登入。參與者不需要登入，使用個人專屬網址即可。';return}
mode('commander');await refreshOps()}catch(e){mode('gate');$('opsGateMessage').textContent=e.message}
}
$('opsCreateForm')?.addEventListener('submit',createOperation);
$('opsAddParticipant')?.addEventListener('click',addParticipant);
$('opsSubmitReport')?.addEventListener('click',submitReport);
$('opsRefreshOperations')?.addEventListener('click',refreshOps);
$('opsRefreshDashboard')?.addEventListener('click',()=>{if(operationId)dashboard(operationId)});
$('opsAddVillage')?.addEventListener('click',()=>{$('opsVillageCards').insertAdjacentHTML('beforeend',villageCard({},$('opsVillageCards').querySelectorAll('[data-village-card]').length))});
$('opsVillageCards')?.addEventListener('click',e=>{const b=e.target.closest('[data-remove-village]');if(!b)return;const cards=$('opsVillageCards').querySelectorAll('[data-village-card]');if(cards.length<2){status('至少保留一個村莊欄位。',true);return}b.closest('[data-village-card]').remove()});
$('opsVillageCards')?.addEventListener('change',e=>{
const tribeSelect=e.target.closest('[data-village="tribe"]');if(!tribeSelect)return;
const card=tribeSelect.closest('[data-village-card]'),previous=card.dataset.currentTribe||'germanic';
let saved={};try{saved=JSON.parse(card.dataset.tribeTroops||'{}')}catch{}
saved[previous]=Object.fromEntries([...card.querySelectorAll('[data-attack-unit]')].map(input=>[input.dataset.attackUnit,num(input.value)]));
const next=tribeSelect.value,host=card.querySelector('[data-attack-grid]');
host.innerHTML=attackFields(next,saved[next]||{});
card.dataset.tribeTroops=JSON.stringify(saved);card.dataset.currentTribe=next;
});
$('opsOperationsList')?.addEventListener('click',e=>{const b=e.target.closest('[data-open-operation]');if(b)dashboard(b.dataset.openOperation)});
$('opsGeneratedLinks')?.addEventListener('click',e=>{const b=e.target.closest('[data-copy-link]');if(b)copy(b.dataset.copyLink)});
$('opsParticipantsTable')?.addEventListener('click',e=>{const b=e.target.closest('[data-revoke]');if(b)revoke(b.dataset.revoke)});
function boot(){const t=token();if(t){activate();loadPortal(t)}else initCommander()}
window.addEventListener('hashchange',()=>{const t=token();if(t){activate();loadPortal(t)}else initCommander()});
boot();
})();
