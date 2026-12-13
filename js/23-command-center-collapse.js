(function(){
  const panel = document.getElementById('ttCommandCenter');
  if (!panel || panel.dataset.v510LayoutReady === '1') return;
  const head = panel.querySelector('.tt-command-head');
  const refresh = panel.querySelector('#ttDashboardRefresh');
  if (!head || !refresh) return;

  // 保留更新按鈕的操作區排版，但移除第二層「展開總覽」控制。
  let actions = head.querySelector('.tt-command-actions');
  if (!actions) {
    actions = document.createElement('div');
    actions.className = 'tt-command-actions';
    refresh.parentNode.insertBefore(actions, refresh);
  }
  if (refresh.parentNode !== actions) actions.appendChild(refresh);

  const legacyToggle = panel.querySelector('#ttCommandToggle');
  if (legacyToggle) legacyToggle.remove();
  panel.classList.remove('is-collapsed');
  panel.dataset.v510LayoutReady = '1';
})();
