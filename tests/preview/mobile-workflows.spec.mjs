import { test, expect } from '@playwright/test';

async function openMobileToolkit(page, context, width = 390) {
  await page.setViewportSize({ width, height: 844 });
  await page.addInitScript(() => localStorage.clear());
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
}

async function dispatchPaste(locator, value) {
  await locator.fill(value);
  await locator.evaluate(el => el.dispatchEvent(new Event('paste', { bubbles: true })));
}

test('mobile village import pairs multiple villages and calculates a manual troop plan', async ({ page, context }) => {
  await openMobileToolkit(page, context, 390);
  await expect(page).toHaveTitle(/Travian Toolkit V623/i);
  await expect(page.locator('#brandVersion')).toHaveText('V623');
  await page.locator('.tool-tab[data-page="npcPage"]').click();

  const resourcePaste = [
    '村莊',
    'InP Dominion 100,000 120,000 140,000 160,000 20/20',
    'Photon 200,000 220,000 240,000 260,000 20/20',
    '總和 300,000 340,000 380,000 420,000 40/40'
  ].join('\n');
  const pasteBox = page.locator('#trainVillagePaste');
  await dispatchPaste(pasteBox, resourcePaste);
  await expect(page.locator('#trainVillageImportStatus')).toContainText('已讀取 2 個村莊');
  await expect(pasteBox).toHaveValue('');

  const trainingPaste = [
    '訓練',
    '村莊',
    'InP Dominion 00:30:00 00:30:00 00:30:00 00:30:00 00:30:00 -',
    'Photon 00:10:00 00:10:00 00:10:00 00:10:00 00:10:00 -'
  ].join('\n');
  await dispatchPaste(pasteBox, trainingPaste);
  await expect(page.locator('#trainVillageImportStatus')).toContainText('成功配對 2 個村莊');
  await expect(pasteBox).toHaveValue('');
  await expect(page.locator('#trainDataVillagePicker')).toBeVisible();

  await page.locator('#trainDataVillageSelect').selectOption('InP Dominion');
  await expect(page.locator('#trainStockWood')).toHaveValue('100000');
  await expect(page.locator('#trainStockClay')).toHaveValue('120000');
  await expect(page.locator('#trainStockIron')).toHaveValue('140000');
  await expect(page.locator('#trainStockCrop')).toHaveValue('160000');
  await expect(page.locator('#trainDataVillageStatus')).toContainText('已選擇 InP Dominion');
  for (const selector of [
    '.train-village-import-meta',
    '.train-village-import-stock-grid',
    '.train-village-import-queue-head',
    '.train-village-import-queue-grid',
    '.train-village-import-all',
    '.train-village-import-footnote'
  ]) {
    await expect(page.locator('#trainVillageImportPreview ' + selector)).toBeHidden();
  }
  await expect(page.locator('#trainDataVillagePicker')).toBeVisible();


  await page.locator('#npcSelectAll').click();
  for (const id of ['greatBarracks', 'greatStable', 'barracks', 'stable', 'workshop']) {
    await page.locator('#trainLevel_' + id).selectOption('20');
  }
  for (const id of ['trainStockWood', 'trainStockClay', 'trainStockIron', 'trainStockCrop']) {
    await page.locator('#' + id).fill('100000');
  }
  await page.locator('#trainStockCalculate').click();
  await expect(page.locator('#trainQueueOptimizer')).toBeVisible();
  await expect(page.locator('#trainStockCalculateStatus')).toContainText('共建議訓練');
  await expect(page.locator('#trainQueueOptimizerContent .train-queue-optimizer-table tbody tr')).toHaveCount(5);
  for (const id of ['trainStockWood', 'trainStockClay', 'trainStockIron', 'trainStockCrop']) {
    await expect(page.locator('#' + id)).toHaveValue('');
  }

  const mobileBounds = await page.locator('#trainVillagePaste, #trainStockCalculate').evaluateAll(elements =>
    elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, width: rect.width };
    })
  );
  for (const bounds of mobileBounds) {
    expect(bounds.left).toBeGreaterThanOrEqual(-1);
    expect(bounds.right).toBeLessThanOrEqual(391);
    expect(bounds.width).toBeGreaterThan(0);
  }
});

