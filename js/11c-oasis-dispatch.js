/* Travian Toolkit V522 — Oasis Dispatch Operations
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

const OASIS_BACKGROUND_BRIDGE_CHANNEL="TT_OASIS_BACKGROUND_DISPATCH_V1";
const oasisBackgroundRequests=new Map();
let oasisBackgroundRequestSequence=0;

function isDesktopOasisBrowser(){
  return typeof window.matchMedia==="function" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

window.addEventListener("message",event=>{
  if(event.source!==window||event.origin!==window.location.origin)return;
  const data=event.data;
  if(!data||data.channel!==OASIS_BACKGROUND_BRIDGE_CHANNEL||data.type!=="RESULT")return;
  const pending=oasisBackgroundRequests.get(String(data.id||""));
  if(!pending)return;
  clearTimeout(pending.timeout);
  oasisBackgroundRequests.delete(String(data.id));
  pending.resolve(data.ok===true);
});

function openOasisBackgroundTravianTab(url){
  const id="oasis-"+Date.now()+"-"+(++oasisBackgroundRequestSequence);
  return new Promise(resolve=>{
    const timeout=setTimeout(()=>{
      oasisBackgroundRequests.delete(id);
      resolve(false);
    },1400);
    oasisBackgroundRequests.set(id,{resolve,timeout});
    window.postMessage({
      channel:OASIS_BACKGROUND_BRIDGE_CHANNEL,
      type:"OPEN",
      id,
      url:String(url)
    },window.location.origin);
  });
}

// Desktop requires the companion userscript because a normal page cannot request
// a new background tab. Do not call window.open here: that activates the new tab.
// Touch/mobile browsers keep the existing gesture-authorized placeholder flow.
window.prepareOasisAutoDispatchTab=function(){
  if(isDesktopOasisBrowser())return {__ttOasisBackgroundDispatch:true};
  let tab=null;
  try{tab=window.open("about:blank","_blank");}catch(error){tab=null;}
  window.__ttOasisAutoDispatchTab=tab||null;
  window.__ttOasisAutoDispatchTabNeedsCleanup=!!tab;
  if(tab){
    try{tab.document.title="Travian Toolkit — preparing oasis dispatch";}catch(error){}
  }
  return tab;
};

window.closeOasisAutoDispatchTab=function(tab){
  if(tab&&tab.__ttOasisBackgroundDispatch===true)return;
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
}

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
        unavailableMessage="⚠️ 本輪剩餘兵力不足，沒有任何完整安全方案可派出。派兵按鈕仍可點擊，點擊後會列出各兵種需求、剩餘數量與不足數量。";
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

async function openTravianSendPage(plan,candidatePlans=[],preopenedTab=null){
  const closePreparedTab=()=>{
    if(preopenedTab&&typeof window.closeOasisAutoDispatchTab==="function")window.closeOasisAutoDispatchTab(preopenedTab);
  };
  // V546：攔截短時間重複點擊，避免連開兩個相同派兵頁。
  const dispatchAttemptNow=Date.now();
  const previousDispatchAttempt=Number(window.__ttOasisLastDispatchAttemptAt||0);
  if(dispatchAttemptNow-previousDispatchAttempt<1200){
    closePreparedTab();
    alert("偵測到短時間重複點擊，這次操作已阻擋。請確認上一趟派兵頁後再繼續。");
    return false;
  }
  window.__ttOasisLastDispatchAttemptAt=dispatchAttemptNow;

  const coord=parseOasisCoord();
  if(!coord){closePreparedTab();alert("請先輸入綠洲 X、Y 座標。");return false;}

  // 同座標在最近 3 小時 30 分鐘內已開啟過派兵頁：只提醒，不鎖定。
  const previous=findRecentOasisDispatch(coord);
  if(previous){
    const elapsed=Math.max(0,Date.now()-Number(previous.ts));
    const remaining=Math.max(1,Math.ceil((OASIS_DISPATCH_BLOCK_MS-elapsed)/60000));
    const when=new Date(Number(previous.ts)).toLocaleTimeString("zh-TW",{hour12:false});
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
    if(inventory)inventory.setStatus(reservation.message);
    refreshOasisDispatchAvailability();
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
  if(selectedPlan.mixed){
    if(tribe!=="germanic"){
      if(reservation.recordId&&inventory)inventory.rollbackReservation(reservation.recordId);
      closePreparedTab();
      alert("混合方案目前僅支援日耳曼人。");
      return false;
    }
    params.set("troop[t1]",String(selectedPlan.clubswingers));
    params.set("troop[t6]",String(selectedPlan.teutonicKnights));
  }else{
    const tk=troopUrlKey(tribe,selectedPlan.u.k);
    if(!tk){
      if(reservation.recordId&&inventory)inventory.rollbackReservation(reservation.recordId);
      closePreparedTab();
      alert("找不到這個兵種的 Travian URL 代碼。");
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
  const backgroundRequested=!!(preopenedTab&&preopenedTab.__ttOasisBackgroundDispatch===true);
  try{
    if(backgroundRequested){
      const opened=await openOasisBackgroundTravianTab(url);
      if(opened)sendTab={background:true};
    }else if(preopenedTab&&!preopenedTab.closed){
      try{preopenedTab.opener=null;}catch(error){}
      preopenedTab.location.href=url;
      sendTab=preopenedTab;
    }else{
      sendTab=window.open(url,"_blank");
    }
  }catch(error){sendTab=null;}
  if(!sendTab){
    closePreparedTab();
    if(reservation.recordId&&inventory)inventory.rollbackReservation(reservation.recordId);
    const message=backgroundRequested
      ? "⚠️ 尚未安裝或啟用「Travian Toolkit 背景派兵助手」，所以這次沒有開啟派兵頁，也已復原兵力預扣。請先安裝 Tampermonkey 助手後再貼上。"
      : "瀏覽器可能封鎖了派兵頁面，請允許開啟彈出式視窗。\n本次沒有扣除兵力，也沒有寫入 3 小時 30 分鐘紀錄。";
    if(inventory)inventory.setStatus(message);
    if(feedback){
      feedback.dataset.fallbackActive="";
      feedback.dataset.fallbackMessage="";
      feedback.hidden=true;
      feedback.textContent="";
    }
    refreshOasisDispatchAvailability();
    const parseStatus=document.getElementById("oasisParseStatus");
    if(parseStatus)parseStatus.textContent=message;
    alert(message);
    return false;
  }

  if(preopenedTab&&!backgroundRequested&&window.__ttOasisAutoDispatchTab===preopenedTab)window.__ttOasisAutoDispatchTabNeedsCleanup=false;

  if(reservation.recordId&&inventory){
    const opened=inventory.markOpened(reservation.recordId);
    if(!opened.ok){
      inventory.setStatus("派兵頁已開啟，但紀錄狀態更新失敗；兵力仍保留扣除以避免超額。請檢查帳本後再操作。");
    }else{
      inventory.setStatus("第 "+reservation.sequence+" 趟派兵頁已"+(backgroundRequested?"在背景分頁開啟":"開啟")+", "+(fallbackUsed?("已由 "+describeOasisDispatchPlan(plan)+" 自動切換為 "+describeOasisDispatchPlan(selectedPlan)+"；"):"")+"兵力已從本輪可用額度扣除。若遊戲內未實際送出，請使用「復原上一趟扣除」。");
    }
  }

  saveOasisDispatch(coord);
  refreshOasisDispatchAvailability();

  setTimeout(()=>{
    const pasteTarget=$("#oasisPaste");
    if(pasteTarget)pasteTarget.scrollIntoView({behavior:"smooth",block:"start"});
    else window.scrollTo({top:0,behavior:"smooth"});
  },120);
  return true;
}
