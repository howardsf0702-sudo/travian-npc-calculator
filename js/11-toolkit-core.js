const TRIBES={
  germanic:{
    name:"日耳曼人",
    units:[
      {k:"club1",n:"棍棒兵",w:95,c:75,i:40,g:40,t:45,f:1,a:40,type:"inf",minOasis:250},
      {k:"spear",n:"矛兵",w:145,c:70,i:85,g:40,t:70,f:1,a:10,type:"inf"},
      {k:"scout",n:"遊俠",w:370,c:270,i:290,g:75,t:150,f:1,a:0,type:"inf"},
      {k:"axeman",n:"斧頭兵",w:130,c:120,i:170,g:70,t:81,f:1,a:60,type:"inf"},
      {k:"knight1",n:"條頓騎士",w:450,c:515,i:480,g:80,t:166,f:1,a:150,type:"cav",minOasis:100},
      {k:"ram",n:"衝撞車",w:1000,c:300,i:350,g:70,t:261,f:0},
      {k:"catapult",n:"投石車",w:900,c:1200,i:600,g:60,t:560,f:0},
      {k:"settler",n:"開拓者",w:5800,c:4400,i:4600,g:5200,t:15500,f:1,a:10,type:"inf",carry:3000,defI:80,defC:80,upkeep:1},
      {k:"club2",n:"大棍棒兵",w:285,c:225,i:120,g:120,t:45,f:1,a:120,type:"inf"},
      {k:"spear2",n:"大矛兵",w:435,c:210,i:255,g:120,t:70,f:1},
      {k:"scout2",n:"大遊俠",w:1110,c:810,i:870,g:225,t:150,f:1},
      {k:"axeman2",n:"大斧頭兵",w:390,c:360,i:510,g:210,t:81,f:1},
      {k:"knight2",n:"大條頓騎士",w:1350,c:1545,i:1440,g:240,t:166,f:1,a:450,type:"cav"}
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

function currentUnits(){
  const units = TRIBES[$("#tribe").value].units;
  const normal = units.filter(u => !u.k.endsWith("2") && u.k!=="ram" && u.k!=="catapult" && u.k!=="firecatapult");
  const siege = units.filter(u => u.k==="ram" || u.k==="catapult" || u.k==="firecatapult");
  const large = units.filter(u => u.k.endsWith("2"));
  const byCost = (a,b) => (a.w+a.c+a.i+a.g) - (b.w+b.c+b.i+b.g);
  const tribe = $("#tribe").value;
  const priorityByTribe = {
    germanic: ["club1","knight1","ram","catapult","club2","knight2"],
    roman: ["imperian","imperatoris","caesaris","firecatapult","ram","imperian2","imperatoris2","caesaris2"],
    gaul: ["swordsman","theutates","haeduan","catapult","ram","swordsman2","theutates2","haeduan2"]
  };
  const priority = priorityByTribe[tribe] || [];
  const rank = new Map(priority.map((k,i)=>[k,i]));
  return [...normal.sort(byCost), ...siege.sort(byCost), ...large.sort(byCost)]
    .sort((a,b)=>{
      const ra=rank.has(a.k)?rank.get(a.k):999;
      const rb=rank.has(b.k)?rank.get(b.k):999;
      if(ra!==rb) return ra-rb;
      return 0;
    });
}

function render(){
  const box=$("#units");
  box.innerHTML=`<div class="npc-unit-scroll"><div class="npc-unit-table">
    <div class="npc-unit-header">
      <span></span><span>兵種</span><span>🪵 木</span><span>🧱 泥</span><span>⚙️ 鐵</span><span>⏱ 秒／隻</span>
    </div>
    <div class="npc-unit-rows"></div>
  </div></div>`;
  const rowsBox=box.querySelector(".npc-unit-rows");
  currentUnits().forEach(u=>{
    const d=document.createElement("div");
    d.className="unitrow"+(u.f?" fixed":"");
    d.dataset.k=u.k;
    d.innerHTML=`<input class="check" type="checkbox" aria-label="選擇${escHtml(u.n)}">
      <input class="name" type="text" value="${escHtml(u.n)}" aria-label="兵種名稱">
      <input class="w" type="number" value="${u.w}" min="1" title="木材成本">
      <input class="c" type="number" value="${u.c}" min="1" title="泥磚成本">
      <input class="i" type="number" value="${u.i}" min="1" title="鐵成本">
      <input class="t" type="number" value="${u.t}" min="0.1" step="0.1" title="訓練秒數／隻">`;
    rowsBox.appendChild(d);
    d.querySelector(".check").addEventListener("change",()=>{
      sortNpcUnitRows();
      if($("#rememberNpcUnits")?.checked)saveNpcUnitMemory();
    });
  });
  applyNpcUnitMemory();
  sortNpcUnitRows();
  $("#status").textContent="";
  $("#result").innerHTML="";
  updateNpcGoalControls();
}

function sortNpcUnitRows(){
  const rowsBox=$("#units")?.querySelector(".npc-unit-rows");
  if(!rowsBox)return;
  [...rowsBox.querySelectorAll(".unitrow")]
    .sort((a,b)=>Number(b.querySelector(".check").checked)-Number(a.querySelector(".check").checked))
    .forEach(row=>rowsBox.appendChild(row));
  updateNpcGoalControls();
}

function read(){
  return [...document.querySelectorAll(".unitrow")]
    .filter(r=>r.querySelector(".check").checked)
    .map(r=>({
      k:r.dataset.k,
      n:r.querySelector(".name").value||"兵種",
      w:+r.querySelector(".w").value,
      c:+r.querySelector(".c").value,
      i:+r.querySelector(".i").value,
      t:+r.querySelector(".t").value,
      g:Number(TRIBES[$("#tribe").value]?.units.find(u=>u.k===r.dataset.k)?.g)||0
    }));
}

const NPC_HISTORY_KEY="travian_npc_history";
const NPC_HISTORY_LIMIT=2;
const NPC_GRAIN_MEMORY_KEY="travian_npc_grain_memory";
const NPC_GRAIN_REMEMBER_PREF_KEY="travian_npc_grain_remember_pref";
const NPC_UNIT_MEMORY_KEY="travian_npc_unit_memory_v1";
const NPC_UNIT_REMEMBER_PREF_KEY="travian_npc_unit_remember_pref_v1";

function loadNpcUnitMemory(){
  try{
    const x=JSON.parse(localStorage.getItem(NPC_UNIT_MEMORY_KEY)||"{}");
    return x&&typeof x==="object"&&!Array.isArray(x)?x:{};
  }catch(e){return {};}
}

function saveNpcUnitMemory(){
  const remember=$("#rememberNpcUnits")?.checked;
  localStorage.setItem(NPC_UNIT_REMEMBER_PREF_KEY,remember?"1":"0");
  if(!remember){
    localStorage.removeItem(NPC_UNIT_MEMORY_KEY);
    return;
  }
  const tribe=$("#tribe")?.value||"germanic";
  const keys=[...document.querySelectorAll(".unitrow .check:checked")].map(el=>el.closest(".unitrow")?.dataset.k).filter(Boolean);
  const mem=loadNpcUnitMemory();
  mem[tribe]=keys;
  localStorage.setItem(NPC_UNIT_MEMORY_KEY,JSON.stringify(mem));
}

function applyNpcUnitMemory(){
  const rememberPref=localStorage.getItem(NPC_UNIT_REMEMBER_PREF_KEY);
  const remember=rememberPref===null?true:rememberPref==="1";
  const cb=$("#rememberNpcUnits");
  if(cb)cb.checked=remember;
  if(!remember)return;
  const tribe=$("#tribe")?.value||"germanic";
  const mem=loadNpcUnitMemory();
  const keys=new Set(Array.isArray(mem[tribe])?mem[tribe]:[]);
  document.querySelectorAll(".unitrow").forEach(row=>{
    const check=row.querySelector(".check");
    if(check)check.checked=keys.has(row.dataset.k);
  });
}


function saveNpcGrainMemory(){
  const checked=$("#rememberNpcGrain")?.checked;
  localStorage.setItem(NPC_GRAIN_REMEMBER_PREF_KEY,checked?"1":"0");
  if(checked){
    localStorage.setItem(NPC_GRAIN_MEMORY_KEY,JSON.stringify({enabled:true,value:$("#grain").value||""}));
  }else{
    localStorage.removeItem(NPC_GRAIN_MEMORY_KEY);
  }
}

function loadNpcHistory(){
  try{
    const x=JSON.parse(localStorage.getItem(NPC_HISTORY_KEY)||"[]");
    if(!Array.isArray(x))return [];
    const recent=x.slice(0,NPC_HISTORY_LIMIT);
    // 舊版本可能已保存 5 筆；載入時立即精簡本機資料，雲端同步也會接續更新。
    if(x.length!==recent.length){try{localStorage.setItem(NPC_HISTORY_KEY,JSON.stringify(recent));}catch(_){}}
    return recent;
  }catch(e){return []}
}

function saveNpcHistory(record){
  const history=loadNpcHistory();
  history.unshift(record);
  localStorage.setItem(NPC_HISTORY_KEY,JSON.stringify(history.slice(0,NPC_HISTORY_LIMIT)));
  renderNpcHistory();
}

function renderNpcHistory(){
  const box=$("#npcHistory");
  if(!box)return;
  const history=loadNpcHistory();
  if(!history.length){box.style.display="none";box.innerHTML="";return;}
  box.style.display="block";
  box.innerHTML=`<div class="npc-history-head">
    <div><div class="npc-history-title">🕘 最近 2 次 NPC 計算紀錄</div><div class="npc-history-sub">僅保留最近成功計算的 2 筆，方便資源數據跑掉時回頭確認兵種與數量。</div></div>
    <button class="npc-history-clear" id="clearNpcHistory" type="button">清空紀錄</button>
  </div>
  <div class="npc-history-list">${history.map((r,idx)=>{
    const units=(r.units||[]).map(u=>`${escHtml(u.n)} × ${fmt(u.cnt)}`).join("、")||"—";
    const npc=`木 ${fmt(r.npc?.[0]||0)}／泥 ${fmt(r.npc?.[1]||0)}／鐵 ${fmt(r.npc?.[2]||0)}`;
    const input=`木 ${fmt(r.input?.w||0)}／泥 ${fmt(r.input?.c||0)}／鐵 ${fmt(r.input?.i||0)}／米 ${fmt(r.input?.g||0)}`;
    return `<div class="npc-history-item">
      <div class="npc-history-item-head"><span class="npc-history-meta">${escHtml(r.tribeName||r.tribe)} · ${escHtml(r.time||"")}</span><span class="npc-history-time">第 ${idx+1} 筆</span></div>
      <div class="npc-history-units">⚔️ ${units}</div>
      <div class="npc-history-detail">原始資源：${input}<br>NPC：${npc}<br>完成時間：${(r.units||[]).map(u=>`${escHtml(u.n)} ${tm(u.time)}`).join("、")||"—"}</div>
      <button class="npc-history-restore" type="button" data-history-index="${idx}">↩️ 恢復這筆資料</button>
    </div>`;
  }).join("")}</div>`;

  $("#clearNpcHistory").onclick=()=>{
    // 用空陣列同步清空雲端；removeItem 不會觸發既有自動上傳監聽。
    localStorage.setItem(NPC_HISTORY_KEY,"[]");
    renderNpcHistory();
  };
  box.querySelectorAll(".npc-history-restore").forEach(btn=>{
    btn.onclick=()=>restoreNpcHistory(+btn.dataset.historyIndex);
  });
}

// V486：手機下載雲端紀錄後，重新讀取並重繪最近兩筆 NPC 計算紀錄。
window.__travianRestoreNpcHistory=function(){
  renderNpcHistory();
};

function restoreNpcHistory(index){
  const r=loadNpcHistory()[index];
  if(!r)return;
  $("#tribe").value=r.tribe||"germanic";
  $("#grain").value=r.input?.g??"";
  $("#wood").value=r.input?.w??"";
  $("#clay").value=r.input?.c??"";
  $("#iron").value=r.input?.i??"";
  render();
  const byKey=new Map((r.units||[]).map(u=>[u.k,u]));
  document.querySelectorAll(".unitrow").forEach(row=>{
    const u=byKey.get(row.dataset.k);
    if(!u)return;
    row.querySelector(".check").checked=true;
    row.querySelector(".name").value=u.n;
    row.querySelector(".w").value=u.w;
    row.querySelector(".c").value=u.c;
    row.querySelector(".i").value=u.i;
    row.querySelector(".t").value=u.t;
  });
  localStorage.setItem("travian_tribe",$("#tribe").value);
  $("#status").textContent="已恢復歷史資料，可直接重新計算。";
  window.scrollTo({top:0,behavior:"smooth"});
}

function solve(){
  const G=+$("#grain").value,W=+$("#wood").value,C=+$("#clay").value,I=+$("#iron").value,U=read();
  if(!Number.isFinite(G)||G<0||[W,C,I].some(x=>!Number.isFinite(x)||x<0)||U.length<1)
    throw Error("請至少勾選一條生產線，並確認資源資料。");

  const goalMode=$("#npcGoalMode")?.value||"balanced";
  let best=null;

  // 共用候選評估：沿用原 NPC 米需求與剩餘資源分配方式。
  function evaluate(cnt){
    if(!Array.isArray(cnt)||cnt.length!==U.length||cnt.some(n=>!Number.isFinite(n)||n<0))return null;
    const req=[0,0,0],times=[];
    cnt.forEach((n,j)=>{
      req[0]+=n*U[j].w;
      req[1]+=n*U[j].c;
      req[2]+=n*U[j].i;
      times.push(n*U[j].t);
    });
    const deficits=[Math.max(0,req[0]-W),Math.max(0,req[1]-C),Math.max(0,req[2]-I)];
    const minNpc=deficits[0]+deficits[1]+deficits[2];
    if(minNpc>G)return null;

    let extra=G-minNpc;
    const npc=deficits.slice();
    // 把剩餘 NPC 米配置到目前最少的最終資源項目。
    while(extra>0){
      let j=0;
      const rem=[W+npc[0]-req[0],C+npc[1]-req[1],I+npc[2]-req[2]];
      if(rem[1]<rem[j])j=1;
      if(rem[2]<rem[j])j=2;
      const add=Math.min(extra,Math.max(1,Math.ceil(extra/3)));
      npc[j]+=add;
      extra-=add;
    }
    const rem=[W+npc[0]-req[0],C+npc[1]-req[1],I+npc[2]-req[2]];
    return {
      cnt:[...cnt],req,npc,times,rem,
      leftover:rem[0]+rem[1]+rem[2],
      spread:Math.max(...times)-Math.min(...times),
      totalTime:times.reduce((a,b)=>a+b,0),
      totalUnits:cnt.reduce((a,b)=>a+b,0)
    };
  }

  function test(cnt){
    const candidate=evaluate(cnt);
    if(!candidate)return;
    const score=[candidate.leftover,candidate.spread,-candidate.totalTime];
    let better=!best;
    if(best){
      for(let k=0;k<score.length;k++){
        if(score[k]!==best.score[k]){better=score[k]<best.score[k];break;}
      }
    }
    if(better)best={...candidate,score};
  }

  function near(target){
    const opts=U.map(u=>{
      const x=target/u.t;
      const f=Math.max(1,Math.floor(x));
      const c=Math.max(1,Math.ceil(x));
      return [...new Set([f,c])];
    });
    function rec(k,a){
      if(k===opts.length){test(a);return;}
      for(const x of opts[k])rec(k+1,a.concat(x));
    }
    rec(0,[]);
  }

  let goalSummary="均衡完成時間：沿用原本演算法，優先降低剩餘資源並縮小生產線完成時間差。";
  if(goalMode==="ratio"){
    if(U.length<2)throw Error("指定比例模式至少需要勾選兩種兵種；只有一種兵種時請使用均衡完成時間模式。");
    const primaryKey=$("#npcGoalUnit")?.value;
    const primaryIndex=U.findIndex(u=>u.k===primaryKey);
    if(primaryIndex<0)throw Error("請選擇有效的主力兵種。");
    const shareRaw=Number($("#npcGoalShare")?.value||70);
    if(!Number.isFinite(shareRaw))throw Error("請輸入主力兵種數量佔比。");
    const share=Math.max(10,Math.min(95,shareRaw));
    $("#npcGoalShare").value=String(share);
    const otherIndexes=U.map((u,i)=>i).filter(i=>i!==primaryIndex);

    // 依總兵數 N 建立固定數量比例：主力佔 share%，其餘已選兵種平均分配剩餘數量。
    // 其他兵種分配採單調遞增的整數配置，確保二分搜尋的可行性判斷穩定。
    function countsForTotal(total){
      const counts=Array(U.length).fill(0);
      const primaryCount=Math.floor(total*share/100);
      counts[primaryIndex]=primaryCount;
      const remainder=total-primaryCount;
      const base=Math.floor(remainder/otherIndexes.length);
      const extra=remainder%otherIndexes.length;
      otherIndexes.forEach((idx,k)=>counts[idx]=base+(k<extra?1:0));
      return counts;
    }

    const totalPool=G+W+C+I;
    const minUnitCost=Math.min(...U.map(u=>u.w+u.c+u.i));
    let lo=0,hi=Math.max(0,Math.floor(totalPool/Math.max(1,minUnitCost))+1);
    while(lo<hi){
      const mid=Math.ceil((lo+hi)/2);
      if(mid>0&&evaluate(countsForTotal(mid)))lo=mid;
      else hi=mid-1;
    }
    if(lo<1)throw Error("目前資源與 NPC 米不足以依指定比例生產 1 隻以上兵種。");
    best=evaluate(countsForTotal(lo));
    if(!best)throw Error("找不到符合指定比例的可行生產組合。");
    best.score=[-best.totalUnits,best.leftover];
    goalSummary=`指定比例最佳化：${U[primaryIndex].n} 約佔 ${share}% 數量；其餘 ${otherIndexes.length} 種已選兵種平均分配剩餘 ${100-share}%，在目前資源與 NPC 米預算內最大化總兵數。`;
  }else{
    const totalPool=Math.max(0,G+W+C+I);
    const maxCommonTime=Math.max(60,Math.min(...U.map(u=>{
      const maxN=Math.floor(totalPool/(u.w+u.c+u.i));
      return Math.max(60,maxN*u.t);
    })));

    if(U.length===1){
      const u=U[0];
      let lo=0,hi=Math.max(0,Math.floor(totalPool/(u.w+u.c+u.i)));
      while(lo<hi){
        const mid=Math.ceil((lo+hi)/2);
        const dw=Math.max(0,mid*u.w-W);
        const dc=Math.max(0,mid*u.c-C);
        const di=Math.max(0,mid*u.i-I);
        if(dw+dc+di<=G)lo=mid;
        else hi=mid-1;
      }
      if(lo<1)throw Error("目前資源＋NPC 米不足以生產 1 隻所選兵種。");
      test([lo]);
    }else{
      const step=30;
      for(let t=60;t<=maxCommonTime;t+=step)near(t);
      if(!best)throw Error("目前資源＋NPC 米不足以啟動目前勾選的生產線。");
      const center=Math.round(best.times.reduce((a,b)=>a+b,0)/best.times.length);
      const fineStart=Math.max(60,center-300);
      const fineEnd=Math.min(maxCommonTime,center+300);
      for(let t=fineStart;t<=fineEnd;t++)near(t);
    }
  }

  const rows=U.map((u,j)=>({
    k:u.k,n:u.n,cnt:best.cnt[j],time:best.times[j],
    w:best.cnt[j]*u.w,c:best.cnt[j]*u.c,i:best.cnt[j]*u.i,g:best.cnt[j]*u.g
  }));
  const npc=best.npc;
  const final=best.rem;
  const npcTotal=npc[0]+npc[1]+npc[2];
  const totalCrop=rows.reduce((sum,r)=>sum+r.g,0);

  $("#result").innerHTML=`
  <section class="card"><div class="title">⑤ NPC 分配</div>
  <div class="metricgrid">
  <div class="metric"><div class="k">木頭</div><div class="v">${fmt(npc[0])}</div></div>
  <div class="metric"><div class="k">泥磚</div><div class="v">${fmt(npc[1])}</div></div>
  <div class="metric"><div class="k">鐵</div><div class="v">${fmt(npc[2])}</div></div>
  <div class="metric"><div class="k">NPC 米使用</div><div class="v">${fmt(npcTotal)}</div></div>
  </div></section>

  <section class="card"><div class="title">⑥ 生產結果</div>
  <div class="scroll"><table><thead><tr><th>兵種</th><th>數量</th><th>完成</th><th>木</th><th>泥</th><th>鐵</th><th>糧</th></tr></thead>
  <tbody>${rows.map(r=>`<tr><td><b>${escHtml(r.n)}</b></td><td>${fmt(r.cnt)}</td><td class="ok">${tm(r.time)}</td><td>${fmt(r.w)}</td><td>${fmt(r.c)}</td><td>${fmt(r.i)}</td><td>${fmt(r.g)}</td></tr>`).join("")}</tbody></table></div>
  <p class="small">完成時間最大差：<b>${tm(Math.max(...best.times)-Math.min(...best.times))}</b> · 本次糧食需求：<b>${fmt(totalCrop)}</b></p>
  <div class="npc-goal-summary">${escHtml(goalSummary)}</div>
  </section>

  <section class="card"><div class="title">⑦ 最後資源</div>
  <div class="scroll"><table><thead><tr><th>資源</th><th>原本</th><th>NPC換入</th><th>生產消耗</th><th>最後剩餘</th></tr></thead>
  <tbody>${["木頭","泥磚","鐵"].map((n,j)=>`<tr><td>${n}</td><td>${fmt([W,C,I][j])}</td><td>${fmt(npc[j])}</td><td>${fmt(best.req[j])}</td><td><b>${fmt(final[j])}</b></td></tr>`).join("")}</tbody></table></div>
  <p class="small">本次使用 ${U.length} 條生產線；NPC 米 ${npcTotal===G?"已全部用完":"未全部用完"}。糧食成本會在兵力訓練模式中另外扣抵，避免與 NPC 米混算。</p></section>`;


  saveNpcHistory({
    time:new Date().toLocaleString("zh-TW",{hour12:false}),
    tribe:$("#tribe").value,
    tribeName:TRIBES[$("#tribe").value]?.name||$("#tribe").value,
    goalMode,goalSummary,
    input:{g:G,w:W,c:C,i:I},
    npc:[...npc],
    units:rows.map((r,j)=>({k:U[j].k,n:r.n,cnt:r.cnt,time:r.time,w:U[j].w,c:U[j].c,i:U[j].i,t:U[j].t}))
  });

  localStorage.setItem("travian_inputs",JSON.stringify({
    tribe:$("#tribe").value,g:G,w:W,c:C,i:I
  }));
}

function updateNpcGoalControls(){
  const select=$("#npcGoalUnit");
  const settings=$("#npcGoalSettings");
  const mode=$("#npcGoalMode")?.value||"balanced";
  if(!select||!settings)return;
  const chosen=read();
  const previous=select.value;
  select.innerHTML=chosen.map(u=>`<option value="${escHtml(u.k)}">${escHtml(u.n)}</option>`).join("");
  if(chosen.some(u=>u.k===previous))select.value=previous;
  else if(chosen.length)select.value=chosen[0].k;
  settings.hidden=mode!=="ratio";
  const hint=$("#npcGoalHint");
  if(hint){
    if(mode==="ratio"){
      hint.textContent=chosen.length<2
        ?"指定比例需要至少勾選兩種兵種。主力兵種依設定比例配置，其餘已選兵種平均分配剩餘數量。"
        :`主力兵種佔總數量設定比例；其他 ${chosen.length-1} 種已選兵種平均分配剩餘數量，再搜尋可生產的最大總兵數。此模式以木／泥／鐵及 NPC 米預算最佳化；糧食需求由訓練器另行檢查。`;
    }else{
      hint.textContent="沿用原本的同步完成時間演算法，優先降低資源剩餘並平衡各生產線完成時間。";
    }
  }
  if($("#npcGoalShare"))$("#npcGoalShare").disabled=chosen.length<2;
}

$("#npcGoalMode")?.addEventListener("change",updateNpcGoalControls);
$("#npcGoalUnit")?.addEventListener("change",updateNpcGoalControls);
$("#npcGoalShare")?.addEventListener("change",()=>{
  const el=$("#npcGoalShare");
  el.value=String(Math.max(10,Math.min(95,Math.round(Number(el.value)||70))));
  updateNpcGoalControls();
});

$("#npcSelectAll")?.addEventListener("click",()=>{
  document.querySelectorAll("#units .unitrow .check").forEach(cb=>cb.checked=true);
  sortNpcUnitRows();
  if($("#rememberNpcUnits")?.checked)saveNpcUnitMemory();
});
$("#npcClearAll")?.addEventListener("click",()=>{
  document.querySelectorAll("#units .unitrow .check").forEach(cb=>cb.checked=false);
  sortNpcUnitRows();
  if($("#rememberNpcUnits")?.checked)saveNpcUnitMemory();
});

$("#rememberNpcUnits").onchange=()=>{
  saveNpcUnitMemory();
};

$("#rememberNpcGrain").onchange=()=>{
  saveNpcGrainMemory();
  if(!$("#rememberNpcGrain").checked)$("#grain").value="";
};
$("#grain").addEventListener("input",()=>{
  if($("#rememberNpcGrain").checked)saveNpcGrainMemory();
});

$("#tribe").onchange=()=>{
  localStorage.setItem("travian_tribe",$("#tribe").value);
  render();
  renderLossUnits();
};

// V519：NPC 計算成功後自動捲動到結果區，減少手動尋找結果的操作。
$("#calc").onclick=()=>{
  $("#calc").disabled=true;
  $("#calc").textContent="計算中…";
  $("#status").textContent="正在搜尋最佳同步組合…";
  setTimeout(()=>{
    let calculationSucceeded=false;
    try{
      solve();
      $("#status").textContent="計算完成，正在定位結果…";
      calculationSucceeded=true;
    }
    catch(e){$("#status").textContent=e.message;}
    finally{$("#calc").disabled=false;$("#calc").textContent="開始計算";}
    if(calculationSucceeded){
      const result=$("#result");
      if(result&&result.firstElementChild){
        result.style.scrollMarginTop="16px";
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          result.scrollIntoView({
            behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",
            block:"start"
          });
          $("#status").textContent="計算完成";
        }));
      }else{
        $("#status").textContent="計算完成";
      }
    }
  },30);
};