test('mobile attack planner accepts a pasted target and supports deleting one task', async ({ page, context }) => {
  await openMobileToolkit(page, context, 390);
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  await expect(page.locator('#attackTimerPage')).toBeVisible();
  await page.locator('#atkSourceCoord').fill('0/0');
  await page.locator('#atkArrivalDate').fill('2026-12-18');

  const targetPaste = page.locator('#atkTargetPaste');
  await dispatchPaste(targetPaste, 'Target Alpha (-10|20)');
  await expect(targetPaste).toHaveValue('');
  await expect(page.locator('#atkResultCard')).toBeVisible();
  await expect(page.locator('#atkResult table.attack-table tbody tr')).toHaveCount(1);

  await dispatchPaste(targetPaste, 'Target Beta (20|5)');
  await expect(targetPaste).toHaveValue('');
  await expect(page.locator('#atkResult table.attack-table tbody tr')).toHaveCount(2);

  const attackOddRowImage = await page.locator('#atkResult table.attack-table tbody tr').nth(0)
    .evaluate(el => getComputedStyle(el).backgroundImage);
  const attackEvenRowImage = await page.locator('#atkResult table.attack-table tbody tr').nth(1)
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(attackOddRowImage).toContain('rgb(59, 44, 34)');
  expect(attackEvenRowImage).toContain('rgb(48, 37, 30)');

  const alphaRow = page.locator('#atkResult table.attack-table tbody tr').filter({ hasText: 'Target Alpha' });
  await alphaRow.locator('.attack-delete-row-btn').click();
  await expect(page.locator('#atkResult table.attack-table tbody tr')).toHaveCount(1);
  await expect(page.locator('#atkResult')).not.toContainText('Target Alpha');
  await expect(page.locator('#atkResult')).toContainText('Target Beta');

  const targetBounds = await targetPaste.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, right: rect.right };
  });
  expect(targetBounds.left).toBeGreaterThanOrEqual(-1);
  expect(targetBounds.right).toBeLessThanOrEqual(391);
});


test('personal attack planner Send opens gid=16 form with target coordinates and planned troops', async ({ page, context }) => {
  await page.addInitScript(() => {
    window.__openedAttackSendUrl = '';
    window.open = url => {
      window.__openedAttackSendUrl = String(url);
      return { closed: false, focus() {} };
    };
  });
  await openMobileToolkit(page, context, 390);
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  await expect(page.locator('#attackTimerPage')).toBeVisible();
  await page.locator('#atkSourceCoord').fill('0/0');
  await page.locator('#atkArrivalDate').fill('2026-12-22');

  const paste = page.locator('#atkTargetPaste');
  await dispatchPaste(paste, 'Send Test Target (11|24)');
  await expect(paste).toHaveValue('');
  await expect(page.locator('#atkResultCard')).toBeVisible();

  const targetRow = page.locator('#atkResult table.attack-table tbody tr').first();
  await targetRow.locator('.attack-type-btn').click();
  await expect(targetRow.locator('.attack-type-btn')).toContainText('假波');
  await page.evaluate(() => {
    const calculate = window.__travianCalculateWaveAllocation;
    if (typeof calculate !== 'function') throw new Error('Wave allocator did not load');
    window.__travianCalculateWaveAllocation = args => ({
      ...calculate(args),
      enough: true,
      fakeWavesPerTarget: Math.max(1, Number(args.fakeWavesPerTarget) || 1)
    });
  });
  await page.locator('#attackWaveClubAvailable').fill('10000');
  await page.locator('#attackWaveCatapultAvailable').fill('10');
  await page.locator('#attackWaveWavesPerTarget').fill('1');
  await page.locator('#attackWaveCalculate').click();
  const sendButton = targetRow.locator('.attack-send-row-btn');
  await expect(sendButton).toBeEnabled();
  await sendButton.click();

  const openedUrl = await page.evaluate(() => window.__openedAttackSendUrl);
  const sendUrl = new URL(openedUrl);
  expect(sendUrl.origin).toBe('https://ts21.x2.asia.travian.com');
  expect(sendUrl.pathname).toBe('/build.php');
  expect(sendUrl.searchParams.has('id')).toBe(false);
  expect(sendUrl.searchParams.get('gid')).toBe('16');
  expect(sendUrl.searchParams.get('tt')).toBe('2');
  expect(sendUrl.searchParams.get('x')).toBe('11');
  expect(sendUrl.searchParams.get('y')).toBe('24');
  expect(sendUrl.searchParams.has('eventType')).toBe(false);
  expect(sendUrl.searchParams.get('troop[t1]')).toBe('19');
  expect(sendUrl.searchParams.get('troop[t8]')).toBe('1');
  expect(sendUrl.searchParams.has('troop[t2]')).toBe(false);
});

