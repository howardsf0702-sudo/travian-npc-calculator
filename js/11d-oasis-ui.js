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
  const previousResult=$("#oasisTopResult");
  if(previousResult){
    delete previousResult.dataset.ttAutoDispatchResult;
    delete previousResult.dataset.ttAutoDispatchMessage;
  }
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
    <button type="button" class="oasis-send-link oasis-rec-send" data-plan="${recommendedIndex}">🚀 使用推薦方案，直接前往派兵</button>
    <div id="oasisDispatchFallbackStatus" class="small oasis-warn" role="status" aria-live="polite" hidden></div>
  </section>`:`<div class="small oasis-warn" role="status" aria-live="polite" style="margin-bottom:8px;padding:12px 14px;border:1px solid var(--tt-theme-border-strong);border-radius:10px;background:var(--tt-theme-surface);font-weight:700">⚠️ 本次沒有符合完整安全條件的方案，無法安全派兵。<br><span style="font-weight:500">請確認野怪數量或重新計算；系統不會產生不安全派兵連結。</span></div>`;
  const row=(label,p,idx)=>p?`<div class="oasis-plan oasis-plan-option-${idx+1} ${idx===0?'oasis-plan-primary':''} ${p.unsafe?'oasis-plan-unsafe':''} "><div class="oasis-plan-head"><div class="oasis-plan-title-wrap">${oasisPlanArt(p)}<span class="oasis-plan-title-text">${p.mixed?`${label}：${fmt(p.clubswingers)} 棍棒＋${fmt(p.teutonicKnights)} TK`:`${label}：${p.u.n} ${fmt(p.n)} 隻`}</span></div><span class="oasis-plan-badges"><span class="oasis-badge ${p.unsafe?'oasis-warn':'oasis-good'}">${p.unsafe?'⚠️ 未達安全標準':'安全'}</span></span></div>${p.mixed?`<button type="button" class="oasis-send-link" data-plan="${idx}">🚀 直接前往派兵</button>`:(p.unsafe?'':`<button type="button" class="oasis-send-link" data-plan="${idx}">🚀 直接前往派兵</button>`)}<div class="oasis-plan-stats">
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

function isOasisScreenTextPayload(raw){
  return /(?:未被佔領(?:的)?綠[洲州]|掠奪荒廢之綠[洲州])/.test(String(raw||""));
}

function hasOasisRosterEndMarker(raw){
  // iPhone OCR may confuse 掠 with 拣 and place 距離 on the next line.
  return /[掠拣捡]奪\s*模擬\s*距[離离]/.test(String(raw||""));
}

function parseOasisCoordinateMatch(raw){
  const text=String(raw||"")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,"")
    .replace(/[−－]/g,"-");
  const direct=text.match(/[（(]\s*([+-]?\d{1,3})\s*[|｜¦丨Il!]\s*([+-]?\d{1,3})\s*[）)]/);
  if(direct)return direct;

  // OCR sometimes reads the vertical coordinate separator as the digit "1".
  // Only infer it inside a parenthesized oasis coordinate and only when there is
  // exactly one valid 1–3 digit split, so a real coordinate digit is never guessed.
  if(!isOasisScreenTextPayload(text))return null;
  const wrapped=text.match(/(?:未被佔領(?:的)?綠[洲州]|掠奪荒廢之綠[洲州])[\s\S]{0,50}?[（(]\s*([+-]?)(\d{4,7})\s*[）)]/);
  if(!wrapped)return null;

  const sign=wrapped[1]==="-"?-1:1;
  const digits=wrapped[2];
  const candidates=[];
  for(let split=1;split<digits.length-1;split++){
    if(digits[split]!=="1")continue;
    const left=digits.slice(0,split);
    const right=digits.slice(split+1);
    if(left.length<1||left.length>3||right.length<1||right.length>3)continue;
    const x=sign*Number(left);
    const y=Number(right);
    if(Math.abs(x)>200||Math.abs(y)>200)continue;
    candidates.push({x,y,left,right});
  }
  if(candidates.length!==1)return null;
  const candidate=candidates[0];
  return [wrapped[0],String(candidate.x),String(candidate.y)];
}

function parseOasisScreenOcrRosterCounts(text,beastAliases){
  // iPhone「取得螢幕上的文字」會把 Travian 野怪列攤平成「數量＋名稱」：
  // 軍隊：8 野豬 10 野狼 6 灰熊。此格式需獨立辨識，不能套用舊格式的名稱後數字優先規則。
  const isOasisScreenText=isOasisScreenTextPayload(text);
  const armyLabel=text.match(/軍隊\s*[:：]\s*/);
  if(!isOasisScreenText||!armyLabel)return null;

  const rosterStart=armyLabel.index+armyLabel[0].length;
  let rosterText=text.slice(rosterStart);
  const sectionEnd=rosterText.search(/[掠拣捡]奪\s*模擬\s*距[離离]|資源田|貨源田|報告|附近的情勢|中心地圖|小地圖|頁面選單/);
  if(sectionEnd>=0)rosterText=rosterText.slice(0,sectionEnd);

  const aliases=Object.entries(beastAliases).flatMap(([key,names])=>{
    const formalName=BEASTS.find(beast=>beast.k===key)?.n;
    return [...new Set([...(names||[]),formalName].filter(Boolean))].map(name=>({key,name}));
  }).sort((a,b)=>b.name.length-a.name.length);
  // Beast names in this alias table are Chinese text and need no extra escaping.
  const namePattern=aliases.map(({name})=>name).join("|");
  if(!namePattern)return null;

  const countBeforeName=new RegExp("(\\d+)\\s*(?:隻|只)?\\s*("+namePattern+")","g");
  const counts={};
  let match;
  while((match=countBeforeName.exec(rosterText))){
    const count=Number(match[1]);
    const beast=aliases.find(alias=>alias.name===match[2]);
    if(beast&&Number.isSafeInteger(count)&&count>=0)counts[beast.key]=count;
  }
  return Object.keys(counts).length?counts:null;
}