$("#reset").onclick=()=>{
  localStorage.removeItem("travian_inputs");
  localStorage.removeItem("travian_tribe");
  localStorage.removeItem(NPC_GRAIN_MEMORY_KEY);
  localStorage.setItem(NPC_GRAIN_REMEMBER_PREF_KEY,"1");
  $("#tribe").value="germanic";
  $("#grain").value="";
  $("#rememberNpcGrain").checked=true;
  $("#wood").value="";
  $("#clay").value="";
  $("#iron").value="";
  render();
  renderLossUnits();
  $("#result").innerHTML="";
  $("#status").textContent="";
};


const BEAST_ICONS={"rat": "./assets/images/beast-rat.png", "spider": "./assets/images/beast-spider.png", "snake": "./assets/images/beast-snake.png", "bat": "./assets/images/beast-bat.png", "boar": "./assets/images/beast-boar.png", "wolf": "./assets/images/beast-wolf.png", "bear": "./assets/images/beast-bear.png", "croc": "./assets/images/beast-croc.png", "tiger": "./assets/images/beast-tiger.png", "elephant": "./assets/images/beast-elephant.png"};

const BEASTS=[
  {k:"rat", n:"老鼠", icon:"🐀",di:25,dc:20,reward:40},
  {k:"spider", n:"蜘蛛", icon:"🕷️",di:35,dc:40,reward:40},
  {k:"snake", n:"蛇", icon:"🐍",di:40,dc:60,reward:40},
  {k:"bat", n:"蝙蝠", icon:"🦇",di:66,dc:50,reward:40},
  {k:"boar", n:"野豬", icon:"🐗",di:70,dc:33,reward:80},
  {k:"wolf", n:"野狼", icon:"🐺",di:80,dc:70,reward:80},
  {k:"bear", n:"灰熊", icon:"🐻",di:140,dc:200,reward:120},
  {k:"croc", n:"鱷魚", icon:"🐊",di:380,dc:240,reward:120},
  {k:"tiger", n:"老虎", icon:"🐯",di:170,dc:250,reward:120},
  {k:"elephant", n:"大象", icon:"🐘",di:440,dc:520,reward:200}
];

