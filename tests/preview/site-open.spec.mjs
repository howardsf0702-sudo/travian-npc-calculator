import { test, expect } from '@playwright/test';

async function pasteBattleMemoir(page, value) {
  await page.locator('#memoirRaw').evaluate((element, text) => {
    element.value = text;
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    element.dispatchEvent(new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData
    }));
  }, value);
}

async function pasteEnemyProfile(page, value) {
  await page.locator('#enemyPaste').evaluate((element, text) => {
    element.value = text;
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', text);
    element.dispatchEvent(new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData
    }));
  }, value);
}

test('opens the local site with local styles and blocks live services', async ({ page, context }) => {
  const environmentBlocks = [];
  await page.addInitScript(() => { window.open = () => null; });
  await context.route('**/*', async (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin === 'http://127.0.0.1:4173') {
      if (requestUrl.pathname.endsWith('/data/oasis-battle-reports-v287.js')) {
        environmentBlocks.push('Real game report bundle blocked by preview test policy');
        return route.abort('blockedbyclient');
      }
      return route.continue();
    }
    const host = requestUrl.hostname.toLowerCase();
    if (host.includes('supabase')) environmentBlocks.push(`Supabase SDK/API blocked: ${host}`);
    else if (host.includes('travian')) environmentBlocks.push(`Travian domain blocked: ${host}`);
    else environmentBlocks.push(`External SDK/resource blocked: ${host}`);
    return route.abort('blockedbyclient');
  });

  const cssResponses = [];
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.endsWith('.css')) cssResponses.push(response.status());
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toBeVisible();
  await expect(page).toHaveTitle(/Travian Toolkit/i);
  const favicon = page.locator('link[rel="icon"]');
  await expect(favicon).toHaveAttribute('type', 'image/webp');
  expect(await favicon.getAttribute('href')).toContain('nt-untouchable-watermark-v656.webp');
  const faviconAsset = await page.evaluate(async () => {
    const response = await fetch(document.querySelector('link[rel="icon"]').href, { cache: 'no-store' });
    return { status: response.status, contentType: response.headers.get('content-type') };
  });
  expect(faviconAsset.status).toBe(200);
  expect(faviconAsset.contentType).toContain('image/webp');
  await expect(page.locator('#trainBuildingLevelPanel')).toBeVisible();
  for (const id of ['greatBarracks','greatStable','barracks','stable','workshop']) {
    await expect(page.locator('#trainLevel_' + id)).toBeVisible();
  }
  await expect(page.locator('#trainWorldSpeed')).toBeVisible();
  const levelPanelStyles = await page.locator('#trainBuildingLevelPanel').evaluate(el => {
    const style = getComputedStyle(el);
    return { backgroundImage: style.backgroundImage, backgroundColor: style.backgroundColor };
  });
  expect(levelPanelStyles.backgroundImage).toContain('rgb(59, 44, 34)');
  expect(levelPanelStyles.backgroundImage).toContain('rgb(48, 37, 30)');
  expect(levelPanelStyles.backgroundColor).toBe('rgb(48, 37, 30)');

  await page.locator('#trainingPage').evaluate(training => {
    const root = document.createElement('div');
    root.id = 'trainQueueOptimizerContent';
    root.className = 'train-queue-optimizer-content';
    root.innerHTML = '<div class="train-queue-optimizer-table-wrap"><table class="train-queue-optimizer-table"><tbody>' +
      '<tr><td>Odd Punch row</td></tr><tr><td>Even Punch row</td></tr>' +
      '</tbody></table></div>';
    training.append(root);
  });
  const trainingQueueRowColors = await page.locator('#trainQueueOptimizerContent .train-queue-optimizer-table tbody tr').evaluateAll(rows =>
    rows.map(row => ({
      row: getComputedStyle(row).backgroundColor,
      cell: getComputedStyle(row.cells[0]).backgroundColor,
    }))
  );
  expect(trainingQueueRowColors).toEqual([
    { row: 'rgba(0, 0, 0, 0)', cell: 'rgb(59, 44, 34)' },
    { row: 'rgba(0, 0, 0, 0)', cell: 'rgb(48, 37, 30)' },
  ]);

  await page.locator('.tool-tab[data-page="oasisPage"]').click();
  const oasisShellStyles = await page.locator('#oasisPage').evaluate(el => {
    const shell = getComputedStyle(el);
    const card = getComputedStyle(el.querySelector(':scope > .oasis-card'));
    return {
      shellBackground: shell.backgroundImage,
      shellBorder: shell.borderTopColor,
      cardBackground: card.backgroundImage,
      cardBorder: card.borderTopColor,
    };
  });
  expect(oasisShellStyles.shellBackground).toContain('rgb(32, 23, 17)');
  expect(oasisShellStyles.shellBorder).not.toBe('rgb(63, 151, 190)');
  expect(oasisShellStyles.shellBackground).not.toContain('rgb(10, 29, 46)');
  expect(oasisShellStyles.cardBackground).toContain('rgb(59, 42, 32)');
  expect(oasisShellStyles.cardBorder).not.toBe('rgb(66, 153, 192)');
  expect(oasisShellStyles.cardBackground).not.toContain('rgb(17, 42, 64)');

  await page.locator('.tool-tab[data-page="npcPage"]').click();
  // V783 troop picker uses a compact square checkbox without an amber row rail.
  const originalViewport = page.viewportSize();
  const firstTroopRow = page.locator('#units .unitrow').first();
  const firstTroopCheck = firstTroopRow.locator('input.check');
  await firstTroopCheck.check();
  const checkedTroopPicker = await firstTroopRow.evaluate(row => {
    const check = row.querySelector('input.check');
    const checkStyle = getComputedStyle(check);
    const rowStyle = getComputedStyle(row);
    const rect = check.getBoundingClientRect();
    return {
      width: rect.width,
      height: rect.height,
      appearance: checkStyle.appearance,
      radius: checkStyle.borderRadius,
      backgroundColor: checkStyle.backgroundColor,
      markTransform: getComputedStyle(check,'::after').transform,
      rowBackground: rowStyle.backgroundImage,
      rowShadow: rowStyle.boxShadow,
      gridColumns: rowStyle.gridTemplateColumns
    };
  });
  expect(checkedTroopPicker.width).toBe(20);
  expect(checkedTroopPicker.height).toBe(20);
  expect(checkedTroopPicker.appearance).toBe('none');
  expect(checkedTroopPicker.radius).toBe('5px');
  expect(checkedTroopPicker.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(checkedTroopPicker.markTransform).not.toBe('matrix(0, 0, 0, 0, 0, 0)');
  expect(checkedTroopPicker.rowBackground).toContain('rgb(59, 44, 34)');
  expect(checkedTroopPicker.rowShadow).not.toContain('inset 4px');
  expect(checkedTroopPicker.gridColumns.startsWith('32px')).toBe(true);
  await firstTroopCheck.uncheck();
  const unselectedTroopRow = await firstTroopRow.evaluate(row => {
    const style = getComputedStyle(row);
    return { background: style.backgroundImage, shadow: style.boxShadow };
  });
  expect(checkedTroopPicker.rowBackground).toBe(unselectedTroopRow.background);
  expect(checkedTroopPicker.rowShadow).toBe(unselectedTroopRow.shadow);
  await page.setViewportSize({ width:390,height:844 });
  const mobileTroopPicker = await firstTroopRow.evaluate(row => {
    const check = row.querySelector('input.check');
    const rect = check.getBoundingClientRect();
    return {
      width:rect.width,
      height:rect.height,
      gridColumns:getComputedStyle(row).gridTemplateColumns
    };
  });
  expect(mobileTroopPicker.width).toBe(19);
  expect(mobileTroopPicker.height).toBe(19);
  expect(mobileTroopPicker.gridColumns.startsWith('30px')).toBe(true);
  await page.setViewportSize(originalViewport);
  const otherUnitsDetails = page.locator('.npc-unit-other-details');
  await expect(otherUnitsDetails).not.toHaveAttribute('open', '');
  await otherUnitsDetails.locator('summary').click();
  await expect(otherUnitsDetails).toHaveAttribute('open', '');
  const rememberedLevels = {
    greatBarracks: '12',
    greatStable: '14',
    barracks: '10',
    stable: '8',
    workshop: '6',
  };
  for (const [id, value] of Object.entries(rememberedLevels)) {
    const select = page.locator('#trainLevel_' + id);
    await expect(select).toBeEnabled();
    await select.selectOption(value);
  }
  await page.locator('#trainWorldSpeed').selectOption('3');
  await page.reload({ waitUntil: 'domcontentloaded' });
  for (const [id, value] of Object.entries(rememberedLevels)) {
    await expect(page.locator('#trainLevel_' + id)).toHaveValue(value);
  }
  await expect(page.locator('#trainWorldSpeed')).toHaveValue('3');
  await expect(page.locator('.npc-unit-other-details')).not.toHaveAttribute('open', '');
  for (const cost of ['w','c','i']) {
    await expect(page.locator('#units .unitrow .' + cost).first()).toHaveAttribute('type', 'hidden');
  }
  await expect(page.locator('#units .unitrow .t').first()).toBeVisible();
  expect(cssResponses.length).toBe(14);
  expect(cssResponses.every((status) => status === 200)).toBe(true);

  const versionResponse = await page.request.get('version.json');
  expect(versionResponse.status()).toBe(200);
  expect(await versionResponse.json()).toMatchObject({ version: expect.anything() });
  const manifestResponse = await page.request.get('manifest.webmanifest');
  expect(manifestResponse.status()).toBe(200);
  expect(await manifestResponse.json()).toMatchObject({ name: expect.any(String) });
  const arbitraryJsonResponse = await page.request.get('package.json');
  expect(arbitraryJsonResponse.status()).toBe(403);
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  const attackPage = page.locator('#attackTimerPage');
  await expect(attackPage).toBeVisible();
  const attackPageShell = await attackPage.evaluate(element => {
    const style = getComputedStyle(element);
    return { backgroundImage: style.backgroundImage, backgroundColor: style.backgroundColor };
  });
  expect(attackPageShell.backgroundImage).toBe('none');
  expect(attackPageShell.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  await page.locator('#atkSourceCoord').fill('0/0');
  await page.locator('#atkArrivalDate').fill('2026-12-18');

  const manualTarget = page.locator('#atkTargetPaste');
  await manualTarget.fill('not a valid target row');
  await manualTarget.evaluate(el => el.dispatchEvent(new Event('paste', { bubbles: true })));
  await expect(manualTarget).toHaveValue('not a valid target row');
  await expect(page.locator('#atkStatus')).toContainText('找不到目標座標');

  await manualTarget.fill('Target Alpha (-10|20)');
  await manualTarget.evaluate(el => el.dispatchEvent(new Event('paste', { bubbles: true })));
  await expect(manualTarget).toHaveValue('');
  await expect(page.locator('#atkResultCard')).toBeVisible();
  await expect(page.locator('#atkResult table.attack-table tbody tr')).toHaveCount(1);

  await manualTarget.fill('Target Beta (20|5)');
  await manualTarget.evaluate(el => el.dispatchEvent(new Event('paste', { bubbles: true })));
  await expect(manualTarget).toHaveValue('');
  await expect(page.locator('#atkResult table.attack-table tbody tr')).toHaveCount(2);

  const alphaRow = page.locator('#atkResult table.attack-table tbody tr').filter({ hasText: 'Target Alpha' });
  const betaRow = page.locator('#atkResult table.attack-table tbody tr').filter({ hasText: 'Target Beta' });
  await alphaRow.locator('.attack-type-btn.true').click();
  await expect(alphaRow).toHaveClass(/attack-row-fake-wave/);
  await expect(betaRow).toHaveClass(/attack-row-real-wave/);

  const attackOddRowImage = await page.locator('#atkResult table.attack-table tbody tr').nth(0)
    .evaluate(el => getComputedStyle(el).backgroundImage);
  const attackEvenRowImage = await page.locator('#atkResult table.attack-table tbody tr').nth(1)
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(attackOddRowImage).toContain('rgb(59, 44, 34)');
  expect(attackEvenRowImage).toContain('rgb(59, 44, 34)');
  expect(attackEvenRowImage).toBe(attackOddRowImage);

  const realWaveFrame = await betaRow.evaluate(row => {
    const badge = row.querySelector('.attack-type-btn');
    const style = getComputedStyle(row);
    return {
      background: style.backgroundImage,
      borderWidth: style.borderTopWidth,
      borderColor: style.borderTopColor,
      outlineWidth: style.outlineWidth,
      outlineStyle: style.outlineStyle,
      glow: style.boxShadow,
      badgeBackground: getComputedStyle(badge).backgroundImage,
      badgeBorder: getComputedStyle(badge).borderColor,
    };
  });
  expect(realWaveFrame.background).toContain('rgb(59, 44, 34)');
  expect(realWaveFrame.borderWidth).toBe('1px');
  expect(realWaveFrame.borderColor).toContain('229, 178, 137');
  expect(realWaveFrame.outlineStyle).toBe('none');
  expect(realWaveFrame.glow).not.toContain('35, 174, 255');
  expect(realWaveFrame.badgeBackground).toContain('35, 174, 255');
  expect(realWaveFrame.badgeBorder).toContain('35, 174, 255');

  const fakeWaveFrame = await alphaRow.evaluate(row => {
    const style = getComputedStyle(row);
    return { background: style.backgroundImage, outlineStyle: style.outlineStyle, borderWidth: style.borderTopWidth };
  });
  expect(fakeWaveFrame.background).toBe(realWaveFrame.background);
  expect(fakeWaveFrame.outlineStyle).toBe('none');
  expect(fakeWaveFrame.borderWidth).toBe('1px');

  await alphaRow.locator('.attack-delete-row-btn').click();
  await expect(page.locator('#atkResult table.attack-table tbody tr')).toHaveCount(1);
  await expect(page.locator('#atkResult')).not.toContainText('Target Alpha');
  await expect(page.locator('#atkResult')).toContainText('Target Beta');
  await expect(page.locator('#atkStatus')).toContainText('已刪除');

  const manifestChildResponse = await page.request.get('manifest.webmanifest/extra');
  expect(manifestChildResponse.status()).toBe(404);

  const headResponse = await page.request.head('version.json');
  expect(headResponse.status()).toBe(200);
  const postResponse = await page.request.post('version.json');
  expect(postResponse.status()).toBe(405);
  const traversalResponse = await page.request.get('%2e%2e%2fpackage.json');
  expect([400, 403]).toContain(traversalResponse.status());

  if (environmentBlocks.length) {
    test.info().annotations.push({
      type: 'environment-warning',
      description: `Intentionally blocked by preview policy (not a CSS failure): ${[...new Set(environmentBlocks)].join('; ')}`,
    });
    console.warn(`[preview environment] ${[...new Set(environmentBlocks)].join('; ')}`);
  }
});

