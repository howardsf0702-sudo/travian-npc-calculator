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