function renderBeasts(){
  const box=$("#beastGrid"); box.innerHTML="";
  BEASTS.forEach(b=>{
    const d=document.createElement("div"); d.className="beast-item";
    d.innerHTML=`<div class="beast-icon"><img src="${escHtml(BEAST_ICONS[b.k])}" alt="${escHtml(b.n)}"></div><div class="beast-name">${escHtml(b.n)}</div>
      <input id="beast-${b.k}" type="number" min="0" value="" inputmode="numeric">`;
    box.appendChild(d);
  });
}


// ==================== 清野計算：1/4 安全線最低派兵 ====================
// 以你提供的實戰戰報校準「目前帳號」的攻擊力：
// 棍棒：13,572 / 200 = 67.86 / 隻
// 條頓：依多場實戰戰報的「戰鬥力 ÷ 條頓數量」一致值校準
// 其餘兵種目前沒有你的實戰戰報，先使用兵種基礎攻擊力。
const OASIS_UNIT_KEYS={
  germanic:["club1","knight1"],
  gaul:["swordsman","theutates"],
  roman:["imperian","imperatoris"]
};
const OASIS_ATTACK_MULTIPLIER={
  club1:13572/(200*40),
  knight1:1738/(7*150)
};
// V374：不再使用歷史戰報模型調整陣亡數；戰報只保留作公式回歸驗證。

function oasisSelectedTribe(){
  return $("#oasisTribe")?.value || "germanic";
}

function oasisAvailableUnits(){
  const keys=OASIS_UNIT_KEYS[oasisSelectedTribe()]||OASIS_UNIT_KEYS.germanic;
  return keys.map(k=>TRIBES[oasisSelectedTribe()].units.find(u=>u.k===k)).filter(Boolean);
}

function renderOasisUnitInfo(){
  const box=$("#oasisUnitInfo");
  if(!box)return;
  box.innerHTML=oasisAvailableUnits().map(u=>{
    const mult=OASIS_ATTACK_MULTIPLIER[u.k]||1;
    return `<div class="oasis-unit-card">
      <div class="name">${escHtml(u.n)}</div>
      <div class="data">基礎攻擊 ${fmt(u.a)}　校準攻擊 ${fmt(u.a*mult)} / 隻<br>單隻成本 ${fmt(u.w+u.c+u.i+u.g)} 資源</div>
    </div>`;
  }).join("");
}

function oasisReadBeastData(){
  return BEASTS.map(b=>({...b,count:Math.max(0,+$("#beast-"+b.k).value||0)})).filter(b=>b.count>0);
}

function oasisHeroReward(){
  return oasisReadBeastData().reduce((s,b)=>s+b.count*b.reward,0);
}

function battleExponent(totalUnits){
  return Math.min(1.5,Math.max(1.2578,2*(1.8592-Math.pow(Math.max(1,totalUnits),0.015))));
}

// Travian 搶奪（Raid）戰損公式。
// 不加入英雄攻擊力；只使用派出兵種本身的攻擊力。
// V374：不再使用 429 份戰報訓練出的棍棒兵黑箱模型決定傷亡。
// 單兵種與混合兵種統一使用 Raid 戰損公式；戰報只用於事後驗證。