function isCompleteOasisScreenClipboardPayload(raw){
  const normalized=String(raw||"")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,"")
    .replace(/[−－]/g,"-");
  const hasOasisHeader=isOasisScreenTextPayload(normalized);
  const hasCoordinate=!!parseOasisCoordinateMatch(normalized);
  const hasRosterEnd=hasOasisRosterEndMarker(normalized);
  if(!hasOasisHeader||!hasCoordinate||!hasRosterEnd)return false;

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
  const counts=parseOasisScreenOcrRosterCounts(normalized,beastAliases);
  return !!(counts&&Object.keys(counts).length);
}
function renderOasisClipboardRecoveryStatus(raw,coordMatch){
  const status=$("#oasisParseStatus");
  const input=$("#oasisPaste");
  if(!status||!input)return;

  status.innerHTML="";
  const heading=document.createElement("div");
  heading.className="small oasis-warn";
  heading.textContent="⚠️ 已辨識座標 "+coordMatch[1]+"|"+coordMatch[2]+"，但野怪資料未完整（目前貼上文字可能被截斷）。";
  const diagnostic=document.createElement("div");
  diagnostic.className="small";
  const compact=String(raw||"").replace(/\s+/g," ").trim();
  const tail=compact.slice(-36);
  diagnostic.textContent="目前收到 "+String(raw||"").length+" 字；最後內容：「"+tail+"」。";
  status.append(heading,diagnostic);

  if(!navigator.clipboard||typeof navigator.clipboard.readText!=="function"){
    const unavailable=document.createElement("div");
    unavailable.className="small";
    unavailable.textContent="目前瀏覽器不支援直接重讀剪貼簿。";
    status.appendChild(unavailable);
    return;
  }

  const retry=document.createElement("button");
  retry.type="button";
  retry.id="oasisRetryClipboardBtn";
  retry.className="oasis-mini-btn";
  retry.textContent="📋 重新讀取完整剪貼簿";
  retry.addEventListener("click",async()=>{
    retry.disabled=true;
    retry.textContent="正在讀取剪貼簿…";
    try{
      const clipboardText=String(await navigator.clipboard.readText()||"");
      if(!isCompleteOasisScreenClipboardPayload(clipboardText)){
        const flattened=clipboardText.replace(/\s+/g," ").trim();
        diagnostic.textContent=clipboardText
          ? "剪貼簿重讀仍只有 "+clipboardText.length+" 字；最後內容：「"+flattened.slice(-36)+"」。來源文字仍不完整。"
          : "剪貼簿沒有可讀取的文字。請重新執行 iPhone 螢幕文字擷取。";
        retry.disabled=false;
        retry.textContent="再讀一次剪貼簿";
        return;
      }

      input.value=clipboardText;
      input.setSelectionRange(input.value.length,input.value.length);
      // Recovery is a user-requested re-read, not approval to auto-open a Travian dispatch tab.
      if(typeof window.__ttCancelOasisPendingDispatch==="function"){
        window.__ttCancelOasisPendingDispatch();
      }
      const parsed=parsePastedOasisInfo();
      if(parsed&&oasisReadBeastData().length){
        runOasisCalculation({scrollToInventory:true});
      }else{
        renderOasisClipboardRecoveryStatus(clipboardText,clipboardText.match(/[（(]\s*([+-]?\d+)\s*[|｜]\s*([+-]?\d+)\s*[）)]/));
      }
    }catch(error){
      diagnostic.textContent="Safari 未能讀取系統剪貼簿。請確認允許貼上後，再試一次。";
      retry.disabled=false;
      retry.textContent="再讀一次剪貼簿";
    }
  });
  status.appendChild(retry);
}



const OASIS_COORDINATE_ROSTER_STORAGE_KEY="travianToolkitOasisCoordinateRosterV1";
const OASIS_DISPATCH_LOG_STORAGE_KEY="travianOasisDispatchLogV1";
const OASIS_DUPLICATE_BLOCK_MS=3.5*60*60*1000;
const OASIS_SCAN_REPEAT_WINDOW_MS=60*60*1000;
const OASIS_NO_BEASTS_COOLDOWN_MS=90*60*1000;
const OASIS_FEW_BEASTS_COOLDOWN_MS=60*60*1000;

function normalizeOasisRosterItem(item){
  const x=Number(item.x),y=Number(item.y);
  return {
    x,y,coord:String(item.coord||x+"|"+y),
    categoryKey:String(item.categoryKey||"unknown"),
    categoryLabel:String(item.categoryLabel||"未辨識種類"),
    addedAt:String(item.addedAt||""),
    source:String(item.source||"F7"),
    lastScanAt:String(item.lastScanAt||""),
    lastScanResult:String(item.lastScanResult||""),
    lastBeasts:Array.isArray(item.lastBeasts)?item.lastBeasts.map(beast=>({k:String(beast.k||""),count:Math.max(0,Number(beast.count)||0)})).filter(beast=>beast.k&&beast.count>0):[],
    lastNoBeastsAt:String(item.lastNoBeastsAt||""),
    lastFewBeastsAt:String(item.lastFewBeastsAt||""),
    lastDispatchAt:String(item.lastDispatchAt||"")
  };
}