test('imports a complete Travian player profile into the redesigned enemy monitor', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.clear());
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="enemyPage"]').click();
  await expect(page.locator('#enemyPage')).toBeVisible();

  const profile = [
    'BETONS','詳細資料：','種族： 日耳曼人','公會： WarZ','村莊： 18',
    '遊戲天數： 78','排名與等級','人口 64 12202 人口',
    '攻擊者 39 69224 點數','防禦者 176 8154 點數','英雄等級 107 288973 經驗',
    '村莊名字： 綠州 坐標',
    '01. BETONS','1128 (26|21)',
    '03. GalPo100','878 (12|24)',
    '02. Fufobija','(主村)','836 (11|24)',
    'Edited By NT','812 (−51|51)',
    '11. PAKALIKAI','695 (9|24)',
    '05. kyoku','668 (13|24)',
    '04. Pajausk','650 (13|25)',
    '08. Hunger','650 (11|25)',
    '07. Jarek','637 (11|23)',
    '10. Taduzas','635 (10|24)',
    '12. Chiepa','627 (9|25)',
    '09. Spakains','626 (10|25)',
    '14. Moet&Chandon','612 (8|23)',
    '16 PASTOGRAM','580 (7|21)',
    '13. lietuva.ltu','579 (8|24)',
    '06. RED','564 (20|17)',
    '15. mantelio','391 (8|21)',
    'Teemu Pukki','(大教頭的自創秘典) 317 (62|61)'
  ].join('\n');

  await expect(page.locator('#enemyParse')).toHaveCount(0);
  await pasteEnemyProfile(page, profile);

  await expect(page.locator('#enemyPaste')).toHaveValue('');
  await expect(page.locator('#enemyStatus')).toContainText('BETONS');
  await expect(page.locator('#enemyParsedPreview')).toBeHidden();
  await expect(page.locator('#enemyParsedPreview')).toBeEmpty();
  await expect(page.locator('#enemyStatus')).toContainText('解析 18 座');

  const playerCard = page.locator('#enemyList .enemy-player-card');
  await expect(playerCard).toHaveCount(1);
  await expect(playerCard).toContainText('BETONS');
  await expect(playerCard).toContainText('WarZ');
  await expect(playerCard).toContainText('日耳曼人');
  await expect(playerCard).toContainText('人口排名 #64');
  await expect(playerCard).toContainText('攻擊 #39');
  await expect(playerCard).toContainText('防禦 #176');
  await expect(playerCard).toContainText('英雄 Lv.107');
  await expect(playerCard.locator('.enemy-village-row')).toHaveCount(18);
  const villageDetails = playerCard.locator('.enemy-village-details');
  await expect(villageDetails).not.toHaveAttribute('open', '');
  await expect(villageDetails.locator('summary')).toContainText('旗下村莊 · 18 座');
  await expect(villageDetails.locator('.enemy-village-table-wrap')).not.toBeVisible();
  await villageDetails.locator('summary').click();
  await expect(villageDetails).toHaveAttribute('open', '');
  await expect(villageDetails.locator('.enemy-village-table-wrap')).toBeVisible();
  const capitalRow = playerCard.locator('.enemy-village-row.is-capital');
  await expect(capitalRow).toHaveCount(1);
  await expect(capitalRow).toContainText('Fufobija');
  await expect(capitalRow.locator('.enemy-village-tag-capital')).toHaveText('主村');
  const likelyOffRows = playerCard.locator('.enemy-village-row.is-likely-off');
  await expect(likelyOffRows).toHaveCount(2);
  await expect(likelyOffRows.nth(0)).toContainText('BETONS');
  await expect(likelyOffRows.nth(1)).toContainText('GalPo100');
  await expect(likelyOffRows.locator('.enemy-village-tag-likely-off')).toHaveCount(2);
  await expect(playerCard).toContainText('Fufobija');
  await expect(playerCard).toContainText('主村');
  await expect(playerCard).toContainText('Teemu Pukki');
  await expect(playerCard).toContainText('資料核對提醒');
  const cardBackground = await playerCard.evaluate(el => getComputedStyle(el).backgroundImage);
  const metricBackground = await playerCard.locator('.enemy-player-metrics > div').first()
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(cardBackground).toContain('59, 44, 34');
  expect(metricBackground).toContain('45, 33, 25');
  const semanticTextColors = await page.evaluate(() => ({
    playerCard: getComputedStyle(document.querySelector('#enemyList .enemy-player-card')).color,
    villageCell: getComputedStyle(document.querySelector('#enemyList .enemy-village-row td')).color
  }));
  expect(semanticTextColors.playerCard).toBe('rgb(244, 236, 226)');
  expect(semanticTextColors.villageCell).toBe('rgb(244, 236, 226)');

  const warmCanvas = await page.evaluate(() => {
    const htmlStyle = getComputedStyle(document.documentElement);
    const bodyStyle = getComputedStyle(document.body);
    const enemyPageStyle = getComputedStyle(document.querySelector('#enemyPage'));
    const playerCardStyle = getComputedStyle(document.querySelector('#enemyList .enemy-player-card'));
    return {
      htmlBackground: htmlStyle.backgroundColor,
      bodyBackground: bodyStyle.backgroundColor,
      enemyPageImage: enemyPageStyle.backgroundImage,
      playerCardShadow: playerCardStyle.boxShadow
    };
  });
  expect(warmCanvas.htmlBackground).toBe('rgb(16, 13, 11)');
  expect(warmCanvas.bodyBackground).toBe('rgb(16, 13, 11)');
  expect(warmCanvas.enemyPageImage).toContain('linear-gradient(145deg');
  expect(warmCanvas.enemyPageImage).toContain('rgb(74, 53, 40)');
  expect(warmCanvas.enemyPageImage).toContain('rgb(26, 20, 16)');
  expect(warmCanvas.enemyPageImage).not.toContain('rgb(6, 13, 23)');
  expect(warmCanvas.enemyPageImage).not.toContain('rgb(13, 29, 44)');
  expect(warmCanvas.playerCardShadow).toContain('inset');
  expect(warmCanvas.playerCardShadow).not.toContain('0px 5px 16px');

  const topLevelCardStyles = await page.locator('#enemyPage > .card').evaluateAll(cards => cards.map(card => {
    const style = getComputedStyle(card);
    return {
      backgroundImage: style.backgroundImage,
      borderColor: style.borderTopColor,
      boxShadow: style.boxShadow
    };
  }));
  expect(topLevelCardStyles).toHaveLength(3);
  for (const style of topLevelCardStyles) {
    expect(style.backgroundImage).toContain('linear-gradient(145deg');
    expect(style.backgroundImage).not.toContain('rgb(18, 40, 61)');
    expect(style.backgroundImage).not.toContain('rgb(9, 26, 42)');
    expect(style.borderColor).not.toBe('rgb(76, 164, 205)');
    expect(style.boxShadow).not.toContain('187, 231, 255');
  }

  const villageRows = playerCard.locator('.enemy-village-table tbody tr.enemy-village-row');
  const likelyOffBackground = await villageRows.nth(0).locator('td').first().evaluate(el => getComputedStyle(el).backgroundImage);
  const capitalBackground = await capitalRow.locator('td').first().evaluate(el => getComputedStyle(el).backgroundImage);
  const ordinaryVillageBackground = await villageRows.filter({ hasText: 'Edited By NT' }).locator('td').first()
    .evaluate(el => getComputedStyle(el).backgroundColor);
  expect(likelyOffBackground).toContain('linear-gradient(105deg');
  expect(capitalBackground).toContain('linear-gradient(105deg');
  expect(capitalBackground).not.toBe(likelyOffBackground);
  expect(ordinaryVillageBackground).toBe('rgb(36, 26, 20)');
  const tableTokenValues = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return {
      attackCountryDeep: style.getPropertyValue('--tt-theme-attack-country-panel-deep').trim(),
      enemyBase: style.getPropertyValue('--tt-theme-enemy-table-base').trim(),
      enemyOdd: style.getPropertyValue('--tt-theme-enemy-table-row-odd').trim(),
      attackOdd: style.getPropertyValue('--tt-theme-attack-row-odd-deep').trim(),
      attackEven: style.getPropertyValue('--tt-theme-attack-row-even-deep').trim()
    };
  });
  expect(tableTokenValues).toEqual({
    attackCountryDeep: '#241a14',
    enemyBase: '#241a14',
    enemyOdd: '#35251b',
    attackOdd: '#261b14',
    attackEven: '#1d1510'
  });
  const actionButtons = [
    playerCard.locator('button[data-view="0"]'),
    playerCard.locator('button[data-delete="0"]'),
    playerCard.locator('button[data-delete-player="0"]')
  ];
  await page.mouse.move(0, 0);
  for (const button of actionButtons) {
    const style = await button.evaluate(el => {
      const css = getComputedStyle(el);
      const selectors = {
        target: el.matches('html body:not(.light-mode) #enemyPage button.enemy-mini'),
        secondary: el.matches('body:not(.light-mode) button.secondary:not(.enemy-mini)'),
        toolPage: el.matches('body:not(.light-mode) .tool-page button:not(.enemy-mini)'),
        bodyClass: document.body.className,
        disabled: el.disabled,
        markup: el.outerHTML
      };
      return { image: css.backgroundImage, color: css.backgroundColor, border: css.borderTopColor, selectors };
    });
    const isWarmNormal = style.image.includes('74, 56, 45') && style.image.includes('43, 33, 27');
    const isWarmHover = style.image.includes('90, 67, 51') && style.image.includes('56, 41, 31');
    expect(isWarmNormal || isWarmHover, JSON.stringify(style)).toBeTruthy();
    expect(style.border).toContain('229, 178, 137');
    expect(style.image).not.toContain('56, 62, 67');

    await button.hover();
    const hoverStyle = await button.evaluate(el => {
      const css = getComputedStyle(el);
      return { image: css.backgroundImage, border: css.borderTopColor };
    });
    expect(hoverStyle.image).toContain('90, 67, 51');
    expect(hoverStyle.image).toContain('56, 41, 31');
    expect(hoverStyle.border).toContain('229, 178, 137');
    await page.mouse.move(0, 0);
  }
});