// V351：野怪防禦戰力模型
// 日耳曼棍棒兵 + 條頓騎士混合出征時，依官方 Raid 模擬器實測，
// 以兩種純兵種對「同一組野怪」的防禦戰力作端點，按基礎攻擊力占比加權。
// D = D_C * (40*C / (40*C + 150*T)) + D_T * (150*T / (40*C + 150*T))
// D_C / D_T 必須由當前這組野怪各自計算，絕不可跨野怪組合共用。
// 目前只將此模型用於防禦戰力；混合兵種傷亡分配尚未完成官方實測校準。
/* V351 regression anchors from official Raid simulator:
   Beast set A: rat 24 / spider 10 / bat 12 => D_C=1752, D_T=1490.
   Beast set B: boar 4 / wolf 5 / bear 2 => D_C=970, D_T=892.
   Set B mixed checks: 12+12 => 908.42 -> 908; 18+6 => 926.67 -> 927;
   6+18 => 898.37 -> 898. These match official displayed defender power.
*/
function calculateOasisDefenderPower(beasts,clubswingers,teutonicKnights,singleUnitType=null,tribe="germanic"){
  const infantryBaseline=10+beasts.reduce((sum,b)=>sum+b.count*b.di,0);
  const cavalryBaseline=10+beasts.reduce((sum,b)=>sum+b.count*b.dc,0);

  if(tribe!=="germanic"){
    if(singleUnitType==="cav")return cavalryBaseline;
    return infantryBaseline;
  }

  const clubAttackWeight=40*Math.max(0,clubswingers);
  const knightAttackWeight=150*Math.max(0,teutonicKnights);
  const totalWeight=clubAttackWeight+knightAttackWeight;
  if(totalWeight<=0)return null;
  return infantryBaseline*(clubAttackWeight/totalWeight)+cavalryBaseline*(knightAttackWeight/totalWeight);
}

// V352：日耳曼混合兵種實驗方案。
// 防禦力完全採用 V351 已由官方 Raid 模擬器驗證的 40:150 基礎攻擊力加權公式。
// 攻擊力沿用目前帳號校準值；總傷亡率沿用既有戰損指數模型。
// 尚未有足夠混合兵種戰報可驗證傷亡歸屬，因此暫按出征兵數比例分攤總傷亡，明確標示為實驗估算。
function evaluateMixedOasisUnit(beasts,clubswingers,teutonicKnights){
  const C=Math.max(0,Math.floor(clubswingers));
  const T=Math.max(0,Math.floor(teutonicKnights));
  if(C<=0||T<=0)return null;
  const clubUnit=TRIBES.germanic.units.find(u=>u.k==="club1");
  const knightUnit=TRIBES.germanic.units.find(u=>u.k==="knight1");
  if(!clubUnit||!knightUnit)return null;
  const clubMultiplier=OASIS_ATTACK_MULTIPLIER.club1||1;
  const knightMultiplier=OASIS_ATTACK_MULTIPLIER.knight1||1;
  const attack=C*clubUnit.a*clubMultiplier+T*knightUnit.a*knightMultiplier;
  const def=calculateOasisDefenderPower(beasts,C,T,null,"germanic");
  const beastCount=beasts.reduce((sum,b)=>sum+b.count,0);
  const totalParticipants=C+T+beastCount;
  if(attack<=0||def<=0)return null;
  const K=battleExponent(totalParticipants);
  const x=Math.pow(def/attack,K);
  const attackerLossFrac=x/(1+x);
  const defenderLossFrac=1/(1+x);

  // Raid 公式：兩方同時承受傷亡；同一方各兵種套用相同傷亡比例。
  // 依兵種分別計算整數陣亡，避免先算總陣亡再按比例分配造成偏差。
  const clubDeaths=Math.min(C,Math.max(0,Math.round(C*attackerLossFrac)));
  const knightDeaths=Math.min(T,Math.max(0,Math.round(T*attackerLossFrac)));
  const totalDeaths=clubDeaths+knightDeaths;
  const clubCost=clubUnit.w+clubUnit.c+clubUnit.i+clubUnit.g;
  const knightCost=knightUnit.w+knightUnit.c+knightUnit.i+knightUnit.g;
  const deathCost=clubDeaths*clubCost+knightDeaths*knightCost;
  const killedBeasts=beasts.map(b=>({...b,killed:Math.min(b.count,Math.max(0,Math.round(b.count*defenderLossFrac)))}));
  const expectedRewardPerResource=killedBeasts.reduce((sum,b)=>sum+b.killed*b.reward,0);
  const expectedRewardTotal=expectedRewardPerResource*4;
  const maxLoss=expectedRewardTotal/4;
  return {
    win:attack>def,attack,def,K,x,attackerLossFrac,defenderLossFrac,
    clubDeaths,knightDeaths,deathCount:clubDeaths+knightDeaths,totalDeaths,deathCost,
    clubSurvivors:C-clubDeaths,knightSurvivors:T-knightDeaths,
    troopCount:C+T,clubswingers:C,teutonicKnights:T,
    sendCost:C*clubCost+T*knightCost,
    killedBeasts,expectedRewardPerResource,expectedRewardTotal,maxLoss
  };
}

function findBestMixedOasisPlan(beasts,options={}){
  if(oasisSelectedTribe()!=="germanic")return null;

  // 低英雄收益例外：只接受 TK <= 250 且預測 TK 零陣亡的混合方案。
  // 各兵種維持 50 隻進位；全程仍須勝利且總死亡成本 <= 英雄獎勵總額 1/4。
  if(Number.isFinite(options.maxTK)){
    const maxTotal=20000, maxTK=options.maxTK;
    const isEligible=e=>!!(e&&e.win&&e.deathCost<=e.maxLoss&&e.knightDeaths===0);
    let best=null;
    for(let T=100;T<=maxTK;T+=50){
      for(let C=250;C+T<=maxTotal;C+=50){
        const e=evaluateMixedOasisUnit(beasts,C,T);
        if(!isEligible(e))continue;
        const candidate={
          mixed:true,experimental:true,safe:true,
          u:{k:"mixed",n:"棍棒兵＋條頓騎士"},n:C+T,e,
          clubswingers:C,teutonicKnights:T,
          rawN:C+T,rawClubswingers:C,rawTeutonicKnights:T,
          safetyMargin:0,
          safetyReason:`低英雄收益例外：TK ${T} 隻（不超過 ${maxTK}）且預測零陣亡；總兵損仍符合英雄獎勵 1/4`,
          safetyConfidence:"零 TK 陣亡限制",
          net:e.expectedRewardTotal-e.deathCost,
          ratio:e.deathCost>0?e.expectedRewardTotal/e.deathCost:Infinity,
          sendCost:e.sendCost
        };
        candidate.travelInfo=getOasisTravelInfo();
        candidate.searchRatios=0;
        candidate.lossAllocationNote=`低英雄收益例外：TK ${T} 隻（上限 ${maxTK}），預測 TK 零陣亡；棍棒 ${C} 隻。已重新驗證勝利及總死亡成本不超過英雄獎勵 1/4。混合傷亡分配仍待實戰校準。`;
        if(!best||candidate.n<best.n||(candidate.n===best.n&&candidate.e.deathCost<best.e.deathCost))best=candidate;
        break; // 此 TK 數量下，已找到最少棍棒兵的安全解
      }
    }
    return best;
  }

  // V374：混合方案沿用統一的英雄獎勵四分之一兵損成本門檻。
  // 先找符合「勝利＋總死亡成本 <= 英雄獎勵總額 1/4」的最低兵量，
  // 再將棍棒兵與 TK 各自向上進位至 50 的倍數，作為簡單安全緩衝。
  const maxTotal=20000;
  const isSafe=(e)=>!!(e&&e.win&&e.deathCost<=e.maxLoss);
  let bestBase=null;

  // 逐一測試棍棒比例；每個比例只取第一個符合基本門檻的最低總兵量。
  for(let clubShare=0.10;clubShare<=0.900001;clubShare+=0.025){
    for(let total=2;total<=maxTotal;total++){
      const rawC=Math.max(250,Math.round(total*clubShare));
      const rawT=Math.max(100,total-rawC);
      const e=evaluateMixedOasisUnit(beasts,rawC,rawT);
      if(!isSafe(e))continue;
      const candidate={rawC,rawT,rawTotal:rawC+rawT,e,baseDeathCost:e.deathCost};
      if(!bestBase || candidate.rawTotal<bestBase.rawTotal ||
         (candidate.rawTotal===bestBase.rawTotal && candidate.baseDeathCost<bestBase.baseDeathCost) ||
         (candidate.rawTotal===bestBase.rawTotal && candidate.baseDeathCost===bestBase.baseDeathCost && candidate.rawC<bestBase.rawC)){
        bestBase=candidate;
      }
      break;
    }
  }
  if(!bestBase)return null;

  // 兩種兵分別向上進位到 50 的倍數，並重新驗證統一安全門檻。
  const roundUp50=n=>Math.max(50,Math.ceil(n/50)*50);
  let C=roundUp50(bestBase.rawC);
  let T=roundUp50(bestBase.rawT);
  let e=evaluateMixedOasisUnit(beasts,C,T);

  // 進位後重新驗證 1/4 門檻；若因混合比例改變而不符合，
  // 每次增加 50 隻，優先補足相對於基礎比例較不足的兵種。
  let guard=0;
  while(!isSafe(e)&&C+T<maxTotal&&guard++<maxTotal/50){
    if(C/(C+T)<bestBase.rawC/bestBase.rawTotal)C+=50;
    else T+=50;
    e=evaluateMixedOasisUnit(beasts,C,T);
  }
  if(!isSafe(e))return null;

  const net=e.expectedRewardTotal-e.deathCost;
  const ratio=e.deathCost>0?e.expectedRewardTotal/e.deathCost:Infinity;
  const best={
    mixed:true,experimental:true,safe:true,
    u:{k:"mixed",n:"棍棒兵＋條頓騎士"},n:C+T,e,
    clubswingers:C,teutonicKnights:T,
    rawN:bestBase.rawTotal,rawClubswingers:bestBase.rawC,rawTeutonicKnights:bestBase.rawT,
    safetyMargin:0,
    safetyReason:`基礎需求 棍棒 ${bestBase.rawC}、TK ${bestBase.rawT}；兩種兵各自向上進位至 50 的倍數`,
    safetyConfidence:"固定進位",
    net,ratio,sendCost:e.sendCost
  };
  best.travelInfo=getOasisTravelInfo();
  best.searchRatios=33;
  best.lossAllocationNote=`最低可行基礎兵量：棍棒 ${bestBase.rawC}、TK ${bestBase.rawT}；建議派兵分別進位至 50 的倍數：棍棒 ${C}、TK ${T}。已重新驗證總死亡成本不超過英雄獎勵 1/4；混合傷亡分配仍待實戰校準。`;
  return best;
}

