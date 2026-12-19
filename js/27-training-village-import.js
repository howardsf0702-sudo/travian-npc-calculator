/* Travian Toolkit V570 — unified smart paste for resource overview and training queues. */
(function () {
  'use strict';

  const byId = id => document.getElementById(id);
  const clean = value => String(value ?? '')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/\u00a0/g, ' ')
    .trim();
  const fmt = value => Number(value).toLocaleString('zh-TW');
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);

  const CELL_TOKEN = /^(?:\d{1,5}:[0-5]\d:[0-5]\d|[-\u2013\u2014\u2212\u2022\u00b7\u25cf])$/;

  function parseTrainingRows(raw) {
    const lines = String(raw ?? '').replace(/\r/g, '').split('\n').map(clean);
    const trainingHeadings = [];
    lines.forEach((line, index) => {
      if (/^(?:訓練|Training)$/i.test(line)) trainingHeadings.push(index);
    });

    let villageHeader = -1;
    for (const heading of trainingHeadings) {
      const found = lines.findIndex((line, index) =>
        index > heading && index <= heading + 12 && /^(?:村莊|Village)$/i.test(line)
      );
      if (found > heading) villageHeader = found;
    }
    if (villageHeader < 0) {
      for (let i = lines.length - 1; i >= 0; i--) {
        if (/^(?:村莊|Village)$/i.test(lines[i])) { villageHeader = i; break; }
      }
    }
    if (villageHeader < 0) throw new Error('找不到「訓練」區塊的「村莊」表頭；請貼上包含訓練總覽的完整頁面。');

    const rows = [];
    for (let i = villageHeader + 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const tokens = line.split(/\s+/);
      if (tokens.length >= 7) {
        const cells = tokens.slice(-6);
        const village = tokens.slice(0, -6).join(' ');
        if (village && cells.every(token => CELL_TOKEN.test(token))) {
          rows.push({ village, cells });
          continue;
        }
      }
      if (rows.length) break;
    }
    if (!rows.length) throw new Error('找到訓練表頭，但沒有辨識到村莊與六欄訓練資料。');
    return rows;
  }

  function parseSnapshot(raw) {
    const villageParser = window.__ttParseTravianVillageText;
    const queues = parseTrainingRows(raw);
    let villageData;
    try {
      if (typeof villageParser !== 'function') throw new Error('資源解析器未載入');
      villageData = villageParser(raw);
    } catch (error) {
      villageData = { village: '', player: '', coordinates: '', population: null,
        stocks: { wood: null, clay: null, iron: null, crop: null } };
    }
    const activeQueue = queues.find(row => row.village.toLocaleLowerCase() === String(villageData.village || '').toLocaleLowerCase()) || null;
    const serverMatch = String(raw).match(/伺服器標準時間\s*[：:]\s*(\d{1,2}:\d{2}:\d{2})\s*\(([^)]+)\)/i);
    const serverTime = serverMatch ? { time: serverMatch[1], zone: serverMatch[2] } : null;
    return { villageData, queues, activeQueue, serverTime };
  }

  const normaliseVillage = value => clean(value).toLocaleLowerCase();

  function parseTrainingResourceOverview(raw) {
    const lines = String(raw ?? '').replace(/\r/g, '').split('\n').map(clean).filter(Boolean);
    const headerIndex = lines.findIndex(line => /^(?:村莊|Village)(?:\s+商人)?$/i.test(line));
    if (headerIndex < 0) {
      throw new Error('找不到「村莊」資源表頭；請貼上「村莊總覽 → 資源」頁面的完整文字。');
    }
    const villages = [];
    const seen = new Set();
    for (const line of lines.slice(headerIndex + 1)) {
      if (/^總和(?:\s|$)/.test(line)) break;
      const parts = line.split(/\s+/);
      if (parts.length < 6) continue;
      const merchantMatch = parts[parts.length - 1].match(/^(\d[\d,]*)\/(\d[\d,]*)$/);
      const resourceTokens = parts.slice(-5, -1);
      if (!merchantMatch || resourceTokens.length !== 4 ||
          !resourceTokens.every(token => /^\d[\d,]*$/.test(token))) continue;
      const village = parts.slice(0, -5).join(' ').trim();
      if (!village || /^總和$/.test(village)) continue;
      const key = normaliseVillage(village);
      if (seen.has(key)) throw new Error('資源總覽出現重複村莊名稱：' + village + '。請確認複製內容完整。');
      seen.add(key);
      const values = resourceTokens.map(token => Number(token.replace(/,/g, '')));
      if (!values.every(value => Number.isSafeInteger(value) && value >= 0)) {
        throw new Error('村莊「' + village + '」的資源數字無法安全辨識。');
      }
      villages.push({
        village,
        stocks: { wood: values[0], clay: values[1], iron: values[2], crop: values[3] },
        merchants: {
          available: Number(merchantMatch[1].replace(/,/g, '')),
          total: Number(merchantMatch[2].replace(/,/g, ''))
        }
      });
    }
    if (!villages.length) {
      throw new Error('找到了資源表頭，但沒有辨識到村莊資源列。請確認每列包含村莊名稱、四種資源及商人數量。');
    }
    return { villages, count: villages.length };
  }

  function matchTrainingVillageResources(resourceOverview, queues, villageName) {
    const key = normaliseVillage(villageName);
    if (!key || !resourceOverview || !Array.isArray(resourceOverview.villages) || !Array.isArray(queues)) return null;
    const resource = resourceOverview.villages.find(row => normaliseVillage(row.village) === key);
    const queue = queues.find(row => normaliseVillage(row.village) === key);
    return resource && queue ? { resource, queue } : null;
  }

  window.__ttParseTrainingResourceOverview = parseTrainingResourceOverview;
  window.__ttMatchTrainingVillageResources = matchTrainingVillageResources;

  function queueCellClass(value) {
    if (/^[-\u2013\u2014\u2212]$/.test(value)) return 'is-idle';
    if (/^[\u2022\u00b7\u25cf]$/.test(value)) return 'is-marker';
    return '';
  }

  function renderSnapshot(snapshot) {
    const data = snapshot.villageData;
    const queueColumnNames = ['大兵營', '大馬場', '兵營', '馬場', '工廠', '醫院'];
    const stockLabels = [
      ['wood', '木材'],
      ['clay', '泥磚'],
      ['iron', '鐵'],
      ['crop', '糧食']
    ];
    const stockHtml = stockLabels.map(([key, label]) => {
      const value = data.stocks[key];
      return '<div class="train-village-import-stock"><span>' + label + '</span><b>' +
        (value == null ? '未辨識' : fmt(value)) + '</b></div>';
    }).join('');

    const villageName = data.village || '目前村莊未辨識';
    const metaParts = [
      data.player ? '<b>' + escapeHtml(data.player) + '</b>' : '',
      data.village ? escapeHtml(data.village) : '',
      data.coordinates ? '（' + escapeHtml(data.coordinates) + '）' : '',
      data.population != null ? '人口 ' + fmt(data.population) : '',
      snapshot.serverTime ? '伺服器時間 ' + escapeHtml(snapshot.serverTime.time) + ' (' + escapeHtml(snapshot.serverTime.zone) + ')' : ''
    ].filter(Boolean);
    const meta = metaParts.join(' · ');

    const activeQueue = snapshot.activeQueue;
    const villageSelectHtml = !data.village && !window.__ttTrainingResourceOverview
      ? '<label class="train-village-select-label" for="trainVillageSelectedVillage">選擇本次計算村莊</label>' +
        '<select id="trainVillageSelectedVillage" class="train-village-select"><option value="">請選擇村莊</option>' +
        snapshot.queues.map(row => '<option value="' + escapeHtml(row.village) + '">' + escapeHtml(row.village) + '</option>').join('') +
        '</select>'
      : '';
    const activeQueueHtml = activeQueue
      ? '<div class="train-village-import-queue-head"><span>目前村莊訓練倒數 · ' + escapeHtml(activeQueue.village) + '</span><span>共 6 欄</span></div>' +
        '<div class="train-village-import-queue-grid">' + activeQueue.cells.map((value, index) =>
          '<div class="train-village-import-queue-cell ' + queueCellClass(value) + '"><span>' + queueColumnNames[index] + '</span><b>' +
            escapeHtml(value === '-' ? '—' : value) + '</b></div>'
        ).join('') + '</div>'
      : '<div class="train-village-import-queue-head"><span>目前村莊訓練倒數</span></div><div class="train-village-import-footnote">訓練表中沒有找到「' +
        escapeHtml(villageName) + '」的同名列；仍可在下方查看已解析的所有村莊。</div>';

    const allRows = snapshot.queues.map(row => {
      const active = data.village && row.village.toLocaleLowerCase() === String(data.village).toLocaleLowerCase();
      return '<tr class="' + (active ? 'is-active' : '') + '"><td>' + escapeHtml(row.village) + '</td>' +
        row.cells.map(value => '<td>' + escapeHtml(value === '-' ? '—' : value) + '</td>').join('') + '</tr>';
    }).join('');

    return '<div class="train-village-import-preview-content">' +
      '<div class="train-village-import-meta">' + (meta || '已讀取 Travian 訓練總覽') + '</div>' +
      (data.village ? '<div class="train-village-import-stock-grid">' + stockHtml + '</div>' : '') +
      villageSelectHtml +
      activeQueueHtml +
      '<details class="train-village-import-all"><summary>查看全部 ' + snapshot.queues.length + ' 個村莊的六欄訓練時間</summary>' +
      '<div class="train-village-import-table-wrap"><table class="train-village-import-table">' +
      '<thead><tr><th>村莊</th>' + queueColumnNames.map(name => '<th>' + name + '</th>').join('') + '</tr></thead>' +
      '<tbody>' + allRows + '</tbody></table></div></details>' +
      '<section class="train-queue-optimizer" id="trainQueueOptimizer">' +
      '<div class="train-queue-optimizer-head"><div><b>⚖️ 五條生產線最終訓練建議</b><small>先補齊既有排程時間，再將剩餘四種資源同步分配；表格直接顯示每條生產線最終應追加的兵數。</small></div><span class="train-queue-optimizer-badge" id="trainQueueOptimizerBadge">等待計算</span></div>' +
      '<div id="trainQueueOptimizerContent" class="train-queue-optimizer-content">正在整理目前村莊的訓練佇列……</div>' +
      '</section>' +
      '<div class="train-village-import-footnote">六欄依圖示由左至右對應：大兵營、大馬場、兵營、馬場、工廠、醫院。「—」表示沒有剩餘倒數；「•」為原頁面複製出的符號，因無法確定它代表的狀態，排程建議會先略過該欄。</div>' +
      '</div>';
  }

  function applySnapshot(snapshot) {
    const stockToField = {
      wood: 'trainStockWood',
      clay: 'trainStockClay',
      iron: 'trainStockIron',
      crop: 'trainStockCrop'
    };
    const labels = { wood: '木材', clay: '泥磚', iron: '鐵', crop: '糧食' };
    const applied = [];
    for (const [key, id] of Object.entries(stockToField)) {
      const value = snapshot.villageData.stocks[key];
      const field = byId(id);
      if (value == null || !field) continue;
      field.value = String(value);
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
      if (field.dataset) field.dataset.ttManualOverride = 'false';
      applied.push(labels[key]);
    }
    return applied;
  }

  window.__ttParseTrainingVillageSnapshot = parseSnapshot;

  const input = byId('trainVillagePaste');
  const status = byId('trainVillageImportStatus');
  const preview = byId('trainVillageImportPreview');
  const badge = byId('trainVillageImportBadge');
  const villagePicker = byId('trainDataVillagePicker');
  const villageSelector = byId('trainDataVillageSelect');
  const villagePickerStatus = byId('trainDataVillageStatus');
  let resourceOverview = null;
  let trainingSnapshot = null;
  if (!input || !status || !preview) return;

  function showSnapshot(snapshot) {
    preview.innerHTML = renderSnapshot(snapshot);
    preview.hidden = false;
    window.__ttLastTrainingVillageSnapshot = snapshot;
    const levelPanel = byId('trainBuildingLevelPanel');
    if (levelPanel) {
      const village = String(snapshot.activeQueue?.village || snapshot.villageData.village || '').trim();
      const coordinates = snapshot.activeQueue?.village === snapshot.villageData.village
        ? String(snapshot.villageData.coordinates || '').trim() : '';
      const panelData = levelPanel.dataset || (levelPanel.dataset = {});
      panelData.village = village;
      panelData.coordinates = coordinates;
      panelData.ttHydratedKey = '';
      const label = byId('trainBuildingLevelVillageLabel');
      if (label) label.textContent = village
        ? '目前設定村莊：' + village + (coordinates ? '（' + coordinates + '）' : '') + '。請選擇各建築目前等級。'
        : '尚未辨識村莊；建築等級會先載入上次選項，辨識村莊後再套用該村設定。';
    }
    const selector = byId('trainVillageSelectedVillage');
    if (selector) selector.addEventListener('change', () => {
      const selected = snapshot.queues.find(row => row.village === selector.value) || null;
      const previousVillage = snapshot.villageData.village || '';
      snapshot.activeQueue = selected;
      snapshot.villageData.village = selected?.village || '';
      if (snapshot.villageData.village !== previousVillage) snapshot.villageData.coordinates = '';
      showSnapshot(snapshot);
      if (typeof window.__ttUpdateTrainingQueuePlanner === 'function') window.__ttUpdateTrainingQueuePlanner(snapshot);
    });
  }

  function scrollToTrainingRecommendations() {
    const target = byId('trainQueueOptimizer');
    if (!target || typeof target.scrollIntoView !== 'function') return;
    setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  }

  function scrollToVillagePicker() {
    const target = byId('trainDataVillagePicker');
    if (!target || typeof target.scrollIntoView !== 'function') return;
    setTimeout(() => {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  }

  function clearSelectedResourceFields() {
    ['trainStockWood','trainStockClay','trainStockIron','trainStockCrop'].forEach(id => {
      const field = byId(id);
      if (!field) return;
      field.value = '';
      if (field.dataset) field.dataset.ttManualOverride = 'false';
    });
  }

  function renderWaitingForVillage(message) {
    window.__ttLastTrainingVillageSnapshot = null;
    const content = byId('trainQueueOptimizerContent');
    const plannerBadge = byId('trainQueueOptimizerBadge');
    if (content) content.innerHTML = '<div class="train-queue-optimizer-empty">' + escapeHtml(message) + '</div>';
    if (plannerBadge) {
      plannerBadge.textContent = '等待選村';
      plannerBadge.className = 'train-queue-optimizer-badge is-warning';
    }
  }

  function refreshVillagePicker() {
    if (!villagePicker || !villageSelector) return [];
    if (!resourceOverview || !trainingSnapshot) {
      villagePicker.hidden = true;
      return [];
    }
    const matched = trainingSnapshot.queues
      .map(queue => matchTrainingVillageResources(resourceOverview, trainingSnapshot.queues, queue.village))
      .filter(Boolean);
    villageSelector.innerHTML = '<option value="">請選擇本次計算村莊</option>' +
      matched.map(pair => '<option value="' + escapeHtml(pair.queue.village) + '">' +
        escapeHtml(pair.queue.village) + '</option>').join('');
    villageSelector.value = '';
    villageSelector.disabled = matched.length === 0;
    villagePicker.hidden = false;
    clearSelectedResourceFields();
    renderWaitingForVillage(
      matched.length
        ? '資源與訓練資料已完成配對，請先選擇本次要計算的村莊。'
        : '兩份資料已讀取，但找不到名稱相同的村莊；請確認兩份資料來自同一帳號與伺服器。'
    );
    if (villagePickerStatus) {
      villagePickerStatus.textContent = matched.length
        ? '已成功配對 ' + matched.length + ' 個村莊；選擇後會自動帶入四項資源並更新五條生產線建議。'
        : '目前沒有同名村莊可供配對，請確認兩份貼上資料。';
      villagePickerStatus.className = 'train-village-import-status ' + (matched.length ? 'is-success' : 'is-warning');
    }
    return matched;
  }

  function applySelectedVillage(villageName) {
    const pair = matchTrainingVillageResources(resourceOverview, trainingSnapshot?.queues, villageName);
    if (!pair || !trainingSnapshot) {
      if (villagePickerStatus) {
        villagePickerStatus.textContent = '找不到同名村莊的資源與訓練倒數，請重新選擇。';
        villagePickerStatus.className = 'train-village-import-status is-warning';
      }
      return null;
    }
    const sameAsSourceVillage = normaliseVillage(trainingSnapshot.villageData?.village) === normaliseVillage(pair.queue.village);
    const selectedSnapshot = {
      ...trainingSnapshot,
      villageData: {
        ...(trainingSnapshot.villageData || {}),
        village: pair.queue.village,
        coordinates: sameAsSourceVillage ? (trainingSnapshot.villageData.coordinates || '') : '',
        stocks: { ...pair.resource.stocks }
      },
      activeQueue: pair.queue
    };
    const fields = {
      wood: byId('trainStockWood'), clay: byId('trainStockClay'),
      iron: byId('trainStockIron'), crop: byId('trainStockCrop')
    };
    Object.entries(fields).forEach(([key, field]) => {
      if (!field) return;
      field.value = String(pair.resource.stocks[key]);
      if (field.dataset) field.dataset.ttManualOverride = 'false';
    });
    showSnapshot(selectedSnapshot);
    if (villagePickerStatus) {
      villagePickerStatus.textContent = '✓ 已選擇 ' + pair.queue.village +
        '；四項資源與六欄訓練倒數已依村莊名稱配對，正在更新產兵建議。';
      villagePickerStatus.className = 'train-village-import-status is-success';
    }
    const stockStatus = byId('trainStockCalculateStatus');
    if (stockStatus) stockStatus.textContent = '已套用 ' + pair.queue.village + ' 的全村資源總覽；五條生產線建議會自動更新。';
    const plan = typeof window.__ttUpdateTrainingQueuePlanner === 'function'
      ? window.__ttUpdateTrainingQueuePlanner(selectedSnapshot) : null;
    if (plan && !plan.ok && villagePickerStatus) {
      villagePickerStatus.textContent += ' ' + plan.reason;
      villagePickerStatus.className = 'train-village-import-status is-warning';
    }
    scrollToTrainingRecommendations();
    return selectedSnapshot;
  }

  function mergeActiveVillageStockIntoOverview(snapshot) {
    if (!resourceOverview || !snapshot?.villageData?.village) return;
    const village = String(snapshot.villageData.village).trim();
    const incoming = snapshot.villageData.stocks || {};
    const available = {};
    for (const key of ['wood', 'clay', 'iron', 'crop']) {
      const value = incoming[key];
      if (Number.isSafeInteger(value) && value >= 0) available[key] = value;
    }
    if (!Object.keys(available).length) return;
    let row = resourceOverview.villages.find(item => normaliseVillage(item.village) === normaliseVillage(village));
    if (!row) {
      row = { village, stocks: { wood: null, clay: null, iron: null, crop: null }, merchants: null };
      resourceOverview.villages.push(row);
    }
    row.stocks = { ...(row.stocks || {}), ...available };
    resourceOverview.count = resourceOverview.villages.length;
    window.__ttTrainingResourceOverview = resourceOverview;
  }

  function runUniversalImport() {
    const raw = String(input.value || '');
    if (!raw.trim()) return;
    let parsedResources = null;
    let parsedTraining = null;
    let resourceError = null;
    let trainingError = null;
    try { parsedResources = parseTrainingResourceOverview(raw); }
    catch (error) { resourceError = error; }
    try { parsedTraining = parseSnapshot(raw); }
    catch (error) { trainingError = error; }

    if (!parsedResources && !parsedTraining) {
      const detail = [
        resourceError?.message ? '資源頁：' + resourceError.message : '',
        trainingError?.message ? '訓練頁：' + trainingError.message : ''
      ].filter(Boolean).join('；');
      throw new Error('無法辨識這份 Travian 內容。請貼上「村莊總覽 → 資源」或「訓練」頁面的完整文字。' + (detail ? '（' + detail + '）' : ''));
    }

    if (parsedResources) {
      resourceOverview = parsedResources;
      window.__ttTrainingResourceOverview = parsedResources;
    }
    if (parsedTraining) {
      trainingSnapshot = parsedTraining;
      if (resourceOverview) mergeActiveVillageStockIntoOverview(parsedTraining);
    }

    if (trainingSnapshot && resourceOverview) {
      showSnapshot(trainingSnapshot);
      const matched = refreshVillagePicker();
      if (badge) {
        badge.textContent = '資源／訓練已同步';
        badge.className = 'train-village-import-badge is-ready';
      }
      status.className = 'train-village-import-status ' + (matched.length ? 'is-success' : 'is-warning');
      status.textContent = matched.length
        ? '✓ 已完成智慧辨識：' + resourceOverview.villages.length + ' 個村莊的資源與 ' +
          trainingSnapshot.queues.length + ' 個村莊的六欄訓練時間已合併；成功配對 ' +
          matched.length + ' 個村莊。請選擇本次計算村莊。貼上文字已自動清空。'
        : '⚠️ 資源與訓練頁面都已解析，但沒有找到同名村莊可配對；請確認資料來自同一帳號與伺服器。貼上文字已自動清空。';
      if (matched.length) scrollToVillagePicker();
    } else if (trainingSnapshot) {
      const applied = applySnapshot(trainingSnapshot);
      showSnapshot(trainingSnapshot);
      if (badge) {
        badge.textContent = applied.length ? '訓練／目前資源已解析' : '訓練時間已解析';
        badge.className = 'train-village-import-badge ' + (applied.length ? 'is-ready' : 'is-warning');
      }
      const plan = typeof window.__ttUpdateTrainingQueuePlanner === 'function'
        ? window.__ttUpdateTrainingQueuePlanner(trainingSnapshot) : null;
      const village = trainingSnapshot.villageData.village || '目前村莊尚未辨識';
      const activeNote = trainingSnapshot.activeQueue
        ? '已定位 ' + village + ' 的六欄訓練倒數'
        : '尚未定位目前村莊，請依解析結果選擇村莊';
      const stockNote = applied.length
        ? '並同步目前村莊的' + applied.join('、') + '庫存'
        : '但這份頁面沒有可辨識的目前村莊資源，既有資源欄位不變';
      status.className = 'train-village-import-status ' + (applied.length ? 'is-success' : 'is-warning');
      status.textContent = '✓ 已解析 ' + trainingSnapshot.queues.length + ' 個村莊；' +
        activeNote + '；' + stockNote + '。若要選擇其他村莊並自動帶入資源，再貼上「村莊總覽 → 資源」即可。貼上文字已自動清空。';
      if (plan && !plan.ok) status.textContent += ' ' + plan.reason;
      scrollToTrainingRecommendations();
    } else if (resourceOverview) {
      if (badge) {
        badge.textContent = '已解析 ' + resourceOverview.villages.length + ' 個村莊資源';
        badge.className = 'train-village-import-badge is-ready';
      }
      status.className = 'train-village-import-status is-success';
      status.textContent = '✓ 已讀取 ' + resourceOverview.villages.length +
        ' 個村莊的木材、泥磚、鐵與糧食；商人數量不會納入計算。請再貼上「訓練」頁面，系統會在同一個框內自動辨識並合併。';
    }
    input.value = '';
  }

  input.addEventListener('paste', () => setTimeout(() => {
    try {
      runUniversalImport();
    } catch (error) {
      if (badge) {
        badge.textContent = '解析未完成';
        badge.className = 'train-village-import-badge is-warning';
      }
      status.className = 'train-village-import-status is-warning';
      status.textContent = '⚠️ ' + error.message + '；原有解析結果未變更，貼上文字已保留，請檢查後再試。';
    }
  }, 0));
  villageSelector?.addEventListener('change', () => applySelectedVillage(villageSelector.value));
})();