test('V777 renders the Punch player overview and keeps name/alert controls compact while preserving history jumps', async ({ page, context }) => {
  await page.addInitScript(() => {
    const now=Date.now();
    const history=(oldPop,priorPop,latestPop)=>[
      {ts:now-8*86400000,pop:oldPop},
      {ts:now-25*3600000,pop:priorPop},
      {ts:now-3600000,pop:latestPop}
    ];
    const rows=[
      {player:'Alpha',village:'Alpha Outpost',coords:'10|10',alliance:'War',profile:{alliance:'War',tribe:'日耳曼人'},history:history(500,520,575)},
      {player:'Alpha',village:'Alpha Farm',coords:'11|10',alliance:'War',profile:{alliance:'War',tribe:'日耳曼人'},history:history(200,205,215)},
      {player:'Bravo',village:'Bravo Hold',coords:'20|20',alliance:'NT',profile:{alliance:'NT',tribe:'高盧人'},history:history(400,415,445)},
      {player:'Charlie',village:'Charlie Watch',coords:'30|30',alliance:'War',profile:{alliance:'War',tribe:'羅馬人'},history:history(100,180,220)},
      {player:'Delta',village:'Delta Field',coords:'40|40',alliance:'NT',profile:{alliance:'NT',tribe:'日耳曼人'},history:history(300,340,350)}
    ];
    localStorage.setItem('travianEnemyPopulationV99',JSON.stringify(rows));
  });
  await context.route('**/*', async route => {
    const url=new URL(route.request().url());
    if(url.origin==='http://127.0.0.1:4173')return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.setViewportSize({width:1280,height:900});
  await page.goto('',{waitUntil:'domcontentloaded'});
  await page.locator('.tool-tab[data-page="enemyPage"]').click();

  const overview=page.locator('#enemyOverview');
  await expect(overview.locator('.enemy-dashboard-metric')).toHaveCount(4);
  await expect(overview).toContainText('監控玩家');
  await expect(overview.locator('.enemy-dashboard-metric').nth(0)).toContainText('4');
  await expect(overview.locator('.enemy-dashboard-metric').nth(1)).toContainText('5');
  await expect(overview.locator('.enemy-dashboard-metric').nth(2)).toContainText('1,805');
  await expect(overview.locator('.enemy-dashboard-metric').nth(3)).toContainText('4 座 ↗');
  await expect(overview.locator('.enemy-player-summary-table tbody tr').filter({hasText:'Alpha'})).toContainText('790');
  await expect(overview.locator('.enemy-player-summary-table tbody tr')).toHaveCount(4);
  const visualStyle = await overview.evaluate(root => {
    const section = root.querySelector('.enemy-overview-section');
    const heading = section.querySelector('.enemy-overview-heading');
    const name = root.querySelector('.enemy-player-summary-table tbody td:first-child .enemy-player-jump');
    const alert = root.querySelector('.enemy-player-summary-table tbody .enemy-alert-count-jump');
    const sectionStyle = getComputedStyle(section);
    const headingStyle = getComputedStyle(heading);
    const nameStyle = getComputedStyle(name);
    const alertStyle = getComputedStyle(alert);
    const nameRect = name.getBoundingClientRect();
    const alertRect = alert.getBoundingClientRect();
    return {
      sectionBackground: sectionStyle.backgroundImage + ' ' + sectionStyle.backgroundColor,
      headingBackground: headingStyle.backgroundImage + ' ' + headingStyle.backgroundColor,
      nameBackground: nameStyle.backgroundImage + ' ' + nameStyle.backgroundColor,
      nameBorder: nameStyle.borderTopWidth + ' ' + nameStyle.borderRightWidth + ' ' + nameStyle.borderBottomWidth + ' ' + nameStyle.borderLeftWidth,
      nameWidth: nameRect.width,
      alertBackground: alertStyle.backgroundImage + ' ' + alertStyle.backgroundColor,
      alertBorderRadius: alertStyle.borderRadius,
      alertWidth: alertRect.width,
      alertHeight: alertRect.height
    };
  });
  expect(visualStyle.sectionBackground).not.toContain('28, 48, 40');
  expect(visualStyle.headingBackground).toContain('linear-gradient');
  expect(visualStyle.headingBackground).not.toContain('28, 48, 40');
  expect(visualStyle.nameBackground).toContain('rgba(0, 0, 0, 0)');
  expect(visualStyle.nameBorder.split(' ').every(value => value === '0px')).toBe(true);
  expect(visualStyle.nameWidth).toBeLessThan(140);
  expect(visualStyle.alertBorderRadius).toContain('999');
  expect(visualStyle.alertWidth).toBeLessThan(80);
  expect(visualStyle.alertHeight).toBeLessThan(30);
  await expect(overview.locator('.enemy-alert-table tbody tr.enemy-alert-row')).toHaveCount(4);
  await expect(overview.locator('.enemy-alert-row.red')).toHaveCount(2);
  await expect(overview.locator('.enemy-alert-row.yellow')).toHaveCount(2);
  await expect(overview.locator('.enemy-alert-table')).toContainText('24h +55');
  await expect(overview.locator('.enemy-alert-table')).toContainText('7日 +120');
  await expect(overview.locator('.enemy-alert-rules')).toContainText('24 小時增加 ≥50');
  await expect(page.locator('#enemyParsedPreview')).toBeHidden();

  await page.locator('#enemySearch').fill('Delta');
  await expect(page.locator('#enemyList .enemy-player-card')).toHaveCount(1);
  await expect(page.locator('#enemyList .enemy-player-card')).toContainText('Delta');
  const jump=overview.locator('.enemy-alert-row').filter({hasText:'Alpha'}).locator('[data-enemy-jump]').first();
  const targetIndex=await jump.getAttribute('data-enemy-jump');
  await jump.click();

  await expect(page.locator('#enemySearch')).toHaveValue('');
  const targetRow=page.locator('#enemyList [data-enemy-village-record="'+targetIndex+'"]');
  await expect(targetRow).toHaveClass(/enemy-jump-highlight/);
  await expect(targetRow.locator('xpath=ancestor::details[1]')).toHaveAttribute('open','');
  const history=page.locator('#enemyHist_'+targetIndex);
  await expect(history).toBeVisible();
  await expect(history).toContainText('玩家：Alpha');
  await expect(history).toContainText('Alpha Outpost');
  await expect(history).toContainText('575');
});
test('parses 15-village numeric-name profiles and preserves the main-village annotation', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.clear());
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="enemyPage"]').click();

  const profile = [
    'Privacy settings','連結列表','Samart','詳細資料：',
    '種族： 日耳曼人','公會： War','村莊： 15','遊戲天數： 78',
    '人口： 112 9,057 人口','攻擊者： 57 30,501 點數',
    '防禦者： 165 9,662 點數','英雄等級： 89 201,230 經驗',
    '村莊名字： 綠州 坐標',
    '00','(老工匠的神奇鎚子 IV) (主村)','1131 (16|−2)',
    '05','1042 (20|−11)',
    'Samart','788 (32|28)',
    '07','686 (35|−11)',
    '10','675 (26|−19)',
    '04','660 (23|−6)',
    '06','649 (15|1)',
    '03','649 (139|86)',
    '11','569 (30|−15)',
    '02','552 (151|91)',
    '01','532 (17|1)',
    '08','455 (159|115)',
    '09','319 (148|133)',
    '12','192 (23|−12)',
    '13','158 (146|113)',
    '村莊群組','(4/20)'
  ].join('\n');

  await pasteEnemyProfile(page, profile);

  const playerCard = page.locator('#enemyList .enemy-player-card').first();
  await expect(page.locator('#enemyList .enemy-player-card')).toHaveCount(1);
  await expect(playerCard).toContainText('Samart');
  await expect(playerCard.locator('.enemy-village-row')).toHaveCount(15);
  await expect(playerCard.locator('.enemy-player-metrics')).toContainText('15');
  await expect(playerCard).toContainText('9,057');

  const capitalRow = playerCard.locator('.enemy-village-row.is-capital');
  await expect(capitalRow).toHaveCount(1);
  await expect(capitalRow).toContainText('00');
  await expect(capitalRow).toContainText('1,131');
  await expect(capitalRow.locator('.enemy-village-tag-capital')).toHaveText('主村');

  const villageNames = await playerCard.locator('.enemy-village-row td:first-child b').allTextContents();
  expect(villageNames).toEqual([
    '00','05','Samart','07','10','04','06','03','11','02','01','08','09','12','13'
  ]);
  await expect(page.locator('#enemyStatus')).toContainText('解析 15 座');
  await expect(page.locator('#enemyStatus')).not.toContainText('差額');
});

