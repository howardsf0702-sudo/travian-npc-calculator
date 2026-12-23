/* Travian Toolkit V554 — Oasis User Interface
 * Responsibilities: beast form rendering, calculation results, paste parsing, clipboard, and UI events.
 * Loads after the calculation engine and dispatch module.
 */

const BEAST_ICONS={"rat": "./assets/images/beast-rat.png", "spider": "./assets/images/beast-spider.png", "snake": "./assets/images/beast-snake.png", "bat": "./assets/images/beast-bat.png", "boar": "./assets/images/beast-boar.png", "wolf": "./assets/images/beast-wolf.png", "bear": "./assets/images/beast-bear.png", "croc": "./assets/images/beast-croc.png", "tiger": "./assets/images/beast-tiger.png", "elephant": "./assets/images/beast-elephant.png"};

function renderBeasts(){
  const box=$("#beastGrid"); box.innerHTML="";
  BEASTS.forEach(b=>{
    const d=document.createElement("div"); d.className="beast-item";
    d.innerHTML=`<div class="beast-icon"><img src="${escHtml(BEAST_ICONS[b.k])}" alt="${escHtml(b.n)}"></div><div class="beast-name">${escHtml(b.n)}</div>
      <input id="beast-${b.k}" type="number" min="0" value="" inputmode="numeric">`;
    box.appendChild(d);
  });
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

function formatPct(v){
  return (v*100).toFixed(2)+"%";
}

window.calcOasis = function(){
  window.__ttOasisDispatchCandidatePlans=[];
  const plan=findBestOasisPlan();
  const pasteBox=$("#oasisPaste"); if(pasteBox) pasteBox.value="";
  const result=$("#oasisTopResult");
  if(plan.error){result.innerHTML=`<div class="oasis-result-card"><div class="oasis-badge oasis-warn">⚠️ 無法提供安全派兵方案</div><div class="small oasis-warn" role="status" aria-live="polite" style="margin-top:8px">${escHtml(plan.error)}<br>目前沒有可供安全派出的完整方案，請確認野怪資料後重新計算。</div></div>`;return;}
  const plans=plan.allPlans,p1=plans[0],p2=plans[1],p3=plans[2];
  // V403：單一評分指標，不顯示固定為 100% 的權重標籤。
  const scorePlan=p=>{
    // 使用戰鬥模型實際攻擊力（包含校準倍率），統一比較各兵種效率。
    const attackPower=Number(p.e?.attack)||0;
    const rewardTotal=Number(p.e?.expectedRewardTotal)||0;
    return {
      rewardPerAttack:attackPower>0?rewardTotal/attackPower:0,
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
  let clubFallbackApplied=false;
  let tkPriorityApplied=false;
  if(candidates.length){
    const yields=candidates.map(x=>x.s.rewardPerAttack);
    candidates.forEach(x=>{
      x.s.scores={yield:proportionalScore(x.s.rewardPerAttack,yields)};
      x.s.total=x.s.scores.yield;
    });
    candidates.sort((a,b)=>b.s.total-a.s.total);
    recommended=candidates[0].p;recommendedIndex=candidates[0].i;

    // V549：低英雄收益且純 TK 無法通過零陣亡／1/4 兵損安全線時，維持純棍棒兵備援。
    if(plan.tkRule?.fallbackToClub && p1?.safe){
      recommended=p1;
      recommendedIndex=0;
      clubFallbackApplied=true;
    }

    // 指定野怪組合優先純 TK；仍須先通過完整安全條件，兵力不足時由下方既有機制切換。
    const tkPriorityApplies=oasisSelectedTribe()==="germanic"&&shouldPrioritizeTKForOasisBeasts(plan.beasts);
    if(tkPriorityApplies&&p2?.safe){
      recommended=p2;
      recommendedIndex=1;
      tkPriorityApplied=true;
    }

    candidates.forEach(x=>{x.p.scoreDetail=x.s;});

    // V551：依本輪剩餘兵力檢查完整安全方案；只切換兵種組合，不縮減兵數。
    var inventoryFallbackApplied=false;
    var inventoryOriginalRecommendation=null;
    if(oasisSelectedTribe()==="germanic"&&window.OasisTroopInventory){
      const availabilityOrder=recommended
        ? [recommended,...candidates.map(x=>x.p).filter(candidate=>candidate!==recommended)]
        : candidates.map(x=>x.p);
      const fittingCandidate=availabilityOrder.find(candidate=>window.OasisTroopInventory.validatePlan(candidate,"germanic").ok);
      if(recommended&&!window.OasisTroopInventory.validatePlan(recommended,"germanic").ok&&fittingCandidate){
        inventoryOriginalRecommendation=recommended;
        recommended=fittingCandidate;
        recommendedIndex=plan.allPlans.indexOf(fittingCandidate);
        inventoryFallbackApplied=true;
      }
    }
  }
  const dispatchPlanOrder=recommended
    ? [recommended,...candidates.map(x=>x.p).filter(candidate=>candidate!==recommended)]
    : [];
  window.__ttOasisDispatchCandidatePlans=dispatchPlanOrder;
  const recommendationHtml=recommended?`<section class="oasis-recommendation-v385">
    <div class="oasis-rec-heading"><span>🏆 本次最佳方案</span><span class="oasis-rec-emblem oasis-rec-info" aria-label="推薦依據">
      <strong>${inventoryFallbackApplied?'兵力不足自動切換':tkPriorityApplied?'指定野怪優先 TK':clubFallbackApplied?'棍棒兵備援':'攻擊效率最佳'}</strong>
      <small>${inventoryFallbackApplied?'原推薦方案超出本輪可用兵力':tkPriorityApplied?'本次野怪僅包含蜘蛛、蝙蝠、老鼠、野豬、毒蛇':clubFallbackApplied?'TK 未通過零陣亡／兵損安全條件':'所有安全方案依攻擊效率排序'}</small>
    </span></div>
    <div class="oasis-rec-unit-row">${oasisPlanArt(recommended,true)}<div class="oasis-rec-unit-copy"><div class="oasis-rec-name">${recommended.mixed?`混合兵種：${fmt(recommended.clubswingers)} 棍棒＋${fmt(recommended.teutonicKnights)} TK`:`${recommended.u.n} ${fmt(recommended.n)} 隻`}</div></div></div>
    <div class="oasis-rec-net ${oasisPlanNet(recommended).value<0?'negative':''}"><div><div class="label">預期本次出擊淨收益</div><div class="value">${oasisPlanNet(recommended).display}</div><div class="note">英雄資源獎勵 − 預測兵損成本</div></div><div class="oasis-rec-net-mark">✦</div></div>
    <div class="oasis-rec-breakdown oasis-rec-single">
      <div class="oasis-rec-metric"><div class="oasis-rec-label">效率分數</div><div class="oasis-rec-value">${Math.round(recommended.scoreDetail.scores.yield)}</div><div class="oasis-rec-track"><i style="width:${recommended.scoreDetail.scores.yield}%"></i></div></div>
    </div>
    <div class="oasis-send-note">✅ 本次計算結果會先加入待發兵清單，不會立即開啟 Travian 分頁。</div>
    <div id="oasisDispatchFallbackStatus" class="small oasis-warn" role="status" aria-live="polite" hidden></div>
  </section>`:`<div class="small oasis-warn" role="status" aria-live="polite" style="margin-bottom:8px;padding:12px 14px;border:1px solid var(--tt-theme-border-strong);border-radius:10px;background:var(--tt-theme-surface);font-weight:700">⚠️ 本次沒有符合完整安全條件的方案，無法安全派兵。<br><span style="font-weight:500">請確認野怪數量或重新計算；系統不會產生不安全派兵連結。</span></div>`;
  const row=(label,p,idx)=>p?`<div class="oasis-plan oasis-plan-option-${idx+1} ${idx===0?'oasis-plan-primary':''} ${p.unsafe?'oasis-plan-unsafe':''} "><div class="oasis-plan-head"><div class="oasis-plan-title-wrap">${oasisPlanArt(p)}<span class="oasis-plan-title-text">${p.mixed?`${label}：${fmt(p.clubswingers)} 棍棒＋${fmt(p.teutonicKnights)} TK`:`${label}：${p.u.n} ${fmt(p.n)} 隻`}</span></div><span class="oasis-plan-badges"><span class="oasis-badge ${p.unsafe?'oasis-warn':'oasis-good'}">${p.unsafe?'⚠️ 未達安全標準':'安全'}</span></span></div>${p.safe?`<div class="oasis-plan-send-note">已納入待發兵清單</div>`:' '}<div class="oasis-plan-stats">
    <div class="oasis-plan-stat oasis-stat-primary"><div class="k">攻擊力／收益</div><div class="v">${p.metricDetail?p.metricDetail.rewardPerAttack.toFixed(2):'—'}</div></div>
    <div class="oasis-plan-stat"><div class="k">預測兵損成本（安全檢查）</div><div class="v">${fmt(p.e.deathCost)}</div></div>
    <div class="oasis-plan-net ${oasisPlanNet(p).value<0?'negative':''}"><span class="k">預期本次出擊淨收益</span><span class="v">${oasisPlanNet(p).display}</span></div>
    <div class="oasis-plan-stat oasis-stat-total"><div class="k">效率分數</div><div class="v">${p.safe&&p.scoreDetail?p.scoreDetail.total.toFixed(2):'未納入推薦'}</div></div>
  </div>${p.unsafe&&!p.mixed?`<div class="small oasis-warn" style="margin-top:8px">預測損兵：${"成本 "+fmt(p.e.deathCost)}｜安全上限：${"成本 "+fmt(p.e.maxLoss)}｜超出安全線：${"成本 "+fmt(p.safetyExcess)}</div><div class="small" style="margin-top:4px">此方案僅供參考，不建議派兵。</div>`:''}</div>`:`<div class="small">${(idx===1||idx===2)&&plan.tkRule&&plan.tkRule.lowHeroReward?`${label}：${idx===1?'找不到 TK 零陣亡且符合原 1/4 安全線的純 TK 方案': '純 TK 未通過零陣亡與原 1/4 安全檢查，因此不提供含 TK 的混合備援，改由純棍棒兵方案承接'}`:(idx===2?'目前部族不支援混合方案或找不到符合安全條件的混合兵量':'找不到可獲勝的派兵數量')}</div>`;
  const travelLine=plan.travelInfo?`出發：CW Laser (-58|82)　｜　綠洲：(${Number($("#oasisX").value)}|${Number($("#oasisY").value)})　｜　直線距離：${plan.travelInfo.distance.toFixed(1)} 格　｜　估算行軍：${Math.floor(plan.travelInfo.hours)} 小時 ${Math.round((plan.travelInfo.hours%1)*60)} 分`:"未取得綠洲座標，行軍時間未納入自動判斷";
  const compactCalibration=(p1?.safetyReason||p2?.safetyReason||"實戰資料校準").replace(/；/g,"｜");
  const compactTravel=plan.travelInfo?`CW Laser → (${Number($("#oasisX").value)}|${Number($("#oasisY").value)})｜${plan.travelInfo.distance.toFixed(1)} 格｜${Math.floor(plan.travelInfo.hours)}小時${Math.round((plan.travelInfo.hours%1)*60)}分`:"未取得座標，未計入行軍時間";
  result.innerHTML=`<div class="oasis-result-card oasis-result-v385"><div class="oasis-result-title">✅ 計算完成</div>${recommendationHtml}<div class="oasis-section-caption">方案比較 <span>僅列出本次計算結果</span></div><div class="oasis-plans-grid">${row("第一方案",p1,0)}${row("第二方案",p2,1)}${row("第三方案（混合）",p3,2)}</div><details class="oasis-result-details"><summary>安全條件與計算說明</summary><div>統一安全緩衝：<b>各兵種分別向上進位至 50 的倍數</b>。${compactCalibration}<br>${compactTravel}<br>${plan.tkRule?plan.tkRule.reason:""}<br>安全門檻先排除不合格方案；符合安全門檻的方案一律比較攻擊效率。攻擊效率＝英雄資源總獎勵 ÷ 戰鬥模型計算的派出部隊攻擊力；本次安全候選方案中最高值為 100 分，其餘按比例換算。兵損成本只用於安全檢查，不再參與評分。僅計英雄資源，不計一般掠奪。</div></details></div>`;
  document.querySelectorAll("#oasisTopResult .oasis-send-link").forEach(btn=>{btn.onclick=()=>{const p=plan.allPlans[Number(btn.dataset.plan)];if(p&&p.safe)openTravianSendPage(p,dispatchPlanOrder);};});
  const fallbackStatus=document.getElementById("oasisDispatchFallbackStatus");
  if(fallbackStatus&&inventoryFallbackApplied){
    const fallbackMessage="原推薦方案 "+describeOasisDispatchPlan(inventoryOriginalRecommendation)+" 兵力不足，已自動切換為 "+describeOasisDispatchPlan(recommended)+"。";
    fallbackStatus.dataset.fallbackActive="true";
    fallbackStatus.dataset.fallbackMessage=fallbackMessage;
    fallbackStatus.hidden=false;
    fallbackStatus.textContent="⚠️ "+fallbackMessage;
  }
  if(typeof window.refreshOasisDispatchAvailability==="function")window.refreshOasisDispatchAvailability();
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

  $("#oasisParseStatus").innerHTML='<span style="color:var(--tt-theme-danger);font-weight:800">⚠️ 沒有辨識到座標或野怪數量。</span>';
  return false;
}

// Automatic dispatch is permitted only when this paste contains both a coordinate
// and at least one successfully parsed beast count; never reuse stale form values.
function oasisPasteHasCompleteDispatchData(raw){
  const normalized=String(raw||"").replace(/[\u202d\u202c\u200e\u200f]/g,"").replace(/[−－]/g,"-");
  const hasCoordinate=/[（(]\s*([+-]?\d+)\s*[|｜]\s*([+-]?\d+)\s*[）)]/.test(normalized);
  return hasCoordinate&&!!parseOasisCoord()&&oasisReadBeastData().length>0;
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
    if(parsed) setTimeout(runOasisCalculation,180);

    // 清掉 query，避免重新整理時重複匯入。
    history.replaceState(null,'',location.pathname+location.hash);

    // 讓使用者直接看到剛匯入的貼上框。
    const box = document.getElementById('oasisPasteWrap');
    if(box) setTimeout(()=>box.scrollIntoView({behavior:'smooth',block:'center'}),80);
  }catch(e){
    console.warn('[Travian Oasis] oasisImport failed', e);
  }
})();

// V688：貼上先進入序列化解析／計算流程，不預開空白頁或直接跳轉 Travian。
(function bindOasisAutoParse(){
  const input=document.getElementById("oasisPaste");
  if(!input)return;
  let parseTimer=null;
  let pastePending=false;
  const pendingRawPastes=[];
  let processing=false;

  const processNextPaste=()=>{
    if(processing||!pendingRawPastes.length)return;
    processing=true;
    const raw=pendingRawPastes.shift();
    input.value=raw;
    const parsed=parsePastedOasisInfo();
    if(!parsed||!oasisPasteHasCompleteDispatchData(raw)){
      const status=document.getElementById("oasisParseStatus");
      if(status)status.textContent="⚠️ 座標或野怪資料不完整，未加入待發兵清單。";
      processing=false;
      processNextPaste();
      return;
    }
    const status=document.getElementById("oasisParseStatus");
    if(status)status.textContent="✅ 已解析，正在計算並暫存這筆綠洲…";
    runOasisCalculation({queueDispatch:true,onComplete:()=>{
      processing=false;
      setTimeout(processNextPaste,0);
    }});
  };

  const enqueuePaste=(raw)=>{
    if(!String(raw||"").trim())return;
    pendingRawPastes.push(String(raw));
    processNextPaste();
  };

  const scheduleParse=(delay=120)=>{
    clearTimeout(parseTimer);
    parseTimer=setTimeout(()=>{
      const raw=input.value||"";
      if(!pastePending||!raw.trim()){pastePending=false;return;}
      pastePending=false;
      enqueuePaste(raw);
    },delay);
  };

  input.addEventListener("input",(event)=>{
    if(event.inputType==="insertFromPaste")pastePending=true;
    if(pastePending)scheduleParse(100);
  });
  input.addEventListener("paste",()=>{
    pastePending=true;
    scheduleParse(120);
  });
  window.__ttEnqueueOasisPaste=enqueuePaste;
})();

// V283：由使用者主動點擊後讀取剪貼簿，填入綠洲欄並沿用原本解析流程。
document.getElementById("oasisClipboardPaste").addEventListener("click",async()=>{
  const status=document.getElementById("oasisParseStatus");
  const btn=document.getElementById("oasisClipboardPaste");
  if(!navigator.clipboard||typeof navigator.clipboard.readText!=="function"){
    status.textContent="⚠️ 目前瀏覽器不支援一鍵讀取剪貼簿；請改用輸入框原生貼上。";
    return;
  }
  const oldLabel=btn.textContent;
  btn.disabled=true;
  btn.textContent="⏳ 正在讀取剪貼簿…";
  try{
    const text=await navigator.clipboard.readText();
    if(!text||!text.trim()){
      status.textContent="⚠️ 剪貼簿目前是空的。請先在 Travian 複製綠洲資料，再試一次。";
      return;
    }
    document.getElementById("oasisPaste").value=text;
    if(typeof window.__ttEnqueueOasisPaste==="function"){
      window.__ttEnqueueOasisPaste(text);
    }else{
      status.textContent="⚠️ 綠洲解析器尚未就緒，請重新整理 Toolkit。";
    }
  }catch(err){
    const msg=String(err&&err.name||"");
    if(msg==="NotAllowedError"||msg==="SecurityError"){
      status.textContent="⚠️ 瀏覽器未允許讀取剪貼簿。請確認使用 HTTPS 並允許剪貼簿存取；也可改用輸入框原生貼上。";
    }else{
      status.textContent="⚠️ 讀取剪貼簿失敗，請改用輸入框原生貼上。";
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

let oasisCalculationInProgress = false;
function runOasisCalculation(options={}){
  const queueDispatch=options.queueDispatch===true;
  const onComplete=typeof options.onComplete==="function"?options.onComplete:null;
  if(oasisCalculationInProgress){
    if(onComplete)setTimeout(()=>runOasisCalculation(options),50);
    return;
  }
  const result=$("#oasisTopResult");
  if(!result)return;

  oasisCalculationInProgress=true;
  result.innerHTML='<div class="oasis-result-card"><div class="oasis-badge">⏳ 正在自動比較兵種與最低派兵量…</div></div>';
  setTimeout(()=>{
    try{
      calcOasis();
      if(queueDispatch){
        const queued=typeof window.queueCurrentOasisCalculation==="function"
          ?window.queueCurrentOasisCalculation():false;
        if(!queued){
          const status=document.getElementById("oasisParseStatus");
          if(status&&!status.textContent.includes("待發兵清單")){
            status.textContent="⚠️ 本次沒有符合完整安全條件的方案，未加入待發兵清單。";
          }
        }
      }
      setTimeout(()=>{
        const panel=document.getElementById("oasisPendingDispatchPanel");
        if(queueDispatch&&panel&&!panel.hidden){
          panel.scrollIntoView({behavior:"smooth",block:"nearest"});
        }else{
          result.scrollIntoView({behavior:"smooth",block:"start",inline:"nearest"});
        }
      },120);
    }catch(err){
      console.error(err);
      result.innerHTML='<div class="oasis-result-card"><div class="oasis-badge oasis-warn">⚠️ 計算發生錯誤：'+escHtml(String(err.message||err))+'</div></div>';
    }finally{
      oasisCalculationInProgress=false;
      if(onComplete)onComplete();
    }
  },30);
}

$("#tribe").addEventListener("change",()=>{
  render();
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
