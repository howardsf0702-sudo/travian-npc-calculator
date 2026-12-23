// ==UserScript==
// @name         Travian Toolkit — Background Oasis Dispatch Tabs
// @namespace    https://howardsf0702-sudo.github.io/travian-npc-calculator/
// @version      1.0.0
// @description  Open Travian Toolkit oasis dispatch forms in background tabs without leaving Toolkit.
// @match        https://howardsf0702-sudo.github.io/travian-npc-calculator/*
// @grant        GM_openInTab
// @run-at       document-start
// @noframes
// ==/UserScript==

(() => {
  "use strict";

  const CHANNEL = "TT_OASIS_BACKGROUND_DISPATCH_V1";
  const GAME_ORIGIN = "https://ts21.x2.asia.travian.com";
  const GAME_PATH = "/building";
  const seenRequestIds = new Set();

  function respond(id, ok, reason = "") {
    window.postMessage({
      channel: CHANNEL,
      type: "RESULT",
      id,
      ok,
      reason
    }, window.location.origin);
  }

  function validateDispatchUrl(rawUrl) {
    let url;
    try {
      url = new URL(String(rawUrl || ""));
    } catch {
      return null;
    }

    if (url.origin !== GAME_ORIGIN || url.pathname !== GAME_PATH) return null;
    if (url.searchParams.get("id") !== "16") return null;
    if (url.searchParams.get("tt") !== "2") return null;
    if (url.searchParams.get("eventType") !== "4") return null;

    for (const key of ["x", "y"]) {
      if (!/^-?\\d+$/.test(url.searchParams.get(key) || "")) return null;
    }

    const troopKeys = ["troop[t1]", "troop[t2]", "troop[t3]", "troop[t4]", "troop[t5]", "troop[t6]"];
    const hasPositiveTroops = troopKeys.some((key) => {
      const value = url.searchParams.get(key);
      return value !== null && /^\\d+$/.test(value) && Number(value) > 0;
    });
    return hasPositiveTroops ? url : null;
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;

    const data = event.data;
    if (!data || data.channel !== CHANNEL || data.type !== "OPEN") return;

    const id = String(data.id || "");
    if (!id || id.length > 128 || seenRequestIds.has(id)) return;
    seenRequestIds.add(id);
    setTimeout(() => seenRequestIds.delete(id), 60_000);

    const url = validateDispatchUrl(data.url);
    if (!url) {
      respond(id, false, "invalid-dispatch-url");
      return;
    }

    try {
      // Tampermonkey's extension API supports active:false; window.open() does not.
      const tab = GM_openInTab(url.href, {
        active: false,
        insert: true,
        setParent: true
      });

      if (tab && typeof tab.then === "function") {
        tab.then(() => respond(id, true), () => respond(id, false, "open-failed"));
      } else {
        respond(id, true);
      }
    } catch (error) {
      respond(id, false, "open-failed");
    }
  });
})();