function loadOasisCoordinateRoster(){
  try{
    const stored=JSON.parse(localStorage.getItem(OASIS_COORDINATE_ROSTER_STORAGE_KEY)||"[]");
    if(!Array.isArray(stored))return [];
    return stored.filter(item=>item&&Number.isFinite(Number(item.x))&&Number.isFinite(Number(item.y)))
      .map(normalizeOasisRosterItem);
  }catch(error){
    console.warn("[Travian Oasis] Unable to load coordinate roster",error);
    return [];
  }
}

function saveOasisCoordinateRoster(items){
  try{
    localStorage.setItem(OASIS_COORDINATE_ROSTER_STORAGE_KEY,JSON.stringify(items));
    return true;
  }catch(error){
    console.error("[Travian Oasis] Unable to save coordinate roster",error);
    return false;
  }
}

function parseOasisHeadingCoordinate(raw){
  const text=String(raw||"")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,"")
    .replace(/[−－]/g,"-");
  const heading=/((?:已被佔領(?:的)?綠[洲州]|未被佔領(?:的)?綠[洲州]|掠奪荒廢之綠[洲州]))/;
  const match=heading.exec(text);
  if(!match)return null;

  const afterHeading=text.slice(match.index+match[0].length);
  const firstBreak=afterHeading.indexOf("\n");
  const secondBreak=firstBreak>=0?afterHeading.indexOf("\n",firstBreak+1):-1;
  const nearby=afterHeading.slice(0,secondBreak>=0?secondBreak:Math.min(afterHeading.length,80));
  const coordinateMatch=parseOasisCoordinateMatch(match[0]+nearby);
  if(!coordinateMatch)return null;

  const x=Number(coordinateMatch[1]);
  const y=Number(coordinateMatch[2]);
  if(!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(x)>200||Math.abs(y)>200)return null;
  return {x,y,coord:String(x)+"|"+String(y)};
}

function parseOasisResourceCategory(raw){
  const text=String(raw||"")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,"")
    .replace(/[％]/g,"%")
    .toLowerCase();
  const bonusMarker=text.match(/(?:加成|bonus)\s*[:：]?\s*([\s\S]{0,120})/i);
  const scope=bonusMarker?bonusMarker[1]:(text.length<=80?text:text.slice(0,80));
  const aliases={
    wood:"(?:木材|木料|木頭|木头|wood|lumber)",
    clay:"(?:磚塊|砖块|泥磚|泥砖|泥土|黏土|粘土|clay)",
    iron:"(?:鋼鐵|钢铁|鐵礦|铁矿|iron)",
    crop:"(?:糧食|粮食|穀物|谷物|作物|crop)"
  };
  const found={wood:[],clay:[],iron:[],crop:[]};
  const resourcePattern="("+Object.values(aliases).join("|")+")";
  const bonusPattern=new RegExp("(\\d{1,2})\\s*%\\s*"+resourcePattern+"|"+resourcePattern+"\\s*(\\d{1,2})\\s*%","gi");
  const resolveResource=token=>{
    for(const [key,pattern] of Object.entries(aliases))if(new RegExp("^"+pattern+"$","i").test(token))return key;
    return "";
  };
  for(const match of scope.matchAll(bonusPattern)){
    const pct=Number(match[1]||match[4]);
    const resource=resolveResource(match[2]||match[3]||"");
    if(resource&&[25,50].includes(pct)&&!found[resource].includes(pct))found[resource].push(pct);
  }
  const primary=["wood","clay","iron"].filter(key=>found[key].length);
  const crop=found.crop.includes(50)?50:found.crop.includes(25)?25:0;
  if(primary.length===0){
    if(crop===50)return {key:"crop50",label:"糧食 50%"};
    if(crop===25)return {key:"crop25",label:"糧食 25%"};
    return {key:"unknown",label:"未辨識種類"};
  }
  if(primary.length!==1)return {key:"unknown",label:"未辨識種類"};
  const resource=primary[0];
  const pct=found[resource].includes(50)?50:found[resource].includes(25)?25:0;
  if(!pct)return {key:"unknown",label:"未辨識種類"};
  const names={wood:"木材",clay:"泥土",iron:"鐵礦"};
  if(pct===50)return {key:resource+"50",label:names[resource]+" 50%"};
  if(crop===25)return {key:resource+"25_crop25",label:(resource==="wood"?"木糧":resource==="clay"?"泥糧":"鐵糧")+" 25%＋糧食 25%"};
  if(crop===50)return {key:"unknown",label:"未辨識種類"};
  return {key:resource+"25",label:names[resource]+" 25%"};
}

function getOasisDispatchLog(){
  const now=Date.now();
  try{
    const saved=JSON.parse(localStorage.getItem(OASIS_DISPATCH_LOG_STORAGE_KEY)||"[]");
    return Array.isArray(saved)?saved.filter(record=>record&&Number.isFinite(Number(record.ts))&&now>=Number(record.ts)&&now-Number(record.ts)<OASIS_DUPLICATE_BLOCK_MS):[];
  }catch(error){return [];}
}

