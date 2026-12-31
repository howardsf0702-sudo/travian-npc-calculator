/* Travian Toolkit V752 — Oasis Dispatch Operations
 * Responsibilities: coordinate parsing, Travian troop URL mapping, 3.5-hour duplicate warning, and dispatch page opening.
 * Dependencies loaded earlier: oasis calculation engine and shared toolkit core.
 */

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

// On desktop, ask the browser to keep Toolkit in front while the Travian form
// opens in its own tab. Browsers may ignore focus requests, so this is best-effort.
function restoreOasisToolkitFocus(dispatchTab=null){
  const desktopPointer=typeof window.matchMedia!=="function"||
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if(!desktopPointer)return;
  try{if(dispatchTab&&!dispatchTab.closed&&typeof dispatchTab.blur==="function")dispatchTab.blur();}catch(error){}
  try{window.focus();}catch(error){}
}

// Open one distinct placeholder synchronously for every complete oasis paste.
// This preserves one Travian send tab per oasis; previous send tabs are never reused.
// Only the new blank tab is closed if its own paste fails validation.
window.prepareOasisAutoDispatchTab=function(){
  let tab=null;
  try{tab=window.open("about:blank","_blank");}catch(error){tab=null;}
  window.__ttOasisAutoDispatchTab=tab||null;
  window.__ttOasisAutoDispatchTabNeedsCleanup=!!tab;
  if(tab){
    try{tab.document.title="Travian Toolkit — preparing oasis dispatch";}catch(error){}
    restoreOasisToolkitFocus(tab);
  }
  return tab;
};

window.closeOasisAutoDispatchTab=function(tab){
  const target=tab||window.__ttOasisAutoDispatchTab;
  const isCurrent=!!(target&&target===window.__ttOasisAutoDispatchTab);
  const shouldClose=!!target&&(!isCurrent||window.__ttOasisAutoDispatchTabNeedsCleanup===true);
  if(target&&shouldClose){
    try{if(!target.closed)target.close();}catch(error){}
  }
  if(isCurrent){
    window.__ttOasisAutoDispatchTabNeedsCleanup=false;
    if(shouldClose)window.__ttOasisAutoDispatchTab=null;
  }
};

// V662：3 小時 30 分鐘綠洲防重複攻擊提醒。
// 使用同網域 localStorage，兩個村莊／多個工具分頁共用同一份座標紀錄。
const OASIS_DISPATCH_LOG_KEY = "travianOasisDispatchLogV1";
const OASIS_DISPATCH_BLOCK_MS = 3.5 * 60 * 60 * 1000;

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
  // V798: persist the existing duplicate-protection event in the Toolkit coordinate record too.
  try{
    const roster=window.TTOasisCoordinateRoster;
    if(roster&&typeof roster.markDispatch==="function")roster.markDispatch(key,now);
  }catch(error){
    console.warn("[Travian Oasis] could not update Toolkit oasis dispatch timestamp",error);
  }
}

/**
 * Return only active duplicate-warning records created at or after the latest
 * troop inventory sync. Older coordinates remain protected.
 */
function getOasisDispatchCountSince(syncTimestamp){
  const cutoff=Number(syncTimestamp);
  if(!Number.isFinite(cutoff)||cutoff<=0)return 0;
  return getRecentOasisDispatches().filter(record=>Number(record.ts)>=cutoff).length;
}

/**
 * Remove active duplicate-warning records created since the last army sync.
 * Records from before the sync timestamp are deliberately retained.
 */
function clearOasisDispatchesSince(syncTimestamp){
  const cutoff=Number(syncTimestamp);
  if(!Number.isFinite(cutoff)||cutoff<=0){
    return {ok:false,message:"找不到有效的最近一次兵力同步時間，沒有清除任何紀錄。",removed:0};
  }
  try{
    const recent=getRecentOasisDispatches();
    const kept=recent.filter(record=>Number(record.ts)<cutoff);
    const removed=recent.length-kept.length;
    localStorage.setItem(OASIS_DISPATCH_LOG_KEY,JSON.stringify(kept));
    const verified=JSON.parse(localStorage.getItem(OASIS_DISPATCH_LOG_KEY)||"[]");
    if(!Array.isArray(verified)||verified.length!==kept.length){
      return {ok:false,message:"防重複紀錄清除驗證失敗，請重新整理後檢查。",removed:0};
    }
    return {ok:true,removed:removed,retained:kept.length};
  }catch(error){
    console.warn("[Travian Oasis] could not clear current-round duplicate records",error);
    return {ok:false,message:"無法安全清除防重複紀錄："+String(error&&error.message||error),removed:0};
  }
}

