/* Travian Toolkit V547 — import active-village resources and six-column training overview. */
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
    const villageSelectHtml = !data.village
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
    const settingsVillage = data.village || activeQueue?.village || '';
    const buildingLevelFields = [
      ['greatBarracks', '大兵營'],
      ['greatStable', '大馬場'],
      ['barracks', '兵營'],
      ['stable', '馬場'],
      ['workshop', '工廠']
    ].map(([id, name]) =>
      '<label class="train-building-level-field"><span>' + name + '</span><select id="trainLevel_' + id + '" aria-label="' + name + '等級"><option value="">選擇等級</option><option value="0">0 級（未建造）</option>' +
      Array.from({ length: 20 }, (_, index) => '<option value="' + (index + 1) + '">' + (index + 1) + ' 級</option>').join('') +
      '</select></label>'
    ).join('');

    return '<div class="train-village-import-preview-content">' +
      '<div class="train-village-import-meta">' + (meta || '已讀取 Travian 訓練總覽') + '</div>' +
      (data.village ? '<div class="train-village-import-stock-grid">' + stockHtml + '</div>' : '') +
      villageSelectHtml +
      activeQueueHtml +
      '<details class="train-village-import-all"><summary>查看全部 ' + snapshot.queues.length + ' 個村莊的六欄訓練時間</summary>' +
      '<div class="train-village-import-table-wrap"><table class="train-village-import-table">' +
      '<thead><tr><th>村莊</th>' + queueColumnNames.map(name => '<th>' + name + '</th>').join('') + '</tr></thead>' +
      '<tbody>' + allRows + '</tbody></table></div></details>' +
      '<section class="train-building-level-panel" id="trainBuildingLevelPanel" data-village="' + escapeHtml(settingsVillage) + '">' +
      '<div class="train-building-level-head"><b>🏗️ 本村建築等級與世界速度</b><small>依本次村莊各建築實際等級計算每隻訓練秒數；各村莊設定會分別記憶。等級 0 代表未建造。</small></div>' +
      '<div class="train-building-level-grid">' + buildingLevelFields +
      '<label class="train-building-level-field train-world-speed-field"><span>世界速度</span><select id="trainWorldSpeed" aria-label="世界速度"><option value="1">x1</option><option value="2" selected>x2（目前預設）</option><option value="3">x3</option><option value="5">x5</option><option value="10">x10</option></select></label>' +
      '</div>' +
      '<div class="train-building-level-footnote">兵種列表的秒數是 x2／20 級基準；更改等級或世界速度後，五條生產線會立即重新計算。建築 0 級不會分配新訓練。</div>' +
      '</section>' +
      '<section class="train-queue-optimizer" id="trainQueueOptimizer">'+
      '<div class="train-queue-optimizer-head"><div><b>⚖️ 五條生產線最終訓練建議</b><small>先補齊既有排程時間，再將剩餘四種資源同步分配；表格直接顯示每條生產線最終應追加的兵數。</small></div><span class="train-queue-optimizer-badge" id="trainQueueOptimizerBadge">等待計算</span></div>'+
      '<div id="trainQueueOptimizerContent" class="train-queue-optimizer-content">正在整理目前村莊的訓練佇列……</div>'+
      '</section>'+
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
  if (!input || !status || !preview) return;

  function showSnapshot(snapshot) {
    preview.innerHTML = renderSnapshot(snapshot);
    preview.hidden = false;
    window.__ttLastTrainingVillageSnapshot = snapshot;
    const selector = byId('trainVillageSelectedVillage');
    if (selector) selector.addEventListener('change', () => {
      const selected = snapshot.queues.find(row => row.village === selector.value) || null;
      snapshot.activeQueue = selected;
      snapshot.villageData.village = selected?.village || '';
      showSnapshot(snapshot);
      if (typeof window.__ttUpdateTrainingQueuePlanner === 'function') window.__ttUpdateTrainingQueuePlanner(snapshot);
    });
  }

  function runImport() {
    try {
      const snapshot = parseSnapshot(input.value);
      const applied = applySnapshot(snapshot);
      showSnapshot(snapshot);
      if (typeof window.__ttUpdateTrainingQueuePlanner === 'function') window.__ttUpdateTrainingQueuePlanner(snapshot);
      if (badge) {
        badge.textContent = applied.length ? '已解析／已同步' : '訓練時間已解析';
        badge.className = 'train-village-import-badge ' + (applied.length ? 'is-ready' : 'is-warning');
      }
      const village = snapshot.villageData.village || '尚未選擇村莊';
      const activeNote = snapshot.activeQueue
        ? '；已定位 ' + village + ' 的六欄倒數'
        : '；請從下方選擇本次要計算的村莊';
      const stockNote = applied.length
        ? '已更新訓練區的' + applied.join('、') + '庫存'
        : '保留目前手動輸入的四種資源，不覆蓋原庫存';
      status.className = 'train-village-import-status ' + (applied.length ? 'is-success' : 'is-warning');
      status.textContent = '✓ 已解析 ' + snapshot.queues.length + ' 個村莊' + activeNote + '；' + stockNote +
        '。貼上文字已自動清空；解析結果與資源同步紀錄保留在下方。';
      input.value = '';
    } catch (error) {
      if (badge) {
        badge.textContent = '解析未完成';
        badge.className = 'train-village-import-badge is-warning';
      }
      status.className = 'train-village-import-status is-warning';
      status.textContent = '⚠️ ' + error.message + '；現有訓練庫存未變更。';
      preview.hidden = true;
      preview.innerHTML = '';
    }
  }

  input.addEventListener('paste', () => setTimeout(runImport, 0));
})();