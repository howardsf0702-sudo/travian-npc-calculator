const TRIBES={
  germanic:{
    name:"日耳曼人",
    units:[
      {k:"club1",n:"棍棒兵",w:95,c:75,i:40,g:40,t:45,f:1,a:40,type:"inf",minOasis:250},
      {k:"spear",n:"矛兵",w:145,c:70,i:85,g:40,t:70,f:1,a:10,type:"inf"},
      {k:"axeman",n:"斧頭兵",w:130,c:120,i:170,g:70,t:81,f:1,a:60,type:"inf"},
      {k:"teutonicScout",n:"偵察兵",w:160,c:100,i:50,g:50,t:75.6476961897,f:1,a:0,type:"inf",carry:0,defI:10,defC:5,upkeep:1,queueEligible:false}, // 09:20 at x2 / level 1; converted to the toolkit's x2 / level-20 reference
      {k:"scout",n:"遊俠",w:370,c:270,i:290,g:75,t:150,f:1,a:0,type:"cav"},
      {k:"knight1",n:"條頓騎士",w:450,c:515,i:480,g:80,t:184,f:1,a:150,type:"cav",minOasis:100}, // 標準時間：20級馬廄／x2／未戴騎士盔 03:04
      {k:"ram",n:"衝撞車",w:1000,c:300,i:350,g:70,t:261,f:0},
      {k:"catapult",n:"投石車",w:900,c:1200,i:600,g:60,t:560,f:0},
      {k:"settler",n:"開拓者",w:5800,c:4400,i:4600,g:5200,t:15500,f:1,a:10,type:"inf",carry:3000,defI:80,defC:80,upkeep:1},
      {k:"club2",n:"大棍棒兵",w:285,c:225,i:120,g:120,t:45,f:1,a:120,type:"inf"},
      {k:"spear2",n:"大矛兵",w:435,c:210,i:255,g:120,t:70,f:1},
      {k:"scout2",n:"大遊俠",w:1110,c:810,i:870,g:225,t:150,f:1,type:"cav"},
      {k:"axeman2",n:"大斧頭兵",w:390,c:360,i:510,g:210,t:81,f:1},
      {k:"knight2",n:"大條頓騎士",w:1350,c:1545,i:1440,g:240,t:184,f:1,a:450,type:"cav"} // 標準時間：20級大馬廄／x2／未戴騎士盔 03:04
    ]
  },
  gaul:{
    name:"高盧人",
    units:[
      {k:"phalanx",n:"方陣兵",w:100,c:130,i:55,g:30,t:59,f:1,a:15,type:"inf"},
      {k:"swordsman",n:"劍士",w:140,c:150,i:185,g:60,t:81,f:1,a:65,type:"inf"},
      {k:"theutates",n:"雷法師",w:350,c:450,i:230,g:60,t:155,f:1,a:90,type:"cav"},
      {k:"druid",n:"德魯伊騎兵",w:360,c:330,i:280,g:120,t:160,f:1,a:45,type:"cav"},
      {k:"haeduan",n:"海頓聖騎",w:500,c:620,i:675,g:170,t:194,f:1,a:140,type:"cav"},
      {k:"ram",n:"破城槌",w:950,c:555,i:330,g:75,t:337.5,f:0},
      {k:"catapult",n:"投石機",w:960,c:1450,i:630,g:90,t:607.5,f:0},
      {k:"settler",n:"開拓者",w:4400,c:5600,i:4200,g:3900,t:11350,f:1,a:0,type:"inf",carry:3000,defI:80,defC:80,upkeep:1},
      {k:"phalanx2",n:"大方陣兵",w:300,c:390,i:165,g:90,t:59,f:1},
      {k:"swordsman2",n:"大劍士",w:420,c:450,i:555,g:180,t:81,f:1},
      {k:"theutates2",n:"大雷法師",w:1050,c:1350,i:690,g:180,t:155,f:1},
      {k:"druid2",n:"大德魯伊騎兵",w:1080,c:990,i:840,g:360,t:160,f:1},
      {k:"haeduan2",n:"大海頓聖騎",w:1500,c:1860,i:2025,g:510,t:194,f:1}
    ]
  },
  roman:{
    name:"羅馬人",
    units:[
      {k:"imperian",n:"帝國兵",w:150,c:160,i:210,g:80,t:129.6,f:1,a:70,type:"inf"},
      {k:"legionnaire",n:"古羅馬步兵",w:120,c:100,i:150,g:30,t:108,f:1,a:40,type:"inf"},
      {k:"praetorian",n:"禁衛兵",w:100,c:130,i:160,g:70,t:118.8,f:1,a:30,type:"inf"},
      {k:"imperatoris",n:"帝國騎士",w:550,c:440,i:320,g:100,t:178.2,f:1,a:120,type:"cav"},
      {k:"caesaris",n:"將軍騎士",w:550,c:640,i:800,g:180,t:237.6,f:1,a:180,type:"cav"},
      {k:"ram",n:"衝撞車",w:900,c:360,i:500,g:70,t:310.5,f:0},
      {k:"firecatapult",n:"火焰投石機",w:950,c:1350,i:600,g:90,t:607.5,f:0},
      {k:"settler",n:"開拓者",w:4600,c:4200,i:5800,g:4400,t:13450,f:1,a:0,type:"inf",carry:3000,defI:80,defC:80,upkeep:1},
      {k:"imperian2",n:"大帝國兵",w:450,c:480,i:630,g:240,t:129.6,f:1},
      {k:"imperatoris2",n:"大帝國騎士",w:1650,c:1320,i:960,g:300,t:178.2,f:1},
      {k:"caesaris2",n:"大將軍騎士",w:1650,c:1920,i:2400,g:540,t:237.6,f:1},
      {k:"legionnaire2",n:"大古羅馬步兵",w:360,c:300,i:450,g:90,t:108,f:1},
      {k:"praetorian2",n:"大禁衛兵",w:300,c:390,i:480,g:210,t:119,f:1}
    ]
  }
};

