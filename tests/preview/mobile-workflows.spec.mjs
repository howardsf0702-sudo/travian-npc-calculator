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
  await expect(page).toHaveTitle(/Travian Toolkit V581/i);
  await expect(page.locator('#brandVersion')).toHaveText('V581');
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

  await page.locator('#npcSelectAll').click();
  for (const id of ['greatBarracks', 'greatStable', 'barracks', 'stable', 'workshop']) {
    await page.locator('#trainLevel_' + id).selectOption('20');
  }
  for (const id of ['trainStockWood', 'trainStockClay', 'trainStockIron', 'trainStockCrop']) {
    await page.locator('#' + id).fill('100000');
  }
  await page.locator('#trainStockCalculate').click();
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