test('homepage edition badge always matches the current build version metadata', async ({ page }) => {
  await page.goto('', { waitUntil: 'domcontentloaded' });
  const buildVersion = await page.locator('meta[name="tt-build-version"]').getAttribute('content');
  await expect(page.locator('#brandVersion')).toHaveText('V' + buildVersion);
  expect(buildVersion).toMatch(/^\d+$/);
});

test('homepage shortcut cards and navigation tabs use the premium Punch metallic finish', async ({ page }) => {
  await page.goto('', { waitUntil: 'domcontentloaded' });

  const shortcutCards = page.locator('.v494-feature-grid > .v494-feature-card');
  const tabs = page.locator('.tool-tabs .tool-tab');
  await expect(shortcutCards).toHaveCount(3);
  await expect(tabs).toHaveCount(8);

  // Start from a deterministic state: explicitly activate the second tab before
  // checking that selected and unselected controls have distinct bronze treatments.
  await tabs.nth(1).click();
  await expect(tabs.nth(1)).toHaveClass(/active/);

  const desktop = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.v494-feature-grid > .v494-feature-card'));
    const tabs = Array.from(document.querySelectorAll('.tool-tabs .tool-tab'));
    const style = (element) => {
      const css = getComputedStyle(element);
      return {
        background: css.backgroundImage,
        border: css.borderColor,
        borderRadius: css.borderRadius,
        boxShadow: css.boxShadow,
        height: element.getBoundingClientRect().height
      };
    };
    const icon = cards[0]?.querySelector('.v494-feature-icon');
    const iconStyle = icon ? getComputedStyle(icon) : null;
    return {
      cards: cards.map(style),
      icon: iconStyle ? {
        width: icon.getBoundingClientRect().width,
        height: icon.getBoundingClientRect().height,
        radius: iconStyle.borderRadius,
        border: iconStyle.borderColor,
        shadow: iconStyle.boxShadow
      } : null,
      tabs: tabs.map(style),
      activeBackground: style(tabs.find(tab => tab.classList.contains('active')) || tabs[0]).background,
      desktopColumns: getComputedStyle(document.querySelector('.tool-tabs')).gridTemplateColumns
    };
  });

  for (const card of desktop.cards) {
    expect(card.background).toContain('linear-gradient');
    expect(card.borderRadius).toBe('19px');
    expect(card.boxShadow).not.toBe('none');
    expect(card.height).toBeGreaterThanOrEqual(90);
  }
  expect(desktop.icon.width).toBe(42);
  expect(desktop.icon.height).toBe(42);
  expect(desktop.icon.radius).toBe('13px');
  expect(desktop.icon.border).not.toBe('rgba(0, 0, 0, 0)');
  expect(desktop.icon.shadow).not.toBe('none');
  expect(desktop.tabs[0].background).toContain('linear-gradient');
  expect(desktop.tabs[0].borderRadius).toBe('13px');
  expect(desktop.tabs[0].height).toBeGreaterThanOrEqual(50);
  expect(desktop.tabs[0].boxShadow).not.toBe('none');
  expect(desktop.tabs[0].background).not.toBe(desktop.activeBackground);
  expect(desktop.desktopColumns.split(' ').length).toBe(4);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.v494-feature-grid > .v494-feature-card'));
    const tabs = Array.from(document.querySelectorAll('.tool-tabs .tool-tab'));
    const cardGrid = getComputedStyle(document.querySelector('.v494-feature-grid'));
    const tabGrid = getComputedStyle(document.querySelector('.tool-tabs'));
    const wrap = document.querySelector('.wrap').getBoundingClientRect();
    const lastCard = cards[cards.length - 1].getBoundingClientRect();
    return {
      cardColumns:cardGrid.gridTemplateColumns.split(' ').length,
      tabColumns:tabGrid.gridTemplateColumns.split(' ').length,
      cardsFit:cards.every(card => {
        const rect=card.getBoundingClientRect();
        return rect.width>150 && rect.left>=wrap.left-1 && rect.right<=wrap.right+1;
      }),
      ownerFullRow:lastCard.width>wrap.width*.85,
      tabsFit:tabs.every(tab => {
        const rect=tab.getBoundingClientRect();
        return rect.width>140 && rect.left>=wrap.left-1 && rect.right<=wrap.right+1;
      }),
      tabHeights:tabs.map(tab => tab.getBoundingClientRect().height)
    };
  });
  expect(mobile.cardColumns).toBe(2);
  expect(mobile.tabColumns).toBe(2);
  expect(mobile.cardsFit).toBe(true);
  expect(mobile.ownerFullRow).toBe(true);
  expect(mobile.tabsFit).toBe(true);
  expect(mobile.tabHeights.every(height => height>=46)).toBe(true);
});