function findOasisDispatchGuard(coord){
  const key=String(coord||"");
  const record=getOasisDispatchLog().filter(item=>item.coord===key).sort((a,b)=>Number(b.ts)-Number(a.ts))[0];
  if(!record)return {blocked:false,remainingMs:0,ts:0};
  const elapsed=Date.now()-Number(record.ts);
  const remainingMs=Math.max(0,OASIS_DUPLICATE_BLOCK_MS-elapsed);
  return {blocked:remainingMs>0,remainingMs,ts:Number(record.ts)};
}

function findOasisNoBeastsGuard(item){
  const ts=Date.parse(item?.lastNoBeastsAt||"");
  const now=Date.now();
  if(!Number.isFinite(ts))return {blocked:false,remainingMs:0,ts:0};
  // A local clock moving backwards must not silently cancel an active cooldown.
  const elapsedMs=Math.max(0,now-ts);
  const remainingMs=Math.max(0,OASIS_NO_BEASTS_COOLDOWN_MS-elapsedMs);
  return {blocked:remainingMs>0,remainingMs,ts};
}

function findOasisFewBeastsGuard(item){
  const ts=Date.parse(item?.lastFewBeastsAt||"");
  const now=Date.now();
  if(!Number.isFinite(ts))return {blocked:false,remainingMs:0,ts:0};
  // A local clock moving backwards must not silently cancel an active cooldown.
  const elapsedMs=Math.max(0,now-ts);
  const remainingMs=Math.max(0,OASIS_FEW_BEASTS_COOLDOWN_MS-elapsedMs);
  return {blocked:remainingMs>0,remainingMs,ts};
}

function upsertOasisCoordinate(parsed,metadata={}){
  const items=loadOasisCoordinateRoster();
  let item=items.find(row=>row.x===parsed.x&&row.y===parsed.y);
  const isNew=!item;
  const category=parseOasisResourceCategory(metadata.pageText||"");
  const now=new Date().toISOString();
  if(!item){
    item={x:parsed.x,y:parsed.y,coord:parsed.coord,categoryKey:category.key,categoryLabel:category.label,addedAt:now,source:"F7",lastScanAt:"",lastScanResult:"",lastBeasts:[],lastNoBeastsAt:"",lastFewBeastsAt:"",lastDispatchAt:""};
    // Preserve the current patrol order: newly discovered coordinates join the end of the roster.
    items.push(item);
  }else if(category.key!=="unknown"){
    item.categoryKey=category.key;
    item.categoryLabel=category.label;
  }
  if(metadata.scanResult){
    item.lastScanAt=now;
    item.lastScanResult=String(metadata.scanResult);
    item.lastNoBeastsAt=String(metadata.scanResult)==="no_beasts"?now:"";
    item.lastFewBeastsAt=String(metadata.scanResult)==="few_beasts"?now:"";
  }
  if(Array.isArray(metadata.beasts))item.lastBeasts=metadata.beasts.map(beast=>({k:String(beast.k||""),count:Math.max(0,Number(beast.count)||0)})).filter(beast=>beast.k&&beast.count>0);
  if(!saveOasisCoordinateRoster(items))return {status:"error",coord:parsed.coord};
  renderOasisCoordinateRoster();
  return {status:isNew?"added":"updated",x:parsed.x,y:parsed.y,coord:parsed.coord,categoryKey:item.categoryKey,categoryLabel:item.categoryLabel};
}

function captureOasisCoordinateFromPageText(raw,metadata={}){
  const parsed=parseOasisHeadingCoordinate(raw);
  if(!parsed)return {status:"invalid"};
  return upsertOasisCoordinate(parsed,{...metadata,pageText:raw});
}

function markOasisScanResult(coord,result,beasts=[]){
  const key=typeof coord==="string"?coord:String(coord?.coord||Number(coord?.x)+"|"+Number(coord?.y));
  const items=loadOasisCoordinateRoster();
  const item=items.find(row=>row.coord===key);
  if(!item)return {status:"not_found",coord:key};
  item.lastScanAt=new Date().toISOString();
  item.lastScanResult=String(result||"");
  item.lastNoBeastsAt=item.lastScanResult==="no_beasts"?item.lastScanAt:"";
  item.lastFewBeastsAt=item.lastScanResult==="few_beasts"?item.lastScanAt:"";
  if(Array.isArray(beasts))item.lastBeasts=beasts.map(beast=>({k:String(beast.k||""),count:Math.max(0,Number(beast.count)||0)})).filter(beast=>beast.k&&beast.count>0);
  if(!saveOasisCoordinateRoster(items))return {status:"error",coord:key};
  renderOasisCoordinateRoster();
  return {status:"updated",coord:key};
}

function markOasisDispatchOpened(coord,ts=Date.now()){
  const key=typeof coord==="string"?coord:String(coord?.coord||Number(coord?.x)+"|"+Number(coord?.y));
  const items=loadOasisCoordinateRoster();
  const item=items.find(row=>row.coord===key);
  if(!item)return {status:"not_found",coord:key};
  item.lastDispatchAt=new Date(Number(ts)).toISOString();
  if(!saveOasisCoordinateRoster(items))return {status:"error",coord:key};
  renderOasisCoordinateRoster();
  return {status:"updated",coord:key};
}

function resetOasisScanHistory(){
  const items=loadOasisCoordinateRoster();
  // Keep both independent cooldown protections (90m no-beasts, 60m few-beasts) when scan display history is reset.
  items.forEach(item=>{item.lastScanAt="";item.lastScanResult="";item.lastBeasts=[];});
  if(!saveOasisCoordinateRoster(items))return {ok:false,removed:0};
  renderOasisCoordinateRoster();
  return {ok:true,reset:items.length};
}

