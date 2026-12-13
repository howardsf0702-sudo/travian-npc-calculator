// V167：按鈕點擊回饋——手機／桌面都能明確看到「有按到」
(function(){
  let pressTimer=null;
  document.addEventListener('pointerdown',function(e){
    const btn=e.target instanceof Element ? e.target.closest('button') : null;
    if(!btn || btn.disabled) return;
    btn.classList.add('btn-pressed');
    clearTimeout(pressTimer);
    pressTimer=setTimeout(()=>btn.classList.remove('btn-pressed'),220);
  },{passive:true});
  const release=function(e){
    const btn=e.target instanceof Element ? e.target.closest('button') : null;
    if(btn) btn.classList.remove('btn-pressed');
  };
  document.addEventListener('pointerup',release,{passive:true});
  document.addEventListener('pointercancel',release,{passive:true});
  document.addEventListener('pointerleave',release,{passive:true});
})();
