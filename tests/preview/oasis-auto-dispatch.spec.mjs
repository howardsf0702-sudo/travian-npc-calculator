import { test, expect } from '@playwright/test';

test('complete oasis paste automatically redirects the pre-opened tab to the Travian send page', async ({ page, context }) => {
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

    const fakeTab = {
      closed: false,
      opener: window,
      document: { title: '' },
      location: {},
      blurCalls: 0,
      blur() { this.blurCalls += 1; },
      focusCalls: 0,
      focus() { this.focusCalls += 1; },
      close() { this.closed = true; }
    };
    Object.defineProperty(fakeTab.location, 'href', {
      set(value) {
        window.__ttOasisAutoDispatchCapturedUrl = value;
      }
    });
    window.open = (url) => {
      if (url !== 'about:blank') throw new Error('Dispatch must reuse the gesture-authorized tab.');
      window.__ttOasisAutoDispatchFakeTab = fakeTab;
      return fakeTab;
    };

    const paste = document.getElementById('oasisPaste');
    paste.value = '綠洲（15|20）\n老鼠 1\n蜘蛛 1\n毒蛇 1\n蝙蝠 1\n野豬 1';
    paste.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    paste.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect.poll(() => page.evaluate(() => window.__ttOasisAutoDispatchCapturedUrl || '')).toContain('/building?');
  const sent = await page.evaluate(() => {
    const url = new URL(window.__ttOasisAutoDispatchCapturedUrl);
    const state = window.OasisTroopInventory.getSnapshot();
    return {
      host: url.host,
      id: url.searchParams.get('id'),
      eventType: url.searchParams.get('eventType'),
      x: url.searchParams.get('x'),
      y: url.searchParams.get('y'),
      tk: url.searchParams.get('troop[t6]'),
      club: url.searchParams.get('troop[t1]'),
      fakeTabClosed: window.__ttOasisAutoDispatchFakeTab.closed,
      reserved: state.used.club1 + state.used.knight1
    };
  });

  expect(sent.host).toBe('ts21.x2.asia.travian.com');
  expect(sent.id).toBe('16');
  expect(sent.eventType).toBe('4');
  expect(sent.x).toBe('15');
  expect(sent.y).toBe('20');
  expect(Number(sent.tk) + Number(sent.club)).toBeGreaterThan(0);
  expect(sent.fakeTabClosed).toBe(false);
  expect(sent.reserved).toBeGreaterThan(0);
});

