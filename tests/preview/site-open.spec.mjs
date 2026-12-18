import { test, expect } from '@playwright/test';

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
    { row: 'rgba(0, 0, 0, 0)', cell: 'rgba(76, 51, 36, 0.46)' },
    { row: 'rgba(0, 0, 0, 0)', cell: 'rgba(40, 29, 22, 0.72)' },
  ]);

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
  await expect(page.locator('#attackTimerPage')).toBeVisible();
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
