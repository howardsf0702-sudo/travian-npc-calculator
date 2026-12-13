/* Travian Toolkit V522 — Oasis Calculation Engine
 * Responsibilities: beast/unit data adapters, battle calculations, safety checks, and plan selection.
 * Dependencies loaded earlier: js/11-toolkit-core.js (TRIBES, $, fmt, escHtml).
 * No calculation formula or recommendation rule has been rewritten in this split.
 */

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