function exportOasisRosterForAhk(){
  return loadOasisCoordinateRoster().map(item=>{
    const guard=findOasisDispatchGuard(item.coord);
    const scanAt=Date.parse(item.lastScanAt||"");
    const scanFresh=Number.isFinite(scanAt)&&Date.now()>=scanAt&&Date.now()-scanAt<OASIS_SCAN_REPEAT_WINDOW_MS;
    const noBeastsGuard=findOasisNoBeastsGuard(item);
    const fewBeastsGuard=findOasisFewBeastsGuard(item);
    const fields=[
      item.coord,item.categoryKey,item.categoryLabel,item.lastScanAt,item.lastScanResult,
      item.lastDispatchAt,guard.blocked?"1":"0",String(guard.remainingMs),scanFresh?"1":"0",
      noBeastsGuard.blocked?"1":"0",String(noBeastsGuard.remainingMs),
      fewBeastsGuard.blocked?"1":"0",String(fewBeastsGuard.remainingMs)
    ];
    return fields.map(value=>String(value??"").replace(/[\t\r\n]/g," ")).join("\t");
  }).join("\n")||"__TT_OASIS_ROSTER_EMPTY__";
}

function removeOasisCoordinateFromRoster(coord){
  const next=loadOasisCoordinateRoster().filter(item=>item.coord!==coord);
  if(saveOasisCoordinateRoster(next))renderOasisCoordinateRoster();
}

function renderOasisCoordinateRoster(){
  const panel=document.getElementById("oasisCoordinateRosterPanel");
  const list=document.getElementById("oasisCoordinateRosterList");
  const count=document.getElementById("oasisCoordinateRosterCount");
  const filter=document.getElementById("oasisCoordinateRosterFilter");
  if(!panel||!list||!count||!filter)return;

  const items=loadOasisCoordinateRoster();
  const previousFilter=filter.value||"__all__";
  const categories=[...new Set(items.map(item=>item.categoryLabel).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"zh-Hant"));
  filter.replaceChildren();
  const allOption=document.createElement("option");
  allOption.value="__all__";
  allOption.textContent="全部種類";
  filter.appendChild(allOption);
  categories.forEach(category=>{
    const option=document.createElement("option");
    option.value=category;
    option.textContent=category;
    filter.appendChild(option);
  });
  filter.value=categories.includes(previousFilter)?previousFilter:"__all__";
  count.textContent=String(items.length);
  list.replaceChildren();

  const visible=filter.value==="__all__"?items:items.filter(item=>item.categoryLabel===filter.value);
  if(!visible.length){
    const empty=document.createElement("div");
    empty.className="small oasis-coordinate-roster-empty";
    empty.textContent=items.length?"這個種類目前沒有座標。":"尚未記錄綠洲座標。使用 F7 辨識綠洲後，Toolkit 會自動新增並分類。";
    list.appendChild(empty);
    return;
  }

  visible.forEach(item=>{
    const row=document.createElement("div");
    row.className="oasis-coordinate-roster-row";
    row.style.cssText="display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--tt-theme-page-line);border-radius:10px;background:var(--tt-theme-page-panel-soft);";
    const info=document.createElement("div");
    info.style.cssText="display:flex;align-items:center;gap:10px;min-width:0;flex-wrap:wrap;";
    const coord=document.createElement("strong");
    coord.textContent="("+item.coord+")";
    coord.style.cssText="font-variant-numeric:tabular-nums;letter-spacing:.02em;";
    const category=document.createElement("span");
    category.textContent=item.categoryLabel;
    category.style.cssText="font-size:12px;color:var(--tt-theme-muted);";
    const scan=document.createElement("span");
    const scanLabels={no_beasts:"最近巡航：無野怪",has_beasts:"最近巡航：有野怪",no_safe_plan:"最近巡航：無安全方案",dispatch_opened:"最近巡航：已開啟派兵頁"};
    scan.textContent=item.lastScanResult?(scanLabels[item.lastScanResult]||"最近巡航："+item.lastScanResult):"尚未巡航";
    scan.style.cssText="font-size:11px;color:var(--tt-theme-muted);";
    const beasts=document.createElement("span");
    const beastSummary=(item.lastBeasts||[]).map(record=>{
      const beast=BEASTS.find(entry=>entry.k===record.k);
      return (beast?beast.n:record.k)+" ×"+Number(record.count||0).toLocaleString("zh-TW");
    }).join("、");
    beasts.textContent=beastSummary?"野怪："+beastSummary:"";
    beasts.style.cssText="font-size:11px;color:var(--tt-theme-muted);";
    const scanDate=document.createElement("span");
    scanDate.textContent=item.lastScanAt?new Date(item.lastScanAt).toLocaleString("zh-TW",{hour12:false}):"";
    scanDate.style.cssText="font-size:11px;color:var(--tt-theme-muted);";
    const guard=findOasisDispatchGuard(item.coord);
    const dispatch=document.createElement("span");
    dispatch.textContent=guard.blocked?"防重複保護中（"+Math.ceil(guard.remainingMs/60000)+" 分）":(item.lastDispatchAt?"上次開啟派兵："+new Date(item.lastDispatchAt).toLocaleString("zh-TW",{hour12:false}):"尚無派兵頁紀錄");
    dispatch.style.cssText="font-size:11px;color:"+(guard.blocked?"var(--tt-theme-warning)":"var(--tt-theme-muted)")+";";
    const noBeastsGuard=findOasisNoBeastsGuard(item);
    const noBeasts=document.createElement("span");
    noBeasts.textContent=noBeastsGuard.blocked
      ?"無野怪冷卻中（"+Math.ceil(noBeastsGuard.remainingMs/60000)+" 分）":"";
    noBeasts.style.cssText="font-size:11px;color:var(--tt-theme-warning);";
    const fewBeastsGuard=findOasisFewBeastsGuard(item);
    const fewBeasts=document.createElement("span");
    fewBeasts.textContent=fewBeastsGuard.blocked
      ?"少於5隻冷卻中（"+Math.ceil(fewBeastsGuard.remainingMs/60000)+" 分）":"";
    fewBeasts.style.cssText="font-size:11px;color:var(--tt-theme-warning);";
    info.append(coord,category,scan,beasts,scanDate,dispatch,noBeasts,fewBeasts);
    const remove=document.createElement("button");
    remove.type="button";
    remove.className="oasis-mini-btn danger";
    remove.textContent="刪除";
    remove.setAttribute("aria-label","刪除綠洲座標 "+item.coord);
    remove.addEventListener("click",()=>removeOasisCoordinateFromRoster(item.coord));
    row.append(info,remove);
    list.appendChild(row);
  });
}

