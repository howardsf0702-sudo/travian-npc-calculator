/* Travian Toolkit V548 — balance the five troop-production queues using checked NPC unit rows. */
(function () {
  'use strict';

  const byId = id => document.getElementById(id);
  const BUILDINGS = [
    { id: 'greatBarracks', name: '大兵營', column: 0, category: 'greatInfantry' },
    { id: 'greatStable', name: '大馬場', column: 1, category: 'greatCavalry' },
    { id: 'barracks', name: '兵營', column: 2, category: 'infantry' },
    { id: 'stable', name: '馬場', column: 3, category: 'cavalry' },
    { id: 'workshop', name: '工廠', column: 4, category: 'siege' }
  ];
  const LARGE_INFANTRY = new Set([
    'club2','spear2','scout2','axeman2',
    'phalanx2','swordsman2',
    'imperian2','legionnaire2','praetorian2'
  ]);
  const LARGE_CAVALRY = new Set([
    'knight2',
    'theutates2','druid2','haeduan2',
    'imperatoris2','caesaris2'
  ]);
  const SIEGE_KEYS = new Set(['ram','catapult','firecatapult']);
  const RESOURCE_KEYS = ['w','c','i','g'];
  const RESOURCE_LABELS = { w: '木材', c: '泥磚', i: '鐵', g: '糧食' };

  const fmt = value => Math.round(Number(value) || 0).toLocaleString('zh-TW');
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
  function formatDuration(seconds) {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    return String(hours).padStart(2, '0') + ':' +
      String(minutes).padStart(2, '0') + ':' +
      String(secs).padStart(2, '0');
  }

  function parseQueueCell(value) {
    const token = String(value ?? '').trim();
    if (/^[-\u2013\u2014\u2212]$/.test(token)) {
      return { known: true, idle: true, seconds: 0, raw: token };
    }
    const match = token.match(/^(\d{1,5}):([0-5]\d):([0-5]\d)$/);
    if (match) {
      return {
        known: true,
        idle: false,
        seconds: Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]),
        raw: token
      };
    }
    return { known: false, idle: false, seconds: null, raw: token };
  }

  function classifyCandidate(candidate) {
    const key = String(candidate?.key || candidate?.k || '');
    if (!key || key === 'settler') return null;
    if (LARGE_INFANTRY.has(key)) return 'greatInfantry';
    if (LARGE_CAVALRY.has(key)) return 'greatCavalry';
    if (SIEGE_KEYS.has(key)) return 'siege';
    if (key.endsWith('2')) return null;
    if (candidate.type === 'inf') return 'infantry';
    if (candidate.type === 'cav') return 'cavalry';
    return null;
  }

  function groupCandidates(candidates) {
    const groups = Object.fromEntries(BUILDINGS.map(building => [building.id, []]));
    for (const original of Array.isArray(candidates) ? candidates : []) {
      const candidate = { ...original };
      const category = candidate.category || classifyCandidate(candidate);
      const building = BUILDINGS.find(item => item.category === category);
      if (!building) continue;
      candidate.key = String(candidate.key || candidate.k || '');
      candidate.name = String(candidate.name || candidate.n || candidate.key);
      candidate.time = Number(candidate.time ?? candidate.t);
      candidate.costs = candidate.costs || {
        w: Number(candidate.w), c: Number(candidate.c),
        i: Number(candidate.i), g: Number(candidate.g)
      };
      if (!candidate.key || !Number.isFinite(candidate.time) || candidate.time <= 0) continue;
      if (!RESOURCE_KEYS.every(key => Number.isFinite(Number(candidate.costs[key])) && Number(candidate.costs[key]) >= 0)) continue;
      groups[building.id].push(candidate);
    }
    for (const group of Object.values(groups)) {
      group.sort((a, b) => (a.time - b.time) || (a.key.localeCompare(b.key)));
    }
    return groups;
  }

  function buildPlan(snapshot, candidates) {
    const queue = snapshot?.activeQueue;
    if (!queue || !Array.isArray(queue.cells) || queue.cells.length < 6) {
      return { ok: false, reason: '目前村莊沒有可配對的六欄訓練資料。' };
    }
    const villageData = snapshot.villageData || {};
    const village = String(villageData.village || queue.village || '目前村莊');
    const resources = {
      w: Number(villageData.stocks?.wood),
      c: Number(villageData.stocks?.clay),
      i: Number(villageData.stocks?.iron),
      g: Number(villageData.stocks?.crop)
    };
    const missingResources = RESOURCE_KEYS.filter(key => !Number.isFinite(resources[key]) || resources[key] < 0);
    if (missingResources.length) {
      return {
        ok: false,
        reason: '目前村莊缺少可辨識的' + missingResources.map(key => RESOURCE_LABELS[key]).join('、') + '存量，暫時不能計算資源上限。',
        village
      };
    }

    const lines = BUILDINGS.map(building => {
      const parsed = parseQueueCell(queue.cells[building.column]);
      return {
        ...building,
        raw: parsed.raw,
        known: parsed.known,
        idle: parsed.idle,
        seconds: parsed.seconds,
        candidate: null,
        quantity: 0,
        addedSeconds: 0,
        finishSeconds: parsed.seconds
      };
    });
    const knownLines = lines.filter(line => line.known);
    if (!knownLines.length) return { ok: false, reason: '五條生產線都沒有可辨識的倒數資料。', village };
    const referenceTime = Math.max(...knownLines.map(line => line.seconds));
    if (referenceTime <= 0) {
      return {
        ok: false,
        reason: '目前五條生產線都沒有正在訓練的倒數；需要至少一條非醫院生產線作為平衡基準。',
        village,
        lines
      };
    }

    const groups = groupCandidates(candidates);
    const adjustable = knownLines.filter(line =>
      line.seconds < referenceTime && groups[line.id]?.length
    );
    if (!adjustable.length) {
      return {
        ok: true,
        village,
        resources,
        referenceTime,
        targetTime: referenceTime,
        finalSpread: referenceTime - Math.min(...knownLines.map(line => line.seconds)),
        used: { w: 0, c: 0, i: 0, g: 0 },
        remaining: { ...resources },
        lines: lines.map(line => ({
          ...line,
          reason: !line.known ? '原始標記「' + line.raw + '」無法判讀，略過' :
            line.seconds === referenceTime ? '目前最長排程基準' : 'NPC 區尚未勾選此建築可訓練的兵種'
        })),
        recommendations: [],
        message: '目前沒有可用的已勾選兵種能延長較短的生產線。請確認 NPC 區已勾選大兵營／大馬場／兵營／馬場／工廠對應兵種。'
      };
    }

    function evaluate(target) {
      let best = null;
      const chosen = new Array(adjustable.length);
      function visit(index) {
        if (index < adjustable.length) {
          const options = groups[adjustable[index].id] || [];
          for (const option of options) {
            chosen[index] = option;
            visit(index + 1);
          }
          return;
        }

        const used = { w: 0, c: 0, i: 0, g: 0 };
        const selectedLines = [];
        for (let i = 0; i < adjustable.length; i++) {
          const line = adjustable[i];
          const unit = chosen[i];
          const quantity = Math.max(0, Math.floor((target - line.seconds) / unit.time));
          const lineCosts = {};
          for (const key of RESOURCE_KEYS) {
            lineCosts[key] = quantity * Number(unit.costs[key]);
            used[key] += lineCosts[key];
          }
          selectedLines.push({
            id: line.id,
            candidate: unit,
            quantity,
            addedSeconds: quantity * unit.time,
            finishSeconds: line.seconds + quantity * unit.time,
            costs: lineCosts
          });
        }
        if (RESOURCE_KEYS.some(key => used[key] > resources[key])) return;

        const finals = lines.filter(line => line.known).map(line => {
          const selected = selectedLines.find(item => item.id === line.id);
          return selected ? selected.finishSeconds : line.seconds;
        });
        const minFinish = Math.min(...selectedLines.map(line => line.finishSeconds));
        const maxFinish = Math.max(...finals);
        const spread = maxFinish - minFinish;
        const resourceScore = RESOURCE_KEYS.reduce((sum, key) =>
          sum + (resources[key] > 0 ? used[key] / resources[key] : (used[key] > 0 ? 1000000 : 0)), 0);
        const score = { minFinish, spread, resourceScore };
        const better = !best ||
          score.minFinish > best.score.minFinish ||
          (score.minFinish === best.score.minFinish && score.spread < best.score.spread) ||
          (score.minFinish === best.score.minFinish && score.spread === best.score.spread && score.resourceScore < best.score.resourceScore);
        if (better) best = { target, used, selectedLines, score };
      }
      visit(0);
      return best;
    }

    let low = Math.min(...adjustable.map(line => line.seconds));
    let high = referenceTime;
    while (low < high) {
      const middle = Math.floor((low + high + 1) / 2);
      if (evaluate(middle)) low = middle;
      else high = middle - 1;
    }
    const best = evaluate(low);
    if (!best) return { ok: false, reason: '目前資源不足，無法組成可執行的訓練建議。', village };

    const selectedById = new Map(best.selectedLines.map(item => [item.id, item]));
    const plannedLines = lines.map(line => {
      const selected = selectedById.get(line.id);
      if (selected) {
        return {
          ...line,
          candidate: selected.candidate,
          quantity: selected.quantity,
          addedSeconds: selected.addedSeconds,
          finishSeconds: selected.finishSeconds,
          costs: selected.costs,
          reason: selected.quantity > 0 ? '可追加訓練' : '單隻訓練時間過長或已接近目標，不建議硬塞一隻'
        };
      }
      if (!line.known) return { ...line, reason: '原始標記「' + line.raw + '」無法判讀，略過' };
      if (line.seconds === referenceTime) return { ...line, reason: '目前最長排程基準' };
      return { ...line, reason: 'NPC 區尚未勾選此建築可訓練的兵種' };
    });

    const remaining = {};
    for (const key of RESOURCE_KEYS) remaining[key] = resources[key] - best.used[key];
    const recommendations = plannedLines.filter(line => line.quantity > 0).map(line => ({
      building: line.name,
      buildingId: line.id,
      key: line.candidate.key,
      name: line.candidate.name,
      tribe: line.candidate.tribe,
      quantity: line.quantity,
      timePerUnit: line.candidate.time,
      costs: { ...line.candidate.costs },
      totalCosts: { ...line.costs },
      finishSeconds: line.finishSeconds
    }));
    const finalTimes = plannedLines.filter(line => line.known).map(line => line.finishSeconds);
    const finalMinimum = Math.min(...finalTimes);
    const finalSpread = Math.max(...finalTimes) - finalMinimum;
    return {
      ok: true,
      village,
      resources,
      referenceTime,
      targetTime: finalMinimum,
      finalSpread,
      used: best.used,
      remaining,
      lines: plannedLines,
      recommendations,
      message: recommendations.length
        ? '建議已依同村資源上限最佳化；數量使用 NPC 勾選列的單隻成本與秒／隻，沒有額外乘算。'
        : '目前庫存或單隻訓練時間限制，沒有適合追加的整數兵量；不建議為了追時間而超過最長排程。'
    };
  }

  function readSelectedNpcCandidates() {
    if (typeof TRIBES === 'undefined') return [];
    const tribe = byId('tribe')?.value || 'germanic';
    const tribeData = TRIBES[tribe];
    if (!tribeData || !Array.isArray(tribeData.units)) return [];
    const rows = document.querySelectorAll('#units .unitrow');
    const candidates = [];
    rows.forEach(row => {
      if (!row.querySelector('.check')?.checked) return;
      const key = row.dataset.k;
      const definition = tribeData.units.find(unit => unit.k === key);
      if (!definition) return;
      const category = classifyCandidate({ key, type: definition.type });
      if (!category) return;
      const readNumber = selector => Number(row.querySelector(selector)?.value);
      const time = readNumber('.t');
      const w = readNumber('.w');
      const c = readNumber('.c');
      const i = readNumber('.i');
      const g = Number(definition.g);
      if (![time, w, c, i, g].every(Number.isFinite) || time <= 0 || [w,c,i,g].some(value => value < 0)) return;
      candidates.push({
        key,
        name: row.querySelector('.name')?.value || definition.n,
        tribe,
        category,
        time,
        costs: { w, c, i, g }
      });
    });
    return candidates;
  }

  function renderPlan(plan) {
    if (!plan.ok) {
      return '<div class="train-queue-optimizer-empty">' + escapeHtml(plan.reason) + '</div>';
    }
    const timeRows = plan.lines.map(line => {
      const current = line.known ? (line.idle ? '閒置 00:00:00' : formatDuration(line.seconds)) : '—';
      const unit = line.candidate ? escapeHtml(line.candidate.name) : '—';
      const quantity = line.quantity ? fmt(line.quantity) : '—';
      const predicted = line.known ? formatDuration(line.finishSeconds) : '—';
      const status = line.reason || '';
      return '<tr>' +
        '<td><b>' + escapeHtml(line.name) + '</b></td>' +
        '<td>' + current + '</td>' +
        '<td>' + unit + '</td>' +
        '<td class="train-queue-optimizer-qty">' + quantity + '</td>' +
        '<td>' + predicted + '</td>' +
        '<td class="train-queue-optimizer-note">' + escapeHtml(status) + '</td>' +
        '</tr>';
    }).join('');
    const used = RESOURCE_KEYS.map(key => RESOURCE_LABELS[key] + ' ' + fmt(plan.used[key])).join('／');
    const remaining = RESOURCE_KEYS.map(key => RESOURCE_LABELS[key] + ' ' + fmt(plan.remaining[key])).join('／');
    const recCount = plan.recommendations.length;
    const applyButton = recCount
      ? '<button type="button" class="train-queue-optimizer-apply primary" id="trainQueueApplyBtn">將建議帶入訓練計算器（' + recCount + ' 條）</button>'
      : '<span class="train-queue-optimizer-no-apply">目前沒有可套用的追加兵量</span>';
    return '<div class="train-queue-optimizer-summary">' +
      '<div><span>目前最長排程</span><b>' + formatDuration(plan.referenceTime) + '</b></div>' +
      '<div><span>平衡目標</span><b>' + formatDuration(plan.targetTime) + '</b></div>' +
      '<div><span>調整後時間差</span><b>' + formatDuration(plan.finalSpread) + '</b></div>' +
      '</div>' +
      '<div class="train-queue-optimizer-table-wrap"><table class="train-queue-optimizer-table">' +
      '<thead><tr><th>生產線</th><th>目前倒數</th><th>建議兵種</th><th>數量</th><th>預估完成</th><th>說明</th></tr></thead>' +
      '<tbody>' + timeRows + '</tbody></table></div>' +
      '<div class="train-queue-optimizer-resource"><b>預計消耗：</b>' + used + '<br><b>預計剩餘：</b>' + remaining + '</div>' +
      '<div class="train-queue-optimizer-message">' + escapeHtml(plan.message) + '</div>' +
      '<div class="train-queue-optimizer-actions">' +
      '<button type="button" class="secondary" id="trainQueueRecalcBtn">重新讀取 NPC 勾選並計算</button>' +
      applyButton +
      '</div>' +
      '<div class="train-queue-optimizer-footnote">只使用 NPC 區目前已勾選的兵種列及其可編輯成本、秒／隻；大兵營／大馬場對應「大」兵種列，該列資料已含自身設定，不重複乘以 3。醫院時間完全排除；「•」等非時間標記不推測用途，先略過。</div>';
  }

  let lastPlan = null;
  let lastSnapshot = null;
  window.__ttBuildTrainingQueuePlan = buildPlan;
  window.__ttClassifyTrainingCandidate = classifyCandidate;

  window.__ttUpdateTrainingQueuePlanner = function (snapshot) {
    if (snapshot) lastSnapshot = snapshot;
    if (!lastSnapshot) return null;
    const root = byId('trainQueueOptimizerContent');
    const badge = byId('trainQueueOptimizerBadge');
    if (!root) return null;
    const candidates = readSelectedNpcCandidates();
    lastPlan = buildPlan(lastSnapshot, candidates);
    root.innerHTML = renderPlan(lastPlan);
    if (badge) {
      badge.textContent = lastPlan.ok
        ? (lastPlan.recommendations.length ? '已產生訓練建議' : '已完成分析')
        : '資料不足';
      badge.className = 'train-queue-optimizer-badge ' +
        (lastPlan.ok ? (lastPlan.recommendations.length ? 'is-ready' : 'is-warning') : 'is-warning');
    }
    return lastPlan;
  };

  if (typeof document.addEventListener === 'function') {
    document.addEventListener('click', event => {
      if (event.target.closest('#trainQueueRecalcBtn')) {
        window.__ttUpdateTrainingQueuePlanner(lastSnapshot);
      }
      if (event.target.closest('#trainQueueApplyBtn')) {
        if (!lastPlan?.ok || !lastPlan.recommendations.length) return;
        if (typeof window.__travianImportNpcPlan !== 'function') {
          alert('訓練計算器尚未載入，請重新整理頁面後再試。');
          return;
        }
        const tribe = lastPlan.recommendations[0].tribe || (byId('tribe')?.value || 'germanic');
        const units = lastPlan.recommendations.map(item => ({
          unit: item.key,
          qty: item.quantity,
          costs: { ...item.costs }
        }));
        window.__travianImportNpcPlan({
          tribe,
          units,
          available: {
            w: lastPlan.resources.w,
            c: lastPlan.resources.c,
            i: lastPlan.resources.i,
            g: lastPlan.resources.g
          },
          note: lastPlan.village + ' 的排程平衡建議已帶入。'
        });
      }
    });
  }
})();