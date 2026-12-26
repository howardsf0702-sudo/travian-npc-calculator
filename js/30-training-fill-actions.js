/* Travian Toolkit V750 — multi-village AHK clipboard bridge for automatic training. */
(function () {
  'use strict';

  const STORAGE_KEY = 'travian_training_village_did_map_v1';
  const DEFAULT_VILLAGE_IDS = { lumentum: '23401', sivers: '23786' };
  const SERVER_HOST = 'ts21.x2.asia.travian.com';

  const normaliseVillage = value => String(value || '').trim().toLocaleLowerCase();

  function readVillageIds() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    } catch (error) {
      return {};
    }
  }

  function getVillageDid(village) {
    const key = normaliseVillage(village);
    if (!key) return '';
    const saved = readVillageIds();
    return String(saved[key] || DEFAULT_VILLAGE_IDS[key] || '').trim();
  }

  window.__ttGetTrainingVillageDid = getVillageDid;

  function setStatus(message, isError) {
    const status = document.getElementById('ttTrainingFillStatus');
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('is-error', !!isError);
    status.classList.toggle('is-success', !isError);
  }

  function refreshFillButtons() {
    document.querySelectorAll('[data-tt-training-fill]').forEach(button => {
      const did = getVillageDid(button.dataset.village);
      button.disabled = !did;
      button.textContent = did ? '↗ AHK 自動填入' : '先設定村莊 ID';
      button.title = did ? '由 AHK 開啟 Travian、填入數量並自動送出訓練，完成後關閉分頁' : '請先設定村莊 ID';
    });
  }

  function legacyCopy(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    area.style.pointerEvents = 'none';
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (error) {}
    area.remove();
    return copied;
  }

  async function copyAhkCommand(command) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(command);
        return true;
      } catch (error) {}
    }
    return legacyCopy(command);
  }

  document.addEventListener('click', async event => {
    const saveButton = event.target.closest('[data-tt-save-village-id]');
    if (saveButton) {
      const input = document.querySelector('[data-tt-village-id-input]');
      const village = String(input?.dataset?.village || '').trim();
      const did = String(input?.value || '').trim();

      const villageKey = normaliseVillage(village);
      if (!villageKey) {
        setStatus('無法辨識目前村莊，請先載入村莊資料。', true);
        return;
      }
      if (!/^\d{1,12}$/.test(did)) {
        setStatus('請輸入有效的 Travian 村莊 ID（純數字）。', true);
        input?.focus();
        return;
      }

      const saved = readVillageIds();
      saved[villageKey] = did;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      } catch (error) {
        setStatus('無法保存村莊 ID，請檢查瀏覽器儲存空間。', true);
        return;
      }

      refreshFillButtons();
      setStatus('已記住 ' + village + ' 的村莊 ID：' + did + '。', false);
      return;
    }

    const fillButton = event.target.closest('[data-tt-training-fill]');
    if (!fillButton) return;

    const village = String(fillButton.dataset.village || '').trim();
    const did = getVillageDid(village);
    const buildingId = String(fillButton.dataset.buildingId || '');
    const field = String(fillButton.dataset.field || '');
    const quantity = Number(fillButton.dataset.quantity);
    const unitName = String(fillButton.dataset.unitName || '兵種');

    if (!normaliseVillage(village) || !did) {
      setStatus('村莊或村莊 ID 尚未設定，沒有送出指令。', true);
      return;
    }
    if (!/^(29|30|19|20|21)$/.test(buildingId) ||
        !/^t[1-8]$/.test(field) ||
        !Number.isSafeInteger(quantity) || quantity <= 0) {
      setStatus('訓練資料不完整，沒有送出指令。', true);
      return;
    }

    fillButton.disabled = true;
    setStatus('正在交給 AHK 開啟建築頁並填入數量……', false);

    const nonce = Date.now() + '-' + Math.random().toString(36).slice(2);
    const command = [
      'TTTRAIN',
      SERVER_HOST,
      buildingId,
      did,
      field,
      String(quantity),
      unitName,
      nonce
    ].join('|');

    const copied = await copyAhkCommand(command);
    fillButton.disabled = false;

    if (!copied) {
      setStatus('無法寫入剪貼簿。請確認 Edge 允許 Toolkit 複製文字。', true);
      return;
    }

    setStatus('已傳送給 AHK：' + unitName + ' × ' + quantity.toLocaleString('zh-TW') +
      '。新分頁會自動填入並送出訓練，成功後自動關閉。', false);
  });

  refreshFillButtons();
})();