test('uses the personal-profile name and repairs an exact old misidentified player without losing village history', async ({ page, context }) => {
  const oldPlayer = 'ท ลมฟ้าอากาศ';
  const ts = Date.now() - 24 * 60 * 60 * 1000;
  const oldRows = [
    { key: oldPlayer.toLowerCase() + '||lumentum', player: oldPlayer, village: 'Lumentum', coords: '-58|82', history: [{ ts, pop: 1000 }] },
    { key: oldPlayer.toLowerCase() + '||sivers', player: oldPlayer, village: 'Sivers', coords: '-59|83', history: [{ ts, pop: 950 }] }
  ];
  await page.addInitScript((rows) => {
    localStorage.setItem('travianEnemyPopulationV99', JSON.stringify(rows));
  }, oldRows);
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="enemyPage"]').click();
  const profile = [
    'Privacy settings','ท ลมฟ้าอากาศ','TROOP','TK Heaven','Giiselle','Artos',
    '概要','個人資料','HowardSN','詳細資料：',
    '種族： 日耳曼人','公會： NT','村莊： 22','遊戲天數： 78',
    '人口 55 12607 人口','攻擊者 3 427748 點數',
    '防禦者 307 920 點數','英雄等級 161 655676 經驗',
    '村莊名字： 綠州 坐標',
    'Lumentum','(老廚子的食譜 VII)','1136 (−58|82)',
    'Sivers','1099 (−59|83)'
  ].join('\n');
  await pasteEnemyProfile(page, profile);

  const cards = page.locator('#enemyList .enemy-player-card');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('HowardSN');
  await expect(cards.first()).not.toContainText(oldPlayer);
  await expect(cards.first().locator('.enemy-village-row')).toHaveCount(2);
  await expect(cards.first().locator('.enemy-village-details')).not.toHaveAttribute('open', '');
  await cards.first().locator('.enemy-village-details summary').click();
  await expect(cards.first().locator('.enemy-village-table-wrap')).toBeVisible();
  await expect(page.locator('#enemyStatus')).toContainText('已修正舊玩家名稱');

  await cards.first().locator('[data-view="0"]').click();
  await expect(page.locator('#enemyHist_0')).toContainText('1,000');
  await cards.first().locator('[data-view="1"]').click();
  await expect(page.locator('#enemyHist_1')).toContainText('950');
});

test('Player Dossier takes HowardSN from 個人資料 instead of the Thai navigation link before 概要', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.removeItem('travian_player_profile_v1'));
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="playerProfilePage"]').click();
  await expect(page.locator('#playerProfilePage')).toBeVisible();

  const profile = [
    'Privacy settings','10','2,015','595','320,000','10,430','7,046','5,173',
    '560,000','231,409','3,064','切換為代管的頭像','英雄',
    '伺服器標準時間： 2:27:13 (UTC)','聯盟旗幟','Untouchable',
    '2 日前, 12:42 NotAgainPls 已離開公會。',
    '連結列表','大地圖','文化點數','TROOP','TK Heaven','肥區','肥區2',
    '肥區3','NT WW','WAR WW','BETONS 1','BETONS 2','BETONS 3',
    'Samart','อายเฮียหนู','Giiselle','hello_welcOme','Achilles',
    'TeddyKnight','Paulaner','Magnum Opus','Krit','otk','Smackdown',
    'Boreas','lupin','Riskman21','Taduzas','Minny','ฟหกด่าสว',
    'LXG','beerlover','Leeladet','Artos','ที ลมฟ้าอากาศ',
    '概要','個人資料','HowardSN','詳細資料：',
    '種族： 日耳曼人','公會： NT','村莊： 22','性别： 無特定',
    '遊戲天數： 78','排名與等級','人口 55 12607 人口',
    '攻擊者 3 427748 點數','防禦者 307 920 點數',
    '英雄等級 161 655676 經驗','個人資料','身體','Howard & Showting',
    'One strikes from the shadows. The other stands when everyone else retreats.',
    'medalmedal','村莊名字： 綠州 坐標',
    'Lumentum','(老廚子的食譜 VII)','1136','(−58|82)',
    'Sivers','1099','(−59|83)',
    'Nvidia','(主村)','997','(−59|82)'
  ].join('\n');

  await page.locator('#ppRawPaste').fill(profile);
  await page.locator('#ppParseBtn').click();

  await expect(page.locator('#ppHeroName')).toHaveText('⚔️ HowardSN');
  await expect(page.locator('#ppStatus')).toContainText('已解析玩家：HowardSN');
  await expect(page.locator('#ppStatus')).not.toContainText('ที ลมฟ้าอากาศ');
  await expect(page.locator('#ppHeroMeta')).toContainText('日耳曼人');
  await expect(page.locator('#ppHeroMeta')).toContainText('NT');
  await expect(page.locator('#playerProfilePage .pp-alliance-banner')).toHaveCount(0);
  await expect(page.locator('#ppHeroMeta')).toContainText('22 座村莊');
  await expect(page.locator('#ppVillageRows')).toContainText('Lumentum');
  await expect(page.locator('#ppVillageRows')).toContainText('Nvidia');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('travian_player_profile_v1') || '{}'));
  expect(saved.name).toBe('HowardSN');
  expect(saved.villages).toHaveLength(3);
});

test('V724 Attack Planner inputs align consistently and use the warm Punch surface', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();

  const topFields = ['#atkServerSpeed', '#atkArena', '#atkSlowSpeed', '#atkSourceCoord'];
  const topMetrics = await page.evaluate((selectors) => selectors.map((selector) => {
    const input = document.querySelector(selector);
    const label = input?.closest('.attack-field')?.querySelector(':scope > .attack-label-row');
    const rect = input?.getBoundingClientRect();
    return {
      height: rect?.height ?? 0,
      top: rect?.top ?? -1,
      width: rect?.width ?? 0,
      labelHeight: label?.getBoundingClientRect().height ?? 0,
      backgroundImage: input ? getComputedStyle(input).backgroundImage : '',
      borderColor: input ? getComputedStyle(input).borderTopColor : '',
      textColor: input ? getComputedStyle(input).color : ''
    };
  }), topFields);

  expect(topMetrics.map((item) => item.height)).toEqual([42, 42, 42, 42]);
  expect(topMetrics.every((item) => item.width > 150)).toBe(true);
  expect(Math.max(...topMetrics.map((item) => item.top)) - Math.min(...topMetrics.map((item) => item.top))).toBeLessThan(2);
  expect(topMetrics.map((item) => item.labelHeight)).toEqual([34, 34, 34, 34]);
  expect(topMetrics.every((item) => item.backgroundImage.includes('linear-gradient'))).toBe(true);
  console.log('V724 Attack Planner top-field render metrics:', JSON.stringify(topMetrics));
  expect(topMetrics.every((item) => item.borderColor.includes('229, 178, 137'))).toBe(true);

  const pairedInputs = await page.locator('.attack-time-input-row > input, .attack-date-input-row > input, .attack-country-controls input').evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().height));
  expect(pairedInputs.length).toBeGreaterThanOrEqual(7);
  expect(pairedInputs.every((height) => Math.abs(height - 42) < 1)).toBe(true);

  const countryWidths = await page.locator('.attack-country-controls > label').evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().width));
  expect(countryWidths).toHaveLength(2);
  expect(Math.abs(countryWidths[0] - countryWidths[1])).toBeLessThan(2);
});