function evaluateSingleOasisUnit(beasts,u,n){
  const multiplier=OASIS_ATTACK_MULTIPLIER[u.k]||1;
  const attack=n*u.a*multiplier;
  const def=calculateOasisDefenderPower(
    beasts,
    u.k==="club1"?n:0,
    u.k==="knight1"?n:0,
    u.type,
    oasisSelectedTribe()
  );
  const beastCount=beasts.reduce((s,b)=>s+b.count,0);
  const totalParticipants=n+beastCount;
  if(attack<=0||def<=0)return null;

  const K=battleExponent(totalParticipants);
  const x=Math.pow(def/attack,K);
  const attackerLossFrac=x/(1+x);
  const defenderLossFrac=1/(1+x);

  // V374：單一兵種直接套用 Raid 戰損比例，不再套用歷史模型或額外校正倍率。
  const deathCount=Math.min(n,Math.max(0,Math.round(n*attackerLossFrac)));
  const unitCost=u.w+u.c+u.i+u.g;
  const deathCost=deathCount*unitCost;

  // 英雄收益只來自實際殺死的野怪；不計攜回村資源。
  const killedBeasts=beasts.map(b=>({
    ...b,
    killed:Math.min(b.count,Math.max(0,Math.round(b.count*defenderLossFrac)))
  }));
  const expectedRewardPerResource=killedBeasts.reduce((s,b)=>s+b.killed*b.reward,0);
  const expectedRewardTotal=expectedRewardPerResource*4;

  // 你的硬性規則：死傷成本 <= 英雄直接收益總和 ÷ 4。
  const maxLoss=(expectedRewardTotal/4);

  return {win:attack>def,attack,def,K,x,attackerLossFrac,defenderLossFrac,deathCount,deathCost,
    troopCount:n,sendCost:n*unitCost,killedBeasts,expectedRewardPerResource,expectedRewardTotal,maxLoss};
}

// V263：固定由 CW Laser (-58|82) 出發；日耳曼棍棒兵基礎速度 7 格/小時，Asia x2。
// TS20 僅加速超過前 20 格的路段，速度倍率為 1 + 0.2 × 20 = 5。
function getOasisTravelInfo(){
  const x=Number($("#oasisX")?.value), y=Number($("#oasisY")?.value);
  if(!Number.isFinite(x)||!Number.isFinite(y)||$("#oasisX")?.value===""||$("#oasisY")?.value==="")return null;
  const wrapDelta=d=>Math.min(Math.abs(d),401-Math.abs(d));
  const dx=wrapDelta(x-(-58)), dy=wrapDelta(y-82);
  const distance=Math.sqrt(dx*dx+dy*dy);
  const baseSpeed=7*2; // 棍棒兵 7 格/小時 × Asia x2 移動速度
  const normalDistance=Math.min(distance,20);
  const boostedDistance=Math.max(0,distance-20);
  const hours=normalDistance/baseSpeed+boostedDistance/(baseSpeed*5);
  return {origin:"CW Laser",originX:-58,originY:82,tsLevel:20,distance,hours,minutes:hours*60};
}
function getOasisSafetyMargin(beasts,unitKey){
  const mode=$("#oasisSafetyMode")?.value||"auto";
  const travel=getOasisTravelInfo();
  if(mode!=="auto")return {margin:Number(mode),travel,reason:"手動指定"};
  const total=beasts.reduce((s,b)=>s+b.count,0);
  const types=beasts.filter(b=>b.count>0).length;
  const groups=[
    {min:0,max:5,label:"0–5",club:{n:4,p90:0.0096},knight:{n:6,p90:0}},
    {min:6,max:15,label:"6–15",club:{n:129,p90:0.0181},knight:{n:48,p90:0.0100}},
    {min:16,max:30,label:"16–30",club:{n:106,p90:0.0313},knight:{n:110,p90:0.0100}},
    {min:31,max:50,label:"31–50",club:{n:101,p90:0.0500},knight:{n:62,p90:0.0101}},
    {min:51,max:1000000000,label:"51+",club:{n:61,p90:0.0367},knight:{n:19,p90:0.0200}}
  ];
  const group=groups.find(x=>total>=x.min&&total<=x.max)||groups[groups.length-1];
  const sample=unitKey==="knight1"?group.knight:group.club;
  const unitLabel=unitKey==="knight1"?"條頓騎士":"棍棒兵";
  const empiricalMargin=Math.max(0.03,sample.p90*1.5);
  const typeAdd=types>=4?0.01:types===3?0.005:0;
  let timeAdd=0;
  if(travel){
    if(travel.minutes>120)timeAdd=0.06;
    else if(travel.minutes>60)timeAdd=0.04;
    else if(travel.minutes>30)timeAdd=0.02;
  }
  const margin=Math.min(0.15,empiricalMargin+typeAdd+timeAdd);
  const confidence=sample.n>=80?"高":sample.n>=30?"中":"低";
  return {margin,travel,confidence,reason:`${total} 隻／${types} 種；${unitLabel} ${sample.n} 場樣本，實測單場損兵率 P90 ${(sample.p90*100).toFixed(2)}%；可信度 ${confidence}；基礎緩衝 ${(empiricalMargin*100).toFixed(2)}% + 種類加成 ${(typeAdd*100).toFixed(1)}% + 行軍加成 ${(timeAdd*100).toFixed(0)}%`};
}
function findMinimumSafeForUnitStrict(beasts,u,safetyMargin,options={}){
  const minOasis=u.minOasis||1;
  const roundUp50=n=>Math.max(50,Math.ceil(n/50)*50);
  const isSafe=e=>!!(e&&e.win&&e.deathCost<=e.maxLoss);
  const maxTroops=Number.isFinite(options.maxTroops)?options.maxTroops:200000;

  // V374：採用 Raid 公式逐 50 隻完整掃描，不使用歷史戰損模型。
  // 因此不再使用二分搜尋；從最低兵量起，每 50 隻逐一重算，
  // 讓增加兵量所帶來的陣亡下降能被完整檢查，直到找到第一個安全解。
  for(let n=roundUp50(minOasis);n<=maxTroops;n+=50){
    const e=evaluateSingleOasisUnit(beasts,u,n);
    if(!isSafe(e))continue;
    if(options.requireZeroDeaths&&e.deathCount!==0)continue;
    return {
      u,n,e,safe:true,rawN:n,
      safetyMargin:0,roundingSafety:true,roundingStep:50,
      searchMethod:"逐 50 隻完整掃描",
      oneDeathTarget:false,exactOneDeath:false,
      tkOver2000Fallback:false
    };
  }
  return null;
}

function findMinimumSafeForUnit(beasts,u,safetyMargin,options={}){
  const safe=findMinimumSafeForUnitStrict(beasts,u,0,options);
  if(safe)return safe;
  // 受限例外沒有符合條件的解時，不退回顯示違反限制的 unsafe 方案。
  if(options.requireZeroDeaths)return null;

  // 若掃描至上限仍無安全解，顯示最低符合勝利條件的兵量供比較；
  // 同樣逐 50 隻掃描，絕不因找不到安全解而放寬安全線。
  const minN=Math.max(50,Math.ceil((u.minOasis||1)/50)*50);
  for(let n=minN;n<=200000;n+=50){
    const e=evaluateSingleOasisUnit(beasts,u,n);
    if(!e||!e.win)continue;
    const limit=e.maxLoss;
    const actual=e.deathCost;
    const excess=Math.max(0,actual-limit);
    return {
      u,n:e.troopCount,e,safe:false,unsafe:true,rawN:n,safetyMargin:0,
      roundingSafety:true,roundingStep:50,
      searchMethod:"逐 50 隻完整掃描",
      safetyLimit:limit,safetyActual:actual,safetyExcess:excess,
      safetyUnit:"資源",
      safetyReason:"已逐 50 隻增加兵量搜尋；目前找到的最低獲勝兵量仍未符合原安全門檻"
    };
  }
  return null;
}

function findBestOasisPlan(){
  const beasts=oasisReadBeastData();
  const units=oasisAvailableUnits();
  const safetyInfo={travel:getOasisTravelInfo(),reason:"所有方案均採 50 隻進位安全緩衝"};
  const safetyMargin=0;
  if(!beasts.length)return {error:"請先輸入野怪數量。"};
  if(!units.length)return {error:"目前部族沒有可用的兩種攻擊兵種資料。"};

  // V517：低英雄收益時，純 TK 例外上限由 500 降至 250。
  // 若 250 隻內仍無法同時符合「TK 零陣亡＋原英雄獎勵 1/4 兵損線」，
  // 就不再提供含 TK 的混合備援，改由純棍棒兵方案承接；棍棒仍須符合原 1/4 安全線。
  const heroRewardPerResource=oasisHeroReward();
  const tkUnit=TRIBES.germanic.units.find(u=>u.k==="knight1");
  const tkUnitCost=tkUnit?tkUnit.w+tkUnit.c+tkUnit.i+tkUnit.g:Infinity;
  const isGermanic=oasisSelectedTribe()==="germanic";
  const lowHeroReward=isGermanic&&heroRewardPerResource<tkUnitCost;
  const TK_LOW_REWARD_CAP=250;
  const tkRule={
    heroRewardPerResource,
    tkUnitCost,
    allowTK:!lowHeroReward,
    lowHeroReward,
    maxTKException:TK_LOW_REWARD_CAP,
    fallbackToClub:false,
    reason:!isGermanic
      ? "目前部族不是日耳曼人，TK 收益限制不適用"
      : !lowHeroReward
        ? `每種英雄資源獎勵 ${fmt(heroRewardPerResource)} ≥ 單隻 TK 成本 ${fmt(tkUnitCost)}，正常提供 TK 方案`
        : `每種英雄資源獎勵 ${fmt(heroRewardPerResource)} < 單隻 TK 成本 ${fmt(tkUnitCost)}；純 TK 最多 ${TK_LOW_REWARD_CAP} 隻，且必須預測零陣亡並符合原兵損 1/4 安全線。若無法通過，改用符合原安全線的純棍棒兵方案。`
  };

  // 固定索引：第一方案棍棒、第二方案純 TK、第三方案混合，避免 UI 與派兵按鈕錯位。
  const plans=units.map(u=>{
    if(u.k==="knight1"&&lowHeroReward){
      const plan=findMinimumSafeForUnit(beasts,u,0,{maxTroops:TK_LOW_REWARD_CAP,requireZeroDeaths:true});
      if(plan)plan.safetyReason=`低英雄收益例外：TK 不超過 ${TK_LOW_REWARD_CAP} 隻、預測零陣亡，且符合原兵損 1/4 安全線`;
      return plan;
    }
    const plan=findMinimumSafeForUnit(beasts,u,0);
    if(plan)plan.safetyReason="基礎最低需求向上進位至 50 的倍數，並重新驗證原安全門檻";
    return plan;
  });

  // 低英雄收益時，只有純 TK 在 250 隻內先通過安全檢查，才繼續提供含 TK 的混合方案。
  // 若純 TK 未通過，就切換成純棍棒兵備援，不讓混合方案繞過這條規則。
  const pureTKIsSafe=!!(plans[1]&&plans[1].safe);
  const mixedPlan=isGermanic
    ? (lowHeroReward
        ? (pureTKIsSafe?findBestMixedOasisPlan(beasts,{maxTK:TK_LOW_REWARD_CAP}):null)
        : findBestMixedOasisPlan(beasts))
    : null;
  tkRule.fallbackToClub=!!(lowHeroReward&&!pureTKIsSafe&&plans[0]&&plans[0].safe);
  if(tkRule.fallbackToClub){
    tkRule.reason += ` 棍棒備援已啟動：TK 在 ${TK_LOW_REWARD_CAP} 隻內無安全零陣亡方案，改推薦純棍棒兵。`;
  }
  const allPlans=[...plans,mixedPlan];
  if(!allPlans.some(Boolean))return {error:"搜尋上限內找不到可獲勝的派兵數量。"};
  const best=plans.find(Boolean)||mixedPlan;
  best.beasts=beasts;best.allPlans=allPlans;best.safetyMargin=best.safetyMargin??safetyMargin;best.travelInfo=safetyInfo.travel;best.safetyReason=best.safetyReason||safetyInfo.reason;
  best.tkRule=tkRule;
  return best;
}

