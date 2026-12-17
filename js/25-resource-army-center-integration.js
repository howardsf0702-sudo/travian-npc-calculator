/* V560 fallback: a stale V558 shell may still request this retired script.
   Force the V560 HTML shell so the single unified training center is displayed. */
(function(){
  "use strict";
  var meta=document.querySelector('meta[name="tt-build-version"]');
  var current=Number(meta&&meta.content)||0;
  if(current>=560)return;
  var url=new URL(window.location.href);
  var marker=url.searchParams.get("__pwa_refresh")||"";
  if(marker.indexOf("V560-")===0)return;
  url.searchParams.set("__pwa_refresh","V560-"+Date.now());
  window.location.replace(url.toString());
})();