test('V725 Taiwan send mode uses a dispatch date, preserves the first-wave arrival anchor, and removes blue attack surfaces', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.removeItem('travian_attack_tasks_v1'));
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();

  const sendDate = page.locator('#atkSendTaiwanDate');
  await expect(sendDate).toBeDisabled();
  await expect(sendDate).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await page.locator('#useAtkSendTaiwan').check();
  await expect(sendDate).toBeEnabled();

  await page.locator('#atkSourceCoord').fill('0/0');
  await page.locator('#atkServerSpeed').selectOption('2');
  await page.locator('#atkSlowSpeed').fill('3');
  await sendDate.fill('2026-12-26');
  await page.locator('#atkSendTaiwan').fill('23:30:00');

  const paste = page.locator('#atkTargetPaste');
  await paste.fill('Target Alpha (-10|20)');
  await paste.evaluate((el) => el.dispatchEvent(new Event('paste', { bubbles: true })));
  await expect(paste).toHaveValue('');
  await expect(page.locator('#atkResult table.attack-table tbody tr')).toHaveCount(1);

  const firstBatch = await page.evaluate(() => JSON.parse(localStorage.getItem('travian_attack_tasks_v1') || '{}').rows || []);
  expect(firstBatch).toHaveLength(1);
  const expectedSendEpoch = Date.UTC(2026, 11, 26, 23, 30, 0) / 1000 - 8 * 3600;
  expect(firstBatch[0].sendEpoch).toBe(expectedSendEpoch);
  expect(firstBatch[0].arrivalEpoch).toBeGreaterThan(firstBatch[0].sendEpoch);

  await paste.fill('Target Beta (20|5)');
  await paste.evaluate((el) => el.dispatchEvent(new Event('paste', { bubbles: true })));
  await expect(page.locator('#atkResult table.attack-table tbody tr')).toHaveCount(2);
  const allRows = await page.evaluate(() => JSON.parse(localStorage.getItem('travian_attack_tasks_v1') || '{}').rows || []);
  expect(allRows).toHaveLength(2);
  const alpha = allRows.find((row) => row.coord.x === -10 && row.coord.y === 20);
  const beta = allRows.find((row) => row.coord.x === 20 && row.coord.y === 5);
  expect(alpha).toBeTruthy();
  expect(beta).toBeTruthy();
  expect(beta.arrivalEpoch).toBe(alpha.arrivalEpoch);
  expect(beta.sendEpoch).toBe(beta.arrivalEpoch - beta.travel);

  const firstFakeButton = page.locator('#atkResult .attack-type-btn.true').first();
  await firstFakeButton.click();
  await expect(page.locator('#atkResult .attack-type-btn.false').first()).toBeVisible();

  const timeTheme = await page.evaluate(() => {
    const note = document.querySelector('.attack-time-card-send .attack-time-card-note');
    const label = document.querySelector('.attack-time-card-send .attack-label-row');
    const wavePanel = document.querySelector('#atkResult .attack-wave-command-panel');
    const fakeButton = document.querySelector('#atkResult .attack-type-btn.false');
    return {
      note: getComputedStyle(note).backgroundImage,
      label: getComputedStyle(label).backgroundImage,
      wavePanel: getComputedStyle(wavePanel).backgroundImage,
      fakeButton: getComputedStyle(fakeButton).backgroundImage
    };
  });
  for (const background of Object.values(timeTheme)) {
    expect(background).toContain('linear-gradient');
    expect(background).not.toContain('23, 71, 102');
    expect(background).not.toContain('18, 71, 102');
    expect(background).not.toContain('42, 132, 165');
  }
  expect(timeTheme.note).toContain('112, 73, 45');

  await page.locator('#useAtkCountry').check();
  await page.locator('#atkCountryArrival').fill('23:00:00');
  const firstCountry = page.locator('.attack-country-group').first();
  await firstCountry.locator('input').check();
  await expect(page.locator('.attack-country-result-item').first()).toBeVisible();
  const countryTheme = await page.evaluate(() => {
    const selected = document.querySelector('.attack-country-group:has(input:checked)');
    const result = document.querySelector('.attack-country-result-item');
    return {
      selected: getComputedStyle(selected).backgroundImage,
      result: getComputedStyle(result).backgroundImage
    };
  });
  expect(countryTheme.selected).toContain('linear-gradient');
  expect(countryTheme.result).toContain('linear-gradient');
  expect(countryTheme.selected).not.toContain('23, 71, 102');
  expect(countryTheme.result).not.toContain('23, 71, 102');
});

test('V806 attack-wave loadout uses compact paired Punch controls', async ({ page }) => {
  await page.setViewportSize({width:1280,height:900});
  await page.addInitScript(()=>localStorage.clear());
  await page.goto('',{waitUntil:'domcontentloaded'});
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  await page.locator('#atkSourceCoord').fill('0/0');
  const paste=page.locator('#atkTargetPaste');
  await paste.fill('V806 compact target (10|10)');
  await paste.evaluate(el=>el.dispatchEvent(new Event('paste',{bubbles:true})));
  await expect(page.locator('#atkResult .attack-wave-command-panel')).toBeVisible();
  const panel=page.locator('#atkResult .attack-wave-command-panel');
  await expect(panel.locator('.attack-wave-availability-field')).toHaveCount(2);
  await expect(panel.locator('.attack-wave-fake-count-row')).toBeVisible();
  await expect(panel.locator('.attack-wave-main-cat-row')).toBeVisible();
  const desktop=await panel.evaluate(el=>{
    const rows=[el.querySelector('.attack-wave-fake-count-row'),el.querySelector('.attack-wave-main-cat-row')];
    return {
      display:getComputedStyle(el).display,
      columns:getComputedStyle(el).gridTemplateColumns.trim().split(/\\s+/).length,
      cardWidths:rows.map(node=>node.getBoundingClientRect().width),
      cardTops:rows.map(node=>node.getBoundingClientRect().top),
      inventoryHeights:[...el.querySelectorAll('.attack-wave-availability-field')].map(node=>node.getBoundingClientRect().height),
      waveInputHeights:['attackWaveWavesPerTarget','attackWaveMainCatPerTarget'].map(id=>document.getElementById(id).getBoundingClientRect().height)
    };
  });
  expect(desktop.display).toBe('grid');
  expect(desktop.columns).toBe(2);
  expect(desktop.inventoryHeights.every(height=>height<=48)).toBe(true);
  expect(desktop.waveInputHeights).toEqual([34,34]);
  expect(Math.abs(desktop.cardWidths[0]-desktop.cardWidths[1])).toBeLessThan(3);
  expect(Math.abs(desktop.cardTops[0]-desktop.cardTops[1])).toBeLessThan(2);
  await page.setViewportSize({width:390,height:844});
  const mobile=await panel.evaluate(el=>({
    columns:getComputedStyle(el).gridTemplateColumns.trim().split(/\\s+/).length,
    fakeTop:el.querySelector('.attack-wave-fake-count-row').getBoundingClientRect().top,
    mainTop:el.querySelector('.attack-wave-main-cat-row').getBoundingClientRect().top
  }));
  expect(mobile.columns).toBe(1);
  expect(mobile.mainTop).toBeGreaterThan(mobile.fakeTop);
});