test('reuses the same dispatch tab across complete pastes', async ({ page, context }) => {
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
    const fakeTab = {
      closed: false, opener: window, document: { title: '' }, location: {},
      focusCalls: 0,
      focus() { this.focusCalls += 1; },
      close() { this.closed = true; }
    };
    window.__ttOasisAutoDispatchUrls = [];
    window.__ttOasisAutoDispatchOpenCount = 0;
    Object.defineProperty(fakeTab.location, 'href', {
      set(value) { window.__ttOasisAutoDispatchUrls.push(value); }
    });
    window.open = (url) => {
      window.__ttOasisAutoDispatchOpenCount += 1;
      if (url !== 'about:blank') throw new Error('Only the first paste may create a placeholder tab.');
      return fakeTab;
    };
    window.__ttOasisAutoDispatchFakeTab = fakeTab;
    window.confirm = () => true;
    const input = document.getElementById('oasisPaste');
    input.value = `綠洲（15|20）\n老鼠 1\n蜘蛛 1\n毒蛇 1\n蝙蝠 1\n野豬 1`;
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect.poll(() => page.evaluate(() => window.__ttOasisAutoDispatchUrls.length)).toBe(1);
  await page.evaluate(() => {
    window.__ttOasisLastDispatchAttemptAt = 0;
    const input = document.getElementById('oasisPaste');
    input.value = '綠洲（16|21）\n老鼠 1\n蜘蛛 1\n毒蛇 1\n蝙蝠 1\n野豬 1';
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect.poll(() => page.evaluate(() => window.__ttOasisAutoDispatchUrls.length)).toBe(2);
  const state = await page.evaluate(() => ({
    openCount: window.__ttOasisAutoDispatchOpenCount,
    focusCalls: window.__ttOasisAutoDispatchFakeTab.focusCalls,
    blurCalls: window.__ttOasisAutoDispatchFakeTab.blurCalls,
    closed: window.__ttOasisAutoDispatchFakeTab.closed,
    sameHandle: window.__ttOasisAutoDispatchTab === window.__ttOasisAutoDispatchFakeTab,
    coordinates: window.__ttOasisAutoDispatchUrls.map(value => {
      const url = new URL(value);
      return `${url.searchParams.get('x')}|${url.searchParams.get('y')}`;
    })
  }));
  expect(state.openCount).toBe(1);
  expect(state.focusCalls).toBe(0);
  expect(state.blurCalls).toBeGreaterThan(0);
  expect(state.closed).toBe(false);
  expect(state.sameHandle).toBe(true);
  expect(state.coordinates).toEqual(['15|20', '16|21']);
});

test('desktop paste asks the browser to keep Toolkit focused while opening the Travian tab', async ({ page, context }) => {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const focus = await page.evaluate(() => {
    const seeded = window.OasisTroopInventory.syncFromManual('100000', '100000');
    if (!seeded.ok) throw new Error(seeded.message);
    const originalMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query) => query === '(hover: hover) and (pointer: fine)'
      ? { matches: true }
      : originalMatchMedia(query);
    window.__ttToolkitFocusRequests = 0;
    window.focus = () => { window.__ttToolkitFocusRequests += 1; };
    const fakeTab = {
      closed: false,
      opener: window,
      document: { title: '' },
      location: {},
      blurCalls: 0,
      blur() { this.blurCalls += 1; },
      focusCalls: 0,
      focus() { this.focusCalls += 1; },
      close() { this.closed = true; }
    };
    Object.defineProperty(fakeTab.location, 'href', { set(value) { window.__ttOasisFocusTestUrl = value; } });
    window.open = () => fakeTab;
    const input = document.getElementById('oasisPaste');
    input.value = '綠洲（15|20）\\n老鼠 1\\n蜘蛛 1\\n毒蛇 1\\n蝙蝠 1\\n野豬 1';
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return { desktopQuery: window.matchMedia('(hover: hover) and (pointer: fine)').matches };
  });

  await expect.poll(() => page.evaluate(() => window.__ttOasisFocusTestUrl || '')).toContain('/building?');
  const state = await page.evaluate(() => ({
    toolkitFocusRequests: window.__ttToolkitFocusRequests,
    gameTabFocusCalls: window.__ttOasisAutoDispatchTab?.focusCalls || 0,
    gameTabBlurCalls: window.__ttOasisAutoDispatchTab?.blurCalls || 0
  }));
  expect(focus.desktopQuery).toBe(true);
  expect(state.toolkitFocusRequests).toBeGreaterThan(0);
  expect(state.gameTabFocusCalls).toBe(0);
  expect(state.gameTabBlurCalls).toBeGreaterThan(0);
});

test('incomplete follow-up paste keeps the previously opened dispatch tab open', async ({ page, context }) => {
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
    const fakeTab = {
      closed: false, opener: window, document: { title: '' }, location: {},
      close() { this.closed = true; }
    };
    window.__ttOasisAutoDispatchUrls = [];
    Object.defineProperty(fakeTab.location, 'href', {
      set(value) { window.__ttOasisAutoDispatchUrls.push(value); }
    });
    window.open = () => fakeTab;
    window.__ttOasisAutoDispatchFakeTab = fakeTab;
    const input = document.getElementById('oasisPaste');
    input.value = '綠洲（15|20）\n老鼠 1\n蜘蛛 1\n毒蛇 1\n蝙蝠 1\n野豬 1';
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect.poll(() => page.evaluate(() => window.__ttOasisAutoDispatchUrls.length)).toBe(1);
  await page.evaluate(() => {
    const input = document.getElementById('oasisPaste');
    input.value = '綠洲（16|21）';
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(450);
  const state = await page.evaluate(() => ({
    closed: window.__ttOasisAutoDispatchFakeTab.closed,
    openCount: window.__ttOasisAutoDispatchUrls.length,
    stillReusable: window.__ttOasisAutoDispatchTab === window.__ttOasisAutoDispatchFakeTab
  }));
  expect(state.closed).toBe(false);
  expect(state.openCount).toBe(1);
  expect(state.stillReusable).toBe(true);
});

test('incomplete oasis paste closes the placeholder tab and never dispatches', async ({ page, context }) => {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  await page.evaluate(() => {
    const fakeTab = { closed: false, document: { title: '' }, close() { this.closed = true; } };
    window.open = () => {
      window.__ttOasisAutoDispatchFakeTab = fakeTab;
      return fakeTab;
    };
    const paste = document.getElementById('oasisPaste');
    paste.value = '綠洲（15|20）';
    paste.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    paste.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect.poll(() => page.evaluate(() => window.__ttOasisAutoDispatchFakeTab?.closed)).toBe(true);
  await expect(page.locator('.oasis-rec-send')).toHaveCount(0);
  expect(await page.evaluate(() => window.__ttOasisAutoDispatchCapturedUrl || '')).toBe('');
});