function formatPct(v){
  return (v*100).toFixed(2)+"%";
}

window.calcOasis = function(){
  const plan=findBestOasisPlan();
  const pasteBox=$("#oasisPaste"); if(pasteBox) pasteBox.value="";
  const result=$("#oasisTopResult");
  if(plan.error){result.innerHTML=`<div class="oasis-result-card"><div class="oasis-badge oasis-warn">⚠️ ${escHtml(plan.error)}</div></div>`;return;}
  const plans=plan.allPlans,p1=plans[0],p2=plans[1],p3=plans[2];
  // V403：單一評分指標，不顯示固定為 100% 的權重標籤。
  const scorePlan=p=>{
    const clubs=p.mixed?(p.clubswingers||0):(p.u?.k==="club1"?(p.n||0):0);
    const knights=p.mixed?(p.teutonicKnights||0):(p.u?.k==="knight1"?(p.n||0):0);
    const clubUnit=TRIBES.germanic.units.find(u=>u.k==="club1");
    const knightUnit=TRIBES.germanic.units.find(u=>u.k==="knight1");
    const attackPower=clubs*(clubUnit?.a||0)+knights*(knightUnit?.a||0);
    return {
      rewardPerAttack:attackPower>0?p.e.expectedRewardTotal/attackPower:0,
      attackPower
    };
  };
  plans.forEach(p=>{if(p)p.metricDetail=scorePlan(p);});
  const candidates=plans.map((p,i)=>p?{p,i,s:p.metricDetail}:null).filter(x=>x&&x.p.safe);
  // V403：單一指標比例評分；本次安全候選方案中最高攻擊力收益為 100 分。
  const proportionalScore=(value,values)=>{
    const hi=Math.max(...values);
    if(!(hi>0))return 0;
    return Math.max(0,Math.min(100,(value/hi)*100));
  };
  let recommendedIndex=-1,recommended=null;
  let tkPriorityApplied=false;
  let clubFallbackApplied=false;
  if(candidates.length){
    const yields=candidates.map(x=>x.s.rewardPerAttack);
    candidates.forEach(x=>{
      x.s.scores={yield:proportionalScore(x.s.rewardPerAttack,yields)};
      x.s.total=x.s.scores.yield;
    });
    candidates.sort((a,b)=>b.s.total-a.s.total);
    recommended=candidates[0].p;recommendedIndex=candidates[0].i;

    // V412：指定野怪組合優先推薦純 TK。僅調整推薦順序，不更動兵量、戰損、收益或安全門檻。
    // 白名單：老鼠、蜘蛛、毒蛇、蝙蝠、野豬；只有全部野怪都在白名單內才觸發。
    const tkPriorityBeastKeys=new Set(["rat","spider","snake","bat","boar"]);
    const isTKPriorityOasis=
      oasisSelectedTribe()==="germanic" &&
      plan.beasts.length>0 &&
      plan.beasts.every(b=>tkPriorityBeastKeys.has(b.k));
    const pureTKPlan=plans[1];
    if(isTKPriorityOasis && pureTKPlan && pureTKPlan.safe){
      recommended=pureTKPlan;
      recommendedIndex=1;
      tkPriorityApplied=true;
    }

    // V517：低英雄收益且純 TK 在 250 隻內無法安全零陣亡時，強制回到純棍棒兵備援。
    if(plan.tkRule?.fallbackToClub && p1?.safe){
      recommended=p1;
      recommendedIndex=0;
      tkPriorityApplied=false;
      clubFallbackApplied=true;
    }

    candidates.forEach(x=>{x.p.scoreDetail=x.s;});
  }
  const recommendationHtml=recommended?`<section class="oasis-recommendation-v385">
    <div class="oasis-rec-heading"><span>🏆 本次最佳方案</span><span class="oasis-rec-emblem oasis-rec-info" aria-label="推薦依據">
      <strong>${clubFallbackApplied?'棍棒兵備援':tkPriorityApplied?'TK 優先':'收益最佳'}</strong>
      <small>${clubFallbackApplied?'TK 250 隻內未通過安全條件':tkPriorityApplied?'白名單命中':'方案評分最高'}</small>
    </span></div>
    <div class="oasis-rec-unit-row">${oasisPlanArt(recommended,true)}<div class="oasis-rec-unit-copy"><div class="oasis-rec-name">${recommended.mixed?`混合兵種：${fmt(recommended.clubswingers)} 棍棒＋${fmt(recommended.teutonicKnights)} TK`:`${recommended.u.n} ${fmt(recommended.n)} 隻`}</div></div></div>
    <div class="oasis-rec-net ${oasisPlanNet(recommended).value<0?'negative':''}"><div><div class="label">預期本次出擊淨收益</div><div class="value">${oasisPlanNet(recommended).display}</div><div class="note">英雄資源獎勵 − 預測兵損成本</div></div><div class="oasis-rec-net-mark">✦</div></div>
    <div class="oasis-rec-breakdown oasis-rec-single">
      <div class="oasis-rec-metric"><div class="oasis-rec-label">效率分數</div><div class="oasis-rec-value">${Math.round(recommended.scoreDetail.scores.yield)}</div><div class="oasis-rec-track"><i style="width:${recommended.scoreDetail.scores.yield}%"></i></div></div>
    </div>
    <button type="button" class="oasis-send-link oasis-rec-send" data-plan="${recommendedIndex}">🚀 使用推薦方案，直接前往派兵</button>
  </section>`:`<div class="small oasis-warn" style="margin-bottom:8px">目前沒有符合安全門檻的方案，因此不提供推薦。</div>`;
  const row=(label,p,idx)=>p?`<div class="oasis-plan oasis-plan-option-${idx+1} ${idx===0?'oasis-plan-primary':''} ${p.unsafe?'oasis-plan-unsafe':''} "><div class="oasis-plan-head"><div class="oasis-plan-title-wrap">${oasisPlanArt(p)}<span class="oasis-plan-title-text">${p.mixed?`${label}：${fmt(p.clubswingers)} 棍棒＋${fmt(p.teutonicKnights)} TK`:`${label}：${p.u.n} ${fmt(p.n)} 隻`}</span></div><span class="oasis-plan-badges"><span class="oasis-badge ${p.unsafe?'oasis-warn':'oasis-good'}">${p.unsafe?'⚠️ 未達安全標準':'安全'}</span></span></div>${p.mixed?`<button type="button" class="oasis-send-link" data-plan="${idx}">🚀 直接前往派兵</button>`:(p.unsafe?'':`<button type="button" class="oasis-send-link" data-plan="${idx}">🚀 直接前往派兵</button>`)}<div class="oasis-plan-stats">
    <div class="oasis-plan-stat oasis-stat-primary"><div class="k">攻擊力／收益</div><div class="v">${p.metricDetail?p.metricDetail.rewardPerAttack.toFixed(2):'—'}</div></div>
    <div class="oasis-plan-stat"><div class="k">預測兵損成本（安全檢查）</div><div class="v">${fmt(p.e.deathCost)}</div></div>
    <div class="oasis-plan-net ${oasisPlanNet(p).value<0?'negative':''}"><span class="k">預期本次出擊淨收益</span><span class="v">${oasisPlanNet(p).display}</span></div>
    <div class="oasis-plan-stat oasis-stat-total"><div class="k">效率分數</div><div class="v">${p.safe&&p.scoreDetail?p.scoreDetail.total.toFixed(2):'未納入推薦'}</div></div>
  </div>${p.unsafe&&!p.mixed?`<div class="small oasis-warn" style="margin-top:8px">預測損兵：${"成本 "+fmt(p.e.deathCost)}｜安全上限：${"成本 "+fmt(p.e.maxLoss)}｜超出安全線：${"成本 "+fmt(p.safetyExcess)}</div><div class="small" style="margin-top:4px">此方案僅供參考，不建議派兵。</div>`:''}</div>`:`<div class="small">${(idx===1||idx===2)&&plan.tkRule&&plan.tkRule.lowHeroReward?`${label}：${idx===1?'找不到 TK ≤ 250 且零陣亡、符合原 1/4 安全線的純 TK 方案': '純 TK 未能在 250 隻內通過安全檢查，因此不提供含 TK 的混合備援，改由純棍棒兵方案承接'}`:(idx===2?'目前部族不支援混合方案或找不到符合安全條件的混合兵量':'找不到可獲勝的派兵數量')}</div>`;
  const travelLine=plan.travelInfo?`出發：CW Laser (-58|82)　｜　綠洲：(${Number($("#oasisX").value)}|${Number($("#oasisY").value)})　｜　直線距離：${plan.travelInfo.distance.toFixed(1)} 格　｜　估算行軍：${Math.floor(plan.travelInfo.hours)} 小時 ${Math.round((plan.travelInfo.hours%1)*60)} 分`:"未取得綠洲座標，行軍時間未納入自動判斷";
  const compactCalibration=(p1?.safetyReason||p2?.safetyReason||"實戰資料校準").replace(/；/g,"｜");
  const compactTravel=plan.travelInfo?`CW Laser → (${Number($("#oasisX").value)}|${Number($("#oasisY").value)})｜${plan.travelInfo.distance.toFixed(1)} 格｜${Math.floor(plan.travelInfo.hours)}小時${Math.round((plan.travelInfo.hours%1)*60)}分`:"未取得座標，未計入行軍時間";
  result.innerHTML=`<div class="oasis-result-card oasis-result-v385"><div class="oasis-result-title">✅ 計算完成</div>${recommendationHtml}<div class="oasis-section-caption">方案比較 <span>僅列出本次計算結果</span></div><div class="oasis-plans-grid">${row("第一方案",p1,0)}${row("第二方案",p2,1)}${row("第三方案（混合）",p3,2)}</div><details class="oasis-result-details"><summary>安全條件與計算說明</summary><div>統一安全緩衝：<b>各兵種分別向上進位至 50 的倍數</b>。${compactCalibration}<br>${compactTravel}<br>${plan.tkRule?plan.tkRule.reason:""}<br>安全門檻先排除不合格方案；符合安全門檻的方案只比較攻擊力收益（100%）。攻擊力收益＝英雄資源總獎勵 ÷ 派出部隊總攻擊力；本次安全候選方案中最高值為 100 分，其餘按比例換算。兵損成本只用於安全檢查，不再參與評分。僅計英雄資源，不計一般掠奪。</div></details></div>`;
  document.querySelectorAll(".oasis-send-link").forEach(btn=>{btn.onclick=()=>{const p=plan.allPlans[Number(btn.dataset.plan)];if(p&&p.safe)openTravianSendPage(p);};});
  // V224：由外層計算按鈕統一捲動，避免重複觸發造成畫面跳動。
};

