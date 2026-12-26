(function(){
'use strict';
const KEY='travian_battle_memoir_v1';
const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString('en-US');
const clean=s=>String(s||'').replace(/[\u202a-\u202e\u2066-\u2069]/g,'').replace(/\u00a0/g,' ').trim();
const num=s=>Number(clean(s).replace(/,/g,'').replace(/[^\d-]/g,''))||0;
const troopNames=['棍棒兵','矛兵','斧頭兵','偵察兵','遊俠','條頓騎士','破城槌','弩炮','司令官','開拓者','英雄','方陣兵','劍士','探路者','雷法師','德魯伊騎兵','海頓聖騎','投石機','族長'];
function readAll(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return[]}}
function writeAll(a){localStorage.setItem(KEY,JSON.stringify(a));render()}
const TROOP_SETS={
 germanic:['棍棒兵','矛兵','斧頭兵','偵察兵','遊俠','條頓騎士','破城槌','弩炮','司令官','開拓者','英雄'],
 gaul:['方陣兵','劍士','探路者','雷法師','德魯伊騎兵','海頓聖騎','破城槌','投石機','族長','開拓者','英雄'],
 roman:['古羅馬兵','禁衛兵','帝國兵','偵察騎兵','帝國騎士','帝國騎兵','破城槌','投石機','參議員','開拓者','英雄']
};
function troopGroups(lines){
 const groups=[];
 const tribeUnique={
  germanic:['棍棒兵','矛兵','斧頭兵','條頓騎士'],
  gaul:['方陣兵','探路者','雷法師','德魯伊騎兵','海頓聖騎'],
  roman:['古羅馬兵','禁衛兵','帝國兵','帝國騎士','帝國騎兵','參議員']
 };
 for(let i=0;i<lines.length;i++){
   const line=clean(lines[i]);
   const matches=Object.entries(tribeUnique).map(([tribe,names])=>({
     tribe,score:names.filter(n=>line.includes(n)).length
   })).sort((a,b)=>b.score-a.score);
   if(!matches.length||matches[0].score===0)continue;
   const tribe=matches[0].tribe;
   const unitLabels=TROOP_SETS[tribe];
   const rows=[];
   for(let j=i+1;j<Math.min(i+6,lines.length);j++){
     const t=clean(lines[j]);
     if(!t)continue;
     // 兵力表每列應有完整 11 個欄位；不再用「辨識到幾個名稱」去配對全部數字。
     const vals=(t.match(/-?[\d,]+/g)||[]).map(num);
     if(vals.length===11){rows.push(vals);if(rows.length===3)break;}
     else if(rows.length)break;
     else if(/^(攻擊者|防禦者|援軍|統計|資訊|收獲|收穫)$/.test(t))break;
   }
   if(rows.length)groups.push({tribe,unitLabels:[...unitLabels],rows,headerLine:line});
 }
 return groups;
}
function parseBattle(raw){
 const lines=raw.replace(/\r/g,'').split('\n').map(clean);
 const nonempty=lines.filter(Boolean);
 if(!nonempty.some(x=>x.replace(/^#+\s*/, '').trim()==='攻擊者'))throw new Error('找不到「攻擊者」區塊，請確認貼上完整戰報。');
 if(!nonempty.some(x=>x.replace(/^#+\s*/, '').trim()==='防禦者'))throw new Error('找不到「防禦者」區塊，請確認貼上完整戰報。');
 const title=nonempty[0]||'未命名戰役';
 const dateLine=nonempty.find(x=>/\d{2}\/\d{2}\/\d{2,4},?\s+\d{2}:\d{2}:\d{2}/.test(x))||'';
 const dateMatch=dateLine.match(/(\d{2})\/(\d{2})\/(\d{2,4}),?\s+(\d{2}:\d{2}:\d{2})/);
 let isoDate='';
 if(dateMatch){let y=Number(dateMatch[1]);if(y<100)y+=2000;isoDate=`${y}-${dateMatch[2]}-${dateMatch[3]}T${dateMatch[4]}`}
 const headingIndex=name=>nonempty.findIndex(x=>x.replace(/^#+\s*/, '').trim()===name);
 const attackerIdx=headingIndex('攻擊者');
 const defenderIdx=headingIndex('防禦者');
 const statsIdx=headingIndex('統計');
 const infoIdx=nonempty.findIndex(x=>x.replace(/^#+\s*/, '').trim()==='資訊');
 const lootIdx=nonempty.findIndex(x=>['收獲','收穫'].includes(x.replace(/^#+\s*/, '').trim()));
 const attackerInfo=nonempty.slice(attackerIdx+1,Math.min(infoIdx>attackerIdx?infoIdx:defenderIdx,defenderIdx));
 const attackerLine=attackerInfo.find(x=>x.includes('從村莊'))||'';
 const attackerMatch=attackerLine.match(/(?:\[[^\]]+\]\s*)?(.+?)\s+從村莊\s+(.+)/);
 const defenderEnd=statsIdx>defenderIdx?statsIdx:nonempty.length;
 const defenderHeader=nonempty.slice(defenderIdx+1,defenderEnd);
 const defenderLine=defenderHeader.find(x=>x.includes('從村莊'))||'';
 const defenders=[...defenderHeader.filter(x=>x.includes('從村莊'))];
 const defenderNames=defenders.map(x=>x.replace(/^防禦者\s*/,''));
 const infoLines=infoIdx>=0?nonempty.slice(infoIdx+1,lootIdx>infoIdx?lootIdx:defenderIdx):[];
 const defenderHidden=detectHiddenDefenderTroops(raw);
 const buildingEvents=[];
 for(const l of infoLines){
   let m=l.match(/(.+?)\s*(?:等级|等級|級別|級)\s*(\d+)\s*被摧毁/);
   if(m)buildingEvents.push({building:m[1].trim(),level:Number(m[2]),result:'被摧毀',text:l});
   else if(/選定目標|瞄準受到了影響|目標/.test(l))buildingEvents.push({building:'目標未命中／瞄準受影響',level:null,result:'未確認命中',text:l});
   else if(/被摧毁|被摧毀/.test(l))buildingEvents.push({building:l,result:'被摧毀',text:l});
 }
 const lootLines=lootIdx>=0?nonempty.slice(lootIdx+1,defenderIdx):[];
 const lootNumbers=lootLines.map(x=>(x.match(/[\d,]+(?:\/[\d,]+)?/g)||[])).flat();
 const loot={wood:num(lootNumbers[0]),clay:num(lootNumbers[1]),iron:num(lootNumbers[2]),crop:num(lootNumbers[3]),capacity:lootNumbers[4]||''};
 const statsLines=nonempty.slice(statsIdx+1);
 const statVals={};
 const statLabels=['戰斗力量','戰鬥力量','在...之前供給','在…之前供給','供給丟失','資源丟失'];
 for(let i=0;i<statsLines.length;i++){
   const label=statsLines[i];
   const found=statLabels.find(x=>label.includes(x));
   if(found){
     const vals=[];
     for(let j=i+1;j<Math.min(i+4,statsLines.length);j++){
       if(/^[\d,‭‬]+$/.test(statsLines[j])){vals.push(num(statsLines[j]));if(vals.length===2)break}
     }
     if(vals.length)statVals[found]={attacker:vals[0],defender:vals[1]??null};
   }
 }
 const attackGroups=troopGroups(nonempty.slice(attackerIdx+1,defenderIdx));
 const defenderGroups=troopGroups(defenderHeader);
 const groups=[...attackGroups,...defenderGroups];
 // 第一列兵力表第一個數據列代表出征數量；逐兵種保存，後續列仍保留原始數據供回顧。
 const attackTroops=(attackGroups[0]?.unitLabels||[]).map((unit,i)=>({
   unit,
   sent:attackGroups[0]?.rows?.[0]?.[i]||0,
   remaining:attackGroups[0]?.rows?.[1]?.[i]??null,
   thirdRow:attackGroups[0]?.rows?.[2]?.[i]??null
 })).filter(x=>x.sent>0);
 const totalAttack=attackTroops.reduce((sum,x)=>sum+x.sent,0);
 const power=statVals['戰斗力量']||statVals['戰鬥力量']||null;
 const losses=statVals['資源丟失']||null;
 const supplies=statVals['供給丟失']||null;
 const coordMatch=title.match(/[（(]\s*([−-]?\d+)\s*[|｜]\s*([−-]?\d+)\s*[）)]/);
 return {
  parserVersion:2,id:'memoir_'+Date.now()+'_'+Math.random().toString(36).slice(2,8),
  title,dateText:dateLine,date:isoDate,attacker:attackerMatch?attackerMatch[1].trim():'',attackerVillage:attackerMatch?attackerMatch[2].trim():'',
  battleRole:/HowardSN/i.test(defenderLine)?'defense':'attack',
  defenderNames,defenderGroups,defenderHidden,attackerGroups:attackGroups,attackTroops,allTroopGroups:groups,
  totalAttack,coord:coordMatch?{x:Number(coordMatch[1].replace('−','-')),y:Number(coordMatch[2].replace('−','-'))}:null,
  buildings:buildingEvents,infoLines,loot,stats:statVals,attackPower:power?.attacker||0,defensePower:power?.defender||0,
  attackerResourceLoss:losses?.attacker||0,defenderResourceLoss:losses?.defender||0,
  attackerSupplyLoss:supplies?.attacker||0,defenderSupplyLoss:supplies?.defender||0,
  raw,createdAt:new Date().toISOString()
 };
}
function getAttackTroops(r){
 if(Array.isArray(r.attackTroops))return r.attackTroops;
 const g=r.attackerGroups?.[0];
 return (g?.unitLabels||[]).map((unit,i)=>({unit,sent:g?.rows?.[0]?.[i]||0,remaining:g?.rows?.[1]?.[i]??null,thirdRow:g?.rows?.[2]?.[i]??null})).filter(x=>x.sent>0);
}
function attackTroopText(r){
 const troops=getAttackTroops(r);
 return troops.length?troops.map(x=>`${x.unit} ${fmt(x.sent)}`).join('、'):'未能辨識攻擊兵種';
}
function getDefenderTroopGroups(r){
 return (r.defenderGroups||[]).map((g,index)=>{
  const sentRow=g.rows?.[0]||[];
  // HowardSN 已人工核對的羅馬援軍兵力列：只對應這組已確認的數量組合，不用數量猜測其他戰報。
  const isConfirmedRomanGroup=index===0 &&
   sentRow[0]===116 && sentRow[1]===517 && sentRow[2]===210 &&
   sentRow[3]===698 && sentRow[4]===20 && sentRow[5]===147 &&
   sentRow[10]===1;
  // HowardSN 已核對的第二組援軍：高盧兵種欄位，第一、第五、第六與英雄欄有兵力。
  const isConfirmedGaulReinforcement=index===1 &&
   sentRow[0]===42599 && sentRow[4]===11252 &&
   sentRow[5]===47 && sentRow[10]===2;
  const confirmedRomanLabels=['古羅馬步兵','禁衛兵','帝國兵','探路者','帝國騎士','將軍騎士','破城槌','投石機','參議員','開拓者','英雄'];
  const confirmedGaulLabels=['方陣兵','劍士','探路者','雷法師','德魯伊騎兵','海頓聖騎','破城槌','投石機','族長','開拓者','英雄'];
  const labels=isConfirmedRomanGroup?confirmedRomanLabels:
   (isConfirmedGaulReinforcement?confirmedGaulLabels:(g.unitLabels||[]));
  return {
   label:`防守兵力組 ${index+1}`,
   tribe:isConfirmedRomanGroup?'roman-confirmed':
    (isConfirmedGaulReinforcement?'gaul-confirmed':(g.tribe||'unknown')),
   troops:labels.map((unit,i)=>({unit,index:i,sent:sentRow[i]||0})).filter(x=>x.sent>0)
  };
 }).filter(g=>g.troops.length);
}
function defenderTroopText(r){
 const groups=getDefenderTroopGroups(r);
 return groups.length?groups.map(g=>`${g.label}：${g.troops.map(x=>`${x.unit} ${fmt(x.sent)}`).join('、')}`).join('；'):'未能辨識防守兵種';
}
function renderPreview(r){
 const b=r.buildings.length?r.buildings.map(x=>x.text).join('；'):'未辨識到建築破壞紀錄';
 $('memoirPreview').innerHTML=`<strong>${escapeHtml(r.title)}</strong><br>${escapeHtml(r.dateText)}<br>攻擊者：${escapeHtml(r.attacker||'未辨識')}｜出發村莊：${escapeHtml(r.attackerVillage||'未辨識')}<br><strong>攻擊兵力：</strong> ${escapeHtml(attackTroopText(r))}<br><strong>防守兵力：</strong> ${escapeHtml(defenderTroopText(r))}<br>攻擊總兵力：${fmt(r.totalAttack)}<br>戰鬥力：${fmt(r.attackPower)} vs ${fmt(r.defensePower)}<br>建築事件：${escapeHtml(b)}<br>資源損失：攻方 ${fmt(r.attackerResourceLoss)}／守方 ${fmt(r.defenderResourceLoss)}<br><span style="color:var(--tt-theme-muted)">攻守兵種數量依各自兵力表第一列記錄；其他兵力列及原始戰報也完整保存。</span>`;
 $('memoirPreview').style.display='block';
}
function battleDescription(r){
 const d=[];
 d.push(`# ${r.title}`);
 d.push(`- 戰報時間：${r.dateText||'未辨識'}`);
 d.push(`- 攻擊者：${r.attacker||'未辨識'}（${r.attackerVillage||'村莊未辨識'}）`);
 if(r.coord)d.push(`- 目標座標：(${r.coord.x}|${r.coord.y})`);
 if(r.defenderNames.length)d.push(`- 防禦方：${r.defenderNames.join('；')}`);
 d.push('');
 d.push('## 攻擊方出征兵力');
 d.push(...(getAttackTroops(r).length?getAttackTroops(r).map(x=>`- ${x.unit}：${fmt(x.sent)} 隻`):['- 未能辨識攻擊兵種數量']));
 d.push(`- 出征總兵力：${fmt(r.totalAttack)}`);
 d.push('');
 d.push('## 防守方兵力（包含戰報中的守軍／援軍兵力組）');
 const defGroups=getDefenderTroopGroups(r);
 d.push(...(defGroups.length?defGroups.flatMap(g=>[`### ${g.label}`,...g.troops.map(x=>`- ${x.unit}：${fmt(x.sent)} 隻`) ]):['- 未能辨識防守兵種數量']));
 d.push('');
 d.push('## 戰場紀錄');
 d.push(`- 攻方戰鬥力：${fmt(r.attackPower)}；守方戰鬥力：${fmt(r.defensePower)}`);
 d.push(`- 攻方資源損失：${fmt(r.attackerResourceLoss)}；守方資源損失：${fmt(r.defenderResourceLoss)}`);
 d.push(`- 攻方供給損失：${fmt(r.attackerSupplyLoss)}；守方供給損失：${fmt(r.defenderSupplyLoss)}`);
 d.push(`- 攻方掠奪：木 ${fmt(r.loot.wood)}／泥 ${fmt(r.loot.clay)}／鐵 ${fmt(r.loot.iron)}／糧 ${fmt(r.loot.crop)}；容量欄位：${r.loot.capacity||'未提供'}`);
 d.push('');
 d.push('## 建築破壞與目標事件');
 d.push(...(r.buildings.length?r.buildings.map(x=>'- '+x.text):['- 戰報未辨識到建築事件']));
 d.push('');
 d.push('## 兵力表（依原始戰報列保存，未自行推定列意義）');
 r.attackerGroups.forEach((g,i)=>{d.push(`### 攻擊方兵種組 ${i+1}：${g.unitLabels.join('／')}`);g.rows.forEach((row,j)=>d.push(`- 數據列 ${j+1}：${row.map(fmt).join('／')}`))});
 r.defenderGroups.forEach((g,i)=>{d.push(`### 防守方／援軍兵種組 ${i+1}：${g.unitLabels.join('／')}`);g.rows.forEach((row,j)=>d.push(`- 數據列 ${j+1}：${row.map(fmt).join('／')}`))});
 d.push('');
 d.push('## 原始戰報');d.push('```text');d.push(r.raw);d.push('```');
 return d.join('\n');
}
function download(name,content,type){
 const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function campaignKey(r){
 const defender=(r.defenderNames||[]).map(x=>clean(x).replace(/\s+/g,' ')).sort().join('|').toLowerCase();
 return [clean(r.attacker).toLowerCase(),clean(r.attackerVillage).toLowerCase(),defender].join('||');
}
function getEnemyTroops(r){
 const out={};
 const groups=Array.isArray(r.defenderGroups)?r.defenderGroups:[];
 groups.forEach(g=>{
  const rows=Array.isArray(g.rows)?g.rows:[];
  const before=rows[0]||[];
  // 使用戰報原始欄名，避免內部標準兵種名稱與戰報實際名稱不一致。
  const labels=String(g.headerLine||'').split(/\t/).map(x=>x.trim()).filter(Boolean);
  const fallback=Array.isArray(g.unitLabels)?g.unitLabels:[];
  const count=Math.max(before.length,labels.length,fallback.length);
  for(let i=0;i<count;i++){
   const n=Number(before[i]||0);
   if(n<=0)continue;
   const unit=labels[i]||fallback[i]||`未知兵種${i+1}`;
   out[unit]=(out[unit]||0)+n;
  }
 });
 return out;
}
function groupMemoirCampaigns(rows){
 const sorted=[...rows].sort((a,b)=>(a.date||a.createdAt||'').localeCompare(b.date||b.createdAt||''));
 const campaigns=[];
 for(const r of sorted){
  const ts=Date.parse(r.date||r.createdAt||'');
  const key=campaignKey(r);
  let target=null;
  if(Number.isFinite(ts)){
   for(let i=campaigns.length-1;i>=0;i--){
    const c=campaigns[i];
    if(c.key!==key)continue;
    const last=Date.parse(c.items[c.items.length-1].date||c.items[c.items.length-1].createdAt||'');
    if(Number.isFinite(last)&&Math.abs(ts-last)<=5*60*1000){target=c;break}
   }
  }
  if(!target){target={key,items:[]};campaigns.push(target)}
  target.items.push(r);
 }
 return campaigns.map(c=>{
  const items=c.items;
  const attack={},enemyTroops={},buildings=new Map();
  const defensive=items.some(isDefenseReport);
  let defenseSnapshot={troops:{},total:0,power:0,report:null};
  items.forEach(r=>{
   if(isDefenseReport(r)){
    getAttackTroops(r).forEach(t=>enemyTroops[t.unit]=(enemyTroops[t.unit]||0)+Number(t.sent||0));
    // 每份戰報內先合併守軍與援軍；戰役層級只保留單份戰報兵力最高的快照。
    const snapshot=getAllDefenderTroops(r);
    const snapshotTotal=Object.values(snapshot).reduce((sum,n)=>sum+n,0);
    if(snapshotTotal>defenseSnapshot.total){
     defenseSnapshot={troops:snapshot,total:snapshotTotal,power:Number(r.defensePower||0),report:r};
    }
   }else{
    getAttackTroops(r).forEach(t=>attack[t.unit]=(attack[t.unit]||0)+Number(t.sent||0));
    Object.entries(getEnemyTroops(r)).forEach(([u,n])=>enemyTroops[u]=(enemyTroops[u]||0)+n);
   }
   (r.buildings||[]).filter(x=>x.result==='被摧毀').forEach(x=>{
    const k=`${x.building}||${x.level}`;
    buildings.set(k,{building:x.building,level:x.level,result:x.result,text:x.text});
   });
  });
  const first=items[0],last=items[items.length-1];
  return {
   key:c.key,items,first,last,
   role:defensive?'defense':'attack',
   attack:defensive?enemyTroops:attack,
   attackTotal:Object.values(defensive?enemyTroops:attack).reduce((a,b)=>a+b,0),
   defenseTroops:defenseSnapshot.troops,defenseTroopsTotal:defenseSnapshot.total,
   defenseSnapshotReport:defenseSnapshot.report,
   enemyTroops,enemyTroopsTotal:Object.values(enemyTroops).reduce((a,b)=>a+b,0),
   buildings:[...buildings.values()],
   attackPower:items.reduce((n,r)=>n+(r.attackPower||0),0),
   defensePower:defenseSnapshot.power,
   defenderResourceLoss:items.reduce((n,r)=>n+(r.defenderResourceLoss||0),0),
   attackerResourceLoss:items.reduce((n,r)=>n+(r.attackerResourceLoss||0),0),
   defenderNames:[...new Set(items.flatMap(r=>r.defenderNames||[]))]
  };
 });
}
function isDefenseReport(r){return r.battleRole==='defense'||(r.defenderNames||[]).some(x=>/HowardSN/i.test(x));}
function getAllDefenderTroops(r){
 const out={};
 (r.defenderGroups||[]).forEach(g=>{
  const row=g.rows?.[0]||[];
  (g.unitLabels||[]).forEach((unit,i)=>{
   const n=Number(row[i]||0);
   if(n>0)out[unit]=(out[unit]||0)+n;
  });
 });
 return out;
}
function getDisplayOutcome(r){
 const result=getReportOutcome(r);
 if(isDefenseReport(r)){
  if(result.key==='wall')return {key:'win',label:'敵軍全滅',allLost:true};
  if(result.key==='win')return {key:'wall',label:'防守失敗',allLost:false};
  return {key:'unknown',label:'防守結果待確認',allLost:false};
 }
 return result;
}
function getReportOutcome(r){
 const info=(Array.isArray(r.infoLines)?r.infoLines:[]).join('\n');
 const raw=String(r.raw||'');
 const evidence=(info+'\n'+raw).replace(/\s+/g,' ');
 // 明確的全軍未歸訊息優先，避免被建築損傷等其他文字覆蓋。
 if(/攻擊者的軍隊都未回歸|攻擊者軍隊都未回歸|所有攻擊部隊都未回歸|攻擊部隊全軍覆沒/.test(evidence)){
  return {key:'wall',label:'撞牆・全軍覆沒',allLost:true};
 }
 // 戰報有明確攻城成果、敵方資源損失或掠奪，即視為攻方取得戰果。
 const buildingSuccess=(r.buildings||[]).some(x=>x.result==='被摧毀'||/遭到損壞|由等級\s*\d+\s*至\s*\d+/.test(x.text||''));
 const loot=r.loot||{};
 const looted=['wood','clay','iron','crop'].some(k=>Number(loot[k]||0)>0);
 const defenderLoss=Number(r.defenderResourceLoss||0)>0;
 if(buildingSuccess||looted||defenderLoss){
  return {key:'win',label:'攻方勝利',allLost:false};
 }
 return {key:'unknown',label:'結果待確認',allLost:false};
}
function detectHiddenDefenderTroops(raw){
 // 只檢查「防禦者」兵種欄位後緊接的數量列，避免把戰報其他區域的問號誤判成守軍隱藏。
 const lines=String(raw||'').replace(/\r/g,'').split('\n').map(clean);
 const defenderIndex=lines.findIndex(x=>x.replace(/^#+\s*/,'').trim()==='防禦者');
 if(defenderIndex<0)return false;
 const knownUnits=[...new Set(Object.values(TROOP_SETS).flat())];
 const sectionStops=/^(統計|資訊|收獲|收穫|收获|報告|附近的情勢|任務概覽|首頁|HowardSN|村莊群組|建設中)$/;
 for(let i=defenderIndex+1;i<lines.length;i++){
  const header=clean(lines[i]);
  if(!header)continue;
  if(sectionStops.test(header))break;
  const unitCount=knownUnits.filter(unit=>header.includes(unit)).length;
  if(unitCount<4)continue;
  let questionCells=0,numericCells=0;
  const scanLimit=Math.min(lines.length,i+Math.min(16,unitCount+4));
  for(let j=i+1;j<scanLimit;j++){
   const row=clean(lines[j]);
   if(!row)continue;
   if(sectionStops.test(row))break;
   const cells=row.split(/[\t ]+/).filter(Boolean);
   const q=cells.filter(cell=>/^\?+$/.test(cell)).length;
   const n=cells.filter(cell=>/^[-−]?\d[\d,]*$/.test(cell)).length;
   if(q===0&&n===0)break;
   questionCells+=q;
   numericCells+=n;
   // A visible numeric troop row means this defender table is not wholly hidden.
   if(numericCells>=Math.max(3,Math.ceil(unitCount/2)))return false;
   // Supports both a tab-separated row of question marks and one marker per line.
   if(questionCells>=Math.max(3,Math.ceil(unitCount/2))&&numericCells===0)return true;
  }
 }
 return false;
}
function isDefenderTroopsHidden(r){
 if(!r)return false;
 const raw=String(r.raw||'');
 // Re-scan the source text so old saved reports do not retain a stale, overly broad flag.
 if(raw.trim())return detectHiddenDefenderTroops(raw);
 return r.defenderHidden===true;
}
function getCampaignOutcome(c){
 const counts={win:0,wall:0,unknown:0};
 c.items.forEach(r=>counts[getDisplayOutcome(r).key]++);
 let label='結果待確認',key='unknown';
 if(counts.win===c.items.length){label=c.role==='defense'?'成功守住':'大獲全勝';key='win'}
 else if(counts.wall===c.items.length){label=c.role==='defense'?'防守失敗':'全數撞牆';key='wall'}
 else if(counts.win>0&&counts.wall>0){label=c.role==='defense'?'部分失守':'勝敗交錯';key='mixed'}
 else if(counts.win>0){label=c.role==='defense'?'成功守住部分攻勢':'戰役告捷';key='win'}
 else if(counts.wall>0){label=c.role==='defense'?'防守失利':'部分撞牆';key='mixed'}
 return {key,label,counts};
}
function campaignTitle(c){
 const a=c.first;
 if(c.role==='defense'){
  const defended=(c.defenderNames||[]).map(x=>clean(x).match(/從村莊\s+(.+)/)?.[1]||'').filter(Boolean).join('、')||'我的村莊';
  return `${a.attacker||'未辨識攻擊者'} 攻擊我方 ${defended}`;
 }
 const target=c.defenderNames.map(x=>clean(x).replace(/\s+從村莊\s+.+$/,'')).filter(Boolean).join('、')||'未辨識目標';
 return `${a.attacker||'未辨識攻擊者'}（${a.attackerVillage||'村莊未辨識'}）攻擊 ${target}`;
}
function render(){
 const all=readAll();const q=($('memoirSearch').value||'').toLowerCase();
 const filtered=all.filter(r=>[r.title,r.attacker,r.attackerVillage,(r.defenderNames||[]).join(' '),(r.buildings||[]).map(x=>x.text).join(' '),r.raw].join(' ').toLowerCase().includes(q));
 const sort=$('memoirSort').value;
 let campaigns=groupMemoirCampaigns(filtered);
 campaigns.sort((a,b)=>sort==='old'?(a.first.date||'').localeCompare(b.first.date||''):sort==='power'?b.attackPower-a.attackPower:(b.last.date||b.last.createdAt).localeCompare(a.last.date||a.last.createdAt));
 const allCampaigns=groupMemoirCampaigns(all);
 $('memoirMetrics').innerHTML=[
  ['戰役總數',allCampaigns.length],
  ['獨立戰報',all.length],
  ['累計攻擊兵力',fmt(all.reduce((s,r)=>s+(r.totalAttack||0),0))],
  ['敵方資源損失',fmt(all.reduce((s,r)=>s+(r.defenderResourceLoss||0),0))]
 ].map(x=>`<div class="memoir-metric"><div class="v">${x[1]}</div><div class="k">${x[0]}</div></div>`).join('');
 $('memoirEmpty').style.display=campaigns.length?'none':'block';
 $('memoirList').innerHTML=campaigns.map(c=>{
  const timeStart=c.first.dateText||'時間未辨識',timeEnd=c.last.dateText||timeStart;
  const timeLabel=timeStart===timeEnd?timeStart:`${timeStart} ～ ${timeEnd}`;
  const outcome=getCampaignOutcome(c);
  const isDefense=c.role==='defense';
  const allWiped=c.role==='attack' && outcome.key==='wall' && outcome.counts.wall===c.items.length;
  const allWon=outcome.key==='win' && outcome.counts.win===c.items.length;
  const ownChips=(isDefense?Object.entries(c.defenseTroops):Object.entries(c.attack)).filter(([,n])=>n>0).map(([u,n])=>`<span class="memoir-troop-chip">${escapeHtml(u)} <b>${fmt(n)}</b></span>`).join('');
  const opponentChips=(isDefense?Object.entries(c.attack):Object.entries(c.enemyTroops)).filter(([,n])=>n>0).map(([u,n])=>`<span class="memoir-troop-chip memoir-enemy-loss-chip">${escapeHtml(u)} <b>${fmt(n)}</b></span>`).join('');
  const outcomeText=isDefense
   ? `${outcome.counts.win>0?`成功守住 ${outcome.counts.win} 波`:outcome.label}${outcome.counts.wall?` · 失守 ${outcome.counts.wall} 波`:''}${outcome.counts.unknown?` · ${outcome.counts.unknown} 波待確認`:''}`
   : `${outcome.label} · ${outcome.counts.win} 勝 ${outcome.counts.wall} 撞牆${outcome.counts.unknown?` · ${outcome.counts.unknown} 待確認`:''}`;
  const attackChips=Object.entries(c.attack).filter(([,n])=>n>0).map(([u,n])=>`<span class="memoir-troop-chip">${escapeHtml(u)} <b>${fmt(n)}</b></span>`).join('');
  const enemyChips=Object.entries(c.enemyTroops).filter(([,n])=>n>0).map(([u,n])=>`<span class="memoir-troop-chip memoir-enemy-loss-chip">${escapeHtml(u)} <b>${fmt(n)}</b></span>`).join('');
  const buildingChips=c.buildings.map(x=>`<span class="memoir-building-chip">💥 ${escapeHtml(x.building)} Lv.${x.level} 被摧毀</span>`).join('');
  const reportCards=c.items.map(r=>`
   <div class="memoir-report-item">
    <div class="memoir-report-title">${escapeHtml(r.title||'戰報')} <span class="memoir-result-pill memoir-result-${getDisplayOutcome(r).key}">${getDisplayOutcome(r).label}</span></div>
    <div class="memoir-meta">${escapeHtml(r.dateText||'時間未辨識')} · ${escapeHtml(r.attackerVillage||'村莊未辨識')} · 出征 ${fmt(r.totalAttack)}</div>
    ${isDefenderTroopsHidden(r)?'<div class="memoir-visibility-note">🛡️ 守方兵力未公開（戰報顯示 ?），不納入敵軍兵力與陣亡統計</div>':''}
    <div class="memoir-report-mini">${escapeHtml(attackTroopText(r))}</div>
    <details class="memoir-detail"><summary>展開這份戰報的完整細節</summary><div>${escapeHtml(battleDescription(r))}</div></details>
    <div class="memoir-card-buttons"><button type="button" data-view="${r.id}">📖 匯出單份戰報</button></div>
   </div>`).join('');
  return `<article class="memoir-card memoir-campaign-card">
   <div class="memoir-card-head"><div><div class="memoir-card-title">⚔️ ${escapeHtml(campaignTitle(c))}</div><div class="memoir-meta">${escapeHtml(timeLabel)} · ${c.items.length} 份戰報</div></div><div class="memoir-card-head-actions"><span class="memoir-result-pill memoir-result-${outcome.key}">${escapeHtml(outcomeText)}</span><button class="memoir-danger memoir-delete-campaign" type="button" data-delete-campaign="${c.items.map(r=>r.id).join('|')}" data-campaign-count="${c.items.length}" data-campaign-title="${escapeHtml(campaignTitle(c))}">🗑️ 刪除此戰役</button></div></div>
   ${allWon?`<section class="memoir-total-win-banner ${isDefense?'memoir-defense-success':''}">
    <div class="memoir-win-topline">${isDefense?'☠️ ENEMY ANNIHILATED · DEFENSE HELD':'🏆 VICTORY · CAMPAIGN CLEARED'}</div>
    <div class="memoir-win-title">${isDefense?'敵軍全滅！':'大獲全勝！'}</div>
    <div class="memoir-win-subtitle">${isDefense?`成功守住 ${outcome.counts.win} 波攻勢，敵方來犯部隊全部陣亡`:'攻城成果到手，這場戰役打得漂亮'}</div>
    <div class="memoir-win-count"><b>${isDefense?fmt(outcome.counts.win):fmt(c.attackTotal)}</b><span>${isDefense?'波攻勢成功守住':'名戰士完成出征'}</span></div>
    <div class="memoir-win-stamp">${isDefense?'敵軍全滅':'全勝凱旋'}</div>
   </section>`:allWiped?`<section class="memoir-total-wipe-banner">
    <div class="memoir-wipe-topline">☠️ TOTAL WIPE · 全軍覆沒</div>
    <div class="memoir-wipe-title">全軍覆沒</div>
    <div class="memoir-wipe-subtitle">全體出征部隊皆未能歸還</div>
    <div class="memoir-wipe-count"><b>${fmt(c.attackTotal)}</b><span>名士兵未能歸來</span></div>
    <div class="memoir-wipe-stamp">無人生還</div>
   </section>`:`<div class="memoir-highlight-grid memoir-campaign-metrics">
    <div class="memoir-highlight"><div class="v">${fmt(isDefense?c.defenseTroopsTotal:c.attackTotal)}</div><div class="k">${isDefense?'我方防守兵力':'我方總出征兵力'}</div></div>
    <div class="memoir-highlight"><div class="v">${fmt(isDefense?c.defensePower:c.attackPower)}</div><div class="k">${isDefense?'我方防守戰鬥力':'累計攻方戰鬥力'}</div></div>
    <div class="memoir-highlight"><div class="v">${fmt(isDefense?c.attackerResourceLoss:c.defenderResourceLoss)}</div><div class="k">${isDefense?'敵方資源損失':'敵方資源損失'}</div></div>
    <div class="memoir-highlight"><div class="v">${fmt(isDefense?c.defenderResourceLoss:c.attackerResourceLoss)}</div><div class="k">我方資源損失</div></div>
   </div>`}
   <section class="memoir-campaign-section ${allWiped?'memoir-wipe-troops':(isDefense?'memoir-defense-own-troops':'')}"><div class="memoir-troop-title">${allWiped?'☠️ 陣亡部隊名單':(isDefense?'🛡️ 我方守軍兵力（最高單次紀錄）':'⚔️ 我方總出征兵力')}</div><div class="memoir-troop-chips">${ownChips||'<span class="memoir-meta">未能辨識</span>'}</div><div class="memoir-campaign-total">${isDefense?'最高單次守軍紀錄':'我方總出征兵力'}：<b>${fmt(isDefense?c.defenseTroopsTotal:c.attackTotal)}</b></div>${isDefense?'<div class="memoir-meta">以單份戰報中守軍總數最高的一次作為快照，不跨戰報重複累加</div>':''}</section>
   <section class="memoir-campaign-section memoir-enemy-loss-section ${isDefense?'memoir-defense-enemy':''}"><div class="memoir-troop-title">${isDefense?'⚔️ 敵方攻擊兵力（戰前數量）':'🛡️ 敵方兵力組成（戰前數量）'}</div><div class="memoir-troop-chips">${opponentChips||'<span class="memoir-meta">戰報沒有可辨識的敵方兵種數量</span>'}</div><div class="memoir-campaign-total">${isDefense?'敵方出征兵力':'已辨識敵方兵力'}：<b>${fmt(isDefense?c.attackTotal:c.enemyTroopsTotal)}</b></div>${!isDefense&&c.enemyTroopsTotal===0&&c.items.some(isDefenderTroopsHidden)?'<div class="memoir-visibility-note">🛡️ 守方兵力未公開（戰報顯示 ?），無法辨識守軍數量。</div>':''}</section>
   <section class="memoir-campaign-section"><div class="memoir-troop-title">💥 戰役拆除建築</div><div class="memoir-building-chips">${buildingChips||'<span class="memoir-meta">沒有辨識到建築被摧毀紀錄</span>'}</div></section>
   <details class="memoir-detail memoir-campaign-reports"><summary>▶ 展開 ${c.items.length} 份個別戰報與原始內容</summary><div>${reportCards}</div></details>
  </article>`;
 }).join('');
}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function parseAndSavePastedBattle(){
 const raw=$('memoirRaw').value.trim();
 if(!raw)return;
 try{
  const r=parseBattle(raw);const all=readAll();
  const duplicate=all.some(x=>x.raw===r.raw);
  if(duplicate){$('memoirStatus').textContent='⚠️ 這份完整戰報已經保存過，沒有重複新增。';return}
  all.push(r);writeAll(all);renderPreview(r);$('memoirRaw').value='';
  $('memoirStatus').textContent=`✓ 戰役已保存！目前檔案館共有 ${all.length} 場戰役。`;
 }catch(e){$('memoirStatus').textContent='⚠️ '+e.message}
}
let memoirPasteTimer=0;
$('memoirRaw').addEventListener('paste',()=>{
 window.clearTimeout(memoirPasteTimer);
 $('memoirStatus').textContent='已貼上，正在自動解析並保存戰役…';
 memoirPasteTimer=window.setTimeout(()=>{
  if($('memoirRaw').value.trim())parseAndSavePastedBattle();
 },0);
});
$('memoirClear').addEventListener('click',()=>{
 window.clearTimeout(memoirPasteTimer);
 $('memoirRaw').value='';$('memoirStatus').textContent='';$('memoirPreview').style.display='none';
});
$('memoirSearch').addEventListener('input',render);$('memoirSort').addEventListener('change',render);
$('memoirExportJson').addEventListener('click',()=>{const a=readAll();download('HowardSN_Travian_Battle_Archive.json',JSON.stringify({version:1,exportedAt:new Date().toISOString(),battles:a},null,2),'application/json;charset=utf-8')});
$('memoirExportMd').addEventListener('click',()=>{const a=readAll().sort((x,y)=>(x.date||'').localeCompare(y.date||''));download('HowardSN_Travian_War_Memoir.md',a.map(battleDescription).join('\n\n---\n\n'),'text/markdown;charset=utf-8')});
$('memoirImportJson').addEventListener('click',()=>$('memoirImportFile').click());
$('memoirImportFile').addEventListener('change',async e=>{
 const f=e.target.files?.[0];if(!f)return;
 try{const obj=JSON.parse(await f.text());const incoming=Array.isArray(obj)?obj:obj.battles;if(!Array.isArray(incoming))throw new Error('JSON 格式不正確。');const all=readAll();let n=0;incoming.forEach(r=>{if(r.raw&&!all.some(x=>x.raw===r.raw)){all.push(r);n++}});writeAll(all);$('memoirStatus').textContent=`✓ 已匯入 ${n} 場新戰役。`; }catch(err){$('memoirStatus').textContent='⚠️ 匯入失敗：'+err.message}finally{e.target.value=''}
});
$('memoirList').addEventListener('click',e=>{
 const v=e.target.closest('[data-view]');if(v){const r=readAll().find(x=>x.id===v.dataset.view);if(r)download(`Battle_Memoir_${(r.dateText||r.id).replace(/[^\dA-Za-z_-]/g,'_')}.md`,battleDescription(r),'text/markdown;charset=utf-8')}
 const campaignDelete=e.target.closest('[data-delete-campaign]');
 if(campaignDelete){
  const ids=new Set(String(campaignDelete.dataset.deleteCampaign||'').split('|').filter(Boolean));
  if(!ids.size)return;
  const current=readAll();
  const targets=current.filter(item=>ids.has(item.id));
  if(!targets.length)return;
  const campaignName=campaignDelete.dataset.campaignTitle||'這場戰役';
  if(!confirm(`確定刪除「${campaignName}」？將一併刪除 ${targets.length} 份戰報，且無法復原。`))return;
  writeAll(current.filter(item=>!ids.has(item.id)));
  $('memoirStatus').textContent=`✓ 已刪除整場戰役（${targets.length} 份戰報）。`;
  return;
 }
 const d=e.target.closest('[data-delete]');if(d){if(!confirm('確定刪除這份戰報？建議先匯出備份。'))return;writeAll(readAll().filter(x=>x.id!==d.dataset.delete))}
});
// Public canonical parser bridge for external smart readers such as the AHK F7 router.
Object.defineProperty(window, '__ttParseBattleMemoir', { configurable: true, value: raw => parseBattle(String(raw ?? '')) });
render();
})();
