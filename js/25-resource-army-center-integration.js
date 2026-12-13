(function(){
  const page=document.getElementById('npcPage');
  const training=document.getElementById('trainingPage');
  if(!page||!training)return;

  // 將原 NPC 頁面內容包進一個模式面板；訓練模組保留原 ID 與所有事件／資料結構。
  const npcPanel=document.createElement('div');
  npcPanel.id='resourceNpcPanel';
  while(page.firstChild)npcPanel.appendChild(page.firstChild);

  const switcher=document.createElement('div');
  switcher.className='resource-center-switch';
  switcher.innerHTML=`
    <button type="button" class="resource-mode-btn active" data-resource-mode="npc">
      <span class="resource-mode-icon">⇄</span><span><b>NPC 資源最佳化</b><small>Resource Optimization</small></span>
    </button>
    <button type="button" class="resource-mode-btn" data-resource-mode="training">
      <span class="resource-mode-icon">⚔</span><span><b>兵力訓練規劃</b><small>Troop Training Planner</small></span>
    </button>`;

  page.appendChild(switcher);
  page.appendChild(npcPanel);
  page.appendChild(training);

  const MODE_KEY='travian_resource_center_mode_v501';
  function setMode(mode,remember=true){
    const next=mode==='training'?'training':'npc';
    npcPanel.style.display=next==='npc'?'block':'none';
    training.style.display=next==='training'?'block':'none';
    switcher.querySelectorAll('.resource-mode-btn').forEach(btn=>{
      const active=btn.dataset.resourceMode===next;
      btn.classList.toggle('active',active);
      btn.setAttribute('aria-pressed',active?'true':'false');
    });
    if(remember){try{localStorage.setItem(MODE_KEY,next);}catch(e){}}
  }
  window.__travianSetResourceMode=setMode;
  switcher.addEventListener('click',e=>{
    const btn=e.target.closest('[data-resource-mode]');
    if(btn)setMode(btn.dataset.resourceMode);
  });
  let saved='npc';
  try{saved=localStorage.getItem(MODE_KEY)||'npc';}catch(e){}
  setMode(saved,false);
})();