function parsePastedOasisInfo(){
  const raw=$("#oasisPaste")?.value||"";
  if(!raw.trim()){
    $("#oasisParseStatus").textContent="請先貼上 Travian 綠洲資訊。";
    return false;
  }

  // 支援 Travian 複製內容、Markdown、方向控制字元與 Unicode 負號。
  const text=raw.replace(/[\u202d\u202c\u200e\u200f]/g,"").replace(/[−－]/g,"-");
  const coordMatch=text.match(/[（(]\s*([+-]?\d+)\s*[|｜]\s*([+-]?\d+)\s*[）)]/);
  if(coordMatch){
    $("#oasisX").value=coordMatch[1];
    $("#oasisY").value=coordMatch[2];
  }

  let beastFound=0;
  const beastAliases={
    rat:["老鼠","野鼠"],
    spider:["蜘蛛","野蜘蛛"],
    snake:["毒蛇","蛇","野蛇"],
    bat:["蝙蝠","野蝙蝠"],
    boar:["野豬"],
    wolf:["野狼"],
    bear:["灰熊"],
    croc:["鱷魚","鳄鱼"],
    tiger:["老虎"],
    elephant:["大象"]
  };

  BEASTS.forEach(b=>{
    // 同時支援「毒蛇 34」、「34 毒蛇」及「毒蛇：34」等 Travian 複製格式。
    // 一併納入 b.n，避免別名設定意外漏掉兵種正式名稱。
    const names=[...new Set([...(beastAliases[b.k]||[]),b.n])];
    let found=null;
    for(const name of names){
      const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      const afterName=new RegExp(escaped+"\\s*[:：x×]?\\s*(\\d+)");
      const beforeName=new RegExp("(\\d+)\\s*(?:隻|只)?\\s*"+escaped);
      const mAfter=text.match(afterName);
      const mBefore=text.match(beforeName);
      if(mAfter){found=Number(mAfter[1]);break;}
      if(mBefore){found=Number(mBefore[1]);break;}
    }
    const el=$("#beast-"+b.k);
    if(el){
      el.value=found!==null?String(found):"";
      if(found!==null)beastFound++;
    }
  });

  if(coordMatch || beastFound){
    const parts=[];
    parts.push(coordMatch ? `座標 ${coordMatch[1]}|${coordMatch[2]}` : "未找到座標");
    parts.push(beastFound ? `野怪 ${beastFound} 種` : "未找到野怪");
    $("#oasisParseStatus").innerHTML=`<span class="ocr-ok">✅ 已自動帶入：${parts.join("　")}</span>`;
    $("#oasisTopResult").innerHTML="";
    return true;
  }

  $("#oasisParseStatus").innerHTML='<span style="color:#b42318;font-weight:800">⚠️ 沒有辨識到座標或野怪數量。</span>';
  return false;
}

// V149：Userscript 綠洲一鍵匯入。
// 只把抓到的「座標＋野怪文字」放進原本的貼上框。
// 不自動分析、不自動計算、不自動派兵。
(function importOasisFromUrl(){
  try{
    const raw = new URLSearchParams(location.search).get('oasisImport');
    if(!raw) return;

    const pasteBox = document.getElementById('oasisPaste');
    if(!pasteBox) return;

    // 完整原文直接放進 textarea，效果等同使用者自己貼上。
    pasteBox.value = raw;
    pasteBox.dispatchEvent(new Event('input', {bubbles:true}));
    const parsed = parsePastedOasisInfo();

    const status = document.getElementById('oasisParseStatus');
    if(status){
      status.innerHTML = '<span class="ocr-ok">🌿 已匯入並自動解析，正在計算最佳派兵方案…</span>';
    }
    if(parsed) setTimeout(()=>document.getElementById('oasisCalcTop')?.click(),180);

    // 清掉 query，避免重新整理時重複匯入。
    history.replaceState(null,'',location.pathname+location.hash);

    // 讓使用者直接看到剛匯入的貼上框。
    const box = document.getElementById('oasisPasteWrap');
    if(box) setTimeout(()=>box.scrollIntoView({behavior:'smooth',block:'center'}),80);
  }catch(e){
    console.warn('[Travian Oasis] oasisImport failed', e);
  }
})();

function parseOasisCoord(){
  const xRaw=($("#oasisX")?.value||"").trim();
  const yRaw=($("#oasisY")?.value||"").trim();
  if(xRaw==="" || yRaw==="") return null;
  const x=Number(xRaw), y=Number(yRaw);
  if(!Number.isInteger(x) || !Number.isInteger(y)) return null;
  return {x,y};
}

function troopUrlKey(tribe,key){
  const map={
    germanic:{club1:"t1",knight1:"t6"},
    gaul:{swordsman:"t2",theutates:"t4"},
    roman:{imperian:"t3",imperatoris:"t5"}
  };
  return (map[tribe]||{})[key]||null;
}

// V518：90 分鐘綠洲防重複攻擊。
// 使用同網域 localStorage，兩個村莊／多個工具分頁共用同一份座標紀錄。
const OASIS_DISPATCH_LOG_KEY = "travianOasisDispatchLogV1";
const OASIS_DISPATCH_BLOCK_MS = 90 * 60 * 1000;

function getRecentOasisDispatches(){
  const now=Date.now();
  try{
    const saved=JSON.parse(localStorage.getItem(OASIS_DISPATCH_LOG_KEY)||"[]");
    const recent=Array.isArray(saved)
      ? saved.filter(r=>r && Number.isFinite(Number(r.ts)) && now-Number(r.ts)<OASIS_DISPATCH_BLOCK_MS && now>=Number(r.ts))
      : [];
    localStorage.setItem(OASIS_DISPATCH_LOG_KEY,JSON.stringify(recent));
    return recent;
  }catch(e){
    console.warn("[Travian Oasis] dispatch history unavailable",e);
    return [];
  }
}

function findRecentOasisDispatch(coord){
  const key=`${coord.x}|${coord.y}`;
  return getRecentOasisDispatches()
    .filter(r=>r.coord===key)
    .sort((a,b)=>Number(b.ts)-Number(a.ts))[0]||null;
}

function saveOasisDispatch(coord){
  const now=Date.now();
  const key=`${coord.x}|${coord.y}`;
  const recent=getRecentOasisDispatches().filter(r=>r.coord!==key);
  recent.push({coord:key,ts:now});
  try{
    localStorage.setItem(OASIS_DISPATCH_LOG_KEY,JSON.stringify(recent));
  }catch(e){
    console.warn("[Travian Oasis] could not save dispatch history",e);
  }
}

function openTravianSendPage(plan){
  const coord=parseOasisCoord();
  if(!coord){alert("請先輸入綠洲 X、Y 座標。");return;}

  // 同座標在最近 90 分鐘內已開啟過派兵頁：只提醒，不鎖定。
  // 使用者可自行選擇取消，或確認後仍繼續前往派兵。
  const previous=findRecentOasisDispatch(coord);
  if(previous){
    const elapsed=Math.max(0,Date.now()-Number(previous.ts));
    const remaining=Math.max(1,Math.ceil((OASIS_DISPATCH_BLOCK_MS-elapsed)/60000));
    const when=new Date(Number(previous.ts)).toLocaleTimeString("zh-TW",{hour12:false});
    const proceed=confirm(`⚠️ 這座綠洲最近已經開啟過派兵頁！\n\n座標：(${coord.x}|${coord.y})\n上次開啟：${when}\n距離上次操作：約 ${Math.floor(elapsed/60000)} 分鐘\n紀錄剩餘時間：約 ${remaining} 分鐘\n\n可能是另一個村莊已經安排攻擊。\n\n要仍然繼續前往派兵嗎？\n\n【確定】繼續派兵　【取消】返回工具`);
    if(!proceed) return;
  }

  // 固定使用 Asia 21 x2，避免舊版 localStorage 把 /map?fullscreen=1... 當成伺服器網址。
  const base="https://ts21.x2.asia.travian.com";
  localStorage.setItem("travianServerBase",base);
  const tribe=oasisSelectedTribe();
  const params=new URLSearchParams();
  params.set("id","39");
  params.set("tt","2");
  params.set("x",String(coord.x));
  params.set("y",String(coord.y));
  if(plan.mixed){
    if(tribe!=="germanic"){alert("混合方案目前僅支援日耳曼人。");return;}
    params.set("troop[t1]",String(plan.clubswingers));
    params.set("troop[t6]",String(plan.teutonicKnights));
  }else{
    const tk=troopUrlKey(tribe,plan.u.k);
    if(!tk){alert("找不到這個兵種的 Travian URL 代碼。");return;}
    params.set(`troop[${tk}]`,String(plan.n));
  }
  params.set("eventType","4");
  const url=`${base}/build.php?${params.toString()}`;
  const sendTab=window.open(url,"_blank");
  if(!sendTab){
    alert("瀏覽器可能封鎖了派兵頁面，請允許開啟彈出式視窗。\n本次沒有寫入 90 分鐘紀錄。");
    return;
  }

  // 只有成功開啟派兵頁才寫入，避免被瀏覽器封鎖時誤鎖座標。
  saveOasisDispatch(coord);

  // 派兵頁開在新分頁後，原工具頁自動回到最上方的貼上框，方便連續處理下一座綠洲。
  setTimeout(()=>{
    const pasteTarget=$("#oasisPaste");
    if(pasteTarget){
      pasteTarget.scrollIntoView({behavior:"smooth",block:"start"});
    }else{
      window.scrollTo({top:0,behavior:"smooth"});
    }
  },120);
}


