/* Travian Toolkit V553 — Oasis troop inventory, manual baseline entry, and dispatch guard. */
(function () {
  "use strict";

  const STORAGE_KEY = "travianOasisTroopInventoryV1";
  const LOCK_KEY = STORAGE_KEY + ":lock";
  const LOCK_TTL_MS = 5000;
  const MAX_RECORDS = 100;
  const MAX_ARCHIVES = 5;

  function safeNumber(value) {
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 0 ? number : null;
  }

  function formatCount(value) {
    return Number(value || 0).toLocaleString("zh-TW");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }

  function readState() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw);
    if (!state || state.version !== 1 || !state.source || !state.initial || !state.used ||
        !Array.isArray(state.records) || !Array.isArray(state.archives)) {
      throw new Error("兵力帳本格式不完整。為避免錯誤派兵，請重新同步軍隊資料。");
    }
    ["club1", "knight1"].forEach(function (key) {
      if (safeNumber(state.initial[key]) === null || safeNumber(state.used[key]) === null ||
          state.used[key] > state.initial[key]) {
        throw new Error("兵力帳本數字異常。為避免超額派兵，請重新同步軍隊資料。");
      }
    });
    return state;
  }

  function getRemaining(state) {
    return {
      club1: Math.max(0, state.initial.club1 - state.used.club1),
      knight1: Math.max(0, state.initial.knight1 - state.used.knight1)
    };
  }

  function getSnapshot() {
    const state = readState();
    if (!state) return null;
    return Object.assign({}, state, { remaining: getRemaining(state) });
  }

  function writeState(state) {
    const serialized = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, serialized);
    if (localStorage.getItem(STORAGE_KEY) !== serialized) {
      throw new Error("兵力帳本寫入驗證失敗，已停止派兵。");
    }
  }

  function withLock(callback) {
    let token = "";
    try {
      const now = Date.now();
      const existingRaw = localStorage.getItem(LOCK_KEY);
      if (existingRaw) {
        let existing = null;
        try { existing = JSON.parse(existingRaw); } catch (ignore) {}
        if (existing && Number(existing.expiresAt) > now) {
          return { ok: false, message: "另一個 Toolkit 分頁正在更新兵力，請稍後再試。" };
        }
      }

      token = now.toString(36) + "-" + Math.random().toString(36).slice(2);
      localStorage.setItem(LOCK_KEY, JSON.stringify({ token: token, expiresAt: now + LOCK_TTL_MS }));
      const verified = JSON.parse(localStorage.getItem(LOCK_KEY) || "null");
      if (!verified || verified.token !== token) {
        return { ok: false, message: "無法取得兵力更新鎖，為避免重複扣除，這次派兵已阻擋。" };
      }

      try {
        return callback();
      } finally {
        const current = JSON.parse(localStorage.getItem(LOCK_KEY) || "null");
        if (current && current.token === token) localStorage.removeItem(LOCK_KEY);
      }
    } catch (error) {
      try {
        const current = JSON.parse(localStorage.getItem(LOCK_KEY) || "null");
        if (current && current.token === token) localStorage.removeItem(LOCK_KEY);
      } catch (ignore) {}
      return { ok: false, message: "兵力資料無法安全寫入，已阻擋派兵：" + String(error && error.message || error) };
    }
  }

  function parseVillageArmy(raw) {
    const text = String(raw || "").replace(/[\u202d\u202c\u200e\u200f]/g, "").replace(/[−－]/g, "-");
    if (!text.trim()) throw new Error("請先貼上目前村莊的完整資訊。");
    if (!/(?:^|\n)\s*軍隊\s*[：:]?\s*(?:\n|$)/m.test(text)) {
      throw new Error("沒有找到「軍隊」區塊。請複製包含軍隊清單的 Travian 村莊頁面。");
    }
    if (typeof window.__ttParseTravianVillageText !== "function") {
      throw new Error("村莊解析器尚未載入，請重新整理 Toolkit 後再同步。");
    }

    const parsed = window.__ttParseTravianVillageText(text);
    if (!parsed.player || !parsed.village || !parsed.coordinates) {
      throw new Error("無法確認玩家、目前村莊或座標。請貼上包含村莊人口與村莊群組座標的完整頁面。");
    }

    const troops = Array.isArray(parsed.troops) ? parsed.troops : [];
    const hasGermanic = parsed.tribe === "germanic" ||
      troops.some(function (unit) { return /棍棒兵|條頓騎士|條頓騎兵/.test(String(unit.name || "")); });
    if (!hasGermanic) {
      throw new Error("沒有辨識到日耳曼軍隊。此兵力上限目前只管理棍棒兵與條頓騎士。");
    }

    const clubRows = troops.filter(function (unit) { return /^棍棒兵$/.test(String(unit.name || "").trim()); });
    const knightRows = troops.filter(function (unit) { return /^(?:條頓騎士|條頓騎兵)$/.test(String(unit.name || "").trim()); });
    if (!clubRows.length && !knightRows.length) {
      throw new Error("軍隊清單中沒有辨識到棍棒兵或條頓騎士列。請重新複製完整軍隊清單，避免把未讀到的兵力誤判為 0。");
    }
    const club1 = clubRows.reduce(function (sum, unit) { return sum + (safeNumber(unit.count) || 0); }, 0);
    const knight1 = knightRows.reduce(function (sum, unit) { return sum + (safeNumber(unit.count) || 0); }, 0);

    return {
      source: {
        player: String(parsed.player),
        village: String(parsed.village),
        coordinates: String(parsed.coordinates)
      },
      initial: { club1: club1, knight1: knight1 }
    };
  }

  function sameSource(a, b) {
    return !!(a && b &&
      (a.mode || "travian") === (b.mode || "travian") &&
      a.player === b.player && a.village === b.village && a.coordinates === b.coordinates);
  }

  function describeSource(source) {
    if (source && source.mode === "manual") return "手動輸入兵力（未綁定村莊）";
    return source ? String(source.village || "未知村莊") + "（" + String(source.coordinates || "無座標") + "）" : "未知來源";
  }

  function archiveState(state) {
    return {
      source: state.source,
      initial: state.initial,
      used: state.used,
      tripCounter: state.tripCounter || 0,
      records: state.records,
      syncedAt: state.syncedAt,
      archivedAt: Date.now()
    };
  }

  function syncFromText(raw, options) {
    const syncOptions = options && typeof options === "object" ? options : {};
    let parsed;
    try {
      parsed = parseVillageArmy(raw);
    } catch (error) {
      return { ok: false, message: String(error && error.message || error) };
    }

    // The AHK F7 bridge may supply the village selected in the mobile patrol panel.
    // Reject a mismatch before touching the current inventory ledger.
    const expectedSource = syncOptions.expectedSource && typeof syncOptions.expectedSource === "object"
      ? syncOptions.expectedSource : {};
    if ((expectedSource.village && String(parsed.source.village) !== String(expectedSource.village)) ||
        (expectedSource.coordinates && String(parsed.source.coordinates) !== String(expectedSource.coordinates))) {
      return { ok: false, message: "讀取的村莊與手機面板選定的出兵村莊不一致，原兵力帳本未變更。" };
    }
    if (expectedSource.villageId !== undefined && expectedSource.villageId !== null) {
      const expectedVillageId = String(expectedSource.villageId).trim();
      if (!/^\d{1,12}$/.test(expectedVillageId)) {
        return { ok: false, message: "手機面板提供的村莊 ID 無效，原兵力帳本未變更。" };
      }
      parsed.source.villageId = expectedVillageId;
    }

    let current = null;
    try { current = readState(); } catch (error) {
      return { ok: false, message: String(error && error.message || error) };
    }

    if (current && syncOptions.skipConfirm !== true) {
      const changed = !sameSource(current.source, parsed.source);
      const prompt = changed
        ? "目前兵力來源是 " + describeSource(current.source) + "。\n新資料來源是 " + describeSource(parsed.source) + "。\n\n同步會重設本輪兵力；舊紀錄會封存。確定繼續嗎？"
        : "目前已有本輪兵力及派兵紀錄。\n重新同步會以貼上的遊戲內數量重設本輪可用兵力，並封存目前紀錄。\n\n請確認貼上的是最新村莊軍隊資料。確定重新同步嗎？";
      if (typeof confirm === "function" && !confirm(prompt)) {
        return { ok: false, cancelled: true, message: "已取消同步，原本兵力帳本保持不變。" };
      }
    }

    return withLock(function () {
      const latest = readState();
      const archives = latest ? latest.archives.slice() : [];
      if (latest) archives.push(archiveState(latest));
      const state = {
        version: 1,
        sessionId: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
        source: parsed.source,
        initial: parsed.initial,
        used: { club1: 0, knight1: 0 },
        tripCounter: 0,
        records: [],
        archives: archives.slice(-MAX_ARCHIVES),
        syncedAt: Date.now(),
        updatedAt: Date.now()
      };
      writeState(state);
      render();
      return { ok: true, source: state.source, initial: state.initial, remaining: getRemaining(state) };
    });
  }

  function syncFromManual(clubRaw, knightRaw) {
    const normalizeInput = function (value) {
      return String(value == null ? "" : value).trim().replace(/[，,\s]/g, "");
    };
    const clubText = normalizeInput(clubRaw);
    const knightText = normalizeInput(knightRaw);
    if (!clubText || !knightText) {
      return { ok: false, message: "請分別輸入棍棒兵與條頓騎士數量；沒有的兵種請填 0。" };
    }
    if (!/^\d+$/.test(clubText) || !/^\d+$/.test(knightText)) {
      return { ok: false, message: "兵力數量只能輸入非負整數，不能有小數或其他文字。" };
    }

    const club1 = safeNumber(clubText);
    const knight1 = safeNumber(knightText);
    if (club1 === null || knight1 === null) {
      return { ok: false, message: "兵力數量超出安全整數範圍，請重新確認輸入。" };
    }
    if (club1 === 0 && knight1 === 0) {
      return { ok: false, message: "棍棒兵與條頓騎士不能同時為 0，請確認本輪兵力。" };
    }

    let current = null;
    try { current = readState(); } catch (error) {
      return { ok: false, message: String(error && error.message || error) };
    }
    if (current && typeof confirm === "function" && !confirm(
      "目前已有本輪兵力及派兵紀錄。\n手動輸入會重設本輪兵力上限，並封存目前紀錄。\n\n棍棒兵：" + formatCount(club1) +
      "\n條頓騎士：" + formatCount(knight1) + "\n\n確定使用這組數量建立新一輪兵力嗎？"
    )) {
      return { ok: false, cancelled: true, message: "已取消手動設定，原本兵力帳本保持不變。" };
    }

    return withLock(function () {
      const latest = readState();
      const archives = latest ? latest.archives.slice() : [];
      if (latest) archives.push(archiveState(latest));
      const state = {
        version: 1,
        sessionId: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
        source: { mode: "manual" },
        initial: { club1: club1, knight1: knight1 },
        used: { club1: 0, knight1: 0 },
        tripCounter: 0,
        records: [],
        archives: archives.slice(-MAX_ARCHIVES),
        syncedAt: Date.now(),
        updatedAt: Date.now()
      };
      writeState(state);
      render();
      return { ok: true, source: state.source, initial: state.initial, remaining: getRemaining(state) };
    });
  }

  function getPlanRequirements(plan, tribe) {
    if (tribe !== "germanic") return { tracked: false, club1: 0, knight1: 0 };
    let club1 = 0;
    let knight1 = 0;
    if (plan && plan.mixed) {
      club1 = Number(plan.clubswingers);
      knight1 = Number(plan.teutonicKnights);
    } else if (plan && plan.u && plan.u.k === "club1") {
      club1 = Number(plan.n);
    } else if (plan && plan.u && plan.u.k === "knight1") {
      knight1 = Number(plan.n);
    } else {
      return { tracked: true, invalid: true, club1: 0, knight1: 0 };
    }
    if (!Number.isSafeInteger(club1) || club1 < 0 || !Number.isSafeInteger(knight1) || knight1 < 0) {
      return { tracked: true, invalid: true, club1: 0, knight1: 0 };
    }
    return { tracked: true, club1: club1, knight1: knight1 };
  }

  function compareWithAvailable(plan, tribe, state) {
    const required = getPlanRequirements(plan, tribe);
    if (!required.tracked) return { ok: true, tracked: false, required: required };
    if (required.invalid) {
      return { ok: false, message: "派兵方案的兵種或數量無法辨識，已阻擋派兵。", required: required };
    }
    if (!state) {
      return {
        ok: false,
        message: "尚未設定本輪兵力。請貼上 Travian 村莊完整頁面，或手動輸入棍棒兵與條頓騎士數量後才能派兵。",
        required: required
      };
    }
    const remaining = getRemaining(state);
    const clubShort = Math.max(0, required.club1 - remaining.club1);
    const knightShort = Math.max(0, required.knight1 - remaining.knight1);
    if (clubShort || knightShort) {
      const details = [];
      if (clubShort) details.push("棍棒兵需求 " + formatCount(required.club1) + "、剩餘 " + formatCount(remaining.club1) + "，超出 " + formatCount(clubShort) + " 隻");
      if (knightShort) details.push("條頓騎士需求 " + formatCount(required.knight1) + "、剩餘 " + formatCount(remaining.knight1) + "，超出 " + formatCount(knightShort) + " 隻");
      return {
        ok: false,
        reason: "insufficient",
        message: "兵力不足，這趟派兵已被阻擋。\n" + details.join("\n") + "\n\n計算結果保留原始數量，請調整方案或重新同步兵力。",
        required: required,
        remaining: remaining,
        deficits: { club1: clubShort, knight1: knightShort }
      };
    }
    return { ok: true, tracked: true, required: required, remaining: remaining };
  }

  function validatePlan(plan, tribe) {
    try {
      const state = readState();
      return compareWithAvailable(plan, tribe, state);
    } catch (error) {
      return { ok: false, message: "兵力帳本讀取失敗，為避免超額派兵，已阻擋派兵：" + String(error && error.message || error) };
    }
  }

  function reservePlan(plan, coord, tribe) {
    const required = getPlanRequirements(plan, tribe);
    if (!required.tracked) return { ok: true, tracked: false };
    if (required.invalid) return { ok: false, message: "派兵方案的兵種或數量無法辨識，已阻擋派兵。" };
    return withLock(function () {
      const state = readState();
      const check = compareWithAvailable(plan, tribe, state);
      if (!check.ok) return check;

      const now = Date.now();
      state.tripCounter = Number(state.tripCounter || 0) + 1;
      const record = {
        id: now.toString(36) + "-" + Math.random().toString(36).slice(2, 10),
        sequence: state.tripCounter,
        coord: String(coord.x) + "|" + String(coord.y),
        club1: required.club1,
        knight1: required.knight1,
        status: "pending",
        ts: now
      };
      state.used.club1 += required.club1;
      state.used.knight1 += required.knight1;
      state.records.push(record);
      state.records = state.records.slice(-MAX_RECORDS);
      state.updatedAt = now;
      writeState(state);
      render();
      return { ok: true, tracked: true, recordId: record.id, sequence: record.sequence, remaining: getRemaining(state) };
    });
  }

  function markOpened(recordId) {
    if (!recordId) return { ok: true };
    return withLock(function () {
      const state = readState();
      if (!state) return { ok: false, message: "找不到兵力帳本。" };
      const record = state.records.find(function (item) { return item.id === recordId; });
      if (!record) return { ok: false, message: "找不到本趟派兵紀錄。" };
      record.status = "opened";
      record.openedAt = Date.now();
      state.updatedAt = Date.now();
      writeState(state);
      render();
      return { ok: true };
    });
  }

  function rollbackReservation(recordId) {
    if (!recordId) return { ok: true };
    return withLock(function () {
      const state = readState();
      if (!state) return { ok: false, message: "找不到兵力帳本。" };
      const index = state.records.findIndex(function (item) { return item.id === recordId; });
      if (index < 0) return { ok: false, message: "找不到待復原的派兵紀錄。" };
      const record = state.records[index];
      if (record.status !== "pending") return { ok: false, message: "這筆紀錄已不在待開啟狀態，無法自動回滾。" };
      state.used.club1 = Math.max(0, state.used.club1 - record.club1);
      state.used.knight1 = Math.max(0, state.used.knight1 - record.knight1);
      state.records.splice(index, 1);
      if (record.sequence === state.tripCounter) state.tripCounter = Math.max(0, state.tripCounter - 1);
      state.updatedAt = Date.now();
      writeState(state);
      render();
      return { ok: true };
    });
  }

  function undoLast() {
    return withLock(function () {
      const state = readState();
      if (!state) return { ok: false, message: "尚未同步兵力。" };
      const record = state.records.slice().reverse().find(function (item) { return item.status === "opened" || item.status === "pending"; });
      if (!record) return { ok: false, message: "目前沒有可以復原的派兵扣除紀錄。" };
      state.used.club1 = Math.max(0, state.used.club1 - record.club1);
      state.used.knight1 = Math.max(0, state.used.knight1 - record.knight1);
      record.status = "cancelled";
      record.cancelledAt = Date.now();
      state.updatedAt = Date.now();
      writeState(state);
      render();
      return { ok: true, record: record, remaining: getRemaining(state) };
    });
  }

  function setStatus(message) {
    if (typeof document === "undefined") return;
    const el = document.getElementById("oasisTroopInventoryStatus");
    if (el) el.textContent = String(message || "");
  }

  function render() {
    if (typeof document === "undefined") return;
    let state = null;
    let readError = "";
    try { state = readState(); } catch (error) { readError = String(error && error.message || error); }

    const badge = document.getElementById("oasisTroopInventoryBadge");
    const source = document.getElementById("oasisTroopInventorySource");
    const tripCount = document.getElementById("oasisTroopInventoryTripCount");
    const history = document.getElementById("oasisTroopInventoryHistory");
    const undo = document.getElementById("oasisTroopInventoryUndoBtn");
    const clearDuplicates = document.getElementById("oasisTroopInventoryClearDuplicateBtn");
    const clearAllDuplicates = document.getElementById("oasisTroopInventoryClearAllDuplicateBtn");
    const details = document.getElementById("oasisTroopInventoryDetails");

    const remaining = state ? getRemaining(state) : null;
    const values = state ? {
      club1: { initial: state.initial.club1, used: state.used.club1, remaining: remaining.club1 },
      knight1: { initial: state.initial.knight1, used: state.used.knight1, remaining: remaining.knight1 }
    } : {
      club1: { initial: null, used: null, remaining: null },
      knight1: { initial: null, used: null, remaining: null }
    };

    [
      ["club1", "Club"],
      ["knight1", "TK"]
    ].forEach(function (entry) {
      const row = values[entry[0]];
      const initialEl = document.getElementById("oasisInventory" + entry[1] + "Initial");
      const usedEl = document.getElementById("oasisInventory" + entry[1] + "Used");
      const remainingEl = document.getElementById("oasisInventory" + entry[1] + "Remaining");
      if (initialEl) initialEl.textContent = row.initial == null ? "—" : formatCount(row.initial);
      if (usedEl) usedEl.textContent = row.used == null ? "—" : formatCount(row.used);
      if (remainingEl) remainingEl.textContent = row.remaining == null ? "—" : formatCount(row.remaining);
    });

    if (badge) {
      badge.textContent = readError ? "資料異常" : (state ? "已同步" : "尚未同步");
      badge.className = "oasis-inventory-badge " + (readError ? "is-error" : (state ? "is-ready" : "is-empty"));
    }
    if (source) {
      source.textContent = readError ? readError : (state
        ? (state.source.mode === "manual" ? "手動輸入兵力（未綁定村莊）" : state.source.player + " · " + state.source.village + "（" + state.source.coordinates + "）")
        : "請貼上完整軍隊頁面，或手動輸入棍棒兵與條頓騎士數量，建立本輪兵力上限。");
    }
    if (tripCount) {
      const totalTrips = state ? Number(state.tripCounter || 0) : 0;
      tripCount.textContent = state ? "本輪派兵趟次編號：" + formatCount(totalTrips) : "尚無派兵紀錄";
    }
    if (undo) {
      undo.disabled = !state || !state.records.some(function (item) { return item.status === "opened" || item.status === "pending"; });
    }
    if (clearDuplicates) {
      const syncTimestamp = state ? Number(state.syncedAt) : 0;
      const duplicateCount = state && Number.isFinite(syncTimestamp) && syncTimestamp > 0 &&
        typeof window.getOasisDispatchCountSince === "function"
          ? window.getOasisDispatchCountSince(syncTimestamp) : 0;
      clearDuplicates.disabled = !state || !Number.isFinite(syncTimestamp) || syncTimestamp <= 0 || duplicateCount <= 0;
      clearDuplicates.title = duplicateCount > 0
        ? "清除上次同步兵力之後的 " + formatCount(duplicateCount) + " 筆防重複座標紀錄"
        : "目前沒有上次同步兵力之後的防重複紀錄";
    }
    if (clearAllDuplicates) {
      const allDuplicateCount = typeof window.getOasisDispatchCount === "function"
        ? window.getOasisDispatchCount() : 0;
      clearAllDuplicates.disabled = allDuplicateCount <= 0;
      clearAllDuplicates.title = allDuplicateCount > 0
        ? "清除所有村莊目前有效的 " + formatCount(allDuplicateCount) + " 筆防重複座標紀錄"
        : "目前沒有有效的防重複紀錄";
    }
    if (details && !state && !readError) details.open = true;
    if (history) {
      if (!state || !state.records.length) {
        history.innerHTML = '<div class="oasis-inventory-history-empty">目前沒有派兵紀錄。</div>';
      } else {
        history.innerHTML = state.records.slice().reverse().slice(0, 5).map(function (item) {
          const statusLabel = item.status === "cancelled" ? "已撤銷" : (item.status === "opened" ? "已開啟派兵頁（待遊戲送出）" : "已預留／待開啟");
          return '<div class="oasis-inventory-history-row"><span>第 ' + formatCount(item.sequence) + ' 趟　(' + escapeHtml(item.coord) + ')</span><span>棍棒 ' +
            formatCount(item.club1) + '／TK ' + formatCount(item.knight1) + ' · ' + statusLabel + '</span></div>';
        }).join("");
      }
    }

    if (typeof window.refreshOasisDispatchAvailability === "function") {
      window.refreshOasisDispatchAvailability();
    }
  }

  function bindUI() {
    const paste = document.getElementById("oasisTroopInventoryPaste");
    const manualClub = document.getElementById("oasisTroopInventoryManualClub");
    const manualKnight = document.getElementById("oasisTroopInventoryManualKnight");
    const manualSync = document.getElementById("oasisTroopInventoryManualSyncBtn");
    const undo = document.getElementById("oasisTroopInventoryUndoBtn");
    const clearDuplicates = document.getElementById("oasisTroopInventoryClearDuplicateBtn");
    const clearAllDuplicates = document.getElementById("oasisTroopInventoryClearAllDuplicateBtn");

    function scrollToOasisInventoryAndPaste() {
      // Bring the live troop summary and the oasis target paste box into view together.
      const target = document.querySelector(".oasis-topflow") || document.getElementById("oasisTroopInventory");
      if (!target || typeof target.scrollIntoView !== "function") return;
      window.requestAnimationFrame(function () {
        target.scrollIntoView({ behavior: "smooth", block: "start", inline: "nearest" });
      });
    }

    function syncPastedArmy() {
      if (!paste || !String(paste.value || "").trim()) return;
      // AHK F7 uses this one-shot context to skip only the redundant confirmation.
      // Manual paste continues to use the normal confirmation path.
      const syncOptions = window.__ttArmySyncOptions && typeof window.__ttArmySyncOptions === "object"
        ? window.__ttArmySyncOptions : undefined;
      window.__ttArmySyncOptions = null;
      const result = syncFromText(paste.value, syncOptions);
      setStatus(result.message || (result.ok
        ? "✅ 已同步 " + result.source.village + "：棍棒兵 " + formatCount(result.initial.club1) + "、條頓騎士 " + formatCount(result.initial.knight1) + "。"
        : ""));
      if (result.ok) {
        paste.value = "";
        render();
        scrollToOasisInventoryAndPaste();
      }
    }

    if (paste) paste.addEventListener("paste", function () {
      // Wait until the browser has inserted the clipboard text before parsing it.
      window.setTimeout(syncPastedArmy, 0);
    });

    if (manualSync) manualSync.addEventListener("click", function () {
      const result = syncFromManual(manualClub ? manualClub.value : "", manualKnight ? manualKnight.value : "");
      setStatus(result.message || (result.ok
        ? "✅ 已手動設定本輪兵力：棍棒兵 " + formatCount(result.initial.club1) + "、條頓騎士 " + formatCount(result.initial.knight1) + "。"
        : ""));
      if (result.ok) {
        if (manualClub) manualClub.value = "";
        if (manualKnight) manualKnight.value = "";
        render();
        scrollToOasisInventoryAndPaste();
      }
    });

    if (undo) undo.addEventListener("click", function () {
      if (typeof confirm === "function" && !confirm("只在上一趟尚未於 Travian 遊戲內成功送出時復原。\n若攻擊已成功送出，請勿復原，否則會高估可用兵力。\n\n確定復原最近一次派兵扣除嗎？")) return;
      const result = undoLast();
      setStatus(result.ok
        ? "已復原最近一次扣除。棍棒兵剩餘 " + formatCount(result.remaining.club1) + "、TK 剩餘 " + formatCount(result.remaining.knight1) + "。"
        : result.message);
    });

    if (clearDuplicates) clearDuplicates.addEventListener("click", function () {
      const state = getSnapshot();
      const syncTimestamp = state ? Number(state.syncedAt) : 0;
      if (!state || !Number.isFinite(syncTimestamp) || syncTimestamp <= 0 ||
          typeof window.clearOasisDispatchesSince !== "function") {
        setStatus("目前沒有可用的兵力同步時間，或防重複紀錄模組尚未載入。沒有清除任何資料。");
        return;
      }
      const count = window.getOasisDispatchCountSince(syncTimestamp);
      if (!count) {
        render();
        setStatus("目前沒有上次貼上兵力之後的防重複座標紀錄。");
        return;
      }
      if (typeof confirm === "function" && !confirm(
        "確定清除上一次同步兵力之後產生的 " + formatCount(count) + " 筆防重複座標紀錄？\n\n只會清除本輪兵力同步時間之後的紀錄。\n較早的座標防重複紀錄、兵力上限、已扣除兵力及派兵趟次都會保留。"
      )) return;

      const result = window.clearOasisDispatchesSince(syncTimestamp);
      if (result.ok) {
        if (typeof window.refreshOasisDispatchAvailability === "function") {
          window.refreshOasisDispatchAvailability();
        }
        render();
        setStatus("✅ 已清除本輪 " + formatCount(result.removed) + " 筆防重複座標紀錄。兵力數量、已扣除兵力及派兵趟次均未變更。");
      } else {
        setStatus(result.message || "清除防重複紀錄失敗，資料未變更。");
      }
    });

    if (clearAllDuplicates) clearAllDuplicates.addEventListener("click", function () {
      if (typeof window.getOasisDispatchCount !== "function" ||
          typeof window.clearAllOasisDispatches !== "function") {
        setStatus("防重複紀錄模組尚未載入，沒有清除任何資料。");
        return;
      }
      const count = window.getOasisDispatchCount();
      if (!count) {
        render();
        setStatus("目前沒有有效的防重複座標紀錄。");
        return;
      }
      if (typeof confirm === "function" && !confirm(
        "確定清除全部 " + formatCount(count) + " 筆防重複座標紀錄？\n\n這會解除所有村莊、所有座標目前的 3 小時 30 分鐘重複派兵提醒。\n兵力庫存、已扣除兵力、復原紀錄及派兵趟次都不會變更。"
      )) return;

      const result = window.clearAllOasisDispatches();
      if (result.ok) {
        if (typeof window.refreshOasisDispatchAvailability === "function") {
          window.refreshOasisDispatchAvailability();
        }
        render();
        setStatus("✅ 已清除全部 " + formatCount(result.removed) + " 筆防重複座標紀錄。兵力庫存與派兵趟次均未變更。");
      } else {
        setStatus(result.message || "清除全部防重複紀錄失敗，資料未變更。");
      }
    });

    if (typeof window.addEventListener === "function") {
      window.addEventListener("storage", function (event) {
        if (event.key === STORAGE_KEY) render();
        if (event.key === "travianOasisDispatchLogV1") {
          render();
          if (typeof window.refreshOasisDispatchAvailability === "function") {
            window.refreshOasisDispatchAvailability();
          }
        }
      });
    }
    render();
  }

  window.OasisTroopInventory = {
    getSnapshot: getSnapshot,
    parseVillageArmy: parseVillageArmy,
    syncFromText: syncFromText,
    syncFromManual: syncFromManual,
    getPlanRequirements: getPlanRequirements,
    validatePlan: validatePlan,
    reservePlan: reservePlan,
    markOpened: markOpened,
    rollbackReservation: rollbackReservation,
    undoLast: undoLast,
    setStatus: setStatus,
    render: render
  };

  if (typeof document !== "undefined") bindUI();
})();