/* V515：只讀取小型 version.json，避免每次啟動都下載整份 HTML。 */
(function(){
  try {
    var versionMeta = document.querySelector('meta[name="tt-build-version"]');
    var currentVersion = Number(versionMeta && versionMeta.content) || 0;
    var checkUrl = new URL('./version.json', window.location.href);
    checkUrl.searchParams.set('_ttv', String(Date.now()));
    fetch(checkUrl.toString(), {
      method: 'GET', cache: 'no-store', credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    }).then(function(response){
      if (!response.ok) return null;
      return response.json();
    }).then(function(info){
      if (!info || !Number.isFinite(Number(info.version))) return;
      var latestVersion = Number(info.version);
      var currentUrl = new URL(window.location.href);
      var marker = currentUrl.searchParams.get('__pwa_refresh') || '';
      var attempted = marker.indexOf('V' + latestVersion + '-') === 0;
      if (latestVersion > currentVersion && !attempted) {
        currentUrl.searchParams.set('__pwa_refresh', 'V' + latestVersion + '-' + Date.now());
        window.location.replace(currentUrl.toString());
        return;
      }
      if (currentUrl.searchParams.has('__pwa_refresh')) {
        currentUrl.searchParams.delete('__pwa_refresh');
        window.history.replaceState(null, '', currentUrl.pathname + currentUrl.search + currentUrl.hash);
      }
    }).catch(function(){ /* version.json 不可用時保留目前已載入版本，不影響主工具 */ });
  } catch(e) { /* 版本檢查不得阻擋主工具啟動 */ }
})();