/**
 * Count all currently active 3.5-hour duplicate-coordinate guards.
 */
function getOasisDispatchCount(){
  return getRecentOasisDispatches().length;
}

/**
 * Clear every stored Oasis duplicate-coordinate guard, regardless of village
 * or army-sync round. This does not touch the troop inventory ledger.
 */
function clearAllOasisDispatches(){
  try{
    const saved=JSON.parse(localStorage.getItem(OASIS_DISPATCH_LOG_KEY)||"[]");
    const removed=Array.isArray(saved)?saved.length:0;
    localStorage.setItem(OASIS_DISPATCH_LOG_KEY,"[]");
    const verified=JSON.parse(localStorage.getItem(OASIS_DISPATCH_LOG_KEY)||"[]");
    if(!Array.isArray(verified)||verified.length!==0){
      return {ok:false,message:"全部防重複紀錄清除驗證失敗，請重新整理後檢查。",removed:0};
    }
    return {ok:true,removed:removed,retained:0};
  }catch(error){
    console.warn("[Travian Oasis] could not clear all duplicate records",error);
    return {ok:false,message:"無法安全清除全部防重複紀錄："+String(error&&error.message||error),removed:0};
  }
}

window.getOasisDispatchCountSince=getOasisDispatchCountSince;
window.clearOasisDispatchesSince=clearOasisDispatchesSince;
window.getOasisDispatchCount=getOasisDispatchCount;
window.clearAllOasisDispatches=clearAllOasisDispatches;

function describeOasisDispatchPlan(plan){
  const count=value=>Number(value||0).toLocaleString("zh-TW");
  if(plan&&plan.mixed)return "綜合方案（棍棒 "+count(plan.clubswingers)+"＋TK "+count(plan.teutonicKnights)+"）";
  if(plan&&plan.u&&plan.u.k==="club1")return "純棍棒兵 "+count(plan.n);
  if(plan&&plan.u&&plan.u.k==="knight1")return "純 TK "+count(plan.n);
  return "未知方案";
}

function getOasisDispatchAvailability(plans,tribe){
  const inventory=window.OasisTroopInventory;
  if(tribe!=="germanic")return {available:true,selected:null,failures:[]};
  if(!inventory)return {available:false,selected:null,failures:[{message:"兵力上限管理器尚未載入，請重新整理 Toolkit。"}]};
  const failures=[];
  for(const candidate of (Array.isArray(plans)?plans:[])){
    if(!candidate||!candidate.safe)continue;
    const check=inventory.validatePlan(candidate,tribe);
    if(check.ok)return {available:true,selected:candidate,failures:failures};
    failures.push({plan:candidate,result:check,message:check.message||"兵力不足"});
    if(check.reason!=="insufficient")return {available:false,selected:null,failures:failures,blocked:true};
  }
  return {available:false,selected:null,failures:failures};
}

