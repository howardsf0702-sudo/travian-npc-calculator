import { test, expect } from '@playwright/test';

test('Alliance Operations is a separate page and does not alter the personal attack planner', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#npcPage')).toBeVisible();
  await expect(page.locator('#allianceOpsPage')).toBeHidden();
  await expect(page.locator('.tool-tab[data-page="attackTimerPage"]')).toBeVisible();
  await expect(page.locator('.tool-tab[data-page="allianceOpsPage"]')).toBeVisible();
  await expect(page.locator('#attackTimerPage #raidRoomPanel')).toHaveCount(0);
  await expect(page.locator('#attackTimerPage #opsParticipantPanel')).toHaveCount(0);
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  await expect(page.locator('#attackTimerPage')).toBeVisible();
  await expect(page.locator('#allianceOpsPage')).toBeHidden();
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await expect(page.locator('#allianceOpsPage')).toBeVisible();
  const opsSurfaceBackground = await page.locator('#allianceOpsPage .ops-panel').first()
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(opsSurfaceBackground).toContain('rgb(59, 44, 34)');
  await expect(page.locator('#opsCreateForm')).toBeAttached();
  await expect(page.locator('#opsVillageCards')).toBeAttached();
  await expect(page.locator('#opsArmyRaw')).toBeAttached();
});
