/* Travian Toolkit V750 — multi-village AHK training quick-fill and two-stage queue balancing. */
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

  const TRAVIAN_BUILDING_IDS = {
    greatBarracks: 29,
    greatStable: 30,
    barracks: 19,
    stable: 20,
    workshop: 21
  };
  const TRAVIAN_UNIT_FIELDS = {
    germanic: {
      club1: 't1', spear: 't2', axeman: 't3', teutonicScout: 't4',
      scout: 't5', knight1: 't6', ram: 't7', catapult: 't8',
      club2: 't1', spear2: 't2', axeman2: 't3', knight2: 't6'
    },
    gaul: {
      phalanx: 't1', swordsman: 't2', theutates: 't3', druid: 't4',
      haeduan: 't5', ram: 't7', catapult: 't8',
      phalanx2: 't1', swordsman2: 't2', theutates2: 't3',
      druid2: 't4', haeduan2: 't5'
    },
    roman: {
      imperian: 't1', legionnaire: 't2', praetorian: 't3',
      imperatoris: 't4', caesaris: 't5', ram: 't7', firecatapult: 't8',
      imperian2: 't1', legionnaire2: 't2', praetorian2: 't3',
      imperatoris2: 't4', caesaris2: 't5'
    }
  };

  const LARGE_INFANTRY = new Set([
    'club2','spear2','axeman2',
    'phalanx2','swordsman2',
    'imperian2','legionnaire2','praetorian2'
  ]);
  const LARGE_CAVALRY = new Set([
    'knight2','scout2',
    'theutates2','druid2','haeduan2',
    'imperatoris2','caesaris2'
  ]);
  const SIEGE_KEYS = new Set(['ram','catapult','firecatapult']);
  const RESOURCE_KEYS = ['w','c','i','g'];
  const RESOURCE_LABELS = { w: '木材', c: '泥磚', i: '鐵', g: '糧食' };
  const BUILDING_LEVELS_STORAGE_KEY = 'travian_training_building_levels_v1';
  const LAST_USED_BUILDING_LEVELS_STORAGE_KEY = 'travian_training_building_levels_last_used_v1';
  const WORLD_SPEED_STORAGE_KEY = 'travian_training_world_speed_v1';
  const WORLD_SPEEDS = new Set([1, 2, 3, 5, 10]);

  // The troop table stores x2 / level-20 reference seconds. Each building
  // level changes training time by 10% multiplicatively; world speed divides it.
  function trainingTimeAtSettings(baseTime20X2, buildingLevel, worldSpeed = 2) {
    const base = Number(baseTime20X2);
    const level = Number(buildingLevel);
    const speed = Number(worldSpeed);
    if (!Number.isFinite(base) || base <= 0 ||
        !Number.isInteger(level) || level < 1 || level > 20 ||
        !WORLD_SPEEDS.has(speed)) return null;
    return base * Math.pow(0.9, level - 20) * (2 / speed);
  }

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

  function groupCandidates(candidates, buildingLevels, worldSpeed) {
    const groups = Object.fromEntries(BUILDINGS.map(building => [building.id, []]));
    for (const original of Array.isArray(candidates) ? candidates : []) {
      const candidate = { ...original };
      const category = candidate.category || classifyCandidate(candidate);
      const building = BUILDINGS.find(item => item.category === category);
      if (!building) continue;
      const buildingLevel = Number(buildingLevels?.[building.id]);
      if (!Number.isInteger(buildingLevel) || buildingLevel < 1 || buildingLevel > 20) continue;
      candidate.key = String(candidate.key || candidate.k || '');
      candidate.name = String(candidate.name || candidate.n || candidate.key);
      const baseTime20X2 = Number(candidate.time ?? candidate.t);
      candidate.baseTime20X2 = baseTime20X2;
      candidate.buildingLevel = buildingLevel;
      candidate.time = trainingTimeAtSettings(baseTime20X2, buildingLevel, worldSpeed);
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

  function buildPlan(snapshot, candidates, settings = {}) {
    const queue = snapshot?.activeQueue;
    if (!queue || !Array.isArray(queue.cells) || queue.cells.length < 6) {
      return { ok: false, reason: '目前村莊沒有可配對的六欄訓練資料。' };
    }
    const rawLevels = settings?.buildingLevels || {};
    const missingBuildings = BUILDINGS.filter(building => {
      const raw = rawLevels[building.id];
      return raw == null || String(raw).trim() === '' ||
        !Number.isInteger(Number(raw)) || Number(raw) < 0 || Number(raw) > 20;
    });
    if (missingBuildings.length) {
      return {
        ok: false,
        reason: '請先設定五座生產建築的實際等級（0 代表未建造）：' +
          missingBuildings.map(building => building.name).join('、') + '。'
      };
    }
    const buildingLevels = Object.fromEntries(BUILDINGS.map(building =>
      [building.id, Number(rawLevels[building.id])]
    ));
    const worldSpeed = Number(settings?.worldSpeed);
    if (!WORLD_SPEEDS.has(worldSpeed)) {
      return { ok: false, reason: '請選擇正確的世界速度：x1、x2、x3、x5 或 x10。' };
    }
    const villageData = snapshot.villageData || {};
    const village = String(villageData.village || queue.village || '目前村莊');
    const stockFields = {
      w: byId('trainStockWood'), c: byId('trainStockClay'),
      i: byId('trainStockIron'), g: byId('trainStockCrop')
    };
    const sourceStocks = {
      w: villageData.stocks?.wood, c: villageData.stocks?.clay,
      i: villageData.stocks?.iron, g: villageData.stocks?.crop
    };
    const resources = Object.fromEntries(RESOURCE_KEYS.map(key => {
      const imported = sourceStocks[key];
      const manual = stockFields[key]?.value;
      const manualOverride = stockFields[key]?.dataset?.ttManualOverride === 'true';
      const value = manualOverride
        ? Number(manual)
        : imported != null && Number.isFinite(Number(imported))
          ? Number(imported) : Number(manual);
      return [key, value];
    }));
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
        buildingLevel: buildingLevels[building.id],
        raw: parsed.raw,
        known: parsed.known,
        idle: parsed.idle,
        seconds: parsed.seconds,
        candidate: null,
        quantity: 0,
        phaseOneQuantity: 0,
        phaseTwoQuantity: 0,
        addedSeconds: 0,
        finishSeconds: parsed.seconds
      };
    });
    const knownLines = lines.filter(line => line.known);
    if (!knownLines.length) return { ok: false, reason: '五條生產線都沒有可辨識的倒數資料。', village };

    const referenceTime = Math.max(...knownLines.map(line => line.seconds));
    const groups = groupCandidates(candidates, buildingLevels, worldSpeed);
    const zeroCosts = () => ({ w: 0, c: 0, i: 0, g: 0 });
    const addCosts = (a, b) => ({
      w: a.w + b.w, c: a.c + b.c, i: a.i + b.i, g: a.g + b.g
    });
    const fitsBudget = (used, budget) =>
      RESOURCE_KEYS.every(key => used[key] <= budget[key]);

    // Stage 1: bring every shorter, trainable queue as close as possible to
    // the longest existing queue without spending more than current stocks.
    const adjustable = knownLines.filter(line =>
      referenceTime > 0 && line.seconds < referenceTime && groups[line.id]?.length
    );
    let firstBest = null;
    const firstById = new Map();
    let firstUsed = zeroCosts();

    if (adjustable.length) {
      function evaluateFirst(target) {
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

          const used = zeroCosts();
          const selectedLines = [];
          for (let i = 0; i < adjustable.length; i++) {
            const line = adjustable[i];
            const unit = chosen[i];
            const quantity = Math.max(0, Math.floor((target - line.seconds) / unit.time));
            const lineCosts = zeroCosts();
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
          if (!fitsBudget(used, resources)) return;

          const selectedById = new Map(selectedLines.map(item => [item.id, item]));
          const finalTimes = knownLines.map(line =>
            selectedById.get(line.id)?.finishSeconds ?? line.seconds
          );
          const minFinish = Math.min(...selectedLines.map(item => item.finishSeconds));
          const spread = Math.max(...finalTimes) - Math.min(...finalTimes);
          // Keep more stock for Stage 2 when Stage 1 timing results are equivalent.
          const resourceScore = RESOURCE_KEYS.reduce((sum, key) =>
            sum + (resources[key] > 0 ? used[key] / resources[key] : 0), 0);
          const better = !best ||
            minFinish > best.score.minFinish ||
            (minFinish === best.score.minFinish && spread < best.score.spread) ||
            (minFinish === best.score.minFinish && spread === best.score.spread && resourceScore < best.score.resourceScore);
          if (better) best = {
            target,
            used,
            selectedLines,
            score: { minFinish, spread, resourceScore }
          };
        }
        visit(0);
        return best;
      }

      let low = Math.min(...adjustable.map(line => line.seconds));
      let high = referenceTime;
      while (low < high) {
        const middle = Math.floor((low + high + 1) / 2);
        if (evaluateFirst(middle)) low = middle;
        else high = middle - 1;
      }
      firstBest = evaluateFirst(low);
      if (firstBest) {
        firstUsed = firstBest.used;
        firstBest.selectedLines.forEach(item => firstById.set(item.id, item));
      }
    }

    const remainingAfterFirst = {};
    for (const key of RESOURCE_KEYS) remainingAfterFirst[key] = resources[key] - firstUsed[key];

    // Stage 2: use the NPC balanced-mode priority on the stocks left by Stage 1:
    // minimize total remaining resources first, then finish-time spread, then maximize
    // total added training time. Counts are tested immediately below / above a shared
    // target time so integer troop quantities stay close to a synchronized schedule.
    const eligible = knownLines.filter(line => groups[line.id]?.length);
    const baseRows = eligible.map(line => {
      const first = firstById.get(line.id);
      return {
        line,
        baseFinish: first ? first.finishSeconds : line.seconds,
        first,
        options: first && first.quantity > 0 ? [first.candidate] : groups[line.id]
      };
    });

    let secondBest = null;
    if (baseRows.length) {
      function isBetterSecond(candidate, best) {
        if (!best) return true;
        if (candidate.leftover !== best.leftover) return candidate.leftover < best.leftover;
        if (candidate.spread !== best.spread) return candidate.spread < best.spread;
        if (candidate.totalTime !== best.totalTime) return candidate.totalTime > best.totalTime;
        return false;
      }

      const baseRowIndexById = new Map(baseRows.map((row, rowIndex) => [row.line.id, rowIndex]));
      const minTarget = Math.min(...baseRows.map(row => row.baseFinish));

      function searchSecondCandidates(index, chosen) {
        if (index < baseRows.length) {
          for (const option of baseRows[index].options) {
            chosen[index] = option;
            searchSecondCandidates(index + 1, chosen);
          }
          return;
        }

        let maxTarget = Infinity;
        for (let i = 0; i < baseRows.length; i++) {
          const unit = chosen[i];
          let maxCount = 1000000;
          let hasResourceCost = false;
          for (const key of RESOURCE_KEYS) {
            const unitCost = Number(unit.costs[key]);
            if (unitCost > 0) {
              hasResourceCost = true;
              maxCount = Math.min(maxCount, Math.floor(remainingAfterFirst[key] / unitCost));
            }
          }
          if (!hasResourceCost) maxCount = 100000;
          maxTarget = Math.min(maxTarget, baseRows[i].baseFinish + Math.max(0, maxCount) * unit.time);
        }
        let combinationBest = null;

        // Evaluate with scalar accumulators first. Materialize result objects only
        // when a candidate improves the current best, reducing GC during target scans.
        function evaluateSecond(counts, best) {
          let usedW = 0;
          let usedC = 0;
          let usedI = 0;
          let usedG = 0;
          let totalTime = 0;

          for (let i = 0; i < baseRows.length; i++) {
            const unit = chosen[i];
            const quantity = counts[i];
            usedW += quantity * Number(unit.costs.w);
            usedC += quantity * Number(unit.costs.c);
            usedI += quantity * Number(unit.costs.i);
            usedG += quantity * Number(unit.costs.g);
            totalTime += quantity * unit.time;
          }

          if (usedW > remainingAfterFirst.w || usedC > remainingAfterFirst.c ||
              usedI > remainingAfterFirst.i || usedG > remainingAfterFirst.g) return null;

          const leftover =
            remainingAfterFirst.w - usedW +
            remainingAfterFirst.c - usedC +
            remainingAfterFirst.i - usedI +
            remainingAfterFirst.g - usedG;
          let minFinish = Infinity;
          let maxFinish = -Infinity;
          for (const line of knownLines) {
            const rowIndex = baseRowIndexById.get(line.id);
            const finish = rowIndex == null
              ? line.seconds
              : baseRows[rowIndex].baseFinish + counts[rowIndex] * chosen[rowIndex].time;
            if (finish < minFinish) minFinish = finish;
            if (finish > maxFinish) maxFinish = finish;
          }
          const spread = maxFinish - minFinish;
          const better = !best ||
            leftover < best.leftover ||
            (leftover === best.leftover && spread < best.spread) ||
            (leftover === best.leftover && spread === best.spread && totalTime > best.totalTime);
          if (!better) return null;

          const selectedLines = [];
          for (let i = 0; i < baseRows.length; i++) {
            const row = baseRows[i];
            const unit = chosen[i];
            const quantity = counts[i];
            const lineCosts = {
              w: quantity * Number(unit.costs.w),
              c: quantity * Number(unit.costs.c),
              i: quantity * Number(unit.costs.i),
              g: quantity * Number(unit.costs.g)
            };
            const phaseOneCosts = row.first?.costs || zeroCosts();
            selectedLines.push({
              id: row.line.id,
              candidate: unit,
              phaseOneQuantity: row.first?.quantity || 0,
              phaseTwoQuantity: quantity,
              quantity: (row.first?.quantity || 0) + quantity,
              phaseOneCosts,
              phaseTwoCosts: lineCosts,
              costs: addCosts(phaseOneCosts, lineCosts),
              finishSeconds: row.baseFinish + quantity * unit.time
            });
          }
          return {
            used: { w: usedW, c: usedC, i: usedI, g: usedG },
            selectedLines,
            leftover,
            spread,
            totalTime
          };
        }

        const counts = new Array(baseRows.length);
        function visitNear(index, target) {
          if (index === baseRows.length) {
            const candidate = evaluateSecond(counts, combinationBest);
            if (candidate) combinationBest = candidate;
            return;
          }
          const row = baseRows[index];
          const raw = (target - row.baseFinish) / chosen[index].time;
          const floorCount = Math.min(1000000, Math.max(0, Math.floor(raw)));
          const ceilCount = Math.min(1000000, Math.max(0, Math.ceil(raw)));
          counts[index] = floorCount;
          visitNear(index + 1, target);
          if (ceilCount !== floorCount) {
            counts[index] = ceilCount;
            visitNear(index + 1, target);
          }
        }
        function near(target) {
          visitNear(0, target);
        }

        // NPC-style coarse scan, followed by a one-second refinement around the
        // best common finish time. Cap the coarse pass to keep large villages responsive.
        const span = Math.max(0, maxTarget - minTarget);
        const step = Math.max(30, Math.ceil(span / 4000 / 30) * 30);
        for (let target = minTarget; target <= maxTarget; target += step) near(target);
        near(maxTarget);

        if (combinationBest) {
          const center = Math.round(combinationBest.selectedLines.reduce(
            (sum, item) => sum + item.finishSeconds, 0
          ) / combinationBest.selectedLines.length);
          const fineStart = Math.max(minTarget, center - 300);
          const fineEnd = Math.min(maxTarget, center + 300);
          for (let target = fineStart; target <= fineEnd; target++) near(target);
          if (isBetterSecond(combinationBest, secondBest)) secondBest = combinationBest;
        }
      }

      searchSecondCandidates(0, new Array(baseRows.length));
    }

    const secondById = new Map((secondBest?.selectedLines || []).map(item => [item.id, item]));
    const secondUsed = secondBest?.used || zeroCosts();
    const totalUsed = addCosts(firstUsed, secondUsed);
    const remaining = {};
    for (const key of RESOURCE_KEYS) remaining[key] = resources[key] - totalUsed[key];

    const plannedLines = lines.map(line => {
      const second = secondById.get(line.id);
      const first = firstById.get(line.id);
      if (second) {
        const quantity = second.quantity;
        return {
          ...line,
          candidate: second.candidate,
          quantity,
          phaseOneQuantity: second.phaseOneQuantity,
          phaseTwoQuantity: second.phaseTwoQuantity,
          addedSeconds: quantity * second.candidate.time,
          finishSeconds: second.finishSeconds,
          costs: second.costs,
          reason: second.phaseTwoQuantity > 0
            ? (second.phaseOneQuantity > 0 ? '先補齊原排程，再同步追加' : '剩餘資源同步追加')
            : (second.phaseOneQuantity > 0 ? '已補齊原有排程' : '不需追加或資源不足')
        };
      }
      if (line.buildingLevel === 0) return { ...line, reason: '建築物未建造（0 級），保留既有倒數、不追加訓練' };
      if (!line.known) return { ...line, reason: '原始標記「' + line.raw + '」無法判讀，略過' };
      if (groups[line.id]?.length) return { ...line, reason: '目前沒有可執行的追加兵量' };
      if (line.seconds === referenceTime && referenceTime > 0) return { ...line, reason: '目前最長排程基準' };
      return { ...line, reason: '排程兵種設定尚未勾選此建築可訓練的兵種' };
    });

    const recommendations = plannedLines.filter(line => line.quantity > 0).map(line => ({
      building: line.name,
      buildingId: line.id,
      key: line.candidate.key,
      name: line.candidate.name,
      tribe: line.candidate.tribe,
      quantity: line.quantity,
      phaseOneQuantity: line.phaseOneQuantity || 0,
      phaseTwoQuantity: line.phaseTwoQuantity || 0,
      timePerUnit: line.candidate.time,
      costs: { ...line.candidate.costs },
      totalCosts: { ...line.costs },
      finishSeconds: line.finishSeconds
    }));
    const finalTimes = plannedLines.filter(line => line.known).map(line => line.finishSeconds);
    const finalMinimum = finalTimes.length ? Math.min(...finalTimes) : 0;
    const finalSpread = finalTimes.length ? Math.max(...finalTimes) - finalMinimum : 0;

    return {
      ok: true,
      village,
      resources,
      buildingLevels,
      worldSpeed,
      referenceTime,
      targetTime: finalMinimum,
      finalSpread,
      used: totalUsed,
      remaining,
      phaseOneUsed: firstUsed,
      phaseTwoUsed: secondUsed,
      phaseOneTargetTime: firstBest?.score.minFinish ?? referenceTime,
      lines: plannedLines,
      recommendations,
      message: recommendations.length
        ? '已先補齊既有較短排程，再把剩餘資源同步分配到所有可訓練生產線；表格數量就是每條生產線最終應追加的總兵數。'
        : '目前沒有可用的已勾選兵種，或剩餘資源不足以追加一隻；原有訓練佇列不會被更動。'
    };
  }
  function getCurrentVillageKey() {
    const panel = byId('trainBuildingLevelPanel');
    const village = String(panel?.dataset?.village || lastSnapshot?.villageData?.village ||
      lastSnapshot?.activeQueue?.village || '').trim();
    const coordinates = String(panel?.dataset?.coordinates ||
      (lastSnapshot?.activeQueue?.village === village ? lastSnapshot?.villageData?.coordinates : '') || '').trim();
    return village ? village + (coordinates ? ' @' + coordinates : '') : '';
  }

  function normaliseBuildingLevels(source) {
    const levels = {};
    if (!source || typeof source !== 'object' || Array.isArray(source)) return levels;
    BUILDINGS.forEach(building => {
      const raw = source[building.id];
      if (raw == null || String(raw).trim() === '') return;
      const level = Number(raw);
      if (Number.isInteger(level) && level >= 0 && level <= 20) levels[building.id] = level;
    });
    return levels;
  }

  function readLastUsedBuildingLevels() {
    try {
      const stored = JSON.parse(localStorage.getItem(LAST_USED_BUILDING_LEVELS_STORAGE_KEY) || '{}');
      const levels = normaliseBuildingLevels(stored);
      if (Object.keys(levels).length) return levels;

      // Migrate the most recently inserted V562/V563 village profile as the first default set.
      const all = JSON.parse(localStorage.getItem(BUILDING_LEVELS_STORAGE_KEY) || '{}');
      if (all && typeof all === 'object' && !Array.isArray(all)) {
        const keys = Object.keys(all);
        const lastKey = keys.length ? keys[keys.length - 1] : '';
        const migrated = normaliseBuildingLevels(lastKey ? all[lastKey] : null);
        if (Object.keys(migrated).length) {
          localStorage.setItem(LAST_USED_BUILDING_LEVELS_STORAGE_KEY, JSON.stringify(migrated));
          return migrated;
        }
      }
    } catch (error) {}
    return {};
  }

  function hydrateTrainingSettingsPanel() {
    const panel = byId('trainBuildingLevelPanel');
    if (!panel) return;
    const villageKey = getCurrentVillageKey();
    const speedSelect = byId('trainWorldSpeed');
    if (speedSelect && panel.dataset.ttSpeedHydrated !== 'true') {
      let savedSpeed = '2';
      try {
        const storedSpeed = localStorage.getItem(WORLD_SPEED_STORAGE_KEY);
        if (storedSpeed && WORLD_SPEEDS.has(Number(storedSpeed))) savedSpeed = storedSpeed;
      } catch (error) {}
      speedSelect.value = savedSpeed;
      panel.dataset.ttSpeedHydrated = 'true';
    }

    const label = byId('trainBuildingLevelVillageLabel');
    const levelSelects = BUILDINGS.map(building => byId('trainLevel_' + building.id)).filter(Boolean);
    levelSelects.forEach(select => { select.disabled = false; });
    const lastUsedSettings = readLastUsedBuildingLevels();

    if (!villageKey) {
      if (panel.dataset.ttHydratedKey === '__last-used__') return;
      BUILDINGS.forEach(building => {
        const select = byId('trainLevel_' + building.id);
        if (select) select.value = lastUsedSettings[building.id] == null ? '' : String(lastUsedSettings[building.id]);
      });
      if (label) label.textContent = Object.keys(lastUsedSettings).length
        ? '尚未辨識村莊；已載入上次使用的建築等級，辨識村莊後會優先套用該村專屬設定。'
        : '選擇的建築等級會自動記憶；辨識村莊後也會分別保存各村設定。';
      panel.dataset.ttHydratedKey = '__last-used__';
      return;
    }
    if (panel.dataset.ttHydratedKey === villageKey) return;

    let villageSettings = {};
    try {
      const saved = JSON.parse(localStorage.getItem(BUILDING_LEVELS_STORAGE_KEY) || '{}');
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        villageSettings = saved[villageKey] || {};
        // Migrate V562's speed-suffixed key once; building levels do not depend on server speed.
        if (!Object.keys(villageSettings).length) {
          const legacyKey = Object.keys(saved).find(key => key.startsWith(villageKey + '|x'));
          if (legacyKey) villageSettings = saved[legacyKey] || {};
        }
      }
    } catch (error) {}
    const effectiveSettings = { ...lastUsedSettings, ...normaliseBuildingLevels(villageSettings) };
    BUILDINGS.forEach(building => {
      const select = byId('trainLevel_' + building.id);
      if (!select) return;
      const savedLevel = effectiveSettings[building.id];
      select.value = savedLevel == null ? '' : String(savedLevel);
    });
    if (label) label.textContent = '目前設定村莊：' + villageKey + '。已優先載入本村設定，未設定項目沿用上次使用值。';
    panel.dataset.ttHydratedKey = villageKey;
  }

  function readTrainingSettings() {
    const buildingLevels = {};
    BUILDINGS.forEach(building => {
      buildingLevels[building.id] = byId('trainLevel_' + building.id)?.value ?? '';
    });
    return {
      buildingLevels,
      worldSpeed: Number(byId('trainWorldSpeed')?.value)
    };
  }

  function saveTrainingSettings() {
    const villageKey = getCurrentVillageKey();
    const settings = readTrainingSettings();
    const selectedLevels = normaliseBuildingLevels(settings.buildingLevels);

    // Always remember the most recently selected levels, even before a village is pasted.
    try {
      localStorage.setItem(LAST_USED_BUILDING_LEVELS_STORAGE_KEY, JSON.stringify(selectedLevels));
    } catch (error) {}

    if (villageKey) {
      try {
        const saved = JSON.parse(localStorage.getItem(BUILDING_LEVELS_STORAGE_KEY) || '{}');
        const all = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
        let priorSettings = all[villageKey] || {};
        if (!Object.keys(priorSettings).length) {
          const legacyKey = Object.keys(all).find(key => key.startsWith(villageKey + '|x'));
          if (legacyKey) priorSettings = all[legacyKey] || {};
        }
        const villageSettings = { ...normaliseBuildingLevels(priorSettings) };
        BUILDINGS.forEach(building => {
          const raw = settings.buildingLevels[building.id];
          if (raw == null || String(raw).trim() === '' ||
              !Number.isInteger(Number(raw)) || Number(raw) < 0 || Number(raw) > 20) {
            delete villageSettings[building.id];
          } else {
            villageSettings[building.id] = Number(raw);
          }
        });
        all[villageKey] = villageSettings;
        localStorage.setItem(BUILDING_LEVELS_STORAGE_KEY, JSON.stringify(all));
      } catch (error) {}
    }
    if (WORLD_SPEEDS.has(settings.worldSpeed)) {
      try { localStorage.setItem(WORLD_SPEED_STORAGE_KEY, String(settings.worldSpeed)); } catch (error) {}
    }
  }

  function readSelectedTrainingCandidates() {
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
    const villageName = String(plan.village || '').trim();
    const villageKey = villageName.toLocaleLowerCase();
    const hasVillageName = !!villageKey && villageKey !== '目前村莊';
    const currentVillageDid = hasVillageName && typeof window.__ttGetTrainingVillageDid === 'function'
      ? window.__ttGetTrainingVillageDid(villageName) : '';
    const villageConfig = hasVillageName
      ? '<div class="train-fill-village-config">' +
        '<div class="train-fill-village-copy"><b>📍 訓練目標村莊</b><span>' + escapeHtml(villageName) + ' · 每座村莊分別記住 ID，五種建築共用設定</span></div>' +
        '<label>本村 Travian 村莊 ID<input type="text" inputmode="numeric" maxlength="12" data-tt-village-id-input data-village="' + escapeHtml(villageName) + '" value="' + escapeHtml(currentVillageDid) + '" placeholder="輸入本村 DID，例如 23401"></label>' +
        '<button type="button" class="train-fill-save-village" data-tt-save-village-id>記住本村 ID</button>' +
        '<span class="train-fill-status" id="ttTrainingFillStatus" role="status" aria-live="polite">請保持 AHK V4.7 執行中；支援單條填入與本村多線批次訓練。</span>' +
        '</div>'
      : '<div class="train-fill-village-config"><b>尚未辨識訓練目標村莊</b><span class="train-fill-status">請先貼上可辨識村莊名稱的 Travian 頁面資料。</span></div>';
    const batchJobs = plan.lines.map(line => {
      const buildingId = TRAVIAN_BUILDING_IDS[line.id];
      const unitKey = line.candidate ? line.candidate.key : '';
      const unitTribe = line.candidate ? line.candidate.tribe : '';
      const field = TRAVIAN_UNIT_FIELDS[unitTribe]?.[unitKey] || '';
      if (!line.quantity || line.quantity <= 0 || !buildingId || !field || !line.candidate) return null;
      return {
        buildingId: String(buildingId),
        field,
        quantity: Number(line.quantity),
        unitName: String(line.candidate.name || line.candidate.key || '兵種')
      };
    }).filter(Boolean);
    const encodedBatchJobs = encodeURIComponent(JSON.stringify(batchJobs));
    const batchDisabled = !currentVillageDid || batchJobs.length === 0;
    const batchAction = hasVillageName
      ? '<div class="train-queue-batch-action">' +
        '<button type="button" class="train-fill-save-village train-queue-batch-button" data-tt-training-batch data-village="' +
        escapeHtml(villageName) + '" data-jobs="' + escapeHtml(encodedBatchJobs) + '"' +
        (batchDisabled ? ' disabled title="' + (!currentVillageDid ? '請先設定本村 Travian ID' : '目前沒有需要追加的訓練數量') + '"' : '') + '>' +
        (batchJobs.length ? '▶ 一鍵執行本村 ' + batchJobs.length + ' 條訓練線' : '目前沒有待訓練項目') +
        '</button><small>AHK V4.7 依序開啟、填入、送出並關閉；任何一條驗證失敗就會停止。</small></div>'
      : '';
    const timeRows = plan.lines.map(line => {
      const current = line.known ? (line.idle ? '閒置 00:00:00' : formatDuration(line.seconds)) : '—';
      const unit = line.candidate ? escapeHtml(line.candidate.name) : '—';
      const quantity = line.quantity ? fmt(line.quantity) : '—';
      const predicted = line.known ? formatDuration(line.finishSeconds) : '—';
      const status = line.reason || '';
      const buildingMeta = 'Lv.' + line.buildingLevel +
        (line.candidate ? ' · ' + formatDuration(line.candidate.time) + '／隻' : ' · 尚未選定兵種');
      const travianBuildingId = TRAVIAN_BUILDING_IDS[line.id];
      const unitKey = line.candidate ? line.candidate.key : '';
      const unitTribe = line.candidate ? line.candidate.tribe : '';
      const fieldName = TRAVIAN_UNIT_FIELDS[unitTribe]?.[unitKey] || '';
      const canFill = hasVillageName && line.quantity > 0 && travianBuildingId && fieldName;
      const fillAction = canFill
        ? '<button type="button" class="train-queue-fill-button" data-tt-training-fill data-building-id="' + travianBuildingId +
          '" data-field="' + fieldName + '" data-quantity="' + line.quantity +
          '" data-unit-name="' + escapeHtml(line.candidate.name) + '" data-village="' + escapeHtml(plan.village) + '"' +
          (currentVillageDid ? '' : ' disabled title="請先設定本村 Travian ID"') + '>' +
          (currentVillageDid ? '↗ AHK 自動填入' : '先設定村莊 ID') + '</button>'
        : '<span class="train-queue-fill-unavailable">—</span>';
      return '<tr>' +
        '<td><div class="train-queue-building-cell"><b>' + escapeHtml(line.name) + '</b><small>' + escapeHtml(buildingMeta) + '</small></div></td>' +
        '<td>' + current + '</td>' +
        '<td>' + unit + '</td>' +
        '<td class="train-queue-optimizer-qty">' + quantity + '</td>' +
        '<td>' + predicted + '</td>' +
        '<td class="train-queue-optimizer-note">' + escapeHtml(status) + '</td>' +
        '<td class="train-queue-fill-action-cell">' + fillAction + '</td>' +
        '</tr>';
    }).join('');
    return villageConfig + batchAction +
      '<div class="train-queue-optimizer-summary">' +
      '<div><span>原排程最長</span><b>' + formatDuration(plan.referenceTime) + '</b></div>' +
      '<div><span>最終同步目標</span><b>' + formatDuration(plan.targetTime) + '</b></div>' +
      '<div><span>最終時間差</span><b>' + formatDuration(plan.finalSpread) + '</b></div>' +
      '</div>' +
      '<div class="train-queue-optimizer-table-wrap"><table class="train-queue-optimizer-table">' +
      '<thead><tr><th>生產線</th><th>原有倒數</th><th>最終訓練兵種</th><th>最終追加兵數</th><th>預估完成</th><th>說明</th><th>操作</th></tr></thead>' +
      '<tbody>' + timeRows + '</tbody></table></div>';
  }

  let lastPlan = null;
  let lastSnapshot = null;
  window.__ttBuildTrainingQueuePlan = buildPlan;
  window.__ttClassifyTrainingCandidate = classifyCandidate;
  window.__ttTrainingTimeAtSettings = trainingTimeAtSettings;

  window.__ttUpdateTrainingQueuePlanner = function (snapshot) {
    if (snapshot) lastSnapshot = snapshot;
    if (!lastSnapshot) return null;
    const root = byId('trainQueueOptimizerContent');
    const badge = byId('trainQueueOptimizerBadge');
    if (!root) return null;
    hydrateTrainingSettingsPanel();
    const candidates = readSelectedTrainingCandidates();
    lastPlan = buildPlan(lastSnapshot, candidates, readTrainingSettings());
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
    document.addEventListener('change', event => {
      if (event.target.closest('#trainBuildingLevelPanel select')) {
        saveTrainingSettings();
        window.__ttUpdateTrainingQueuePlanner(lastSnapshot);
      }
    });
  }
  hydrateTrainingSettingsPanel();
})();