const $=s=>document.querySelector(s);
const fmt=n=>Math.round(n).toLocaleString("zh-TW");
const escHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function tm(sec){
  sec=Math.round(sec);
  let h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
  return (h?String(h).padStart(2,"0")+":":"")+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");
}

/* V559 — Unit selection now belongs to the unified troop-training center. */
const TRAINING_UNIT_MEMORY_KEY="travian_npc_unit_memory_v1";
const TRAINING_UNIT_REMEMBER_PREF_KEY="travian_npc_unit_remember_pref_v1";
const TRAINING_UNIT_GERMANIC_MIGRATION_KEY="travian_npc_unit_germanic_six_defaults_v562";
const TRAINING_UNIT_DEFAULTS={
  germanic:["club1","knight1","ram","catapult","club2","knight2"]
};
function currentUnits(){
  const tribe=$("#tribe")?.value||"germanic";
  const units=(TRIBES[tribe]?.units||TRIBES.germanic.units).filter(unit=>unit.queueEligible!==false);
  const normal=units.filter(u=>!u.k.endsWith("2")&&u.k!=="ram"&&u.k!=="catapult"&&u.k!=="firecatapult");
  const siege=units.filter(u=>u.k==="ram"||u.k==="catapult"||u.k==="firecatapult");
  const large=units.filter(u=>u.k.endsWith("2"));
  const byCost=(a,b)=>(a.w+a.c+a.i+a.g)-(b.w+b.c+b.i+b.g);
  const priorityByTribe={
    germanic:["club1","knight1","ram","catapult","club2","knight2"],
    roman:["imperian","imperatoris","caesaris","firecatapult","ram","imperian2","imperatoris2","caesaris2"],
    gaul:["swordsman","theutates","haeduan","catapult","ram","swordsman2","theutates2","haeduan2"]
  };
  const rank=new Map((priorityByTribe[tribe]||[]).map((key,index)=>[key,index]));
  return [...normal.sort(byCost),...siege.sort(byCost),...large.sort(byCost)].sort((a,b)=>(rank.get(a.k)??999)-(rank.get(b.k)??999));
}
function loadTrainingUnitMemory(){
  try{
    const value=JSON.parse(localStorage.getItem(TRAINING_UNIT_MEMORY_KEY)||"{}");
    return value&&typeof value==="object"&&!Array.isArray(value)?value:{};
  }catch(e){return {};}
}
function saveTrainingUnitMemory(){
  const remember=$("#rememberNpcUnits")?.checked;
  try{
    localStorage.setItem(TRAINING_UNIT_REMEMBER_PREF_KEY,remember?"1":"0");
    if(!remember){localStorage.removeItem(TRAINING_UNIT_MEMORY_KEY);return;}
    const tribe=$("#tribe")?.value||"germanic";
    const keys=[...document.querySelectorAll("#units .unitrow .check:checked")].map(input=>input.closest(".unitrow")?.dataset.k).filter(Boolean);
    const memory=loadTrainingUnitMemory(); memory[tribe]=keys;
    localStorage.setItem(TRAINING_UNIT_MEMORY_KEY,JSON.stringify(memory));
  }catch(e){}
}
function applyTrainingUnitMemory(){
  let preference=null;try{preference=localStorage.getItem(TRAINING_UNIT_REMEMBER_PREF_KEY);}catch(e){}
  const checkbox=$("#rememberNpcUnits");
  if(checkbox)checkbox.checked=preference===null?true:preference==="1";
  if(!checkbox?.checked)return;

  const tribe=$("#tribe")?.value||"germanic";
  const memory=loadTrainingUnitMemory();
  let keys=Array.isArray(memory[tribe])?[...memory[tribe]]:null;

  // V562: a fresh Germanic setup starts with six common units, including both siege units.
  if(!keys&&TRAINING_UNIT_DEFAULTS[tribe]){
    keys=[...TRAINING_UNIT_DEFAULTS[tribe]];
    memory[tribe]=keys;
    try{localStorage.setItem(TRAINING_UNIT_MEMORY_KEY,JSON.stringify(memory));}catch(e){}
  }

  // Migrate the previous five-unit Germanic default once, preserving the user's other settings.
  if(tribe==="germanic"){
    let migrated=false;
    try{migrated=localStorage.getItem(TRAINING_UNIT_GERMANIC_MIGRATION_KEY)==="1";}catch(e){}
    if(!migrated){
      const previousDefaults=["club1","knight1","ram","club2","knight2"];
      const isPreviousDefault=Array.isArray(keys)&&keys.length===previousDefaults.length&&
        previousDefaults.every(key=>keys.includes(key));
      if(isPreviousDefault&&!keys.includes("catapult")){
        keys.push("catapult");
        memory[tribe]=keys;
        try{localStorage.setItem(TRAINING_UNIT_MEMORY_KEY,JSON.stringify(memory));}catch(e){}
      }
      try{localStorage.setItem(TRAINING_UNIT_GERMANIC_MIGRATION_KEY,"1");}catch(e){}
    }
  }

  const selected=new Set(Array.isArray(keys)?keys:[]);
  document.querySelectorAll("#units .unitrow").forEach(row=>{
    const input=row.querySelector(".check");if(input)input.checked=selected.has(row.dataset.k);
  });
}
function sortNpcUnitRows(){
  const root=$("#units");
  const primaryBox=root?.querySelector(".npc-unit-primary-rows");
  const otherBox=root?.querySelector(".npc-unit-other-rows");
  const details=root?.querySelector(".npc-unit-other-details");
  if(!root||!primaryBox||!otherBox||!details)return;
  const units=currentUnits();
  const visibleUnits=units.slice(0,6);
  const visibleKeys=new Set(visibleUnits.map(unit=>unit.k));
  const order=new Map(units.map((unit,index)=>[unit.k,index]));
  const rows=[...root.querySelectorAll(".unitrow")].sort((a,b)=>(order.get(a.dataset.k)??999)-(order.get(b.dataset.k)??999));
  rows.forEach(row=>(visibleKeys.has(row.dataset.k)?primaryBox:otherBox).appendChild(row));
  const primaryCount=primaryBox.querySelectorAll(".unitrow").length;
  const otherCount=otherBox.querySelectorAll(".unitrow").length;
  const primaryLabel=primaryBox.parentElement?.querySelector(".npc-unit-primary-count");
  const otherLabel=details.querySelector(".npc-unit-other-count");
  if(primaryLabel)primaryLabel.textContent=String(primaryCount);
  if(otherLabel)otherLabel.textContent=String(otherCount);
  if(otherCount===0){details.hidden=true;details.open=false;}
  else{details.hidden=false;}
}
function read(){
  const tribe=$("#tribe")?.value||"germanic";
  return [...document.querySelectorAll("#units .unitrow")].filter(row=>row.querySelector(".check")?.checked).map(row=>{
    const definition=TRIBES[tribe]?.units.find(unit=>unit.k===row.dataset.k);
    return {k:row.dataset.k,n:row.querySelector(".name")?.value||"兵種",w:Number(row.querySelector(".w")?.value),c:Number(row.querySelector(".c")?.value),i:Number(row.querySelector(".i")?.value),t:Number(row.querySelector(".t")?.value),g:Number(definition?.g)||0};
  });
}
function refreshTrainingQueuePlan(){
  const snapshot=window.__ttLastTrainingVillageSnapshot;
  if(snapshot&&typeof window.__ttUpdateTrainingQueuePlanner==="function")window.__ttUpdateTrainingQueuePlanner(snapshot);
}
function render(){
  const box=$("#units"),tribeSelect=$("#tribe");if(!box||!tribeSelect)return;
  const previouslyExpanded=box.querySelector(".npc-unit-other-details")?.open===true;
  box.innerHTML=`<div class="npc-unit-scroll"><div class="npc-unit-table">
    <div class="npc-unit-header"><span></span><span>可勾選兵種</span><span>⏱ x2／20級基準秒</span></div>
    <div class="npc-unit-primary-label">常用兵種（固定顯示 <b class="npc-unit-primary-count">6</b> 種）</div>
    <div class="npc-unit-rows npc-unit-primary-rows"></div>
    <details class="npc-unit-other-details"${previouslyExpanded ? " open" : ""}>
      <summary class="npc-unit-other-summary">
        <span class="npc-unit-other-title">其他可勾選兵種</span>
        <span class="npc-unit-other-count-wrap"><b class="npc-unit-other-count">0</b> 種可選</span>
      </summary>
      <div class="npc-unit-rows npc-unit-other-rows"></div>
    </details>
  </div></div>`;
  const rowsBox=box.querySelector(".npc-unit-primary-rows");
  currentUnits().forEach(unit=>{
    const row=document.createElement("div");row.className="unitrow"+(unit.f?" fixed":"");row.dataset.k=unit.k;
    row.innerHTML=`<input class="check" type="checkbox" aria-label="將${escHtml(unit.n)}納入排程">
      <input class="name" type="text" value="${escHtml(unit.n)}" aria-label="兵種名稱">
      <input class="w" type="hidden" value="${unit.w}" aria-hidden="true">
      <input class="c" type="hidden" value="${unit.c}" aria-hidden="true">
      <input class="i" type="hidden" value="${unit.i}" aria-hidden="true">
      <input class="t" type="number" value="${unit.t}" min="0.1" step="0.1" title="x2 世界、20 級建築的基準訓練秒數／隻">`;
    rowsBox.appendChild(row);
    row.querySelector(".check").addEventListener("change",()=>{
      sortNpcUnitRows();
      if($("#rememberNpcUnits")?.checked)saveTrainingUnitMemory();
      refreshTrainingQueuePlan();
    });
    row.querySelectorAll(".name,.w,.c,.i,.t").forEach(input=>input.addEventListener("change",refreshTrainingQueuePlan));
  });
  applyTrainingUnitMemory();
  sortNpcUnitRows();
}
try{const saved=localStorage.getItem("travian_tribe");if(saved&&TRIBES[saved]&&$("#tribe"))$("#tribe").value=saved;}catch(e){}
$("#npcSelectAll")?.addEventListener("click",()=>{
  document.querySelectorAll("#units .unitrow .check").forEach(input=>input.checked=true);
  sortNpcUnitRows();if($("#rememberNpcUnits")?.checked)saveTrainingUnitMemory();refreshTrainingQueuePlan();
});
$("#npcClearAll")?.addEventListener("click",()=>{
  document.querySelectorAll("#units .unitrow .check").forEach(input=>input.checked=false);
  sortNpcUnitRows();if($("#rememberNpcUnits")?.checked)saveTrainingUnitMemory();refreshTrainingQueuePlan();
});
$("#rememberNpcUnits")?.addEventListener("change",saveTrainingUnitMemory);
$("#tribe")?.addEventListener("change",()=>{
  try{localStorage.setItem("travian_tribe",$("#tribe").value);}catch(e){}
  render();refreshTrainingQueuePlan();
});
render();
