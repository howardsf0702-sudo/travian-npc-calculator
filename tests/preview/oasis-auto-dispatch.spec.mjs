import { test, expect } from '@playwright/test';

async function openOasisTool(page, context) {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    if (url.origin === 'https://ts21.x2.asia.travian.com') {
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><title>Mock Travian dispatch page</title>'
      });
    }
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();
  await page.evaluate(() => {
    const seeded = window.OasisTroopInventory.syncFromManual('100000', '100000');
    if (!seeded.ok) throw new Error(seeded.message);
  });
}

async function pasteOasis(page, coord, expectedCount) {
  await page.evaluate((target) => {
    const input = document.getElementById('oasisPaste');
    input.value = '綠洲（' + target + '）\n老鼠 1\n蜘蛛 1\n毒蛇 1\n蝙蝠 1\n野豬 1';
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, coord);
  await expect.poll(() => page.evaluate(() => window.__ttOasisPendingDispatches?.length || 0)).toBe(expectedCount);
}

function dispatchDetails(url) {
  const parsed = new URL(url);
  return {
    host: parsed.host,
    id: parsed.searchParams.get('id'),
    eventType: parsed.searchParams.get('eventType'),
    x: parsed.searchParams.get('x'),
    y: parsed.searchParams.get('y'),
    troopOne: parsed.searchParams.get('troop[t1]'),
    troopSix: parsed.searchParams.get('troop[t6]')
  };
}

test('complete oasis pastes are queued without opening Travian pages', async ({ page, context }) => {
  await openOasisTool(page, context);
  await page.evaluate(() => {
    window.__ttOasisOpenedUrls = [];
    window.open = (url) => { window.__ttOasisOpenedUrls.push(url); return null; };
  });

  await pasteOasis(page, '15|20', 1);
  await expect(page.locator('#oasisPendingDispatchCount')).toHaveText('1 筆待發兵');
  await pasteOasis(page, '16|21', 2);

  const state = await page.evaluate(() => ({
    count: window.__ttOasisPendingDispatches.length,
    coords: window.__ttOasisPendingDispatches.map(item => item.coord.x + '|' + item.coord.y),
    hasPlans: window.__ttOasisPendingDispatches.every(item => item.plan?.safe && item.candidatePlans.length > 0),
    openedUrls: window.__ttOasisOpenedUrls
  }));
  expect(state.count).toBe(2);
  expect(state.coords).toEqual(['15|20', '16|21']);
  expect(state.hasPlans).toBe(true);
  expect(state.openedUrls).toEqual([]);
  await expect(page.locator('#oasisPendingDispatchPanel')).toBeVisible();
  await expect(page.locator('#oasisConfirmDispatch')).toBeEnabled();
  await expect(page.locator('[data-open-pending]')).toHaveCount(2);
});

test('each separate user click opens exactly one queued oasis in its own browser tab', async ({ page, context }) => {
  await openOasisTool(page, context);
  await page.evaluate(() => { window.confirm = () => true; });
  await pasteOasis(page, '15|20', 1);
  await pasteOasis(page, '16|21', 2);

  const firstPopupPromise = page.waitForEvent('popup');
  await page.locator('#oasisConfirmDispatch').click();
  const firstPopup = await firstPopupPromise;
  await firstPopup.waitForLoadState('domcontentloaded');
  const first = dispatchDetails(firstPopup.url());
  expect(first.host).toBe('ts21.x2.asia.travian.com');
  expect(first.x + '|' + first.y).toBe('15|20');
  await expect.poll(() => page.evaluate(() => window.__ttOasisPendingDispatches.length)).toBe(1);
  await expect(page.locator('#oasisConfirmDispatch')).toContainText('剩餘 1 筆');

  const secondPopupPromise = page.waitForEvent('popup');
  await page.locator('#oasisConfirmDispatch').click();
  const secondPopup = await secondPopupPromise;
  await secondPopup.waitForLoadState('domcontentloaded');
  const second = dispatchDetails(secondPopup.url());
  expect(second.host).toBe('ts21.x2.asia.travian.com');
  expect(second.x + '|' + second.y).toBe('16|21');
  expect(firstPopup).not.toBe(secondPopup);
  expect(firstPopup.url()).not.toBe(secondPopup.url());
  expect(Number(first.troopOne || 0) + Number(first.troopSix || 0)).toBeGreaterThan(0);
  expect(Number(second.troopOne || 0) + Number(second.troopSix || 0)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => window.__ttOasisPendingDispatches.length)).toBe(0);
  await expect(page.locator('#oasisPendingDispatchPanel')).toBeHidden();
});

test('popup blocking preserves a queued oasis for a later individual click', async ({ page, context }) => {
  await openOasisTool(page, context);
  await page.evaluate(() => {
    window.__ttOasisOpenAttempts = [];
    window.confirm = () => true;
    window.open = (url) => {
      window.__ttOasisOpenAttempts.push(url);
      return null;
    };
  });
  await pasteOasis(page, '15|20', 1);
  await pasteOasis(page, '16|21', 2);

  await page.locator('#oasisConfirmDispatch').click();
  await expect.poll(() => page.evaluate(() => window.__ttOasisOpenAttempts.length)).toBe(1);
  let state = await page.evaluate(() => ({
    coords: window.__ttOasisPendingDispatches.map(item => item.coord.x + '|' + item.coord.y),
    blocked: window.__ttOasisPendingDispatches.map(item => item.blocked),
    used: window.OasisTroopInventory.getSnapshot().used,
    status: document.getElementById('oasisDispatchQueueStatus').textContent
  }));
  expect(state.coords).toEqual(['15|20', '16|21']);
  expect(state.blocked).toEqual([true, false]);
  expect(state.status).toContain('兵力扣除已復原');
  const usedAfterBlockedOpen = state.used.club1 + state.used.knight1;
  expect(usedAfterBlockedOpen).toBe(0);

  await page.evaluate(() => {
    window.open = (url) => {
      window.__ttOasisOpenAttempts.push(url);
      return { opener: window };
    };
  });
  await page.locator('[data-open-pending]').first().click();
  await expect.poll(() => page.evaluate(() => window.__ttOasisPendingDispatches.length)).toBe(1);
  state = await page.evaluate(() => ({
    coords: window.__ttOasisPendingDispatches.map(item => item.coord.x + '|' + item.coord.y),
    used: window.OasisTroopInventory.getSnapshot().used,
    attempts: window.__ttOasisOpenAttempts.map(value => {
      const url = new URL(value);
      return url.searchParams.get('x') + '|' + url.searchParams.get('y');
    })
  }));
  expect(state.coords).toEqual(['16|21']);
  expect(state.used.club1 + state.used.knight1).toBeGreaterThan(0);
  expect(state.attempts).toEqual(['15|20', '15|20']);
});

test('incomplete oasis paste is not queued and does not open a page', async ({ page, context }) => {
  await openOasisTool(page, context);
  await page.evaluate(() => {
    window.__ttOasisOpenedUrls = [];
    window.open = (url) => { window.__ttOasisOpenedUrls.push(url); return null; };
    const input = document.getElementById('oasisPaste');
    input.value = '綠洲（15|20）';
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#oasisParseStatus')).toContainText('資料不完整');
  expect(await page.evaluate(() => window.__ttOasisPendingDispatches.length)).toBe(0);
  expect(await page.evaluate(() => window.__ttOasisOpenedUrls)).toEqual([]);
  await expect(page.locator('#oasisPendingDispatchPanel')).toBeHidden();
});