test('V782 attack row and dispatch controls keep a consistent warm Punch surface for true and fake waves', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.clear());
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  await page.locator('#atkSourceCoord').fill('0/0');
  const paste = page.locator('#atkTargetPaste');
  await paste.fill('V781 True target (10|10)' + String.fromCharCode(10) + 'V781 Fake target (20|20)');
  await paste.evaluate((el) => el.dispatchEvent(new Event('paste', { bubbles: true })));
  const row = page.locator('#atkResult table.attack-table tbody tr').filter({ hasText: 'V781 True target' });
  const fakeRow = page.locator('#atkResult table.attack-table tbody tr').filter({ hasText: 'V781 Fake target' });
  await expect(row).toHaveCount(1);
  await expect(fakeRow).toHaveCount(1);
  await fakeRow.locator('.attack-type-btn.true').click();
  await expect(row.locator('.attack-type-btn.true')).toBeVisible();
  await expect(fakeRow.locator('.attack-type-btn.false')).toBeVisible();

  const desktopLoadout = await page.evaluate(() => {
    const panel = document.querySelector('#atkResult .attack-wave-command-panel');
    const availability = [...panel.querySelectorAll('.attack-wave-availability-field')];
    const fakeRow = panel.querySelector('.attack-wave-fake-count-row');
    const mainRow = panel.querySelector('.attack-wave-main-cat-row');
    const inputIds = ['attackWaveClubAvailable','attackWaveCatapultAvailable','attackWaveWavesPerTarget','attackWaveMainCatPerTarget'];
    return {
      display:getComputedStyle(panel).display,
      columns:getComputedStyle(panel).gridTemplateColumns,
      panelPadding:getComputedStyle(panel).padding,
      availabilityHeights:availability.map(el=>el.getBoundingClientRect().height),
      availabilityInputHeights:availability.map(el=>el.querySelector('input').getBoundingClientRect().height),
      miniCardWidths:[fakeRow,mainRow].map(el=>el.getBoundingClientRect().width),
      miniCardTops:[fakeRow,mainRow].map(el=>el.getBoundingClientRect().top),
      compactInputHeights:inputIds.slice(2).map(id=>document.getElementById(id).getBoundingClientRect().height)
    };
  });
  expect(desktopLoadout.display).toBe('grid');
  expect(desktopLoadout.columns.trim().split(/\\s+/)).toHaveLength(2);
  expect(desktopLoadout.availabilityHeights.every(height=>height<=48)).toBe(true);
  expect(desktopLoadout.availabilityInputHeights).toEqual([32,32]);
  expect(Math.abs(desktopLoadout.miniCardWidths[0]-desktopLoadout.miniCardWidths[1])).toBeLessThan(3);
  expect(Math.abs(desktopLoadout.miniCardTops[0]-desktopLoadout.miniCardTops[1])).toBeLessThan(2);
  expect(desktopLoadout.compactInputHeights).toEqual([34,34]);

  await page.setViewportSize({ width:390,height:844 });
  const mobileLoadout = await page.evaluate(() => {
    const panel = document.querySelector('#atkResult .attack-wave-command-panel');
    const rows = [panel.querySelector('.attack-wave-fake-count-row'),panel.querySelector('.attack-wave-main-cat-row')];
    return {
      columns:getComputedStyle(panel).gridTemplateColumns.trim().split(/\\s+/).length,
      rowWidths:rows.map(el=>el.getBoundingClientRect().width),
      rowTops:rows.map(el=>el.getBoundingClientRect().top)
    };
  });
  expect(mobileLoadout.columns).toBe(1);
  expect(mobileLoadout.rowWidths[0]).toBeGreaterThan(mobileLoadout.rowWidths[1]-3);
  expect(mobileLoadout.rowTops[1]).toBeGreaterThan(mobileLoadout.rowTops[0]);
  await page.setViewportSize({ width:1280,height:900 });

  await page.evaluate(() => {
    document.querySelector('#attackWaveClubAvailable').value = '10000';
    document.querySelector('#attackWaveCatapultAvailable').value = '1000';
    document.querySelector('#attackWaveWavesPerTarget').value = '4';
  });
  await page.locator('#attackWaveCalculate').click();
  await expect(page.locator('#atkWaveAllocationStatus')).toHaveText('已載入上次兵力分配');

  const action = row.locator('.attack-wave-action-cell');
  const fakeAction = fakeRow.locator('.attack-wave-action-cell');
  const send = action.locator('.attack-send-row-btn');
  const remove = action.locator('.attack-delete-row-btn');
  await expect(action.locator('.attack-row-wave-plan.real')).toBeVisible();
  await expect(fakeAction.locator('.attack-row-wave-plan.fake')).toBeVisible();
  await expect(send).toBeVisible();
  await expect(send).toBeEnabled();
  await expect(remove).toContainText('刪除此任務');
  await expect(action.locator('.attack-row-send-hint')).toContainText('只預填本波棍棒兵');
  const trueRowSurface = await row.evaluate((el) => {
    const style = getComputedStyle(el);
    const badge = el.querySelector('.attack-type-btn.true');
    const cell = el.querySelector('.attack-target-cell');
    return {
      background: style.backgroundImage,
      borderWidth: style.borderTopWidth,
      borderColor: style.borderTopColor,
      outline: style.outlineStyle,
      shadow: style.boxShadow,
      cellBackground: getComputedStyle(cell).backgroundColor,
      badgeBackground: getComputedStyle(badge).backgroundImage
    };
  });
  const fakeRowSurface = await fakeRow.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      background: style.backgroundImage,
      borderWidth: style.borderTopWidth,
      borderColor: style.borderTopColor,
      outline: style.outlineStyle,
      shadow: style.boxShadow,
      cellBackground: getComputedStyle(el.querySelector('.attack-target-cell')).backgroundColor
    };
  });
  expect(trueRowSurface.background).toContain('rgb(59, 44, 34)');
  expect(trueRowSurface.background).toBe(fakeRowSurface.background);
  expect(trueRowSurface.borderWidth).toBe('1px');
  expect(trueRowSurface.borderColor).toContain('229, 178, 137');
  expect(trueRowSurface.borderColor).toBe(fakeRowSurface.borderColor);
  expect(trueRowSurface.outline).toBe('none');
  expect(trueRowSurface.shadow).not.toContain('35, 174, 255');
  expect(trueRowSurface.cellBackground).toBe('rgba(0, 0, 0, 0)');
  expect(fakeRowSurface.outline).toBe('none');
  expect(fakeRowSurface.cellBackground).toBe(trueRowSurface.cellBackground);
  // real-wave badge remains blue while the complete task row stays warm Punch.
  expect(trueRowSurface.badgeBackground).toContain('35, 174, 255');


  const desktop = await action.evaluate((el) => {
    const card = el.querySelector('.attack-row-action-card');
    const sendButton = el.querySelector('.attack-send-row-btn');
    const deleteButton = el.querySelector('.attack-delete-row-btn');
    const hint = el.querySelector('.attack-row-send-hint');
    const rect = card.getBoundingClientRect();
    const sendRect = sendButton.getBoundingClientRect();
    const deleteRect = deleteButton.getBoundingClientRect();
    const style = getComputedStyle(card);
    return {
      cellDisplay: getComputedStyle(el).display,
      cardDisplay: style.display,
      borderRadius: style.borderRadius,
      background: style.backgroundImage,
      backgroundColor: style.backgroundColor,
      borderLeftWidth: style.borderLeftWidth,
      borderLeftColor: style.borderLeftColor,
      sendHeight: getComputedStyle(sendButton).minHeight,
      sendBackground: getComputedStyle(sendButton).backgroundImage,
      sendWidth: sendRect.width,
      deleteRight: deleteRect.right,
      cardRight: rect.right,
      hintAlign: getComputedStyle(hint).textAlign
    };
  });
  const fakePalette = await fakeAction.locator('.attack-row-action-card').evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      background: style.backgroundImage,
      backgroundColor: style.backgroundColor,
      borderLeftWidth: style.borderLeftWidth,
      borderLeftColor: style.borderLeftColor
    };
  });
  expect(desktop.cellDisplay).toBe('table-cell');
  expect(desktop.cardDisplay).toBe('grid');
  expect(desktop.borderRadius).toBe('12px');
  expect(desktop.background).toContain('linear-gradient');
  expect(desktop.background).toContain('rgb(59, 42, 30)');
  expect(desktop.background).toContain('rgb(37, 27, 21)');
  expect(desktop.borderLeftWidth).toBe('1px');
  expect(desktop.borderLeftColor).toContain('211, 164, 126');
  expect(desktop.borderLeftColor).toContain('0.34');
  expect(desktop.background).toBe(fakePalette.background);
  expect(desktop.backgroundColor).toBe(fakePalette.backgroundColor);
  expect(desktop.borderLeftWidth).toBe(fakePalette.borderLeftWidth);
  expect(desktop.borderLeftColor).toBe(fakePalette.borderLeftColor);
  expect(desktop.sendHeight).toBe('40px');
  expect(desktop.sendBackground).toContain('linear-gradient');
  expect(desktop.sendWidth).toBeGreaterThan(80);
  expect(desktop.deleteRight).toBeLessThanOrEqual(desktop.cardRight - 5);
  expect(desktop.hintAlign).toBe('left');

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await action.evaluate((el) => {
    const sendButton = el.querySelector('.attack-send-row-btn');
    const cell = el.getBoundingClientRect();
    const card = el.querySelector('.attack-row-action-card').getBoundingClientRect();
    const sendRect = sendButton.getBoundingClientRect();
    return {
      cellRight: cell.right,
      viewportWidth: document.documentElement.clientWidth,
      cardRight: card.right,
      sendHeight: getComputedStyle(sendButton).minHeight,
      sendWidth: sendRect.width,
      cardWidth: card.width,
      rowBackground: getComputedStyle(el.closest('tr')).backgroundImage
    };
  });
  const mobileFakeRowBackground = await fakeRow.evaluate(el => getComputedStyle(el).backgroundImage);
  expect(mobile.rowBackground).toBe(mobileFakeRowBackground);
  expect(mobile.rowBackground).toContain('rgb(59, 44, 34)');
  expect(mobile.cellRight).toBeLessThanOrEqual(mobile.viewportWidth + 1);
  expect(mobile.cardRight).toBeLessThanOrEqual(mobile.cellRight + 1);
  expect(mobile.sendHeight).toBe('42px');
  expect(mobile.sendWidth).toBeGreaterThan(100);
  expect(mobile.sendWidth).toBeLessThanOrEqual(mobile.cardWidth);
});