window.TTOasisCoordinateRoster=Object.freeze({
  captureFromPageText:captureOasisCoordinateFromPageText,
  classifyResourceBonus:parseOasisResourceCategory,
  markScanResult:markOasisScanResult,
  markDispatch:markOasisDispatchOpened,
  resetScanHistory:resetOasisScanHistory,
  exportForAhk:exportOasisRosterForAhk,
  getAll:loadOasisCoordinateRoster,
  remove:removeOasisCoordinateFromRoster
});


function parsePastedOasisInfo(){
  const raw=$("#oasisPaste")?.value||"";
  if(!raw.trim()){
    $("#oasisParseStatus").textContent="請先貼上 Travian 綠洲資訊。";
    return false;
  }

  // 支援 Travian 複製內容、Markdown、方向控制字元與 Unicode 負號。
  const text=raw.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,"").replace(/[−－]/g,"-");
  const coordMatch=parseOasisCoordinateMatch(text);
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

  const screenOcrCounts=parseOasisScreenOcrRosterCounts(text,beastAliases);
  if(screenOcrCounts){
    // iPhone 螢幕文字 OCR：只讀取「軍隊：」後面、下一個頁面區段前的數量＋野怪名稱。
    // 採用專屬分支，保留既有 Travian／GetterTools 貼上格式原有的解析優先順序。
    BEASTS.forEach(b=>{
      const found=Object.prototype.hasOwnProperty.call(screenOcrCounts,b.k)?screenOcrCounts[b.k]:null;
      const el=$("#beast-"+b.k);
      if(el){
        el.value=found!==null?String(found):"";
        if(found!==null)beastFound++;
      }
    });
  }else{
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
  }

  if(coordMatch || beastFound){
    const parts=[];
    parts.push(coordMatch ? `座標 ${coordMatch[1]}|${coordMatch[2]}` : "未找到座標");
    parts.push(beastFound ? `野怪 ${beastFound} 種` : "未找到野怪");
    const isOasisScreenText=isOasisScreenTextPayload(text);
    const hasOasisRosterEnd=hasOasisRosterEndMarker(text);
    if(coordMatch&&isOasisScreenText&&(beastFound===0||!hasOasisRosterEnd)){
      renderOasisClipboardRecoveryStatus(text,coordMatch);
    }else{
      $("#oasisParseStatus").innerHTML=`<span class="ocr-ok">✅ 已自動帶入：${parts.join("　")}</span>`;
    }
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
  const hasCoordinate=!!parseOasisCoordinateMatch(normalized);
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
    if(parsed) setTimeout(()=>runOasisCalculation({scrollToInventory:true}),180);

    // 清掉 query，避免重新整理時重複匯入。
    history.replaceState(null,'',location.pathname+location.hash);

    // 讓使用者直接看到本輪兵力額度，貼上框會留在面板下方。
    const inventory = document.getElementById('oasisTroopInventory');
    if(inventory) setTimeout(()=>inventory.scrollIntoView({behavior:'smooth',block:'start',inline:'nearest'}),80);
  }catch(e){
    console.warn('[Travian Oasis] oasisImport failed', e);
  }
})();

