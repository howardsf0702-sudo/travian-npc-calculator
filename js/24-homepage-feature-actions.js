(function(){
  function initV494(){
    var battleButton=document.getElementById('v494-battle-toggle');
    var cloudButton=document.getElementById('v494-cloud-jump');
    var dashboard=document.getElementById('ttCommandCenter');
    var cloudPanel=document.getElementById('v288-cloud-bar');
    if(battleButton && dashboard && !battleButton.dataset.v510Bound){
      battleButton.dataset.v510Bound='1';
      battleButton.addEventListener('click',function(){
        var opening=!dashboard.classList.contains('v494-open');
        dashboard.classList.toggle('v494-open',opening);
        if(opening){
          // 首頁「戰況總覽」卡片就是唯一展開入口，打開時直接顯示完整內容。
          dashboard.classList.remove('is-collapsed');
          var legacyToggle=dashboard.querySelector('#ttCommandToggle');
          if(legacyToggle) legacyToggle.remove();
          dashboard.scrollIntoView({behavior:'smooth',block:'start'});
        }
        battleButton.setAttribute('aria-expanded',opening?'true':'false');
      });
    }
    if(cloudButton && cloudPanel && !cloudButton.dataset.v510Bound){
      cloudButton.dataset.v510Bound='1';
      cloudButton.addEventListener('click',function(){
        var opening=!cloudPanel.classList.contains('v495-open');
        cloudPanel.classList.toggle('v495-open',opening);
        cloudButton.setAttribute('aria-expanded',opening?'true':'false');
        if(opening){cloudPanel.scrollIntoView({behavior:'smooth',block:'start'});}
      });
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',initV494);
  else initV494();
})();
