/* Travian Toolkit V749 — training queue quick-fill navigation. */
(function () {
  'use strict';

  const STORAGE_KEY = 'travian_training_village_did_map_v1';
  const DEFAULT_VILLAGE_IDS = { lumentum: '23401' };
  const DEFAULT_SERVER = 'https://ts21.x2.asia.travian.com';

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
    if (status) {
      status.textContent = message;
      status.classList.toggle('is-error', !!isError);
      status.classList.toggle('is-success', !isError);
    }
  }

  document.addEventListener('click', event => {
    const saveButton = event.target.closest('[data-tt-save-village-id]');
    if (saveButton) {
      const input = document.querySelector('[data-tt-village-id-input]');
      const village = String(input?.dataset?.village || '').trim();
      const did = String(input?.value || '').trim();

      if (!village) {
        setStatus('目前尚未辨識村莊，請先貼上訓練頁資料。', true);
        return;
      }
      if (!/^\\d{1,12}$/.test(did)) {
        setStatus('請輸入有效的 Travian 村莊 ID（純數字）。', true);
        input?.focus();
        return;
      }

      const saved = readVillageIds();
      saved[normaliseVillage(village)] = did;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      } catch (error) {
        setStatus('無法保存村莊 ID，請檢查瀏覽器儲存空間。', true);
        return;
      }

      setStatus('已記住 ' + village + ' 的村莊 ID：' + did + '。', false);
      if (typeof window.__ttUpdateTrainingQueuePlanner === 'function' &&
          window.__ttLastTrainingVillageSnapshot) {
        window.__ttUpdateTrainingQueuePlanner(window.__ttLastTrainingVillageSnapshot);
      }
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

    if (!did) {
      setStatus('尚未設定 ' + village + ' 的 Travian 村莊 ID。', true);
      return;
    }
    if (!/^(29|30|19|20|21)$/.test(buildingId) ||
        !/^t[1-8]$/.test(field) ||
        !Number.isSafeInteger(quantity) || quantity <= 0) {
      setStatus('訓練資料不完整，未開啟遊戲頁面。', true);
      return;
    }

    let base;
    try {
      base = new URL(localStorage.getItem('travianServerBase') || DEFAULT_SERVER);
    } catch (error) {
      base = new URL(DEFAULT_SERVER);
    }

    const target = new URL('/building', base.origin);
    target.searchParams.set('id', buildingId);
    target.searchParams.set('newdid', did);
    target.searchParams.set('ttkTrainingFill', '1');
    target.searchParams.set('ttkExpectedDid', did);
    target.searchParams.set('ttkField', field);
    target.searchParams.set('ttkQuantity', String(quantity));
    target.searchParams.set('ttkUnit', unitName);

    const opened = window.open(target.toString(), '_blank');
    if (!opened) {
      setStatus('瀏覽器封鎖了新分頁，請允許 Toolkit 開啟 Travian 分頁後重試。', true);
      return;
    }
    setStatus('已開啟 ' + village + ' 的' + unitName + '訓練頁，準備填入 ' +
      quantity.toLocaleString('zh-TW') + '。請在 Travian 頁面確認欄位。', false);
  });
})();
