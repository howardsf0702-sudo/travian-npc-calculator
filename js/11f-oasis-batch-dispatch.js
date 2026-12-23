/* Travian Toolkit V688 — Deferred Oasis Batch Dispatch
 * Stores calculated oasis targets in memory until an explicit dispatch confirmation.
 * Every Travian page is opened from a real user click; final game confirmation stays manual.
 */
(function initOasisBatchDispatch(){
  const queue=window.__ttOasisPendingDispatches=Array.isArray(window.__ttOasisPendingDispatches)
    ?window.__ttOasisPendingDispatches:[];
  let nextId=1;
  let isLaunching=false;

  const panel=document.getElementById("oasisPendingDispatchPanel");
  const list=document.getElementById("oasisPendingDispatchList");
  const count=document.getElementById("oasisPendingDispatchCount");
  const confirmButton=document.getElementById("oasisConfirmDispatch");
  const clearButton=document.getElementById("oasisClearDispatchQueue");
  const status=document.getElementById("oasisDispatchQueueStatus");

  function render(){
    if(!panel||!list||!confirmButton||!clearButton)return;
    panel.hidden=queue.length===0;
    if(count)count.textContent=queue.length+" 筆待發兵";
    confirmButton.disabled=queue.length===0||isLaunching;
    confirmButton.textContent=queue.length
      ?(isLaunching?"⏳ 正在開啟…":"🚀 確認發兵（開啟 "+queue.length+" 個發兵頁）")
      :"🚀 確認發兵";
    clearButton.disabled=queue.length===0||isLaunching;
    list.innerHTML=queue.map((entry,index)=>{
      const plan=escHtml(describeOasisDispatchPlan(entry.plan));
      const coord="("+entry.coord.x+"|"+entry.coord.y+")";
      const openButton=entry.blocked
        ?'<button type="button" class="secondary" data-open-pending="'+entry.id+'">單獨開啟此派兵頁</button>'
        :"";
      const error=entry.message?'<small class="oasis-pending-error">'+escHtml(entry.message)+'</small>':"";
      return '<article class="oasis-pending-item" data-pending-id="'+entry.id+'">'+
        '<div class="oasis-pending-main"><strong>#'+(index+1)+'　'+escHtml(coord)+'</strong>'+
        '<span>'+plan+' · 野怪 '+entry.beastCount+' 種</span>'+error+'</div>'+
        '<div class="oasis-pending-actions">'+openButton+
        '<button type="button" class="secondary" data-remove-pending="'+entry.id+'">移除</button></div></article>';
    }).join("");
  }

  window.queueCurrentOasisCalculation=function(){
    const coord=typeof parseOasisCoord==="function"?parseOasisCoord():null;
    const beasts=typeof oasisReadBeastData==="function"?oasisReadBeastData():[];
    const candidates=Array.isArray(window.__ttOasisDispatchCandidatePlans)
      ?window.__ttOasisDispatchCandidatePlans.slice():[];
    const plan=candidates.find(candidate=>candidate&&candidate.safe)||null;
    if(!coord||!beasts.length||!plan){
      if(status)status.textContent="⚠️ 本次資料不完整或沒有安全方案，未加入待發兵清單。";
      return false;
    }
    queue.push({
      id:nextId++,
      coord:{x:coord.x,y:coord.y},
      tribe:typeof oasisSelectedTribe==="function"?oasisSelectedTribe():"germanic",
      plan:plan,
      candidatePlans:candidates,
      beastCount:beasts.length,
      blocked:false,
      message:""
    });
    render();
    const parseStatus=document.getElementById("oasisParseStatus");
    if(parseStatus)parseStatus.textContent="✅ 綠洲 ("+coord.x+"|"+coord.y+") 已完成計算並暫存；目前共有 "+queue.length+" 筆待發兵。";
    if(status)status.textContent="貼上與計算不會開啟 Travian 分頁；按下確認後才會嘗試開啟。";
    return true;
  };

  function removeEntry(id){
    const index=queue.findIndex(entry=>entry.id===id);
    if(index>=0)queue.splice(index,1);
    render();
  }

  function openOne(entry){
    const result=openTravianSendPage(entry.plan,entry.candidatePlans,{
      coord:entry.coord,
      tribe:entry.tribe,
      batchMode:true,
      silent:true
    });
    if(result.ok){
      removeEntry(entry.id);
      return result;
    }
    if(result.reason==="blocked"){
      entry.blocked=true;
      entry.message="瀏覽器封鎖了這個分頁；兵力扣除已復原。請逐筆點擊單獨開啟。";
    }else if(result.reason==="inventory"){
      entry.message=result.message||"目前可用兵力不足。";
    }else if(result.reason==="duplicate-cancelled"){
      entry.message="你取消了這筆重複座標派兵。";
    }else{
      entry.message=result.message||"尚未開啟，請檢查狀態後重試。";
    }
    render();
    return result;
  }

  confirmButton&&confirmButton.addEventListener("click",()=>{
    if(isLaunching||!queue.length)return;
    isLaunching=true;
    render();
    let opened=0;
    let popupBlocked=false;
    const attempted=queue.slice();
    // 同步執行於使用者點擊事件中；瀏覽器仍可能要求每個分頁都有獨立手勢。
    for(const entry of attempted){
      const result=openOne(entry);
      if(result.ok){
        opened++;
        continue;
      }
      if(result.reason==="blocked"){
        popupBlocked=true;
        break;
      }
    }
    if(popupBlocked){
      queue.forEach(entry=>{
        if(!entry.blocked){
          entry.blocked=true;
          if(!entry.message)entry.message="尚未嘗試開啟；請逐筆點擊單獨開啟，避免瀏覽器封鎖批次分頁。";
        }
      });
    }
    isLaunching=false;
    render();
    if(status){
      if(popupBlocked){
        status.textContent="已開啟 "+opened+" 個分頁；Edge／瀏覽器封鎖了後續分頁。剩餘 "+queue.length+" 筆仍保留，可逐筆單獨開啟。";
      }else if(opened){
        status.textContent="✅ 已成功開啟 "+opened+" 個 Travian 發兵頁；已開啟項目已從清單移除。請逐頁自行確認出兵。";
      }else{
        status.textContent=queue.length?"未開啟任何分頁；請檢查兵力不足或重複座標提示。":"目前沒有待發兵項目。";
      }
    }
  });

  list&&list.addEventListener("click",event=>{
    const removeButton=event.target.closest("[data-remove-pending]");
    if(removeButton){
      removeEntry(Number(removeButton.dataset.removePending));
      if(status)status.textContent="已移除選取的待發兵項目。";
      return;
    }
    const openButton=event.target.closest("[data-open-pending]");
    if(openButton){
      const entry=queue.find(item=>item.id===Number(openButton.dataset.openPending));
      if(!entry||isLaunching)return;
      openButton.disabled=true;
      const result=openOne(entry);
      if(status)status.textContent=result.ok
        ?"✅ 已開啟 "+result.coord.x+"|"+result.coord.y+" 的發兵頁。請在 Travian 頁面自行確認。"
        :(result.message||"這筆尚未開啟，請檢查清單中的提示。");
    }
  });

  clearButton&&clearButton.addEventListener("click",()=>{
    if(isLaunching)return;
    queue.splice(0,queue.length);
    render();
    if(status)status.textContent="已清空所有待發兵項目。";
  });

  render();
})();
