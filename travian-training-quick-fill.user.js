// ==UserScript==
// @name         Travian Toolkit - Training Quick Fill
// @namespace    https://howardsf0702-sudo.github.io/travian-npc-calculator/
// @version      1.0.0
// @description  Fill a selected Travian training quantity from Toolkit navigation parameters. Never submits training.
// @match        https://*.travian.com/building*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  if (params.get('ttkTrainingFill') !== '1') return;

  const expectedDid = String(params.get('ttkExpectedDid') || '');
  const fieldName = String(params.get('ttkField') || '');
  const quantityRaw = String(params.get('ttkQuantity') || '');
  const unitName = String(params.get('ttkUnit') || '兵種');
  const buildingId = String(params.get('id') || '');

  const allowedFieldsByBuilding = {
    '29': ['t1', 't4'],
    '30': ['t6'],
    '19': ['t1', 't4'],
    '20': ['t6'],
    '21': ['t7', 't8']
  };
  const customParams = [
    'ttkTrainingFill', 'ttkExpectedDid', 'ttkField',
    'ttkQuantity', 'ttkUnit'
  ];

  function removeFillParams() {
    const cleanUrl = new URL(window.location.href);
    customParams.forEach(key => cleanUrl.searchParams.delete(key));
    window.history.replaceState(window.history.state, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
  }

  function showNotice(message, isError) {
    let notice = document.getElementById('ttk-training-fill-notice');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'ttk-training-fill-notice';
      notice.setAttribute('role', 'status');
      notice.style.cssText = [
        'position:fixed', 'z-index:2147483647', 'right:18px', 'top:18px',
        'max-width:360px', 'padding:12px 16px', 'border-radius:10px',
        'font:700 14px/1.45 Arial,sans-serif', 'box-shadow:0 8px 26px rgba(0,0,0,.24)',
        'color:#fff', 'white-space:normal'
      ].join(';');
      document.body.appendChild(notice);
    }
    notice.style.background = isError ? '#8b3030' : '#286b50';
    notice.textContent = message;
    if (!isError) window.setTimeout(() => notice.remove(), 6500);
  }

  function finishWithError(message) {
    removeFillParams();
    showNotice(message, true);
  }

  if (!/^(29|30|19|20|21)$/.test(buildingId) ||
      !allowedFieldsByBuilding[buildingId]?.includes(fieldName)) {
    finishWithError('Toolkit 填入資料與目前建築不相符，未修改任何欄位。');
    return;
  }

  const quantity = Number(quantityRaw);
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || !/^\\d{1,8}$/.test(quantityRaw)) {
    finishWithError('訓練數量無效，未修改任何欄位。');
    return;
  }

  let attempts = 0;
  function tryFill() {
    attempts += 1;
    const form = document.querySelector('form[method="post"], form[method="POST"]');
    const didInput = form?.querySelector('input[name="did"]');
    const actualDid = String(didInput?.value || '');

    if (!form || !didInput) {
      if (attempts < 40) {
        window.setTimeout(tryFill, 250);
        return;
      }
      finishWithError('找不到 Travian 訓練表單，沒有填入數量。');
      return;
    }

    if (expectedDid && actualDid !== expectedDid) {
      finishWithError('村莊核對失敗：預期 ID ' + expectedDid +
        '，目前頁面 ID ' + (actualDid || '未知') + '。沒有填入數量。');
      return;
    }

    const input = form.querySelector('input[name="' + fieldName + '"]');
    if (!input || input.disabled || input.readOnly) {
      finishWithError('目前建築找不到可用的 ' + fieldName +
        ' 輸入欄位，沒有填入數量。');
      return;
    }

    input.value = String(quantity);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.focus();
    input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    input.style.outline = '3px solid #3b9b72';
    input.style.outlineOffset = '3px';

    removeFillParams();
    showNotice('已填入 ' + unitName + ' × ' + quantity.toLocaleString('zh-TW') +
      '。尚未提交訓練，請檢查後自行按下訓練。', false);
  }

  tryFill();
})();