// V683：貼上完整綠洲資訊後，先保留使用者手勢建立的分頁，計算完成再導向 Travian。
(function bindOasisAutoParse(){
  const input=document.getElementById("oasisPaste");
  if(!input) return;
  let parseTimer=null;
  let pasteSettleTimer=null;
  let lastParsedText="";
  let pastePending=false;
  let autoCalcQueued=false;
  let pendingDispatchTab=null;

  const prepareDispatchTab=()=>{
    if(pendingDispatchTab&&!pendingDispatchTab.closed)return pendingDispatchTab;
    pendingDispatchTab=typeof window.prepareOasisAutoDispatchTab==="function"
      ? window.prepareOasisAutoDispatchTab()
      : null;
    return pendingDispatchTab;
  };
  const discardDispatchTab=()=>{
    if(pendingDispatchTab&&typeof window.closeOasisAutoDispatchTab==="function"){
      window.closeOasisAutoDispatchTab(pendingDispatchTab);
    }
    pendingDispatchTab=null;
  };
  window.__ttCancelOasisPendingDispatch=()=>{
    clearTimeout(parseTimer);
    clearTimeout(pasteSettleTimer);
    pastePending=false;
    lastParsedText=input.value||"";
    discardDispatchTab();
  };
  const runAutoCalculation=(autoDispatchTab=null,autoDispatchRequested=false)=>{
    if(autoCalcQueued){
      if(autoDispatchTab&&typeof window.closeOasisAutoDispatchTab==="function")window.closeOasisAutoDispatchTab(autoDispatchTab);
      return;
    }
    autoCalcQueued=true;
    setTimeout(()=>{
      autoCalcQueued=false;
      runOasisCalculation({autoDispatchTab,autoDispatchRequested,scrollToInventory:true});
    },40);
  };
  const scheduleParse=(delay=260)=>{
    clearTimeout(parseTimer);
    parseTimer=setTimeout(()=>{
      const raw=input.value||"";
      if(!raw.trim()){
        if(pastePending)discardDispatchTab();
        pastePending=false;
        clearTimeout(pasteSettleTimer);
        return;
      }
      if(raw===lastParsedText){
        // iOS Shortcuts can deliver clipboard text in more than one input update.
        // Keep the pending paste alive; never calculate from an unchanged partial snapshot.
        return;
      }
      // 只有看起來包含座標或野怪資料時才解析，避免輸入中的半成品造成錯誤提示。
      const normalized=raw.replace(/[−－]/g,"-");
      const hasCoord=!!parseOasisCoordinateMatch(normalized);
      const hasBeast=BEASTS.some(b=>[b.n,...({rat:["老鼠","野鼠"],spider:["蜘蛛","野蜘蛛"],snake:["毒蛇","蛇","野蛇"],bat:["蝙蝠","野蝙蝠"],boar:["野豬"],wolf:["野狼"],bear:["灰熊"],croc:["鱷魚","鳄鱼"],tiger:["老虎"],elephant:["大象"]}[b.k]||[])].some(name=>raw.includes(name)));
      if(!hasCoord && !hasBeast){
        if(pastePending){
          clearTimeout(pasteSettleTimer);
          pasteSettleTimer=setTimeout(()=>{
            if(pastePending && input.value===raw){
              pastePending=false;
              discardDispatchTab();
            }
          },2500);
        }
        return;
      }

      lastParsedText=raw;
      const parsed=parsePastedOasisInfo();
      if(parsed && pastePending){
        const isScreenOcr=isOasisScreenTextPayload(normalized);
        const screenOcrSettled=!isScreenOcr||hasOasisRosterEndMarker(normalized);
        const complete=screenOcrSettled&&oasisPasteHasCompleteDispatchData(raw);
        if(complete){
          clearTimeout(pasteSettleTimer);
          const tab=pendingDispatchTab;
          pendingDispatchTab=null;
          pastePending=false;
          runAutoCalculation(tab,true);
        }else if(isScreenOcr){
          // Do not call calcOasis for coordinate-only or partial OCR snapshots:
          // calcOasis clears #oasisPaste and can destroy later iOS clipboard updates.
          // Keep the original text and its placeholder tab until all OCR markers arrive.
          clearTimeout(pasteSettleTimer);
          pasteSettleTimer=setTimeout(()=>{
            if(pastePending && input.value===raw){
              pastePending=false;
              discardDispatchTab();
              const status=document.getElementById("oasisParseStatus");
              if(status && !/資料未完整/.test(status.textContent||"")){
                status.textContent=(status.textContent||"已解析部分綠洲資料。")+"；野怪資料未完整，原文已保留。";
              }
            }
          },2500);
        }else{
          // Keep legacy non-OCR incomplete-paste behavior and close its placeholder immediately.
          discardDispatchTab();
          pastePending=false;
          runAutoCalculation(null,false);
        }
      }else if(!parsed && pastePending){
        // Keep incomplete source text visible while iOS finishes updating the paste value.
        clearTimeout(pasteSettleTimer);
        pasteSettleTimer=setTimeout(()=>{
          if(pastePending && input.value===raw){
            pastePending=false;
            discardDispatchTab();
          }
        },2500);
      }
    },delay);
  };
  input.addEventListener("input",(event)=>{
    // Safari/iOS 有時以 inputType=insertFromPaste 回報原生貼上。
    const isPasteInput=event.inputType==="insertFromPaste"||pastePending;
    if(event.inputType==="insertFromPaste"){
      pastePending=true;
      prepareDispatchTab();
    }
    const isScreenOcrInput=isOasisScreenTextPayload(input.value||"");
    scheduleParse(isPasteInput?(isScreenOcrInput?450:100):260);
  });
  // 在原生貼上事件當下同步建立分頁，避免計算結束後才開窗遭瀏覽器封鎖。
  input.addEventListener("paste",(event)=>{
    pastePending=true;
    lastParsedText="";
    prepareDispatchTab();

    // iOS Safari may expose the complete Shortcut clipboard payload on the paste event
    // before the textarea's native value/input event has settled. Read that payload
    // synchronously for oasis screen OCR so a partial textarea snapshot cannot win.
    const clipboardCandidates=[];
    const addClipboardCandidate=value=>{
      const candidate=String(value||"").trim();
      if(candidate&&!clipboardCandidates.includes(candidate))clipboardCandidates.push(candidate);
    };
    try{
      const clipboard=event.clipboardData;
      addClipboardCandidate(clipboard?.getData("text/plain"));
      addClipboardCandidate(clipboard?.getData("text"));
      const html=clipboard?.getData("text/html")||"";
      if(html){
        const template=document.createElement("template");
        template.innerHTML=html;
        addClipboardCandidate(template.content.textContent||"");
      }
    }catch(error){
      console.warn("[Travian Oasis] Unable to read paste clipboard payload",error);
    }
    const isOasisScreenClipboard=clipboardCandidates.some(isOasisScreenTextPayload);
    const completeClipboardText=clipboardCandidates.find(isCompleteOasisScreenClipboardPayload);
    if(isOasisScreenClipboard){
      if(completeClipboardText){
        // Only take over the paste when one clipboard representation contains the full
        // coordinate, beast roster, and end marker. Prefer it over stale partial text.
        event.preventDefault();
        input.value=completeClipboardText;
        input.setSelectionRange(input.value.length,input.value.length);
        input.dispatchEvent(new Event("input",{bubbles:true}));
      }else{
        // A title-only/coordinate-only clipboard snapshot is not authoritative. Leave
        // native paste enabled and select the old value so iOS can replace it with the
        // settled clipboard payload instead of locking the textarea to a partial copy.
        input.setSelectionRange(0,input.value.length);
      }
    }
    scheduleParse(450);
  });
})();