// V396：貼上後自動解析，且辨識成功時自動執行最佳派兵計算。
// 僅在「貼上」動作後自動計算；手動逐字輸入時仍只解析、不自動計算，避免半成品誤觸。
(function bindOasisAutoParse(){
  const input=document.getElementById("oasisPaste");
  if(!input) return;
  let parseTimer=null;
  let lastParsedText="";
  let pastePending=false;
  let autoCalcQueued=false;
  const runAutoCalculation=()=>{
    if(autoCalcQueued) return;
    autoCalcQueued=true;
    setTimeout(()=>{
      autoCalcQueued=false;
      const calcButton=document.getElementById("oasisCalcTop");
      if(calcButton && !calcButton.disabled) calcButton.click();
    },180);
  };
  const scheduleParse=(delay=220)=>{
    clearTimeout(parseTimer);
    parseTimer=setTimeout(()=>{
      const raw=input.value||"";
      if(!raw.trim() || raw===lastParsedText){pastePending=false;return;}
      // 只有看起來包含座標或野怪資料時才解析，避免輸入中的半成品造成錯誤提示。
      const normalized=raw.replace(/[−－]/g,"-");
      const hasCoord=/[（(]\s*[+-]?\d+\s*[|｜]\s*[+-]?\d+\s*[）)]/.test(normalized);
      const hasBeast=BEASTS.some(b=>[b.n,...({rat:["老鼠","野鼠"],spider:["蜘蛛","野蜘蛛"],snake:["毒蛇","蛇","野蛇"],bat:["蝙蝠","野蝙蝠"],boar:["野豬"],wolf:["野狼"],bear:["灰熊"],croc:["鱷魚","鳄鱼"],tiger:["老虎"],elephant:["大象"]}[b.k]||[])].some(name=>raw.includes(name)));
      if(!hasCoord && !hasBeast){pastePending=false;return;}
      lastParsedText=raw;
      const parsed=parsePastedOasisInfo();
      if(parsed && pastePending) runAutoCalculation();
      pastePending=false;
    },delay);
  };
  input.addEventListener("input",(event)=>{
    // Safari/iOS 有時以 inputType=insertFromPaste 回報原生貼上。
    if(event.inputType==="insertFromPaste") pastePending=true;
    scheduleParse(260);
  });
  // 原生貼上事件先標記意圖；後續 input 事件會觸發解析與自動計算。
  input.addEventListener("paste",()=>{pastePending=true;scheduleParse(100);});
})();

// V283：由使用者主動點擊後讀取剪貼簿，填入綠洲欄並沿用原本解析流程。
document.getElementById("oasisClipboardPaste").addEventListener("click", async ()=>{
  const status=$("#oasisParseStatus");
  const btn=$("#oasisClipboardPaste");
  if(!navigator.clipboard || typeof navigator.clipboard.readText!=="function"){
    status.textContent="⚠️ 目前瀏覽器不支援一鍵讀取剪貼簿；請點輸入框，使用 iPhone 原生「貼上」。";
    return;
  }
  const oldLabel=btn.textContent;
  btn.disabled=true;
  btn.textContent="⏳ 正在讀取剪貼簿…";
  try{
    const text=await navigator.clipboard.readText();
    if(!text || !text.trim()){
      status.textContent="⚠️ 剪貼簿目前是空的。請先在 Travian 複製綠洲資料，再試一次。";
      return;
    }
    $("#oasisPaste").value=text;
    $("#oasisPaste").dispatchEvent(new Event("input",{bubbles:true}));
    const ok=parsePastedOasisInfo();
    if(ok){
      status.textContent="✅ 已貼上並解析完成，正在自動計算最佳派兵方案…";
      setTimeout(()=>document.getElementById("oasisCalcTop")?.click(),180);
    }
  }catch(err){
    const msg=String(err && err.name || "");
    if(msg==="NotAllowedError" || msg==="SecurityError"){
      status.textContent="⚠️ 瀏覽器未允許讀取剪貼簿。請確認使用 HTTPS，並允許剪貼簿存取；也可改用輸入框的原生貼上。";
    }else{
      status.textContent="⚠️ 讀取剪貼簿失敗，請改用輸入框的原生貼上。";
    }
  }finally{
    btn.disabled=false;
    btn.textContent=oldLabel;
  }
});

document.getElementById("oasisClearPaste").addEventListener("click",()=>{
  $("#oasisPaste").value="";
  $("#oasisParseStatus").textContent="已清除目前貼上資料。";
  $("#oasisTopResult").innerHTML="";
});

document.getElementById("clearBeastsBtn").onclick=()=>{
  BEASTS.forEach(b=>{
    const el=$("#beast-"+b.k);
    if(el)el.value="";
  });
  $("#oasisTopResult").innerHTML="";
};

document.getElementById("oasisCalcTop").onclick=function(){
  const btn=this; const result=$("#oasisTopResult");
  btn.disabled=true; btn.textContent="計算中…";
  result.innerHTML='<div class="oasis-result-card"><div class="oasis-badge">⏳ 正在自動比較兵種與最低派兵量…</div></div>';
  setTimeout(()=>{
    try{
      calcOasis();
      // V389：將推薦派兵按鈕置於視窗中央偏下，並聚焦按鈕方便直接操作。
      setTimeout(()=>{
        const recommendedSend=result.querySelector('.oasis-rec-send');
        if(recommendedSend){
          recommendedSend.focus({preventScroll:true});
          const rect=recommendedSend.getBoundingClientRect();
          const targetTop=window.scrollY+rect.top-(window.innerHeight*0.58);
          window.scrollTo({top:Math.max(0,targetTop),behavior:'smooth'});
        }else{
          result.scrollIntoView({behavior:'smooth',block:'start',inline:'nearest'});
        }
      }, 120);
    }
    catch(err){console.error(err);result.innerHTML=`<div class="oasis-result-card"><div class="oasis-badge oasis-warn">⚠️ 計算發生錯誤：${escHtml(String(err.message||err))}</div></div>`;}
    finally{btn.disabled=false;btn.textContent="⚔️ 計算最佳派兵";}
  },30);
};

$("#tribe").addEventListener("change",()=>{
  render();
  renderLossUnits();
  renderOasisUnitInfo();
});

$("#oasisTribe").addEventListener("change",()=>{
  renderOasisUnitInfo();
  $("#oasisTopResult").innerHTML="";
});

document.querySelectorAll(".tool-tab").forEach(btn=>{
  btn.addEventListener("click",()=>{
    document.querySelectorAll(".tool-tab").forEach(b=>b.classList.remove("active"));
    document.querySelectorAll(".tool-page").forEach(p=>p.classList.remove("active"));
    btn.classList.add("active");
    const target=$("#"+btn.dataset.page);
    if(!target)return;
    target.classList.add("active");
    // 等顯示狀態套用後，再平滑捲動到所選工具區塊頂端。
    requestAnimationFrame(()=>{
      target.scrollIntoView({behavior:"smooth",block:"start"});
    });
  });
});

// V332：工具捷徑排序改為無把手介面；手機長按拖曳、桌面按住拖曳。
(()=>{
  const tabsBox=document.querySelector(".tool-tabs");
  if(!tabsBox)return;
  const ORDER_KEY="travian_tool_tab_order_v1";
  const getTabs=()=>Array.from(tabsBox.querySelectorAll(".tool-tab"));
  const saveOrder=()=>{
    try{localStorage.setItem(ORDER_KEY,JSON.stringify(getTabs().map(b=>b.dataset.page)))}catch(e){}
  };
  const applySavedOrder=()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(ORDER_KEY)||"[]");
      if(!Array.isArray(saved)||!saved.length)return;
      const byPage=new Map(getTabs().map(b=>[b.dataset.page,b]));
      saved.forEach(id=>{const b=byPage.get(id);if(b){tabsBox.appendChild(b);byPage.delete(id)}});
      byPage.forEach(b=>tabsBox.appendChild(b));
    }catch(e){}
  };
  applySavedOrder();

  let pressed=null,dragging=null,startX=0,startY=0,moved=false,armed=false,longPressTimer=null;
  const LONG_PRESS_MS=460;
  const clearTimer=()=>{if(longPressTimer){clearTimeout(longPressTimer);longPressTimer=null}};
  const clearDrag=()=>{
    clearTimer();
    getTabs().forEach(b=>b.classList.remove("dragging","drag-over"));
    if(dragging){dragging.style.zIndex="";dragging=null}
    pressed=null;armed=false;
  };
  const beginDrag=()=>{
    if(!pressed||dragging)return;
    dragging=pressed;
    moved=true;
    dragging.classList.add("dragging");
    dragging.style.zIndex="20";
  };
  tabsBox.addEventListener("pointerdown",e=>{
    const btn=e.target.closest(".tool-tab");
    if(!btn||e.button!==0)return;
    clearTimer();
    pressed=btn;startX=e.clientX;startY=e.clientY;moved=false;armed=false;
    if(e.pointerType==="touch"){
      longPressTimer=setTimeout(()=>{
        armed=true;
        beginDrag();
      },LONG_PRESS_MS);
    }
  });
  document.addEventListener("pointermove",e=>{
    if(!pressed)return;
    const dx=e.clientX-startX,dy=e.clientY-startY;
    if(!dragging){
      if(e.pointerType==="touch"){
        // Before long-press activation, movement means normal page scrolling, not sorting.
        if(Math.hypot(dx,dy)>10)clearTimer();
        return;
      }
      if(Math.hypot(dx,dy)<7)return;
      beginDrag();
    }
    if(!dragging)return;
    e.preventDefault();
    const target=document.elementFromPoint(e.clientX,e.clientY)?.closest(".tool-tab");
    getTabs().forEach(b=>b.classList.toggle("drag-over",b===target&&b!==dragging));
    if(!target||target===dragging)return;
    const r=target.getBoundingClientRect();
    const before=(e.clientY<r.top+r.height/2) ||
      (e.clientY<=r.bottom && e.clientY>=r.top && e.clientX<r.left+r.width/2);
    if(before)tabsBox.insertBefore(dragging,target);
    else tabsBox.insertBefore(dragging,target.nextSibling);
  },{passive:false});
  const finishDrag=()=>{
    clearTimer();
    if(dragging)saveOrder();
    const wasDragging=!!dragging;
    clearDrag();
    if(wasDragging)moved=true;
  };
  document.addEventListener("pointerup",finishDrag);
  document.addEventListener("pointercancel",finishDrag);
  tabsBox.addEventListener("click",e=>{
    if(moved){e.preventDefault();e.stopImmediatePropagation();moved=false}
  },true);
})();

renderBeasts();
renderOasisUnitInfo();
render();
renderNpcHistory();
// 每次重新進入工具時，清空上次暫存的木頭／泥磚／鐵數值；NPC 米若勾選「記憶」則保留。
try{ localStorage.removeItem("travian_inputs"); }catch(e){}
try{
  const x=JSON.parse(localStorage.getItem("travian_inputs")||"null");
  const tribe=localStorage.getItem("travian_tribe")||x?.tribe||"germanic";
  if(TRIBES[tribe])$("#tribe").value=tribe;
  if(x){
    $("#wood").value="";
    $("#clay").value="";
    $("#iron").value="";
  }
  const rememberPref=localStorage.getItem(NPC_GRAIN_REMEMBER_PREF_KEY);
  // V167：記憶勾選狀態本身也保留；第一次使用預設開啟，之後不用每次重新勾選。
  $("#rememberNpcGrain").checked = rememberPref===null ? true : rememberPref==="1";
  const grainMemory=JSON.parse(localStorage.getItem(NPC_GRAIN_MEMORY_KEY)||"null");
  if($("#rememberNpcGrain").checked && grainMemory?.enabled){
    $("#grain").value=grainMemory.value||"";
  }
  render();
}catch(e){}