function refreshOasisDispatchAvailability(){
  if(typeof document==="undefined")return;
  const buttons=document.querySelectorAll("#oasisTopResult .oasis-send-link");
  if(!buttons.length)return;
  const plans=Array.isArray(window.__ttOasisDispatchCandidatePlans)?window.__ttOasisDispatchCandidatePlans:[];
  const availability=getOasisDispatchAvailability(plans,oasisSelectedTribe());
  buttons.forEach(button=>{
    // Keep the control clickable even when every complete plan is short on troops.
    // Clicking it runs the final reservation check and shows an alert with the exact deficits.
    const readyLabel=button.dataset.readyLabel||button.textContent||"🚀 前往派兵";
    button.dataset.readyLabel=readyLabel;
    button.disabled=false;
    button.setAttribute("aria-disabled","false");
    button.dataset.availabilityBlocked=String(!availability.available);
    button.title=availability.available
      ? ""
      : "目前沒有足夠兵力；點擊查看各兵種需求與不足數量。";
    button.textContent=availability.available?readyLabel:"⚠️ 點擊查看不足原因";
  });

  const feedback=document.getElementById("oasisDispatchFallbackStatus");
  if(feedback){
    const fallbackMessage=feedback.dataset.fallbackMessage||"";
    if(!availability.available){
      let unavailableMessage="";
      if(availability.blocked&&availability.failures.length){
        unavailableMessage="派兵已鎖定："+availability.failures[availability.failures.length-1].message;
      }else if(availability.failures.length&&availability.failures.every(item=>item.result&&item.result.reason==="insufficient")){
        unavailableMessage="⚠️ 本輪剩餘兵力不足，沒有完整安全方案可派出；不會建立派兵頁。請同步兵力後再試。";
      }else{
        unavailableMessage="⚠️ 尚未同步或無法讀取本村兵力。點擊派兵按鈕會顯示具體原因；請先同步軍隊資訊。";
      }
      feedback.hidden=false;
      feedback.textContent=[fallbackMessage,unavailableMessage].filter(Boolean).join("；");
    }else if(feedback.dataset.fallbackActive==="true"){
      feedback.hidden=false;
      feedback.textContent=fallbackMessage;
    }else{
      feedback.hidden=true;
      feedback.textContent="";
    }
  }
}
window.refreshOasisDispatchAvailability=refreshOasisDispatchAvailability;

function isOasisPatrolReadActive(){
  return window.__ttOasisPatrolActive===true;
}

// During F6, replace native dialogs with a compact message in the analysis card.
// The result code is consumed by AHK: expected duplicate cooldowns are skipped;
// other blocked/error outcomes pause the patrol for inspection.
function showOasisPatrolInlineResult(code,message){
  const resultPanel=document.getElementById("oasisTopResult");
  const detail=String(message||"本座派兵操作已安全阻擋。");
  if(resultPanel){
    resultPanel.dataset.ttAutoDispatchResult=String(code||"DISPATCH_BLOCKED");
    resultPanel.dataset.ttAutoDispatchMessage=detail;
    const card=resultPanel.querySelector(".oasis-result-card")||resultPanel;
    let notice=resultPanel.querySelector("#oasisPatrolInlineNotice");
    if(!notice){
      notice=document.createElement("div");
      notice.id="oasisPatrolInlineNotice";
      notice.className="small oasis-warn";
      notice.setAttribute("role","status");
      notice.setAttribute("aria-live","polite");
      notice.style.cssText="margin:5px 0 10px;font-size:12px;line-height:1.45;font-weight:500;";
    }
    notice.textContent=detail;
    const title=card.querySelector(".oasis-result-title");
    if(title&&title.nextElementSibling!==notice)title.insertAdjacentElement("afterend",notice);
    else if(!notice.parentNode)card.insertBefore(notice,card.firstChild);
  }
  const status=document.getElementById("oasisParseStatus");
  if(status)status.textContent=detail;
  const inventory=window.OasisTroopInventory;
  if(inventory&&typeof inventory.setStatus==="function")inventory.setStatus(detail);
  return {ok:false,reason:String(code||"DISPATCH_BLOCKED"),message:detail};
}