test('mobile Player Dossier and Enemy Monitor parse profile data without clipping their main panels', async ({ page, context }) => {
  await openMobileToolkit(page, context, 390);

  await page.locator('.tool-tab[data-page="playerProfilePage"]').click();
  await expect(page.locator('#playerProfilePage')).toBeVisible();
  const playerProfile = [
    'Privacy settings','10','2,015','595','320,000','10,430','7,046','5,173',
    '560,000','231,409','3,064','切換為代管的頭像','英雄',
    '伺服器標準時間： 2:27:13 (UTC)','聯盟旗幟','Untouchable',
    '連結列表','大地圖','文化點數','TROOP','TK Heaven','肥區','肥區2',
    '肥區3','NT WW','WAR WW','BETONS 1','BETONS 2','BETONS 3',
    'Samart','Giiselle','hello_welcOme','Achilles','TeddyKnight',
    'Paulaner','Magnum Opus','Krit','otk','Smackdown','Boreas','lupin',
    'Riskman21','Taduzas','Minny','LXG','beerlover','Leeladet','Artos',
    '概要','個人資料','HowardSN','詳細資料：',
    '種族： 日耳曼人','公會： NT','村莊： 22','性别： 無特定',
    '遊戲天數： 78','排名與等級','人口 55 12607 人口',
    '攻擊者 3 427748 點數','防禦者 307 920 點數',
    '英雄等級 161 655676 經驗','個人資料','身體','Howard & Showting',
    'One strikes from the shadows. The other stands when everyone else retreats.',
    'medalmedal','村莊名字： 綠州 坐標',
    'Lumentum','(老廚子的食譜 VII)','1136','(−58|82)',
    'Sivers','1099','(−59|83)','Nvidia','(主村)','997','(−59|82)'
  ].join('\n');
  await page.locator('#ppRawPaste').fill(playerProfile);
  await page.locator('#ppParseBtn').click();
  await expect(page.locator('#ppHeroName')).toHaveText('⚔️ HowardSN');
  await expect(page.locator('#ppVillageRows')).toContainText('Lumentum');
  await expect(page.locator('#ppVillageRows')).toContainText('Nvidia');

  await page.locator('.tool-tab[data-page="enemyPage"]').click();
  await expect(page.locator('#enemyPage')).toBeVisible();
  const enemyProfile = [
    'BETONS','詳細資料：','種族： 日耳曼人','公會： WarZ','村莊： 18',
    '遊戲天數： 78','排名與等級','人口 64 12202 人口',
    '攻擊者 39 69224 點數','防禦者 176 8154 點數','英雄等級 107 288973 經驗',
    '村莊名字： 綠州 坐標',
    '01. BETONS','1128 (26|21)','03. GalPo100','878 (12|24)',
    '02. Fufobija','(主村)','836 (11|24)','Edited By NT','812 (−51|51)',
    '11. PAKALIKAI','695 (9|24)','05. kyoku','668 (13|24)',
    '04. Pajausk','650 (13|25)','08. Hunger','650 (11|25)',
    '07. Jarek','637 (11|23)','10. Taduzas','635 (10|24)',
    '12. Chiepa','627 (9|25)','09. Spakains','626 (10|25)',
    '14. Moet&Chandon','612 (8|23)','16 PASTOGRAM','580 (7|21)',
    '13. lietuva.ltu','579 (8|24)','06. RED','564 (20|17)',
    '15. mantelio','391 (8|21)','Teemu Pukki',
    '(大教頭的自創秘典) 317 (62|61)'
  ].join('\n');
  await page.locator('#enemyPaste').fill(enemyProfile);
  await page.locator('#enemyParse').click();
  await expect(page.locator('#enemyPaste')).toHaveValue('');
  const card = page.locator('#enemyList .enemy-player-card');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('BETONS');
  await expect(card.locator('.enemy-village-row')).toHaveCount(18);
  const villageDetails = card.locator('.enemy-village-details');
  await expect(villageDetails).not.toHaveAttribute('open', '');
  await villageDetails.locator('summary').click();
  await expect(villageDetails).toHaveAttribute('open', '');
  await expect(villageDetails.locator('.enemy-village-table-wrap')).toBeVisible();

  const enemyPageCanvas = await page.locator('#enemyPage').evaluate(el => getComputedStyle(el).backgroundImage);
  expect(enemyPageCanvas).toContain('linear-gradient(145deg');
  expect(enemyPageCanvas).toContain('rgb(74, 53, 40)');
  expect(enemyPageCanvas).toContain('rgb(26, 20, 16)');
  expect(enemyPageCanvas).not.toContain('rgb(13, 29, 44)');

  const topLevelCardStyles = await page.locator('#enemyPage > .card').evaluateAll(cards => cards.map(card => {
    const style = getComputedStyle(card);
    return { backgroundImage: style.backgroundImage, borderColor: style.borderTopColor, boxShadow: style.boxShadow };
  }));
  expect(topLevelCardStyles).toHaveLength(3);
  for (const style of topLevelCardStyles) {
    expect(style.backgroundImage).toContain('linear-gradient(145deg');
    expect(style.backgroundImage).not.toContain('rgb(18, 40, 61)');
    expect(style.backgroundImage).not.toContain('rgb(9, 26, 42)');
    expect(style.borderColor).not.toBe('rgb(76, 164, 205)');
    expect(style.boxShadow).not.toContain('187, 231, 255');
  }

  const bounds = await page.locator('#ppRawPaste, #ppParseBtn, #enemyPaste, #enemyParse, #enemyList .enemy-player-card').evaluateAll(elements =>
    elements.filter(element => element.getClientRects().length).map(element => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, width: rect.width };
    })
  );
  for (const rect of bounds) {
    expect(rect.left).toBeGreaterThanOrEqual(-1);
    expect(rect.right).toBeLessThanOrEqual(391);
    expect(rect.width).toBeGreaterThan(0);
  }
});

