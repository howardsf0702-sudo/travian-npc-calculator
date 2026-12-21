import { test, expect } from '@playwright/test';

async function dispatchPaste(locator, value) {
  await locator.fill(value);
  await locator.evaluate(el => el.dispatchEvent(new Event('paste', { bubbles: true })));
}

test('desktop can calculate troop quantities from four manually entered resource stocks', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => localStorage.clear());
  await context.route('**/*', async route => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="npcPage"]').click();

  await expect(page.locator('#trainStockPanel')).toBeVisible();
  await expect(page.locator('#trainStockCalculate')).toBeVisible();
  await expect(page.locator('#trainStockWood')).toBeVisible();

  const pasteBox = page.locator('#trainVillagePaste');
  const resourcePaste = [
    '村莊',
    'InP Dominion 100,000 120,000 140,000 160,000 20/20',
    'Photon 200,000 220,000 240,000 260,000 20/20',
    '總和 300,000 340,000 380,000 420,000 40/40'
  ].join('\\n');
  await dispatchPaste(pasteBox, resourcePaste);
  await expect(page.locator('#trainVillageImportStatus')).toContainText('已讀取 2 個村莊');

  const trainingPaste = [
    '訓練',
    '村莊',
    'InP Dominion 00:30:00 00:30:00 00:30:00 00:30:00 00:30:00 -',
    'Photon 00:10:00 00:10:00 00:10:00 00:10:00 00:10:00 -'
  ].join('\\n');
  await dispatchPaste(pasteBox, trainingPaste);
  await expect(page.locator('#trainVillageImportStatus')).toContainText('成功配對 2 個村莊');
  await page.locator('#trainDataVillageSelect').selectOption('InP Dominion');

  await page.locator('#npcSelectAll').click();
  for (const id of ['greatBarracks', 'greatStable', 'barracks', 'stable', 'workshop']) {
    await page.locator('#trainLevel_' + id).selectOption('20');
  }

  for (const id of ['trainStockWood', 'trainStockClay', 'trainStockIron', 'trainStockCrop']) {
    await page.locator('#' + id).fill('100000');
  }
  await page.locator('#trainStockCalculate').click();

  await expect(page.locator('#trainStockCalculateStatus')).toContainText('共建議訓練');
  await expect(page.locator('#trainQueueOptimizer')).toBeVisible();
  await expect(page.locator('#trainQueueOptimizerContent .train-queue-optimizer-table tbody tr')).toHaveCount(5);
  const quantities = await page.locator('#trainQueueOptimizerContent .train-queue-optimizer-qty').allTextContents();
  expect(quantities.some(value => Number(value.replace(/[^0-9]/g, '')) > 0)).toBe(true);

  for (const id of ['trainStockWood', 'trainStockClay', 'trainStockIron', 'trainStockCrop']) {
    await expect(page.locator('#' + id)).toHaveValue('');
  }
});