test('Battle Memoir automatically parses and saves pasted reports, ignores duplicates and preserves invalid text', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.clear());
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="battleMemoirPage"]').click();
  await expect(page.locator('#memoirParseSave')).toHaveCount(0);
const report = [
    'NT Untouchable — EnemyVillage (12|34)',
    '26/12/26, 12:34:56',
    '攻擊者',
    'HowardSN 從村莊 InP Dominion',
    '日耳曼人 棍棒兵 矛兵 斧頭兵 偵察兵 遊俠 條頓騎士 破城槌 弩炮 司令官 開拓者 英雄',
    '100 20 30 0 0 50 0 0 0 0 1',
    '防禦者',
    'EnemyPlayer 從村莊 EnemyVillage',
    '日耳曼人 棍棒兵 矛兵 斧頭兵 偵察兵 遊俠 條頓騎士 破城槌 弩炮 司令官 開拓者 英雄',
    '50 20 20 0 0 10 0 0 0 0 0',
    '統計'
  ].join('\n');
  await pasteBattleMemoir(page, report);
  await expect(page.locator('#memoirRaw')).toHaveValue('');
  await expect(page.locator('#memoirStatus')).toContainText('戰役已保存');
  await expect(page.locator('#memoirList .memoir-campaign-card')).toHaveCount(1);
  await expect(page.locator('#memoirMetrics')).toContainText('獨立戰報');
  await pasteBattleMemoir(page, report);
  await expect(page.locator('#memoirStatus')).toContainText('已經保存過');
  await expect(page.locator('#memoirRaw')).toHaveValue(report);
  await expect(page.locator('#memoirList .memoir-campaign-card')).toHaveCount(1);
  await pasteBattleMemoir(page, '這不是完整戰報');
  await expect(page.locator('#memoirStatus')).toContainText('找不到「攻擊者」區塊');
  await expect(page.locator('#memoirRaw')).toHaveValue('這不是完整戰報');
  await page.locator('#memoirClear').click();
  await expect(page.locator('#memoirRaw')).toHaveValue('');
});

test('Battle Memoir campaign delete removes every report in the campaign after confirmation', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.clear());
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="battleMemoirPage"]').click();
  const report = [
    'NT Untouchable — EnemyVillage (12|34)',
    '26/12/26, 12:34:56',
    '攻擊者',
    'HowardSN 從村莊 InP Dominion',
    '日耳曼人 棍棒兵 矛兵 斧頭兵 偵察兵 遊俠 條頓騎士 破城槌 弩炮 司令官 開拓者 英雄',
    '100 20 30 0 0 50 0 0 0 0 1',
    '防禦者',
    'EnemyPlayer 從村莊 EnemyVillage',
    '日耳曼人 棍棒兵 矛兵 斧頭兵 偵察兵 遊俠 條頓騎士 破城槌 弩炮 司令官 開拓者 英雄',
    '50 20 20 0 0 10 0 0 0 0 0',
    '統計'
  ].join('\n');
  await pasteBattleMemoir(page, report);
  await expect(page.locator('#memoirList .memoir-campaign-card')).toHaveCount(1);
  await pasteBattleMemoir(page, report.replace('12:34:56', '12:36:56').replace('100 20', '120 20'));
  const card = page.locator('#memoirList .memoir-campaign-card');
  await expect(card).toHaveCount(1);
  await expect(card.locator('details.memoir-campaign-reports > summary')).toContainText('2 份');
  const actionRail = card.locator('.memoir-card-head-actions');
  const resultBadge = actionRail.locator('.memoir-result-pill');
  const deleteButton = card.locator('[data-delete-campaign]');
  await expect(actionRail).toBeVisible();
  await expect(resultBadge).toBeVisible();
  expect(await resultBadge.getAttribute('class')).toContain('memoir-result-');
  await expect(deleteButton).toContainText('刪除此戰役');
  const desktopToolbar = await actionRail.evaluate(el => {
    const style = getComputedStyle(el);
    const badge = el.querySelector('.memoir-result-pill').getBoundingClientRect();
    const remove = el.querySelector('[data-delete-campaign]').getBoundingClientRect();
    const rail = el.getBoundingClientRect();
    return {
      display:style.display, flexWrap:style.flexWrap,
      backgroundImage:style.backgroundImage, backgroundColor:style.backgroundColor,
      borderTopWidth:style.borderTopWidth, borderRadius:style.borderRadius,
      padding:style.padding, width:rail.width,
      badgeTop:badge.top, badgeRight:badge.right,
      removeTop:remove.top, removeLeft:remove.left,
      removeWidth:remove.width, removeHeight:remove.height
    };
  });
  expect(desktopToolbar.display).toBe('flex');
  expect(desktopToolbar.flexWrap).toBe('nowrap');
  expect(desktopToolbar.backgroundImage).toBe('none');
  expect(desktopToolbar.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  expect(desktopToolbar.borderTopWidth).toBe('0px');
  expect(desktopToolbar.borderRadius).toBe('0px');
  expect(desktopToolbar.padding).toBe('0px');
  expect(desktopToolbar.width).toBeLessThan(300);
  expect(desktopToolbar.removeWidth).toBeLessThan(140);
  expect(desktopToolbar.removeHeight).toBe(30);
  expect(Math.abs(desktopToolbar.badgeTop-desktopToolbar.removeTop)).toBeLessThan(2);
  expect(desktopToolbar.removeLeft).toBeGreaterThanOrEqual(desktopToolbar.badgeRight+6);

  await page.setViewportSize({width:390,height:844});
  const mobileToolbar = await actionRail.evaluate(el => {
    const rail = el.getBoundingClientRect();
    const cardRect = el.closest('.memoir-campaign-card').getBoundingClientRect();
    const badge = el.querySelector('.memoir-result-pill').getBoundingClientRect();
    const remove = el.querySelector('[data-delete-campaign]').getBoundingClientRect();
    return {
      railLeft:rail.left, railRight:rail.right, cardLeft:cardRect.left, cardRight:cardRect.right,
      badgeTop:badge.top, removeTop:remove.top,
      removeLeft:remove.left, badgeRight:badge.right
    };
  });
  expect(mobileToolbar.railLeft).toBeGreaterThanOrEqual(mobileToolbar.cardLeft-1);
  expect(mobileToolbar.railRight).toBeLessThanOrEqual(mobileToolbar.cardRight+1);
  expect(Math.abs(mobileToolbar.badgeTop-mobileToolbar.removeTop)).toBeLessThan(2);
  expect(mobileToolbar.removeLeft).toBeGreaterThanOrEqual(mobileToolbar.badgeRight+6);
  await expect(deleteButton).toContainText('刪除此戰役');
  await page.once('dialog', dialog => dialog.accept());
  await deleteButton.click();
  await expect(page.locator('#memoirList .memoir-campaign-card')).toHaveCount(0);
  await expect(page.locator('#memoirStatus')).toContainText('已刪除整場戰役（2 份戰報）');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('travian_battle_memoir_v1') || '[]'));
  expect(saved).toHaveLength(0);
});

test('Battle Memoir exposes its canonical parser for AHK smart-page recognition', async ({ page, context }) => {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  const report = [
    'NT Untouchable — EnemyVillage (12|34)',
    '26/12/26, 12:34:56',
    '攻擊者',
    'HowardSN 從村莊 InP Dominion',
    '日耳曼人 棍棒兵 矛兵 斧頭兵 偵察兵 遊俠 條頓騎士 破城槌 弩炮 司令官 開拓者 英雄',
    '100 20 30 0 0 50 0 0 0 0 1',
    '防禦者',
    'EnemyPlayer 從村莊 EnemyVillage',
    '日耳曼人 棍棒兵 矛兵 斧頭兵 偵察兵 遊俠 條頓騎士 破城槌 弩炮 司令官 開拓者 英雄',
    '50 20 20 0 0 10 0 0 0 0 0',
    '統計'
  ].join('\n');
  const result = await page.evaluate((raw) => {
    if (typeof window.__ttParseBattleMemoir !== 'function') return { missing: true };
    const parsed = window.__ttParseBattleMemoir(raw);
    let invalidRejected = false;
    try { window.__ttParseBattleMemoir('not a battle report'); }
    catch { invalidRejected = true; }
    return {
      missing: false,
      title: parsed.title,
      dateText: parsed.dateText,
      attacker: parsed.attacker,
      attackerVillage: parsed.attackerVillage,
      totalAttack: parsed.totalAttack,
      hasAttackerGroups: Array.isArray(parsed.attackerGroups) && parsed.attackerGroups.length > 0,
      hasDefenderGroups: Array.isArray(parsed.defenderGroups),
      invalidRejected
    };
  }, report);
  expect(result.missing).toBe(false);
  expect(result.attacker).toBe('HowardSN');
  expect(result.attackerVillage).toBe('InP Dominion');
  expect(result.dateText).toContain('26/12/26');
  expect(result.totalAttack).toBeGreaterThan(0);
  expect(result.hasAttackerGroups).toBe(true);
  expect(result.hasDefenderGroups).toBe(true);
  expect(result.invalidRejected).toBe(true);
});