document.getElementById("oasisClearPaste").addEventListener("click",()=>{
  if(typeof window.closeOasisAutoDispatchTab==="function")window.closeOasisAutoDispatchTab();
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
  const autoDispatchTab=options.autoDispatchTab||null;
  const autoDispatchRequested=options.autoDispatchRequested===true;
  const scrollToInventory=options.scrollToInventory===true;
  if(oasisCalculationInProgress){
    if(autoDispatchTab&&typeof window.closeOasisAutoDispatchTab==="function")window.closeOasisAutoDispatchTab(autoDispatchTab);
    return;
  }
  const result=$("#oasisTopResult");
  if(!result) return;

  delete result.dataset.ttAutoDispatchResult;
  delete result.dataset.ttAutoDispatchMessage;

  oasisCalculationInProgress=true;
  result.innerHTML='<div class="oasis-result-card"><div class="oasis-badge">⏳ 正在自動比較兵種與最低派兵量…</div></div>';
  setTimeout(()=>{
    try{
      calcOasis();
      if(autoDispatchRequested){
        const coordinate=parseOasisCoord();
        const beasts=oasisReadBeastData();
        const candidates=Array.isArray(window.__ttOasisDispatchCandidatePlans)?window.__ttOasisDispatchCandidatePlans:[];
        const recommended=candidates[0]||null;
        const hasCurrentRecommendation=!!(recommended&&recommended.safe&&result.querySelector(".oasis-rec-send"));
        if(!coordinate||!beasts.length||!hasCurrentRecommendation){
          if(autoDispatchTab&&typeof window.closeOasisAutoDispatchTab==="function")window.closeOasisAutoDispatchTab(autoDispatchTab);
          const message=!coordinate||!beasts.length
            ? "貼上的座標或野怪數量不完整，已停止自動派兵。請檢查資料後使用手動派兵按鈕。"
            : "本次沒有符合安全條件的推薦方案，沒有自動跳轉。";
          $("#oasisParseStatus").textContent=message;
          if(window.OasisTroopInventory)window.OasisTroopInventory.setStatus(message);
        }else if(!autoDispatchTab||autoDispatchTab.closed){
          const message="已完成清野計算，但瀏覽器封鎖了自動分頁。請點擊「使用推薦方案，直接前往派兵」。";
          $("#oasisParseStatus").textContent=message;
          if(window.OasisTroopInventory)window.OasisTroopInventory.setStatus(message);
        }else{
          openTravianSendPage(recommended,candidates,autoDispatchTab,{silentOnShortage:autoDispatchRequested});
        }
      }
      // 貼上解析／匯入完成後，回到本輪可用兵力面板；一般手動計算仍定位推薦操作。
      setTimeout(()=>{
        if(scrollToInventory){
          const inventory=document.getElementById('oasisTroopInventory');
          if(inventory){
            inventory.scrollIntoView({behavior:'smooth',block:'start',inline:'nearest'});
          }else{
            result.scrollIntoView({behavior:'smooth',block:'start',inline:'nearest'});
          }
          return;
        }
        const recommendedSend=result.querySelector('.oasis-rec-send');
        if(recommendedSend){
          recommendedSend.focus({preventScroll:true});
          const rect=recommendedSend.getBoundingClientRect();
          const targetTop=window.scrollY+rect.top-(window.innerHeight*0.58);
          window.scrollTo({top:Math.max(0,targetTop),behavior:'smooth'});
        }else{
          result.scrollIntoView({behavior:'smooth',block:'start',inline:'nearest'});
        }
      },120);
    }
    catch(err){
      if(autoDispatchTab&&typeof window.closeOasisAutoDispatchTab==="function")window.closeOasisAutoDispatchTab(autoDispatchTab);
      console.error(err);
      result.innerHTML='<div class="oasis-result-card"><div class="oasis-badge oasis-warn">⚠️ 計算發生錯誤：'+escHtml(String(err.message||err))+'</div></div>';
    }
    finally{
      oasisCalculationInProgress=false;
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

document.getElementById("oasisCoordinateRosterFilter")?.addEventListener("change",renderOasisCoordinateRoster);
document.getElementById("oasisCoordinateRosterClear")?.addEventListener("click",()=>{
  if(!loadOasisCoordinateRoster().length)return;
  if(!confirm("確定清空 Toolkit 已記錄的全部綠洲座標？"))return;
  if(saveOasisCoordinateRoster([]))renderOasisCoordinateRoster();
});
renderOasisCoordinateRoster();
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
