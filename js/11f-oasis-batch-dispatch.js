/* Travian Toolkit V689 — One User Click Per Oasis Dispatch
 * Stores calculated oasis targets until the player opens them individually.
 * Each Travian page is opened by its own real user click; final game confirmation stays manual.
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
      ?(isLaunching?"⏳ 正在開啟…":"🚀 開啟下一筆派兵頁（剩餘 "+queue.length+" 筆）")
      :"🚀 已無待開啟項目";
    clearButton.disabled=queue.length===0||isLaunching;
    list.innerHTML=queue.map((entry,index)=>{
      const plan=escHtml(describeOasisDispatchPlan(entry.plan));
      const coord="("+entry.coord.x+"|"+entry.coord.y+")";
      const error=entry.message?'<small class="oasis-pending-error">'+escHtml(entry.message)+'</small>':"";
      return '<article class="oasis-pending-item" data-pending-id="'+entry.id+'">'+
        '<div class="oasis-pending-main"><strong>#'+(index+1)+'　'+escHtml(coord)+'</strong>'+
        '<span>'+plan+' · 野怪 '+entry.beastCount+' 種</span>'+error+'</div>'+
        '<div class="oasis-pending-actions">'+
        '<button type="button" class="secondary" data-open-pending="'+entry.id+'"'+(isLaunching?' disabled':'')+'>🚀 開啟派兵頁</button>'+
        '<button type="button" class="secondary" data-remove-pending="'+entry.id+'"'+(isLaunching?' disabled':'')+'>移除</button></div></article>';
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
    if(status)status.textContent="每次點擊只開啟一個 Travian 分頁；可按「開啟下一筆」或指定清單中的單筆。";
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
      entry.message="瀏覽器沒有成功開啟此分頁；兵力扣除已復原。請再次單獨點擊此筆的開啟按鈕。";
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

  function launchEntry(entry){
    if(!entry||isLaunching)return null;
    isLaunching=true;
    render();
    const result=openOne(entry);
    isLaunching=false;
    render();
    if(status){
      if(result&&result.ok){
        const remaining=queue.length;
        status.textContent="✅ 已開啟 ("+result.coord.x+"|"+result.coord.y+") 的 Travian 發兵頁；"+(remaining
          ?"還有 "+remaining+" 筆待開啟，再點一次「開啟下一筆派兵頁」即可繼續。"
          :"清單已全部開啟完畢。")+"請在 Travian 頁面自行確認出兵。";
      }else{
        status.textContent=result?.message||"這筆尚未開啟，請檢查清單中的提示。";
      }
    }
    return result;
  }

  // A single click intentionally opens exactly one page. The next page requires
  // another user click so browser popup policies cannot collapse/deny the batch.
  confirmButton&&confirmButton.addEventListener("click",()=>{
    if(!queue.length||isLaunching)return;
    launchEntry(queue[0]);
  });

  list&&list.addEventListener("click",event=>{
    const removeButton=event.target.closest("[data-remove-pending]");
    if(removeButton){
      if(isLaunching)return;
      removeEntry(Number(removeButton.dataset.removePending));
      if(status)status.textContent="已移除選取的待發兵項目。";
      return;
    }
    const openButton=event.target.closest("[data-open-pending]");
    if(openButton){
      const entry=queue.find(item=>item.id===Number(openButton.dataset.openPending));
      if(!entry||isLaunching)return;
      launchEntry(entry);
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
