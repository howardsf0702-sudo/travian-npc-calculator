import { test, expect } from '@playwright/test';

async function openOasisTool(page, context) {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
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
    input.value = `綠洲（${target}）\n老鼠 1\n蜘蛛 1\n毒蛇 1\n蝙蝠 1\n野豬 1`;
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, coord);
  await expect.poll(() => page.evaluate(() => window.__ttOasisPendingDispatches?.length || 0)).toBe(expectedCount);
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
    coords: window.__ttOasisPendingDispatches.map(item => `${item.coord.x}|${item.coord.y}`),
    hasPlans: window.__ttOasisPendingDispatches.every(item => item.plan?.safe && item.candidatePlans.length > 0),
    openedUrls: window.__ttOasisOpenedUrls
  }));
  expect(state.count).toBe(2);
  expect(state.coords).toEqual(['15|20', '16|21']);
  expect(state.hasPlans).toBe(true);
  expect(state.openedUrls).toEqual([]);
  await expect(page.locator('#oasisPendingDispatchPanel')).toBeVisible();
  await expect(page.locator('#oasisConfirmDispatch')).toBeEnabled();
});

test('confirmation click opens queued coordinates and troops in separate pages', async ({ page, context }) => {
  await openOasisTool(page, context);
  await page.evaluate(() => {
    window.__ttOasisOpenedUrls = [];
    window.confirm = () => true;
    window.open = (url) => {
      window.__ttOasisOpenedUrls.push(url);
      return { opener: window };
    };
  });
  await pasteOasis(page, '15|20', 1);
  await pasteOasis(page, '16|21', 2);

  await page.locator('#oasisConfirmDispatch').click();
  await expect.poll(() => page.evaluate(() => window.__ttOasisPendingDispatches.length)).toBe(0);
  const state = await page.evaluate(() => ({
    urls: window.__ttOasisOpenedUrls.map(value => {
      const url = new URL(value);
      return {
        host: url.host,
        id: url.searchParams.get('id'),
        eventType: url.searchParams.get('eventType'),
        x: url.searchParams.get('x'),
        y: url.searchParams.get('y'),
        troopOne: url.searchParams.get('troop[t1]'),
        troopSix: url.searchParams.get('troop[t6]')
      };
    }),
    status: document.getElementById('oasisDispatchQueueStatus').textContent
  }));
  expect(state.urls).toHaveLength(2);
  expect(state.urls.map(item => `${item.x}|${item.y}`)).toEqual(['15|20', '16|21']);
  for (const item of state.urls) {
    expect(item.host).toBe('ts21.x2.asia.travian.com');
    expect(item.id).toBe('16');
    expect(item.eventType).toBe('4');
    expect(Number(item.troopOne || 0) + Number(item.troopSix || 0)).toBeGreaterThan(0);
  }
  expect(state.status).toContain('已成功開啟 2 個');
});

test('popup blocking preserves remaining queue entries for individual opening', async ({ page, context }) => {
  await openOasisTool(page, context);
  await page.evaluate(() => {
    window.__ttOasisOpenAttempts = [];
    window.confirm = () => true;
    window.open = (url) => {
      window.__ttOasisOpenAttempts.push(url);
      if (window.__ttOasisOpenAttempts.length === 2) return null;
      return { opener: window };
    };
  });
  await pasteOasis(page, '15|20', 1);
  await pasteOasis(page, '16|21', 2);
  await pasteOasis(page, '17|22', 3);

  await page.locator('#oasisConfirmDispatch').click();
  await expect.poll(() => page.evaluate(() => window.__ttOasisOpenAttempts.length)).toBe(2);
  let state = await page.evaluate(() => ({
    coords: window.__ttOasisPendingDispatches.map(item => `${item.coord.x}|${item.coord.y}`),
    blocked: window.__ttOasisPendingDispatches.map(item => item.blocked),
    used: window.OasisTroopInventory.getSnapshot().used,
    status: document.getElementById('oasisDispatchQueueStatus').textContent
  }));
  expect(state.coords).toEqual(['16|21', '17|22']);
  expect(state.blocked).toEqual([true, true]);
  expect(state.status).toContain('封鎖了後續分頁');
  const usedAfterOneOpen = state.used.club1 + state.used.knight1;
  expect(usedAfterOneOpen).toBeGreaterThan(0);

  await page.locator('[data-open-pending]').first().click();
  await expect.poll(() => page.evaluate(() => window.__ttOasisPendingDispatches.length)).toBe(1);
  state = await page.evaluate(() => ({
    coords: window.__ttOasisPendingDispatches.map(item => `${item.coord.x}|${item.coord.y}`),
    used: window.OasisTroopInventory.getSnapshot().used,
    attempts: window.__ttOasisOpenAttempts.map(value => {
      const url = new URL(value);
      return `${url.searchParams.get('x')}|${url.searchParams.get('y')}`;
    })
  }));
  expect(state.coords).toEqual(['17|22']);
  expect(state.used.club1 + state.used.knight1).toBeGreaterThan(usedAfterOneOpen);
  expect(state.attempts).toEqual(['15|20', '16|21', '16|21']);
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