function openTravianSendPage(plan,candidatePlans=[],preopenedTab=null,options={}){
  const closePreparedTab=()=>{
    if(preopenedTab&&typeof window.closeOasisAutoDispatchTab==="function")window.closeOasisAutoDispatchTab(preopenedTab);
  };
  // V546：攔截短時間重複點擊，避免連開兩個相同派兵頁。
  const dispatchAttemptNow=Date.now();
  const previousDispatchAttempt=Number(window.__ttOasisLastDispatchAttemptAt||0);
  if(dispatchAttemptNow-previousDispatchAttempt<1200){
    closePreparedTab();
    const message="⚠️ 偵測到短時間重複派兵呼叫；本次操作已攔截，請檢查上一筆派兵狀態。";
    if(isOasisPatrolReadActive())return showOasisPatrolInlineResult("DISPATCH_THROTTLED",message);
    alert("偵測到短時間重複點擊，這次操作已阻擋。請確認上一趟派兵頁後再繼續。");
    return false;
  }
  window.__ttOasisLastDispatchAttemptAt=dispatchAttemptNow;

  const coord=parseOasisCoord();
  if(!coord){
    closePreparedTab();
    const message="⚠️ 綠洲座標缺失或格式錯誤；本座未建立派兵頁。";
    if(isOasisPatrolReadActive())return showOasisPatrolInlineResult("INVALID_COORDINATE",message);
    alert("請先輸入綠洲 X、Y 座標。");
    return false;
  }

  // V752：將本輪兵力帳本來源村綁定到 Travian newdid，避免派兵頁沿用其他作用中村莊。
  // 手動輸入兵力沒有村莊身分，維持既有行為；Travian 軍隊同步來源則必須能解析 DID。
  const inventoryForVillage=window.OasisTroopInventory;
  const troopSnapshotForVillage=inventoryForVillage&&typeof inventoryForVillage.getSnapshot==="function"
    ? inventoryForVillage.getSnapshot()
    : null;
  const troopSource=troopSnapshotForVillage&&troopSnapshotForVillage.source
    ? troopSnapshotForVillage.source
    : null;
  let sourceVillageDid="";
  let sourceVillageName="";
  if(troopSource&&troopSource.mode!=="manual"&&troopSource.village){
    sourceVillageName=String(troopSource.village).trim();
    let mappedSourceVillageDid="";
    if(typeof window.__ttGetTrainingVillageDid==="function"){
      mappedSourceVillageDid=String(window.__ttGetTrainingVillageDid(sourceVillageName)||"").trim();
    }
    const ledgerVillageDid=String(troopSource.villageId||"").trim();
    sourceVillageDid=ledgerVillageDid||mappedSourceVillageDid;
    if(!/^\d{1,12}$/.test(sourceVillageDid) ||
       (ledgerVillageDid && mappedSourceVillageDid && ledgerVillageDid!==mappedSourceVillageDid)){
      const message=ledgerVillageDid&&mappedSourceVillageDid&&ledgerVillageDid!==mappedSourceVillageDid
        ? "已停止開啟派兵頁：F7 紀錄的出兵村 ID（"+ledgerVillageDid+"）與 Toolkit 對照表（"+mappedSourceVillageDid+"）不一致。請重新選村並更新兵力。"
        : "已停止開啟派兵頁：本輪兵力來源村「"+sourceVillageName+"」尚未設定有效的 Travian 村莊 ID。請先在兵力訓練工具的村莊 ID 設定區保存此村 ID，再重新同步兵力。";
      closePreparedTab();
      if(inventoryForVillage)inventoryForVillage.setStatus(message);
      if(isOasisPatrolReadActive())return showOasisPatrolInlineResult("VILLAGE_ID_MISSING",message);
      alert(message);
      return false;
    }
  }

  // 同座標在最近 3 小時 30 分鐘內已開啟過派兵頁：只提醒，不鎖定。
  const previous=findRecentOasisDispatch(coord);
  if(previous){
    const elapsed=Math.max(0,Date.now()-Number(previous.ts));
    const remaining=Math.max(1,Math.ceil((OASIS_DISPATCH_BLOCK_MS-elapsed)/60000));
    const when=new Date(Number(previous.ts)).toLocaleTimeString("zh-TW",{hour12:false});
    if(isOasisPatrolReadActive()){
      closePreparedTab();
      const message="⚠️ 本座最近 3 小時 30 分鐘內已有派兵頁紀錄（上次 "+when+"，保護剩餘約 "+remaining+" 分鐘）；F6 已安全跳過本座，沒有再次派兵。";
      return showOasisPatrolInlineResult("DUPLICATE_DISPATCH",message);
    }
    const proceed=confirm(`⚠️ 這座綠洲最近已經開啟過派兵頁！\n\n座標：(${coord.x}|${coord.y})\n上次開啟：${when}\n距離上次操作：約 ${Math.floor(elapsed/60000)} 分鐘\n紀錄剩餘時間：約 ${remaining} 分鐘\n\n可能是另一個村莊已經安排攻擊。\n\n要仍然繼續前往派兵嗎？\n\n【確定】繼續派兵　【取消】返回工具`);
    if(!proceed){closePreparedTab();return false;}
  }

  const tribe=oasisSelectedTribe();
  const inventory=window.OasisTroopInventory;
  const queue=[];
  [plan].concat(Array.isArray(candidatePlans)?candidatePlans:[]).forEach(candidate=>{
    if(candidate&&candidate.safe&&!queue.includes(candidate))queue.push(candidate);
  });

  let selectedPlan=plan;
  let reservation={ok:true,tracked:false};
  let shortageFailures=[];
  if(tribe==="germanic"){
    if(!inventory){
      reservation={ok:false,message:"兵力上限管理器尚未載入，為避免超額派兵，這次操作已阻擋。"};
    }else{
      reservation={ok:false,message:"沒有可用的安全派兵方案。"};
      for(const candidate of queue){
        const attempt=inventory.reservePlan(candidate,coord,tribe);
        if(attempt.ok){
          selectedPlan=candidate;
          reservation=attempt;
          break;
        }
        if(attempt.reason==="insufficient"){
          shortageFailures.push({plan:candidate,result:attempt});
          continue;
        }
        reservation=attempt;
        break;
      }
      if(!reservation.ok&&shortageFailures.length===queue.length&&queue.length){
        const detail=shortageFailures.map(item=>
          describeOasisDispatchPlan(item.plan)+"："+String(item.result.message||"兵力不足").replace(/^兵力不足，這趟派兵已被阻擋。\n?/,"").replace(/\n/g,"；")
        ).join("\n");
        reservation.message="⚠️ 本輪剩餘兵力不足，所有完整安全方案都無法派出，已停止派兵。\n"+detail;
      }
    }
  }else if(inventory){
    reservation=inventory.reservePlan(plan,coord,tribe);
  }

  if(!reservation.ok){
    closePreparedTab();
    refreshOasisDispatchAvailability();

    // Every complete safe candidate failed solely because the remaining
    // troop ledger is insufficient. Never use a blocking native alert here:
    // show a compact notice in the analysis card and expose NO_SAFE_PLAN for AHK.
    const allCandidatesShortOnTroops =
      shortageFailures.length > 0 &&
      shortageFailures.length === queue.length &&
      queue.length > 0;
    if(allCandidatesShortOnTroops){
      const shortMessage="⚠️ 本輪剩餘兵力不足，沒有完整安全方案可派出；本座未建立派兵頁。";
      if(inventory)inventory.setStatus(shortMessage);

      const resultPanel=document.getElementById("oasisTopResult");
      if(resultPanel){
        resultPanel.dataset.ttAutoDispatchResult="NO_SAFE_PLAN";
        resultPanel.dataset.ttAutoDispatchMessage=String(reservation.message||shortMessage);

        const card=resultPanel.querySelector(".oasis-result-card")||resultPanel;
        let notice=resultPanel.querySelector("#oasisNoSafePlanNotice");
        if(!notice){
          notice=document.createElement("div");
          notice.id="oasisNoSafePlanNotice";
          notice.className="small oasis-warn";
          notice.setAttribute("role","status");
          notice.setAttribute("aria-live","polite");
          notice.style.cssText="margin:5px 0 10px;font-size:12px;line-height:1.45;font-weight:500;";
        }
        notice.textContent=shortMessage;
        const title=card.querySelector(".oasis-result-title");
        if(title&&title.nextElementSibling!==notice)title.insertAdjacentElement("afterend",notice);
        else if(!notice.parentNode)card.insertBefore(notice,card.firstChild);
      }

      const status=document.getElementById("oasisParseStatus");
      if(status)status.textContent="本座剩餘兵力不足，沒有完整安全方案；已跳過本座。";
      return {ok:false,reason:"NO_SAFE_PLAN",message:reservation.message||shortMessage};
    }

    if(isOasisPatrolReadActive()){
      return showOasisPatrolInlineResult("DISPATCH_BLOCKED",reservation.message||"⚠️ 兵力帳本檢查未通過；已安全阻擋本座派兵，巡航暫停檢查。");
    }
    if(inventory)inventory.setStatus(reservation.message);
    alert(reservation.message);
    return false;
  }

  const base="https://ts21.x2.asia.travian.com";
  localStorage.setItem("travianServerBase",base);
  const params=new URLSearchParams();
  params.set("id","16");
  params.set("tt","2");
  params.set("x",String(coord.x));
  params.set("y",String(coord.y));
  if(sourceVillageDid)params.set("newdid",sourceVillageDid);
  if(selectedPlan.mixed){
    if(tribe!=="germanic"){
      if(reservation.recordId&&inventory)inventory.rollbackReservation(reservation.recordId);
      closePreparedTab();
      const message="混合方案目前僅支援日耳曼人。";
      if(isOasisPatrolReadActive())return showOasisPatrolInlineResult("DISPATCH_BLOCKED",message);
      alert(message);
      return false;
    }
    params.set("troop[t1]",String(selectedPlan.clubswingers));
    params.set("troop[t6]",String(selectedPlan.teutonicKnights));
  }else{
    const tk=troopUrlKey(tribe,selectedPlan.u.k);
    if(!tk){
      if(reservation.recordId&&inventory)inventory.rollbackReservation(reservation.recordId);
      closePreparedTab();
      const message="找不到這個兵種的 Travian URL 代碼。";
      if(isOasisPatrolReadActive())return showOasisPatrolInlineResult("DISPATCH_BLOCKED",message);
      alert(message);
      return false;
    }
    params.set(`troop[${tk}]`,String(selectedPlan.n));
  }
  params.set("eventType","4");
  const url=`${base}/building?${params.toString()}`;

  const fallbackUsed=selectedPlan!==plan;
  const fallbackMessage=fallbackUsed
    ? "原方案 "+describeOasisDispatchPlan(plan)+" 兵力不足，已自動切換為 "+describeOasisDispatchPlan(selectedPlan)
    : "";
  const feedback=document.getElementById("oasisDispatchFallbackStatus");
  if(feedback){
    feedback.dataset.fallbackActive=fallbackUsed?"true":"";
    feedback.dataset.fallbackMessage=fallbackMessage;
    feedback.hidden=!fallbackUsed;
    feedback.textContent=fallbackUsed?"⚠️ "+fallbackMessage+"。":"";
  }

  let sendTab=null;
  try{
    if(preopenedTab&&!preopenedTab.closed){
      try{preopenedTab.opener=null;}catch(error){}
      preopenedTab.location.href=url;
      sendTab=preopenedTab;
      restoreOasisToolkitFocus(preopenedTab);
    }else{
      sendTab=window.open(url,"_blank");
    }
  }catch(error){sendTab=null;}
  if(!sendTab){
    closePreparedTab();
    if(reservation.recordId&&inventory)inventory.rollbackReservation(reservation.recordId);
    const message="瀏覽器可能封鎖了派兵頁面，請允許開啟彈出式視窗。\n本次沒有扣除兵力，也沒有寫入 3 小時 30 分鐘紀錄。";
    if(inventory)inventory.setStatus(message);
    if(feedback){
      feedback.dataset.fallbackActive="";
      feedback.dataset.fallbackMessage="";
      feedback.hidden=true;
      feedback.textContent="";
    }
    refreshOasisDispatchAvailability();
    if(isOasisPatrolReadActive()){
      showOasisPatrolInlineResult("POPUP_BLOCKED",message+" F6 巡航不會重試派兵，請檢查瀏覽器分頁權限後再繼續。");
      return {ok:false,reason:"POPUP_BLOCKED",message:message};
    }
    alert(message);
    return;
  }

  if(preopenedTab&&window.__ttOasisAutoDispatchTab===preopenedTab)window.__ttOasisAutoDispatchTabNeedsCleanup=false;

  if(reservation.recordId&&inventory){
    const opened=inventory.markOpened(reservation.recordId);
    if(!opened.ok){
      inventory.setStatus("派兵頁已開啟，但紀錄狀態更新失敗；兵力仍保留扣除以避免超額。請檢查帳本後再操作。");
    }else{
      inventory.setStatus("第 "+reservation.sequence+" 趟派兵頁已開啟，"+(fallbackUsed?("已由 "+describeOasisDispatchPlan(plan)+" 自動切換為 "+describeOasisDispatchPlan(selectedPlan)+"；"):"")+"兵力已從本輪可用額度扣除。若遊戲內未實際送出，請使用「復原上一趟扣除」。");
    }
  }

  saveOasisDispatch(coord);
  try{window.TTOasisCoordinateRoster?.markDispatch?.(coord,Date.now());}catch(error){console.warn('[Travian Oasis] Toolkit dispatch metadata update failed',error);}
  if(inventory)inventory.render();
  refreshOasisDispatchAvailability();

  setTimeout(()=>{
    const inventoryTarget=$("#oasisTroopInventory");
    if(inventoryTarget)inventoryTarget.scrollIntoView({behavior:"smooth",block:"start",inline:"nearest"});
    else window.scrollTo({top:0,behavior:"smooth"});
  },120);
  return true;
}
