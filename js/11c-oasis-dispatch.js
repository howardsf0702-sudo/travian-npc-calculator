/* Travian Toolkit V522 — Oasis Dispatch Operations
 * Responsibilities: coordinate parsing, Travian troop URL mapping, 90-minute duplicate warning, and dispatch page opening.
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
  // V546：攔截短時間重複點擊，避免連開兩個相同派兵頁。
  const dispatchAttemptNow=Date.now();
  const previousDispatchAttempt=Number(window.__ttOasisLastDispatchAttemptAt||0);
  if(dispatchAttemptNow-previousDispatchAttempt<1200){
    alert("偵測到短時間重複點擊，這次操作已阻擋。請確認上一趟派兵頁後再繼續。");
    return;
  }
  window.__ttOasisLastDispatchAttemptAt=dispatchAttemptNow;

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
  params.set("id","16");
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
  const url=`${base}/building?${params.toString()}`;

  // V546：只在實際前往派兵頁時檢查／預留兵力；不改動上方計算結果。
  const inventory=window.OasisTroopInventory;
  const reservation=inventory
    ? inventory.reservePlan(plan,coord,tribe)
    : (tribe==="germanic"
        ? {ok:false,message:"兵力上限管理器尚未載入，為避免超額派兵，這次操作已阻擋。"}
        : {ok:true,tracked:false});
  if(!reservation.ok){
    if(inventory) inventory.setStatus(reservation.message);
    alert(reservation.message);
    return;
  }

  let sendTab=null;
  try{ sendTab=window.open(url,"_blank"); }catch(error){ sendTab=null; }
  if(!sendTab){
    if(reservation.recordId && inventory) inventory.rollbackReservation(reservation.recordId);
    const message="瀏覽器可能封鎖了派兵頁面，請允許開啟彈出式視窗。\n本次沒有扣除兵力，也沒有寫入 90 分鐘紀錄。";
    if(inventory) inventory.setStatus(message);
    alert(message);
    return;
  }

  if(reservation.recordId && inventory){
    const opened=inventory.markOpened(reservation.recordId);
    if(!opened.ok){
      inventory.setStatus("派兵頁已開啟，但紀錄狀態更新失敗；兵力仍保留扣除以避免超額。請檢查帳本後再操作。");
    }else{
      inventory.setStatus("第 "+reservation.sequence+" 趟派兵頁已開啟，兵力已從本輪可用額度扣除。若遊戲內未實際送出，請使用「復原上一趟扣除」。");
    }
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