test('mobile critical input controls fit a compact 320px viewport', async ({ page, context }) => {
  await openMobileToolkit(page, context, 320);
  await page.locator('.tool-tab[data-page="npcPage"]').click();
  const trainingBounds = await page.locator('#trainVillagePaste, #trainStockCalculate').evaluateAll(elements =>
    elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right };
    })
  );
  for (const rect of trainingBounds) {
    expect(rect.left).toBeGreaterThanOrEqual(-1);
    expect(rect.right).toBeLessThanOrEqual(321);
  }

  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  const targetBounds = await page.locator('#atkTargetPaste').evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, right: rect.right };
  });
  expect(targetBounds.left).toBeGreaterThanOrEqual(-1);
  expect(targetBounds.right).toBeLessThanOrEqual(321);
});

test('V589 Oasis recommendation heading stays centered on desktop and mobile widths', async ({ page, context }) => {
  await openMobileToolkit(page, context, 1280);
  await page.locator('#oasisPage').evaluate(root => {
    const fixture = document.createElement('div');
    fixture.className = 'oasis-rec-heading';
    fixture.dataset.v589LayoutFixture = 'true';
    fixture.innerHTML = '<span>推薦方案</span><span>測試資訊</span>';
    root.append(fixture);
  });

  const heading = page.locator('#oasisPage [data-v589-layout-fixture="true"]');
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const computed = await heading.evaluate(element => {
      const style = getComputedStyle(element);
      return { display: style.display, alignItems: style.alignItems };
    });
    expect(computed).toEqual({ display: 'flex', alignItems: 'center' });
  }
});

test('V590 desktop shell retains the balanced 1180px canvas after removing superseded width declarations', async ({ page, context }) => {
  await openMobileToolkit(page, context, 1280);
  const shell = page.locator('body > .wrap').first();
  await expect(shell).toBeVisible();
  const computed = await shell.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      width: style.width,
      maxWidth: style.maxWidth,
      paddingLeft: style.paddingLeft,
      paddingRight: style.paddingRight,
      marginLeft: style.marginLeft,
      marginRight: style.marginRight
    };
  });
  expect(computed).toMatchObject({
    width: '1180px',
    maxWidth: '1180px',
    paddingLeft: '16px',
    paddingRight: '16px'
  });
  expect(Number.parseFloat(computed.marginLeft)).toBeCloseTo(Number.parseFloat(computed.marginRight), 1);
});
