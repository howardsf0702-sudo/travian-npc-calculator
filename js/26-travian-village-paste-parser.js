/* Travian Toolkit V661 — guard labelled stock parsing against resource-bonus countdown text. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const clean = value => String(value ?? '')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/[\u2212\u2013\u2014\uFE63\uFF0D]/g, '-')
    .replace(/\u00a0/g, ' ')
    .replace(/[\uFF5C]/g, '|')
    .trim();
  const numberFrom = value => {
    const match = clean(value).match(/-?\d[\d,]*/);
    return match ? Number(match[0].replace(/,/g, '')) : null;
  };
  const fmt = value => Number(value).toLocaleString('en-US');
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);

  function parseTravianVillageText(raw) {
    const normalized = clean(raw).replace(/\r/g, '');
    const lines = normalized.split('\n').map(line => clean(line)).filter(Boolean);
    if (lines.length < 4) throw new Error('貼上的內容太短，請複製完整的 Travian 村莊頁面。');

    const result = { stocks: {}, production: {}, troops: [], incoming: [], outgoing: [], unlabelledNumbers: [], topBar: null };
    const productionHeading = lines.findIndex(line => /每小時的產量/.test(line));
    const stockLines = lines.slice(0, productionHeading >= 0 ? productionHeading : lines.length);

    // Accept only an actual resource field label followed by a plain stock number.
    // Descriptive text such as "鋼鐵產量加成將在 0:09:30 結束" must never be read as iron stock.
    // The hourly-production section is excluded so its values cannot be mistaken for stock.
    const stockLabels = [
      ['wood', /^(?:目前\s*)?(?:木材|木頭|木头|木料|lumber|wood)\s*[：:]?$/i],
      ['clay', /^(?:目前\s*)?(?:泥磚|泥砖|磚塊|砖块|黏土|clay)\s*[：:]?$/i],
      ['iron', /^(?:目前\s*)?(?:鋼鐵|钢铁|鐵|铁|iron)\s*[：:]?$/i],
      ['crop', /^(?:目前\s*)?(?:穀物|谷物|糧食|粮食|小麥|小麦|crop|wheat)\s*[：:]?$/i]
    ];
    const stockValuePattern = /^(?:目前\s*)?(.+?)(?:\s*[：:]\s*|\s+)(\d[\d,]*)$/i;
    for (let i = 0; i < stockLines.length; i++) {
      for (const [key, labelRe] of stockLabels) {
        if (result.stocks[key] != null) continue;
        let value = null;
        const sameLine = stockLines[i].match(stockValuePattern);
        if (sameLine && labelRe.test(sameLine[1].trim())) {
          value = numberFrom(sameLine[2]);
        } else if (labelRe.test(stockLines[i]) &&
                   i + 1 < stockLines.length &&
                   /^\d[\d,]*$/.test(stockLines[i + 1])) {
          value = numberFrom(stockLines[i + 1]);
        }
        if (value != null && value >= 0) result.stocks[key] = value;
      }
    }

    // Travian's copied header drops the resource-icon labels, but the icon sequence is stable:
    // warehouse capacity, wood, clay, iron, granary capacity, crop stock, then the extra crop icon value.
    // The two preceding standalone values are UI counters, not resource stocks.
    const privacyIndex = lines.findIndex(line => /^Privacy settings$/i.test(line));
    const avatarIndex = lines.findIndex(line => /切換為代管的頭像|Switch to sitter avatar/i.test(line));
    const topBarLines = lines.slice(
      privacyIndex >= 0 ? privacyIndex + 1 : 0,
      avatarIndex >= 0 ? avatarIndex : Math.min(lines.length, 22)
    );
    const topBarValues = topBarLines
      .filter(line => /^\d[\d,]*\+?$/.test(line))
      .map(numberFrom)
      .filter(value => value != null);
    result.unlabelledNumbers = topBarValues.length >= 9 ? [] : topBarValues.slice(0, 12);
    if (topBarValues.length >= 9) {
      const [warehouseCapacity, wood, clay, iron, granaryCapacity, crop, cropBarExtra] = topBarValues.slice(-7);
      result.topBar = { warehouseCapacity, granaryCapacity, cropBarExtra };
      // Explicitly labelled stocks win; otherwise use the resource icon positions from the header.
      if (result.stocks.wood == null) result.stocks.wood = wood;
      if (result.stocks.clay == null) result.stocks.clay = clay;
      if (result.stocks.iron == null) result.stocks.iron = iron;
      if (result.stocks.crop == null) result.stocks.crop = crop;
    }

    // Player / active village are typically the two lines immediately before population.
    const populationIndex = lines.findIndex(line => /^人口\s*[：:]?/.test(line));
    if (populationIndex >= 0) {
      result.population = numberFrom(lines[populationIndex]);
      if (populationIndex > 0) result.village = lines[populationIndex - 1];
      if (populationIndex > 1) result.player = lines[populationIndex - 2];
    }

    // Resolve active-village coordinates from the village list by matching its exact name.
    if (result.village) {
      for (let i = 0; i < lines.length - 1; i++) {
        if (lines[i] !== result.village) continue;
        const coord = lines.slice(i + 1, i + 4).join(' ').match(/\(\s*(-?\d+)\s*\|\s*(-?\d+)\s*\)/);
        if (coord) { result.coordinates = `${coord[1]}|${coord[2]}`; break; }
      }
    }

    // Hourly production is separate from the current stored resource amounts.
    if (productionHeading >= 0) {
      const end = lines.findIndex((line, i) => i > productionHeading && /^(?:軍隊|軍隊：|軍隊:|部隊|村莊群組|HowardSN)$/i.test(line));
      const productionLines = lines.slice(productionHeading + 1, end > productionHeading ? end : Math.min(lines.length, productionHeading + 10));
      const productionLabels = [
        ['wood', /木材|木頭|木料|lumber|wood/i],
        ['clay', /磚塊|泥磚|泥砖|clay/i],
        ['iron', /鋼鐵|钢铁|鐵|铁|iron/i],
        ['crop', /穀物|谷物|糧食|粮食|crop|wheat/i]
      ];
      for (const line of productionLines) {
        for (const [key, label] of productionLabels) {
          if (!label.test(line)) continue;
          const separator = line.search(/[：:]/);
          const value = numberFrom(separator >= 0 ? line.slice(separator + 1) : line.replace(label, ''));
          if (value != null) result.production[key] = value;
        }
      }
    }

    const tribePatterns = [
      ['germanic', /棍棒兵|條頓騎士|條頓騎兵|斧頭兵|矛兵/],
      ['gaul', /方陣兵|雷法師|德魯伊騎兵|海頓聖騎/],
      ['roman', /帝國兵|古羅馬步兵|禁衛兵|帝國騎士|將軍騎士/]
    ];
    const armyHeading = lines.findIndex(line => /^軍隊\s*[：:]?$/.test(line));
    if (armyHeading >= 0) {
      const armyLines = lines.slice(armyHeading + 1, Math.min(lines.length, armyHeading + 18));
      const unitNames = /棍棒兵|偵察兵|偵察|條頓騎士|條頓騎兵|弩炮|矛兵|遊俠|斧頭兵|大棍棒兵|大矛兵|大遊俠|大斧頭兵|大條頓騎士|方陣兵|劍士|雷法師|德魯伊騎兵|海頓聖騎|破城槌|投石機|帝國兵|古羅馬步兵|禁衛兵|帝國騎士|將軍騎士|衝撞車|投石車|開拓者/;
      for (const line of armyLines) {
        const match = line.match(/^(.+?)\s+([\d,]+)\s+(.+)$/);
        if (!match) continue;
        const name = clean(match[1]);
        if (!unitNames.test(name)) continue;
        result.troops.push({ name, count: Number(match[2].replace(/,/g, '')) });
      }
    }
    for (const [tribe, re] of tribePatterns) {
      if (result.troops.some(unit => re.test(unit.name))) { result.tribe = tribe; break; }
    }

    const parseMovements = (heading, target) => {
      const start = lines.findIndex(line => line.includes(heading));
      if (start < 0) return;
      for (const line of lines.slice(start + 1, start + 5)) {
        const match = line.match(/^([\d,]+)\s+(.+?)在\s+([\d:]+)\s*小時/);
        if (match) target.push({ count: Number(match[1].replace(/,/g, '')), type: clean(match[2]), eta: match[3] });
      }
    };
    parseMovements('來村部隊', result.incoming);
    parseMovements('離村部隊', result.outgoing);

    if (!result.population && !result.troops.length && !Object.keys(result.production).length && !Object.keys(result.stocks).length) {
      throw new Error('沒有辨識到村莊人口、資源、產量或軍隊資料。請確認貼上的是 Travian 村莊頁全文。');
    }
    return result;
  }

  // Exposed for the built-in regression test and future import formats.
  window.__ttParseTravianVillageText = parseTravianVillageText;

  function renderPreview(data) {
    const rows = [];
    if (data.player || data.village || data.coordinates || data.population != null) {
      rows.push(`<div><strong>${escapeHtml([data.player, data.village].filter(Boolean).join(' · ') || '村莊資料')}</strong>${data.coordinates ? `（${escapeHtml(data.coordinates)}）` : ''}${data.population != null ? `　人口 ${fmt(data.population)}` : ''}</div>`);
    }
    const stockNames = { wood: '木材', clay: '泥磚', iron: '鐵', crop: '穀物' };
    const stockText = Object.entries(data.stocks).map(([key, value]) => `${stockNames[key]} ${fmt(value)}`).join('／');
    rows.push(`<div><strong>目前資源存量：</strong>${stockText || '<span class="preview-muted">沒有辨識到資源列數字，暫不更新資源欄。</span>'}</div>`);
    if (data.topBar) rows.push(`<div class="preview-muted"><strong>資源容量：</strong>倉庫 ${fmt(data.topBar.warehouseCapacity)}／穀倉 ${fmt(data.topBar.granaryCapacity)}；額外穀物圖示 ${fmt(data.topBar.cropBarExtra)}（不當作存量）</div>`);
    const productionText = Object.entries(data.production).map(([key, value]) => `${stockNames[key]} ${fmt(value)}/時`).join('／');
    if (productionText) rows.push(`<div><strong>每小時產量：</strong>${productionText}</div>`);
    if (data.troops.length) rows.push(`<div><strong>駐軍：</strong>${data.troops.map(unit => `${escapeHtml(unit.name)} ${fmt(unit.count)}`).join('／')}</div>`);
    if (data.incoming.length) rows.push(`<div><strong>來村部隊：</strong>${data.incoming.map(item => `${fmt(item.count)} ${escapeHtml(item.type)}（${escapeHtml(item.eta)}）`).join('、')}</div>`);
    if (data.outgoing.length) rows.push(`<div><strong>離村部隊：</strong>${data.outgoing.map(item => `${fmt(item.count)} ${escapeHtml(item.type)}（${escapeHtml(item.eta)}）`).join('、')}</div>`);
    if (data.unlabelledNumbers.length) rows.push(`<div class="preview-muted"><strong>頁首未標記數字：</strong>${data.unlabelledNumbers.map(fmt).join('、')}（未猜測其資源順序）</div>`);
    return `<div class="preview-heading">已辨識的村莊資料</div>${rows.join('')}`;
  }

  const input = byId('npcVillagePaste');
  const clearButton = byId('npcVillageClearBtn');
  const status = byId('npcVillageParseStatus');
  const preview = byId('npcVillageParsePreview');
  if (!input || !clearButton || !status || !preview) return;

  function runImport() {
    try {
      const parsed = parseTravianVillageText(input.value);
      const applied = [];
      // NPC 米 is intentionally manual: village crop stock is shown in preview only.
      const fieldMap = { wood: 'wood', clay: 'clay', iron: 'iron' };
      const fieldNames = { wood: '木材', clay: '泥磚', iron: '鐵' };
      for (const [key, fieldId] of Object.entries(fieldMap)) {
        if (parsed.stocks[key] == null) continue;
        const field = byId(fieldId);
        if (field) {
          field.value = String(parsed.stocks[key]);
          field.dispatchEvent(new Event('input', { bubbles: true }));
          field.dispatchEvent(new Event('change', { bubbles: true }));
          applied.push(fieldNames[key]);
        }
      }
      if (parsed.tribe && byId('tribe')) {
        byId('tribe').value = parsed.tribe;
        byId('tribe').dispatchEvent(new Event('change', { bubbles: true }));
      }
      preview.innerHTML = renderPreview(parsed);
      preview.hidden = false;
      status.className = 'npc-village-import-status ' + (applied.length ? 'is-success' : 'is-warning');
      if (applied.length) {
        // Only clear after at least one stock field was successfully imported.
        // Keep the parsed preview visible, but remove the long source text from the textarea.
        input.value = '';
        status.textContent = `✓ 已自動解析並帶入：${applied.join('、')}。貼上框已清空，已移至③生產線；村莊穀物存量僅供預覽，NPC 米請自行輸入。`;
        const productionSection = byId('npcProductionSection');
        if (productionSection && typeof productionSection.scrollIntoView === 'function') {
          const scrollToProduction = () => productionSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(scrollToProduction);
          else setTimeout(scrollToProduction, 80);
        }
      } else {
        status.textContent = '⚠️ 已解析村莊資料，但未找到可自動帶入的木材、泥磚或鐵存量；NPC 米維持手動輸入。請確認複製內容包含頁面最上方的資源圖示列。';
      }
    } catch (error) {
      status.className = 'npc-village-import-status is-warning';
      status.textContent = '⚠️ ' + error.message;
      preview.hidden = true;
      preview.innerHTML = '';
    }
  }

  // Native paste event runs after the browser inserts the pasted text.
  input.addEventListener('paste', () => setTimeout(runImport, 0));
  clearButton.addEventListener('click', () => {
    input.value = '';
    preview.hidden = true;
    preview.innerHTML = '';
    status.className = 'npc-village-import-status';
    status.textContent = '已清空貼上文字；目前資源與既有計算資料不變。';
  });

})();
