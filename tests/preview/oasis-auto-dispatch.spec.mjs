import { test, expect } from '@playwright/test';

test('Toolkit brand masthead blends the full Punchi memorial artwork into one responsive hero', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });

  const shell = page.locator('.brand-memorial-shell');
  const header = shell.locator('header.brand-hero');
  const artwork = header.locator('img.brand-memorial-art');
  await expect(shell).toHaveCount(1);
  await expect(header).toHaveCount(1);
  await expect(shell.locator('section.punch-memorial-card')).toHaveCount(0);
  await expect(artwork).toBeVisible();
  await expect(artwork).toHaveAttribute('alt', /Punchi — Always Remembered/);
  await expect(header.locator('.brand-title')).toContainText('Travian Toolkit');
  await expect(header.locator('.brand-kicker')).toContainText('ALWAYS REMEMBERED');
  await expect(header.locator('.brand-subtitle')).toContainText('綠洲收益分析');
  await expect(header.locator('.brand-edition')).toContainText('ASIA 21 ×2');
  await expect(header.locator('.brand-credit')).toContainText('HOWARDSN');
  await expect(header.locator('.powered')).toContainText('POWERED BY AI');
  const buildVersion = await page.locator('meta[name="tt-build-version"]').getAttribute('content');
  await expect(header.locator('#brandVersion')).toHaveText('V' + buildVersion);

  const desktop = await page.evaluate(() => {
    const shell = document.querySelector('.brand-memorial-shell');
    const header = shell?.querySelector('header.brand-hero');
    const image = header?.querySelector('img.brand-memorial-art');
    const title = header?.querySelector('.brand-title');
    const top = header?.querySelector('.brand-topline');
    const heroRect = header?.getBoundingClientRect();
    const imageRect = image?.getBoundingClientRect();
    const titleRect = title?.getBoundingClientRect();
    const topRect = top?.getBoundingClientRect();
    const veil = getComputedStyle(header.querySelector('.brand-memorial-shade'));
    return {
      shellChildren: Array.from(shell?.children || []).map(node => node.tagName.toLowerCase()),
      headerHeight: heroRect?.height || 0,
      imageLoaded: Boolean(image?.complete && image.naturalWidth > 0),
      imageRatio: image?.naturalWidth ? image.naturalWidth / image.naturalHeight : 0,
      imagePosition: getComputedStyle(image).position,
      imageFit: getComputedStyle(image).objectFit,
      imageMask: getComputedStyle(image).maskImage,
      imageBoxWidth: imageRect?.width || 0,
      imageBoxHeight: imageRect?.height || 0,
      titleRight: titleRect?.right || 0,
      topRight: topRect?.right || 0,
      headerWidth: heroRect?.width || 0,
      veilBackground: veil.backgroundImage,
      shellRadius: getComputedStyle(shell).borderRadius
    };
  });
  expect(desktop.shellChildren).toEqual(['header']);
  expect(desktop.headerHeight).toBeGreaterThanOrEqual(235);
  expect(desktop.imageLoaded).toBe(true);
  expect(desktop.imageRatio).toBeGreaterThan(2.5);
  expect(desktop.imagePosition).toBe('absolute');
  expect(desktop.imageFit).toBe('contain');
  expect(desktop.imageMask).not.toBe('none');
  expect(desktop.imageBoxWidth).toBeGreaterThan(desktop.headerWidth * .60);
  expect(desktop.imageBoxHeight).toBeGreaterThanOrEqual(desktop.headerHeight - 2);
  expect(desktop.titleRight).toBeLessThan(desktop.headerWidth * .66);
  expect(desktop.topRight).toBeLessThan(desktop.headerWidth * .68);
  expect(desktop.veilBackground).toContain('linear-gradient');
  expect(desktop.shellRadius).toBe('18px');

  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await page.evaluate(() => {
    const shell = document.querySelector('.brand-memorial-shell');
    const header = shell?.querySelector('header.brand-hero');
    const image = header?.querySelector('img.brand-memorial-art');
    const rect = image?.getBoundingClientRect();
    const headerRect = header?.getBoundingClientRect();
    return {
      shellRadius: getComputedStyle(shell).borderRadius,
      imageVisible: Boolean(image?.complete && image.naturalWidth > 0 && rect?.width > 300),
      imagePosition: getComputedStyle(image).position,
      imageFit: getComputedStyle(image).objectFit,
      imageOpacity: Number(getComputedStyle(image).opacity),
      imageWidth: rect?.width || 0,
      headerWidth: headerRect?.width || 0,
      headerHeight: headerRect?.height || 0,
      veilBackground: getComputedStyle(header.querySelector('.brand-memorial-shade')).backgroundImage
    };
  });
  expect(mobile.shellRadius).toBe('14px');
  expect(mobile.imageVisible).toBe(true);
  expect(mobile.imagePosition).toBe('absolute');
  expect(mobile.imageFit).toBe('contain');
  expect(mobile.imageOpacity).toBeGreaterThan(.5);
  expect(mobile.imageWidth).toBeGreaterThan(300);
  expect(Math.abs(mobile.headerWidth - mobile.imageWidth)).toBeLessThanOrEqual(2);
  expect(mobile.headerHeight).toBeGreaterThanOrEqual(235);
  expect(mobile.veilBackground).toContain('linear-gradient');
});


test('Oasis army paste auto-syncs without a parse button; manual troop setup remains available', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    window.__armyInventoryScrollCalls = [];
    const nativeScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (options) {
      if (this.classList?.contains('oasis-topflow')) {
        window.__armyInventoryScrollCalls.push({
          target: 'oasis-topflow',
          block: options?.block || 'start',
          inline: options?.inline || 'nearest'
        });
      }
      if (nativeScrollIntoView) return nativeScrollIntoView.call(this, options);
    };
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  await expect(page.locator('#oasisTroopInventoryManualClearBtn')).toHaveCount(0);
  await expect(page.locator('#oasisTroopInventoryClearBtn')).toHaveCount(0);
  await expect(page.locator('#oasisTroopInventoryManualSyncBtn')).toBeVisible();
  await expect(page.locator('#oasisTroopInventorySyncBtn')).toHaveCount(0);
  await expect(page.locator('#oasisTroopInventoryManualClub')).toBeVisible();
  await expect(page.locator('#oasisTroopInventoryManualKnight')).toBeVisible();
  await expect(page.locator('#oasisTroopInventoryPaste')).toBeVisible();
  const pasteBeforeManual = await page.evaluate(() => {
    const paste = document.querySelector('#oasisTroopInventoryPaste');
    const manual = document.querySelector('#oasisTroopInventoryManualClub');
    return Boolean(paste && manual &&
      (paste.compareDocumentPosition(manual) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  expect(pasteBeforeManual).toBe(true);
  await expect(page.locator('#oasisTroopInventoryDetails > summary')).toContainText('本輪兵力');

  await page.locator('#oasisTroopInventoryManualClub').fill('35000');
  await page.locator('#oasisTroopInventoryManualKnight').fill('9000');
  await page.locator('#oasisTroopInventoryManualSyncBtn').click();
  await expect(page.locator('#oasisTroopInventoryStatus')).toContainText('已手動設定本輪兵力');
  const statusAppearance = await page.locator('#oasisTroopInventoryStatus').evaluate(element => {
    const style = getComputedStyle(element);
    return {
      backgroundColor: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      borderLeftWidth: style.borderLeftWidth,
      paddingLeft: style.paddingLeft
    };
  });
  expect(statusAppearance.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  expect(statusAppearance.backgroundImage).toBe('none');
  expect(statusAppearance.borderLeftWidth).toBe('2px');
  expect(statusAppearance.paddingLeft).toBe('11px');
  await expect(page.locator('#oasisTroopInventoryManualSyncBtn')).toContainText('✓ 設定本輪兵力');
  await expect(page.locator('#oasisTroopInventoryManualSyncBtn')).not.toContainText('✅');
  const manualInventory = await page.evaluate(() => window.OasisTroopInventory.getSnapshot());
  expect(manualInventory.initial.club1).toBe(35000);
  expect(manualInventory.initial.knight1).toBe(9000);

  page.on('dialog', dialog => dialog.accept());
  const armyPage = [
    'Privacy settings', '11', '2,087', '165', '320,000', '19,633', '4,538', '11,311',
    '560,000', '208,891', '3,064', '切換為代管的頭像', '英雄',
    '伺服器標準時間： 13:31:58 (UTC)', '來村部隊:', '22 援軍在 0:00:31 小時',
    '離村部隊:', '67 攻擊在 0:00:16 小時', '每小時的產量：',
    '木材: 5750', '磚塊: 5050', '鋼鐵: 5750', '穀物: -128979', '軍隊：',
    '英雄 1 英雄', '棍棒兵 4 棍棒兵', '矛兵 12480 矛兵', '偵察兵 803 偵察兵',
    '條頓騎士 83 條頓騎士', '破城槌 2275 破城槌', '禁衛兵 13957 禁衛兵',
    'HowardSN', 'CW Laser', '人口： 1136', '村莊群組', 'CW Laser', '(-58|82)'
  ].join('\n');
  const pasteField = page.locator('#oasisTroopInventoryPaste');
  await page.evaluate(() => { window.__armyInventoryScrollCalls = []; });
  await pasteField.fill(armyPage);
  await pasteField.dispatchEvent('paste', { bubbles: true });
  await expect.poll(async () => {
    const state = await page.evaluate(() => window.OasisTroopInventory.getSnapshot());
    return state ? state.initial.club1 + '|' + state.initial.knight1 : '';
  }).toBe('4|83');
  await expect(pasteField).toHaveValue('');
  await expect.poll(() => page.evaluate(() => window.__armyInventoryScrollCalls.length)).toBeGreaterThan(0);
  const armyPasteScroll = await page.evaluate(() => window.__armyInventoryScrollCalls.at(-1));
  expect(armyPasteScroll).toEqual({ target: 'oasis-topflow', block: 'start', inline: 'nearest' });
});

test('complete oasis paste automatically redirects the pre-opened tab to the Travian send page', async ({ page, context }) => {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();
  await expect(page.locator('#oasisClipboardPaste')).toHaveCount(0);

  await page.evaluate(() => {
    const seeded = window.OasisTroopInventory.syncFromManual('100000', '100000');
    if (!seeded.ok) throw new Error(seeded.message);
    const inventoryState = JSON.parse(localStorage.getItem('travianOasisTroopInventoryV1'));
    inventoryState.source = { player: 'HowardSN', village: 'CW Laser', coordinates: '(-58|82)' };
    localStorage.setItem('travianOasisTroopInventoryV1', JSON.stringify(inventoryState));
    window.__ttGetTrainingVillageDid = village => village === 'CW Laser' ? '23401' : '';

    const oasisRosterPage = '未被佔領的綠洲 (15|20)\n加成\n25%木材';
    window.TTOasisCoordinateRoster.captureFromPageText(oasisRosterPage, {
      scanResult: 'has_beasts',
      beasts: [{ k: 'rat', count: 1 }]
    });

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
      newdid: url.searchParams.get('newdid'),
      tk: url.searchParams.get('troop[t6]'),
      club: url.searchParams.get('troop[t1]'),
      fakeTabClosed: window.__ttOasisAutoDispatchFakeTab.closed,
      reserved: state.used.club1 + state.used.knight1,
      rosterItem: window.TTOasisCoordinateRoster.getAll().find(item => item.coord === '15|20') || null,
      duplicateLog: JSON.parse(localStorage.getItem('travianOasisDispatchLogV1') || '[]')
    };
  });

  expect(sent.host).toBe('ts21.x2.asia.travian.com');
  expect(sent.id).toBe('16');
  expect(sent.eventType).toBe('4');
  expect(sent.x).toBe('15');
  expect(sent.y).toBe('20');
  expect(sent.newdid).toBe('23401');
  expect(Number(sent.tk) + Number(sent.club)).toBeGreaterThan(0);
  expect(sent.fakeTabClosed).toBe(false);
  expect(sent.reserved).toBeGreaterThan(0);
  expect(sent.rosterItem?.lastScanResult).toBe('has_beasts');
  expect(sent.rosterItem?.lastDispatchAt).not.toBe('');
  expect(sent.duplicateLog.some(record => record.coord === '15|20')).toBe(true);

  await expect.poll(() => page.evaluate(() => {
    const inventory = document.getElementById('oasisTroopInventory');
    return inventory ? inventory.getBoundingClientRect().top : -999;
  })).toBeGreaterThanOrEqual(-24);
  await expect.poll(() => page.evaluate(() => {
    const inventory = document.getElementById('oasisTroopInventory');
    return inventory ? inventory.getBoundingClientRect().top : 9999;
  })).toBeLessThan(180);
});


test('tracked army source DID is added to the dispatch URL and unknown source DID blocks dispatch', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  await page.evaluate(() => {
    const seeded = window.OasisTroopInventory.syncFromManual('100000', '100000');
    if (!seeded.ok) throw new Error(seeded.message);
    const state = JSON.parse(localStorage.getItem('travianOasisTroopInventoryV1'));
    state.source = { player: 'HowardSN', village: 'Unknown Village', coordinates: '(-58|82)' };
    localStorage.setItem('travianOasisTroopInventoryV1', JSON.stringify(state));

    const fakeTab = {
      closed: false,
      document: { title: '' },
      location: {},
      close() { this.closed = true; }
    };
    Object.defineProperty(fakeTab.location, 'href', {
      set(value) { window.__ttOasisUnexpectedDispatchUrl = value; }
    });
    window.open = () => {
      window.__ttOasisAutoDispatchFakeTab = fakeTab;
      return fakeTab;
    };
    window.__ttGetTrainingVillageDid = () => '';
    const input = document.getElementById('oasisPaste');
    input.value = '綠洲（15|20）\n老鼠 1\n蜘蛛 1\n毒蛇 1\n蝙蝠 1\n野豬 1';
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect.poll(() => page.evaluate(() => window.__ttOasisAutoDispatchFakeTab?.closed)).toBe(true);
  const result = await page.evaluate(() => ({
    url: window.__ttOasisUnexpectedDispatchUrl || '',
    state: window.OasisTroopInventory.getSnapshot(),
    status: document.getElementById('oasisTroopInventoryStatus')?.textContent || ''
  }));
  expect(result.url).toBe('');
  expect(result.state.used.club1 + result.state.used.knight1).toBe(0);
  expect(result.status).toContain('Unknown Village');
  expect(result.status).toContain('村莊 ID');
});

test('opens a distinct dispatch tab for each complete paste and keeps earlier send tabs open', async ({ page, context }) => {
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
    window.__ttOasisAutoDispatchTabs = [];
    window.__ttOasisAutoDispatchUrls = [];
    window.__ttOasisAutoDispatchOpenCount = 0;
    window.confirm = () => true;
    window.open = (url) => {
      window.__ttOasisAutoDispatchOpenCount += 1;
      if (url !== 'about:blank') throw new Error('Each paste should synchronously create its own placeholder tab.');
      const fakeTab = {
        closed: false,
        opener: window,
        document: { title: '' },
        location: {},
        blurCalls: 0,
        focusCalls: 0,
        blur() { this.blurCalls += 1; },
        focus() { this.focusCalls += 1; },
        close() { this.closed = true; }
      };
      Object.defineProperty(fakeTab.location, 'href', {
        set(value) { window.__ttOasisAutoDispatchUrls.push(value); }
      });
      window.__ttOasisAutoDispatchTabs.push(fakeTab);
      return fakeTab;
    };
    const paste = (coord) => {
      const input = document.getElementById('oasisPaste');
      input.value = `綠洲（${coord}）\n老鼠 1\n蜘蛛 1\n毒蛇 1\n蝙蝠 1\n野豬 1`;
      input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    paste('15|20');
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
    tabs: window.__ttOasisAutoDispatchTabs.map(tab => ({
      closed: tab.closed,
      focusCalls: tab.focusCalls,
      blurCalls: tab.blurCalls
    })),
    distinctHandles: window.__ttOasisAutoDispatchTabs[0] !== window.__ttOasisAutoDispatchTabs[1],
    coordinates: window.__ttOasisAutoDispatchUrls.map(value => {
      const url = new URL(value);
      return `${url.searchParams.get('x')}|${url.searchParams.get('y')}`;
    })
  }));
  expect(state.openCount).toBe(2);
  expect(state.distinctHandles).toBe(true);
  expect(state.tabs).toHaveLength(2);
  expect(state.tabs.every(tab => !tab.closed)).toBe(true);
  expect(state.tabs.every(tab => tab.focusCalls === 0)).toBe(true);
  expect(state.tabs.every(tab => tab.blurCalls > 0)).toBe(true);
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

test('incomplete follow-up paste closes only its own new placeholder and preserves earlier Travian tabs', async ({ page, context }) => {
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
    window.__ttOasisAutoDispatchTabs = [];
    window.__ttOasisAutoDispatchUrls = [];
    window.open = () => {
      const fakeTab = {
        closed: false, opener: window, document: { title: '' }, location: {},
        blur() {}, close() { this.closed = true; }
      };
      Object.defineProperty(fakeTab.location, 'href', {
        set(value) { window.__ttOasisAutoDispatchUrls.push(value); }
      });
      window.__ttOasisAutoDispatchTabs.push(fakeTab);
      return fakeTab;
    };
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
    firstTabClosed: window.__ttOasisAutoDispatchTabs[0].closed,
    secondTabClosed: window.__ttOasisAutoDispatchTabs[1].closed,
    openedUrlCount: window.__ttOasisAutoDispatchUrls.length,
    newTabCount: window.__ttOasisAutoDispatchTabs.length
  }));
  expect(state.newTabCount).toBe(2);
  expect(state.firstTabClosed).toBe(false);
  expect(state.secondTabClosed).toBe(true);
  expect(state.openedUrlCount).toBe(1);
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


test('Oasis paste parses iPhone screen-text OCR counts before each beast name', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const raw = [
    '未被佔領的綠州 (−78|88) 中心地圖',
    '掠奪荒廢之綠州',
    '加入掠奪清單',
    '加成',
    '25%\t木材軍隊：8\t野豬10\t野狼6\t灰熊掠奪模擬距離\t20.88 資源田 報告',
    '附近的情勢2 日前, 07:0226/12/25, 03:1226/12/25, 02:4926/12/24, 00:5537地圖100%',
    '篩選X:-78Y:88確定小地圖概述',
    '-81-80-79-78-77-76-75-74-73-72-719998979695949392919089888786858483828180',
    'ts21.x2.asia.travian.com 頁面選單'
  ].join('\n');

  const parsed = await page.evaluate(value => {
    const input = document.getElementById('oasisPaste');
    input.value = value;
    const ok = window.parsePastedOasisInfo();
    const valueOf = key => document.getElementById('beast-' + key).value;
    return {
      ok,
      x: document.getElementById('oasisX').value,
      y: document.getElementById('oasisY').value,
      boar: valueOf('boar'),
      wolf: valueOf('wolf'),
      bear: valueOf('bear'),
      status: document.getElementById('oasisParseStatus').textContent
    };
  }, raw);

  expect(parsed.ok).toBe(true);
  expect(parsed.x).toBe('-78');
  expect(parsed.y).toBe('88');
  expect(parsed.boar).toBe('8');
  expect(parsed.wolf).toBe('10');
  expect(parsed.bear).toBe('6');
  expect(parsed.status).toContain('野怪 3 種');
});

test('iPhone oasis OCR paste strips invisible clipboard formatting marks before parsing beasts', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const raw = [
    '未被佔領的綠州 (−78|88) 中心地圖',
    '掠奪荒廢之綠州',
    '加成',
    '25%\t木材軍隊：8\u200b\t野豬\u200b10\u200b\t野狼6\u200b\t灰熊掠奪模擬距離\t20.88 資源田 報告'
  ].join('\n');

  const parsed = await page.evaluate(value => {
    const input = document.getElementById('oasisPaste');
    input.value = value;
    const ok = window.parsePastedOasisInfo();
    return {
      ok,
      boar: document.getElementById('beast-boar').value,
      wolf: document.getElementById('beast-wolf').value,
      bear: document.getElementById('beast-bear').value,
      status: document.getElementById('oasisParseStatus').textContent
    };
  }, raw);

  expect(parsed.ok).toBe(true);
  expect(parsed.boar).toBe('8');
  expect(parsed.wolf).toBe('10');
  expect(parsed.bear).toBe('6');
  expect(parsed.status).toContain('野怪 3 種');
});

test('iPhone oasis paste preserves an early coordinate-only snapshot until the full beast roster arrives', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const partial = '未被佔領的綠州 (−78|88) 中心地圖\\n掠奪荒廢之綠州\\n加成\\n25% 木材軍隊：';
  const complete = partial + '8 野豬10 野狼6 灰熊掠奪模擬距離 20.88 資源田 報告';

  await page.evaluate(value => {
    const input = document.getElementById('oasisPaste');
    input.value = value;
    input.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, partial);

  await expect.poll(() => page.locator('#oasisX').inputValue()).toBe('-78');
  await expect(page.locator('#oasisPaste')).toHaveValue(partial);
  await expect(page.locator('#beast-boar')).toHaveValue('');
  await expect(page.locator('#oasisTopResult')).toBeEmpty();

  await page.evaluate(value => {
    const input = document.getElementById('oasisPaste');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, complete);

  await expect.poll(() => page.locator('#beast-boar').inputValue()).toBe('8');
  await expect(page.locator('#beast-wolf')).toHaveValue('10');
  await expect(page.locator('#beast-bear')).toHaveValue('6');
  await expect(page.locator('#oasisParseStatus')).toContainText('野怪 3 種');
});

test('iPhone oasis paste reads the full ClipboardEvent payload and parses the current 10/8/6 roster', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const raw = [
    '未被佔領的綠州 (−77|81) 中心地圖',
    '掠奪荒廢之綠州',
    '加入掠奪清單',
    '加成',
    '25%\t木材軍隊：10\t野豬8\t野狼6\t灰熊掠奪模擬距離\t19.03 資源田 報告',
    '附近的情勢昨天, 08:362 日前, 13:422 日前, 09:4426/12/26, 15:0926/12/26, 09:429地圖100%',
    '篩選X:-77Y:81確定小地圖概述',
    '-83-82-81-80-79-78-77-76-75-74-739796959493929190898887868584838281807978ts21.x2.asia.travian.com 頁面選單'
  ].join('\n');

  const paste = await page.evaluate(value => {
    const input = document.getElementById('oasisPaste');
    input.value = '上一段未完成的 OCR：未被佔領的綠州 (-78|88)';
    const transfer = new DataTransfer();
    transfer.setData('text/plain', value);
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: transfer
    });
    input.dispatchEvent(event);
    return {
      prevented: event.defaultPrevented,
      value: input.value
    };
  }, raw);

  expect(paste.prevented).toBe(true);
  expect(paste.value).toBe(raw);
  await expect.poll(() => page.locator('#beast-boar').inputValue()).toBe('10');
  await expect(page.locator('#beast-wolf')).toHaveValue('8');
  await expect(page.locator('#beast-bear')).toHaveValue('6');
  await expect(page.locator('#oasisX')).toHaveValue('-77');
  await expect(page.locator('#oasisY')).toHaveValue('81');
});

test('iPhone oasis paste prefers a complete HTML clipboard representation over a partial plain-text snapshot', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const partial = '未被佔領的綠州 (−78|88) 中心地圖\\n掠奪荒廢之綠州\\n加成';
  const completeLines = [
    '未被佔領的綠州 (−78|88) 中心地圖',
    '掠奪荒廢之綠州',
    '加入掠奪清單',
    '加成',
    '25% 木材軍隊：8 野豬10 野狼6 灰熊掠奪模擬距離 20.88 資源田 報告'
  ];
  const html = completeLines.map(line => '<div>' + line + '</div>').join('');

  await page.evaluate(({ partial, html }) => {
    const input = document.getElementById('oasisPaste');
    input.value = '上一段未完成的 OCR：未被佔領的綠州 (-77|81)';
    const transfer = new DataTransfer();
    transfer.setData('text/plain', partial);
    transfer.setData('text/html', html);
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: transfer
    });
    input.dispatchEvent(event);
  }, { partial, html });

  await expect.poll(() => page.locator('#beast-boar').inputValue()).toBe('8');
  await expect(page.locator('#beast-wolf')).toHaveValue('10');
  await expect(page.locator('#beast-bear')).toHaveValue('6');
  await expect(page.locator('#oasisX')).toHaveValue('-78');
  await expect(page.locator('#oasisY')).toHaveValue('88');
});

test('iPhone oasis paste does not cancel a partial ClipboardEvent snapshot while waiting for native paste completion', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const partial = '未被佔領的綠州 (−78|88) 中心地圖\\n掠奪荒廢之綠州\\n加成\\n25% 木材軍隊：';
  const stale = '上一段未完成的 OCR：未被佔領的綠州 (-77|81)';
  const eventState = await page.evaluate(({ partial, stale }) => {
    const input = document.getElementById('oasisPaste');
    input.value = stale;
    const transfer = new DataTransfer();
    transfer.setData('text/plain', partial);
    const event = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: transfer
    });
    input.dispatchEvent(event);
    return {
      prevented: event.defaultPrevented,
      selectionStart: input.selectionStart,
      selectionEnd: input.selectionEnd,
      value: input.value
    };
  }, { partial, stale });

  expect(eventState.prevented).toBe(false);
  expect(eventState.selectionStart).toBe(0);
  expect(eventState.selectionEnd).toBe(stale.length);
  expect(eventState.value).toBe(stale);
});

test('incomplete iPhone oasis paste exposes exact received-text diagnostics and a clipboard reread recovery action', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const partial = [
    '未被佔領的綠州 (−78|88) 中心地圖',
    '掠奪荒廢之綠州',
    '加入掠奪清單',
    '加成',
    '25% 木材軍隊：'
  ].join('\n');

  await page.evaluate(value => {
    document.getElementById('oasisPaste').value = value;
    window.parsePastedOasisInfo();
  }, partial);

  await expect(page.locator('#oasisX')).toHaveValue('-78');
  await expect(page.locator('#oasisY')).toHaveValue('88');
  await expect(page.locator('#oasisParseStatus')).toContainText('目前收到');
  await expect(page.locator('#oasisParseStatus')).toContainText('木材軍隊：');
  await expect(page.locator('#oasisRetryClipboardBtn')).toBeVisible();
});

test('clipboard reread restores the full oasis beast roster even when the initial paste was truncated', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const partial = '未被佔領的綠州 (−78|88)\n掠奪荒廢之綠州\n加成\n25% 木材軍隊：';
  const complete = [
    '未被佔領的綠州 (−78|88) 中心地圖',
    '掠奪荒廢之綠州',
    '加入掠奪清單',
    '加成',
    '25% 木材軍隊：8 野豬10 野狼6 灰熊掠奪模擬距離 20.88 資源田 報告'
  ].join('\n');

  await page.evaluate(({ partial, complete }) => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText: async () => complete }
    });
    document.getElementById('oasisPaste').value = partial;
    window.parsePastedOasisInfo();
  }, { partial, complete });

  await page.locator('#oasisRetryClipboardBtn').click();
  await expect(page.locator('#beast-boar')).toHaveValue('8');
  await expect(page.locator('#beast-wolf')).toHaveValue('10');
  await expect(page.locator('#beast-bear')).toHaveValue('6');
  await expect(page.locator('#oasisParseStatus')).toContainText('野怪 3 種');
});

test('clipboard reread rejects a beast roster without the OCR section end marker', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const partial = [
    '未被佔領的綠州 (−78|88) 中心地圖',
    '掠奪荒廢之綠州',
    '25% 木材軍隊：'
  ].join('\n');
  const rosterWithoutEnd = [
    '未被佔領的綠州 (−78|88) 中心地圖',
    '掠奪荒廢之綠州',
    '25% 木材軍隊：8 野豬10 野狼6 灰熊'
  ].join('\\n');

  await page.evaluate(({ partial, rosterWithoutEnd }) => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText: async () => rosterWithoutEnd }
    });
    document.getElementById('oasisPaste').value = partial;
    window.parsePastedOasisInfo();
  }, { partial, rosterWithoutEnd });

  await expect(page.locator('#oasisRetryClipboardBtn')).toBeVisible();
  await page.locator('#oasisRetryClipboardBtn').click();
  await expect(page.locator('#oasisParseStatus')).toContainText('來源文字仍不完整');
  await expect(page.locator('#beast-boar')).toHaveValue('');
  await expect(page.locator('#beast-wolf')).toHaveValue('');
  await expect(page.locator('#beast-bear')).toHaveValue('');
});

test('clipboard reread reports when the system clipboard itself is still truncated', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const partial = '未被佔領的綠州 (−78|88)\n掠奪荒廢之綠州\n25% 木材軍隊：';
  await page.evaluate(value => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText: async () => value }
    });
    document.getElementById('oasisPaste').value = value;
    window.parsePastedOasisInfo();
  }, partial);

  await page.locator('#oasisRetryClipboardBtn').click();
  await expect(page.locator('#oasisParseStatus')).toContainText('來源文字仍不完整');
  await expect(page.locator('#oasisRetryClipboardBtn')).toBeEnabled();
});

test('iPhone OCR recovers a pipe misread as digit 1 and tolerates wrapped/typo roster-end text', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const raw = [
    '12:02',
    '91',
    '99★',
    '198',
    '小地照',
    '100%圖',
    '篩選',
    '未被佔領綠州（-78186）',
    '加成',
    '25%木材',
    '▶中心地圖',
    '▶掠奪荒廢之綠州',
    '▶加入掠奪清單',
    '軍隊：',
    '各10 野豬',
    '為8野狼',
    '4灰熊',
    '▶拣奪模擬',
    '距離',
    '20.4貨源田',
    '附近約情勢',
    'X昨天，08:40',
    'X2日前，13:47',
    '1.x2.asia.travian.com'
  ].join('\n');

  const parsed = await page.evaluate(value => {
    const input = document.getElementById('oasisPaste');
    input.value = value;
    const ok = window.parsePastedOasisInfo();
    return {
      ok,
      x: document.getElementById('oasisX').value,
      y: document.getElementById('oasisY').value,
      boar: document.getElementById('beast-boar').value,
      wolf: document.getElementById('beast-wolf').value,
      bear: document.getElementById('beast-bear').value,
      status: document.getElementById('oasisParseStatus').textContent,
      complete: window.isCompleteOasisScreenClipboardPayload(value),
      dispatchReady: window.oasisPasteHasCompleteDispatchData(value)
    };
  }, raw);

  expect(parsed.ok).toBe(true);
  expect(parsed.x).toBe('-78');
  expect(parsed.y).toBe('86');
  expect(parsed.boar).toBe('10');
  expect(parsed.wolf).toBe('8');
  expect(parsed.bear).toBe('4');
  expect(parsed.status).toContain('座標 -78|86');
  expect(parsed.status).toContain('野怪 3 種');
  expect(parsed.status).not.toContain('資料未完整');
  expect(parsed.complete).toBe(true);
  expect(parsed.dispatchReady).toBe(true);
});

test('iPhone OCR does not guess an ambiguous coordinate when the pipe-like digit could be a real coordinate digit', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const raw = '未被佔領綠州（-11188）\n軍隊：8野豬\n掠奪模擬距離';
  const result = await page.evaluate(value => {
    document.getElementById('oasisPaste').value = value;
    window.parsePastedOasisInfo();
    return {
      x: document.getElementById('oasisX').value,
      y: document.getElementById('oasisY').value,
      status: document.getElementById('oasisParseStatus').textContent
    };
  }, raw);

  expect(result.x).toBe('');
  expect(result.y).toBe('');
  expect(result.status).toContain('未找到座標');
});

test('existing oasis paste formats keep their original before-name and after-name parsing', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const results = await page.evaluate(() => {
    const input = document.getElementById('oasisPaste');
    const parse = raw => {
      input.value = raw;
      const ok = window.parsePastedOasisInfo();
      return {
        ok,
        boar: document.getElementById('beast-boar').value,
        wolf: document.getElementById('beast-wolf').value,
        bear: document.getElementById('beast-bear').value
      };
    };
    return [
      parse('綠洲 (-59|81)\n野豬 10\n野狼 6\n灰熊 2'),
      parse('綠洲 (-60|82)\n8 野豬')
    ];
  });

  expect(results).toEqual([
    { ok: true, boar: '10', wolf: '6', bear: '2' },
    { ok: true, boar: '8', wolf: '', bear: '' }
  ]);
});


test('F7 oasis coordinate capture saves only the oasis heading coordinate in Toolkit storage', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const result = await page.evaluate(() => {
    const key = 'travianToolkitOasisCoordinateRosterV1';
    localStorage.removeItem(key);
    const roster = window.TTOasisCoordinateRoster;
    if (!roster || typeof roster.captureFromPageText !== 'function') throw new Error('Toolkit oasis coordinate bridge missing');
    const source = '已被佔領的綠洲 (-59|81)\n中心地圖\nX: 70|70\n加成\n25%木材';
    const added = roster.captureFromPageText(source, { scanResult: 'no_beasts', beasts: [] });
    const duplicate = roster.captureFromPageText(source, { scanResult: 'no_beasts', beasts: [] });
    const unrelated = roster.captureFromPageText('村莊 A (-77|66)\n中心地圖', '不應加入');
    return {
      added,
      duplicate,
      unrelated,
      all: roster.getAll(),
      renderedCount: document.getElementById('oasisCoordinateRosterCount')?.textContent || '',
      renderedRows: document.querySelectorAll('#oasisCoordinateRosterList .oasis-coordinate-roster-row').length
    };
  });

  expect(result.added.status).toBe('added');
  expect(result.added.coord).toBe('-59|81');
  expect(result.duplicate.status).toBe('updated');
  expect(result.unrelated.status).toBe('invalid');
  expect(result.all).toHaveLength(1);
  expect(result.all[0]).toMatchObject({ x: -59, y: 81, categoryKey: 'wood25', categoryLabel: '木材 25%', lastScanResult: 'no_beasts', source: 'F7' });
  expect(result.renderedCount).toBe('1');
  expect(result.renderedRows).toBe(1);
});


test('Toolkit owns oasis resource classification, scan history and duplicate-dispatch metadata', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const result = await page.evaluate(() => {
    const api = window.TTOasisCoordinateRoster;
    if (!api) throw new Error('Toolkit oasis roster bridge is unavailable');
    const categories = [
      ['25%木材', 'wood25'],
      ['25%木材 25%糧食', 'wood25_crop25'],
      ['25%泥土', 'clay25'],
      ['25%磚塊', 'clay25'],
      ['25%砖块', 'clay25'],
      ['25%磚塊 25%糧食', 'clay25_crop25'],
      ['25%泥土 25%糧食', 'clay25_crop25'],
      ['25%鐵礦', 'iron25'],
      ['25%鋼鐵', 'iron25'],
      ['25%钢铁', 'iron25'],
      ['25%鋼鐵 25%穀物', 'iron25_crop25'],
      ['25%鐵礦 25%糧食', 'iron25_crop25'],
      ['25%糧食', 'crop25'],
      ['50%糧食', 'crop50'],
      ['50%木材', 'wood50'],
      ['50%泥土', 'clay50'],
      ['50%鐵礦', 'iron50']
    ].map(([text, expected]) => ({ expected, actual: api.classifyResourceBonus(text).key }));

    const pageText = [
      '未被佔領的綠洲 (-58|82)',
      '加成',
      '25%木材',
      '軍隊：',
      '10 野豬',
      '掠奪模擬 距離'
    ].join('\n');
    const capture = api.captureFromPageText(pageText, {
      scanResult: 'has_beasts',
      beasts: [{ k: 'boar', count: 10 }]
    });
    api.markScanResult('-58|82', 'dispatch_opened', [{ k: 'boar', count: 10 }]);
    window.saveOasisDispatch({ x: -58, y: 82 });
    const item = api.getAll().find(row => row.coord === '-58|82');
    const noBeastsPageText = ['未被佔領的綠洲 (-59|81)', '加成', '25%泥土'].join('\n');
    const noBeastsCapture = api.captureFromPageText(noBeastsPageText, { scanResult: 'no_beasts', beasts: [] });
    const noBeastsItem = api.getAll().find(row => row.coord === '-59|81');
    const noBeastsExportLine = api.exportForAhk().split('\n').find(line => line.startsWith('-59|81\t')) || '';
    const noBeastsExportFields = noBeastsExportLine.split('\t');
    const noBeastsActive = noBeastsExportFields[9] === '1';
    const noBeastsRemainingMs = Number(noBeastsExportFields[10] || 0);

    // An expired no-beasts record must stop blocking the oasis.
    const storageKey = 'travianToolkitOasisCoordinateRosterV1';
    const storedRows = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const emptyRow = storedRows.find(row => row.coord === '-59|81');
    emptyRow.lastNoBeastsAt = new Date(Date.now() - 90 * 60 * 1000 - 1000).toISOString();
    localStorage.setItem(storageKey, JSON.stringify(storedRows));
    const expiredExportLine = api.exportForAhk().split('\n').find(line => line.startsWith('-59|81\t')) || '';
    const expiredExportFields = expiredExportLine.split('\t');

    // Restore a fresh cooldown before resetting the display-only scan history.
    emptyRow.lastNoBeastsAt = new Date().toISOString();
    localStorage.setItem(storageKey, JSON.stringify(storedRows));

    const exported = api.exportForAhk();
    const beforeReset = {
      capture,
      categoryKey: item?.categoryKey,
      categoryLabel: item?.categoryLabel,
      lastScanResult: item?.lastScanResult,
      beastCount: item?.lastBeasts?.[0]?.count,
      lastDispatchAt: item?.lastDispatchAt,
      exportHasCoord: exported.includes('-58|82\twood25\t木材 25%'),
      dispatchGuard: exported.includes('dispatch_opened') && exported.includes('\t1\t'),
      scanFresh: exported.split('\t')[8] === '1',
      noBeastsCapture,
      noBeastsRecordedAt: noBeastsItem?.lastNoBeastsAt || '',
      noBeastsActive,
      noBeastsRemainingMs,
      noBeastsExpired: expiredExportFields[9] === '0'
    };
    const reset = api.resetScanHistory();
    const afterReset = api.getAll().find(row => row.coord === '-58|82');
    const afterResetNoBeasts = api.getAll().find(row => row.coord === '-59|81');
    const afterResetExport = api.exportForAhk().split('\n').find(line => line.startsWith('-59|81\t')) || '';
    const afterResetNoBeastsFields = afterResetExport.split('\t');
    return {
      categories,
      beforeReset,
      reset,
      scanCleared: !afterReset?.lastScanAt && !afterReset?.lastScanResult,
      scanFreshCleared: api.exportForAhk().split('\n')[0].split('\t')[8] === '0',
      noBeastsCooldownPreserved: !!afterResetNoBeasts?.lastNoBeastsAt,
      noBeastsCooldownStillActive: afterResetNoBeastsFields[9] === '1',
      dispatchTimestampPreserved: !!afterReset?.lastDispatchAt
    };
  });

  expect(result.categories.every(item => item.expected === item.actual)).toBe(true);
  expect(result.beforeReset.categoryKey).toBe('wood25');
  expect(result.beforeReset.categoryLabel).toBe('木材 25%');
  expect(result.beforeReset.lastScanResult).toBe('dispatch_opened');
  expect(result.beforeReset.beastCount).toBe(10);
  expect(result.beforeReset.lastDispatchAt).not.toBe('');
  expect(result.beforeReset.exportHasCoord).toBe(true);
  expect(result.beforeReset.dispatchGuard).toBe(true);
  expect(result.beforeReset.scanFresh).toBe(true);
  expect(result.beforeReset.noBeastsCapture.status).toBe('added');
  expect(result.beforeReset.noBeastsRecordedAt).not.toBe('');
  expect(result.beforeReset.noBeastsActive).toBe(true);
  expect(result.beforeReset.noBeastsRemainingMs).toBeGreaterThan(5_200_000);
  expect(result.beforeReset.noBeastsRemainingMs).toBeLessThanOrEqual(5_400_000);
  expect(result.beforeReset.noBeastsExpired).toBe(true);
  expect(result.reset.ok).toBe(true);
  expect(result.scanCleared).toBe(true);
  expect(result.scanFreshCleared).toBe(true);
  expect(result.noBeastsCooldownPreserved).toBe(true);
  expect(result.noBeastsCooldownStillActive).toBe(true);
  expect(result.dispatchTimestampPreserved).toBe(true);
});




test('Travian Taiwanese 25% 磚塊 oasis bonus is classified as clay and updates an existing unknown roster row', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const result = await page.evaluate(() => {
    const api = window.TTOasisCoordinateRoster;
    if (!api) throw new Error('Toolkit oasis roster bridge is unavailable');
    localStorage.removeItem('travianToolkitOasisCoordinateRosterV1');

    const oldRecord = api.captureFromPageText('未被佔領的綠州 (−75|141)\n加成\n軍隊：');
    const directional = String.fromCharCode(0x202D, 0x202D) + '25' +
      String.fromCharCode(0x202C) + '%' + String.fromCharCode(0x202C) + ' 磚塊';
    const source = [
      '未被佔領的綠州 (−75|141)',
      '中心地圖',
      '掠奪荒廢之綠州',
      '加入掠奪清單',
      '加成',
      directional,
      '軍隊：',
      '鼠 20 老鼠',
      '蜘蛛 12 蜘蛛',
      '野豬 6 野豬',
      '掠奪模擬',
      '距離 61.4 資源田',
      '報告',
      '附近的情勢'
    ].join('\n');
    const classified = api.captureFromPageText(source);
    const item = api.getAll().find(row => row.coord === '-75|141');
    return {
      oldStatus: oldRecord.status,
      classifiedStatus: classified.status,
      categoryKey: item?.categoryKey,
      categoryLabel: item?.categoryLabel,
      rosterCount: api.getAll().length
    };
  });

  expect(result.oldStatus).toBe('added');
  expect(result.classifiedStatus).toBe('updated');
  expect(result.categoryKey).toBe('clay25');
  expect(result.categoryLabel).toBe('泥土 25%');
  expect(result.rosterCount).toBe(1);
});


test('Travian Taiwanese 25% 鋼鐵 and 穀物 oasis bonuses classify as Iron and update existing unknown roster rows', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const result = await page.evaluate(() => {
    const api = window.TTOasisCoordinateRoster;
    if (!api) throw new Error('Toolkit oasis roster bridge is unavailable');
    localStorage.removeItem('travianToolkitOasisCoordinateRosterV1');

    const unknownSteelCrop = api.captureFromPageText('未被佔領的綠州 (−75|112)\n加成\n軍隊：');
    const unknownSteel = api.captureFromPageText('未被佔領的綠州 (−88|116)\n加成\n軍隊：');

    const directedSteel = String.fromCharCode(0x202D, 0x202D) + '25' +
      String.fromCharCode(0x202C) + '%' + String.fromCharCode(0x202C) + ' 鋼鐵';
    const directedCrop = String.fromCharCode(0x202D, 0x202D) + '25' +
      String.fromCharCode(0x202C) + '%' + String.fromCharCode(0x202C) + ' 穀物';

    const firstPage = [
      '未被佔領的綠州 (−75|112)',
      '中心地圖',
      '掠奪荒廢之綠州',
      '加入掠奪清單',
      '加成',
      directedSteel,
      directedCrop,
      '軍隊：',
      '鼠 1 鼠',
      '蜘蛛 1 蜘蛛',
      '掠奪模擬',
      '距離 9.85 資源田',
      '報告',
      '附近的情勢'
    ].join('\n');
    const secondPage = [
      '未被佔領的綠州 (−88|116)',
      '中心地圖',
      '掠奪荒廢之綠州',
      '加入掠奪清單',
      '加成',
      directedSteel,
      '軍隊：',
      '無',
      '掠奪模擬',
      '距離 15.81 資源田',
      '報告',
      '附近的情勢'
    ].join('\n');

    const firstUpdate = api.captureFromPageText(firstPage);
    const secondUpdate = api.captureFromPageText(secondPage);
    const rows = api.getAll();
    const first = rows.find(row => row.coord === '-75|112');
    const second = rows.find(row => row.coord === '-88|116');

    return {
      initialStatuses: [unknownSteelCrop.status, unknownSteel.status],
      updateStatuses: [firstUpdate.status, secondUpdate.status],
      first: { categoryKey: first?.categoryKey, categoryLabel: first?.categoryLabel },
      second: { categoryKey: second?.categoryKey, categoryLabel: second?.categoryLabel },
      count: rows.length
    };
  });

  expect(result.initialStatuses).toEqual(['added', 'added']);
  expect(result.updateStatuses).toEqual(['updated', 'updated']);
  expect(result.first).toEqual({ categoryKey: 'iron25_crop25', categoryLabel: '鐵糧 25%＋糧食 25%' });
  expect(result.second).toEqual({ categoryKey: 'iron25', categoryLabel: '鐵礦 25%' });
  expect(result.count).toBe(2);
});
test('F7 can save a validated oasis coordinate and category from incomplete text without marking it freshly scanned', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const result = await page.evaluate(() => {
    const api = window.TTOasisCoordinateRoster;
    localStorage.removeItem('travianToolkitOasisCoordinateRosterV1');
    const source = '未被佔領的綠洲 (-58|82)\n加成\n25%木材\n軍隊：';
    const capture = api.captureFromPageText(source, {});
    const item = api.getAll()[0];
    const exportFields = api.exportForAhk().split('\t');
    return {
      capture,
      item,
      exportScanAt: exportFields[3],
      exportScanResult: exportFields[4],
      exportScanFresh: exportFields[8]
    };
  });

  expect(result.capture.status).toBe('added');
  expect(result.capture.coord).toBe('-58|82');
  expect(result.item).toMatchObject({
    coord: '-58|82',
    categoryKey: 'wood25',
    categoryLabel: '木材 25%',
    lastScanAt: '',
    lastScanResult: ''
  });
  expect(result.exportScanAt).toBe('');
  expect(result.exportScanResult).toBe('');
  expect(result.exportScanFresh).toBe('0');
});


test('V801 Oasis coordinate roster stays collapsed by default while count, filter and saved rows remain usable', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  const seededRoster = [
    { x: -58, y: 82, coord: '-58|82', categoryKey: 'wood25', categoryLabel: '木材 25%', addedAt: '2026-12-29T10:00:00.000Z', source: 'F7', lastScanAt: '', lastScanResult: '', lastBeasts: [], lastDispatchAt: '' },
    { x: -59, y: 81, coord: '-59|81', categoryKey: 'crop25', categoryLabel: '糧食 25%', addedAt: '2026-12-29T10:01:00.000Z', source: 'F7', lastScanAt: '', lastScanResult: '', lastBeasts: [], lastDispatchAt: '' },
    { x: -60, y: 80, coord: '-60|80', categoryKey: 'wood25', categoryLabel: '木材 25%', addedAt: '2026-12-29T10:02:00.000Z', source: 'F7', lastScanAt: '', lastScanResult: '', lastBeasts: [], lastDispatchAt: '' }
  ];
  await page.addInitScript(roster => {
    if (localStorage.getItem('__v801OasisRosterSeeded') === '1') return;
    localStorage.setItem('travianToolkitOasisCoordinateRosterV1', JSON.stringify(roster));
    localStorage.setItem('__v801OasisRosterSeeded', '1');
  }, seededRoster);

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const details = page.locator('#oasisCoordinateRosterDetails');
  const summary = details.locator(':scope > summary');
  const list = page.locator('#oasisCoordinateRosterList');
  const filter = page.locator('#oasisCoordinateRosterFilter');

  await expect(summary).toBeVisible();
  await expect(page.locator('#oasisCoordinateRosterCount')).toHaveText('3');
  await expect(filter).toBeVisible();
  await expect(details).not.toHaveAttribute('open', '');
  await expect(list).toBeHidden();
  await expect(page.locator('#oasisCoordinateRosterClear')).toBeHidden();

  await summary.click();
  await expect(details).toHaveAttribute('open', '');
  await expect(list).toBeVisible();
  await expect(list.locator('.oasis-coordinate-roster-row')).toHaveCount(3);

  await filter.selectOption('木材 25%');
  await expect(list.locator('.oasis-coordinate-roster-row')).toHaveCount(2);
  await expect(list).toContainText('-58|82');
  await expect(list).toContainText('-60|80');
  await filter.selectOption('__all__');
  await expect(list.locator('.oasis-coordinate-roster-row')).toHaveCount(3);

  const added = await page.evaluate(() => window.TTOasisCoordinateRoster.captureFromPageText(
    '已被佔領的綠洲 (-61|79)\n中心地圖\n加成\n25%木材',
    { scanResult: 'no_beasts', beasts: [] }
  ));
  expect(added.status).toBe('added');
  await expect(page.locator('#oasisCoordinateRosterCount')).toHaveText('4');
  await expect(list.locator('.oasis-coordinate-roster-row')).toHaveCount(4);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('travianToolkitOasisCoordinateRosterV1') || '[]').length)).toBe(4);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();
  await expect(page.locator('#oasisCoordinateRosterCount')).toHaveText('4');
  await expect(details).not.toHaveAttribute('open', '');
  await expect(list).toBeHidden();
});

test('V799 removes retired oasis battle report data while preserving roster, troop inventory and other local backups', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });

  await page.evaluate(async () => {
    const createDb = async (name, storeName, rows) => new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(storeName)) {
          request.result.createObjectStore(storeName, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction(storeName, 'readwrite');
        rows.forEach(row => tx.objectStore(storeName).put(row));
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error || new Error('seed transaction failed')); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error('seed transaction aborted')); };
      };
      request.onerror = () => reject(request.error || new Error('seed database open failed'));
    });

    localStorage.setItem('travian_oasis_battle_database_v1', JSON.stringify([{ id: 'legacy-report-1', raw: 'old report' }]));
    localStorage.setItem('travian_cloud_sync_meta_v291', JSON.stringify({
      travian_oasis_battle_database_v1: { updated_at: '2026-12-01T00:00:00.000Z', snapshot: '[legacy report payload]' },
      _v305_cloud_sync_stats: { day: '2026-12-29', syncs: 3, bytes: 1234, uploads: 2, downloads: 1 }
    }));
    const roster = [{ x: -58, y: 82, coord: '-58|82', categoryKey: 'wood25', categoryLabel: '木材 25%' }];
    const troopInventory = { version: 1, source: { player: 'HowardSN' }, initial: { club1: 100, knight1: 25 }, used: { club1: 10, knight1: 5 }, records: [], archives: [] };
    localStorage.setItem('travianToolkitOasisCoordinateRosterV1', JSON.stringify(roster));
    localStorage.setItem('travianOasisTroopInventoryV1', JSON.stringify(troopInventory));
    localStorage.setItem('travianOasisDispatchLogV1', JSON.stringify([{ coord: '-58|82', ts: Date.now() }]));

    await createDb('TravianOasisBattleDB', 'reports', [{ id: 'legacy-report-1', raw: 'old report' }]);
    await createDb('TravianOasisBattleSafetyBackupDB', 'snapshots', [{ id: 'legacy-safety-1', indexedDBRecords: [{ id: 'legacy-report-1' }] }]);
    await createDb('TravianCloudSyncBackupDB', 'backups', [{
      id: 'before-cloud-init-legacy',
      savedAt: '2026-12-01T00:00:00.000Z',
      data: {
        travian_oasis_battle_database_v1: [{ id: 'legacy-report-1' }],
        travianToolkitOasisCoordinateRosterV1: roster,
        travianOasisTroopInventoryV1: troopInventory,
        travianOasisDispatchLogV1: [{ coord: '-58|82', ts: Date.now() }]
      }
    }]);
  });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('travian_oasis_battle_database_v1'))).toBe(null);

  const result = await page.evaluate(async () => {
    const dbNames = (await indexedDB.databases()).map(db => db.name);
    const meta = JSON.parse(localStorage.getItem('travian_cloud_sync_meta_v291') || '{}');
    const roster = JSON.parse(localStorage.getItem('travianToolkitOasisCoordinateRosterV1') || '[]');
    const inventory = JSON.parse(localStorage.getItem('travianOasisTroopInventoryV1') || 'null');
    const dispatch = JSON.parse(localStorage.getItem('travianOasisDispatchLogV1') || '[]');
    const backups = await new Promise((resolve, reject) => {
      const request = indexedDB.open('TravianCloudSyncBackupDB');
      request.onerror = () => reject(request.error || new Error('backup db could not be reopened'));
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('backups', 'readonly');
        const get = tx.objectStore('backups').get('before-cloud-init-legacy');
        get.onsuccess = () => { const row = get.result || null; db.close(); resolve(row); };
        get.onerror = () => { db.close(); reject(get.error || new Error('backup row could not be read')); };
      };
    });
    return {
      dbNames,
      metaHasLegacyReport: Object.prototype.hasOwnProperty.call(meta, 'travian_oasis_battle_database_v1'),
      syncStatsPreserved: meta._v305_cloud_sync_stats?.syncs === 3,
      roster: roster.map(item => item.coord),
      inventoryInitial: inventory?.initial,
      dispatch: dispatch.map(item => item.coord),
      backupStillExists: Boolean(backups),
      backupHasLegacyReport: Object.prototype.hasOwnProperty.call(backups?.data || {}, 'travian_oasis_battle_database_v1'),
      backupRoster: backups?.data?.travianToolkitOasisCoordinateRosterV1?.map(item => item.coord),
      backupTroopBaseline: backups?.data?.travianOasisTroopInventoryV1?.initial?.club1,
      backupDispatch: backups?.data?.travianOasisDispatchLogV1?.map(item => item.coord)
    };
  });

  expect(result.dbNames).not.toContain('TravianOasisBattleDB');
  expect(result.dbNames).not.toContain('TravianOasisBattleSafetyBackupDB');
  expect(result.metaHasLegacyReport).toBe(false);
  expect(result.syncStatsPreserved).toBe(true);
  expect(result.roster).toEqual(['-58|82']);
  expect(result.inventoryInitial).toEqual({ club1: 100, knight1: 25 });
  expect(result.dispatch).toEqual(['-58|82']);
  expect(result.backupStillExists).toBe(true);
  expect(result.backupHasLegacyReport).toBe(false);
  expect(result.backupRoster).toEqual(['-58|82']);
  expect(result.backupTroopBaseline).toBe(100);
  expect(result.backupDispatch).toEqual(['-58|82']);
});


test('automatic patrol and option-free dispatch treat total troop shortage as a skipped oasis without a blocking alert', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });

  const dialogs = [];
  page.on('dialog', async dialog => {
    dialogs.push({ type: dialog.type(), message: dialog.message() });
    await dialog.accept();
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  await page.evaluate(() => {
    const seeded = window.OasisTroopInventory.syncFromManual('1', '1');
    if (!seeded.ok) throw new Error(seeded.message);

    const oasisRosterPage = '未被佔領的綠洲 (15|20)\n加成\n25%木材';
    window.TTOasisCoordinateRoster.captureFromPageText(oasisRosterPage, {
      scanResult: 'has_beasts',
      beasts: [{ k: 'rat', count: 1 }]
    });

    const fakeTab = {
      closed: false,
      opener: window,
      document: { title: '' },
      location: {},
      blur() {},
      close() { this.closed = true; }
    };
    Object.defineProperty(fakeTab.location, 'href', {
      set(value) { window.__ttOasisAutoDispatchCapturedUrl = value; }
    });
    window.open = url => {
      if (url !== 'about:blank') throw new Error('An insufficient troop plan must not navigate to Travian.');
      window.__ttOasisAutoDispatchFakeTab = fakeTab;
      return fakeTab;
    };

    const paste = document.getElementById('oasisPaste');
    paste.value = '綠洲（15|20）\n老鼠 1\n蜘蛛 1\n毒蛇 1\n蝙蝠 1\n野豬 1';
    paste.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    paste.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect.poll(() => page.evaluate(() =>
    document.querySelector('#oasisTopResult')?.dataset.ttAutoDispatchResult || ''
  )).toBe('NO_SAFE_PLAN');

  const outcome = await page.evaluate(() => ({
    message: document.querySelector('#oasisTopResult')?.dataset.ttAutoDispatchMessage || '',
    fakeTabClosed: window.__ttOasisAutoDispatchFakeTab?.closed,
    dispatchUrl: window.__ttOasisAutoDispatchCapturedUrl || '',
    used: window.OasisTroopInventory.getSnapshot().used
  }));

  expect(dialogs).toEqual([]);
  expect(outcome.message).toContain('本輪剩餘兵力不足');
  expect(outcome.fakeTabClosed).toBe(true);
  expect(outcome.dispatchUrl).toBe('');
  expect(outcome.used.club1).toBe(0);
  expect(outcome.used.knight1).toBe(0);

  // Re-run the same shortage through the dispatch entry point without passing
  // silentOnShortage. The warning must remain inline even on this legacy/manual call path.
  const optionFreeOutcome = await page.evaluate(() => {
    const candidates = window.__ttOasisDispatchCandidatePlans || [];
    if (!candidates.length || typeof window.openTravianSendPage !== "function") {
      throw new Error("The oasis dispatch bridge is not available for the option-free regression.");
    }
    window.__ttOasisLastDispatchAttemptAt = 0;
    const secondTab = {
      closed: false,
      location: {},
      blur() {},
      focus() {},
      close() { this.closed = true; }
    };
    const result = window.openTravianSendPage(candidates[0], candidates, secondTab);
    const notice = document.querySelector("#oasisNoSafePlanNotice");
    return {
      reason: result?.reason || "",
      tabClosed: secondTab.closed,
      noticeCount: document.querySelectorAll("#oasisNoSafePlanNotice").length,
      noticeText: notice?.textContent || "",
      noticeFontSize: notice ? Number.parseFloat(getComputedStyle(notice).fontSize) : 99,
      used: window.OasisTroopInventory.getSnapshot().used
    };
  });

  expect(optionFreeOutcome.reason).toBe("NO_SAFE_PLAN");
  expect(optionFreeOutcome.tabClosed).toBe(true);
  expect(optionFreeOutcome.noticeCount).toBe(1);
  expect(optionFreeOutcome.noticeText).toContain("沒有完整安全方案可派出");
  expect(optionFreeOutcome.noticeText).toContain("未建立派兵頁");
  expect(optionFreeOutcome.noticeFontSize).toBeLessThanOrEqual(13);
  expect(optionFreeOutcome.used.club1).toBe(0);
  expect(optionFreeOutcome.used.knight1).toBe(0);
  expect(dialogs).toEqual([]);
});


test('F6 patrol bypasses the 3.5-hour duplicate-dispatch confirmation and skips safely', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  const dialogs = [];
  page.on('dialog', async dialog => {
    dialogs.push({ type: dialog.type(), message: dialog.message() });
    await dialog.accept();
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();
  const outcome = await page.evaluate(() => {
    document.getElementById('oasisX').value = '15';
    document.getElementById('oasisY').value = '20';
    window.__ttOasisPatrolActive = true;
    window.__ttOasisLastDispatchAttemptAt = 0;
    localStorage.setItem('travianOasisDispatchLogV1', JSON.stringify([
      { coord: '15|20', ts: Date.now() }
    ]));
    const tab = {
      closed: false,
      close() { this.closed = true; }
    };
    const result = window.openTravianSendPage(null, [], tab);
    return {
      reason: result?.reason || '',
      tabClosed: tab.closed,
      resultCode: document.getElementById('oasisTopResult')?.dataset.ttAutoDispatchResult || '',
      notice: document.getElementById('oasisPatrolInlineNotice')?.textContent || '',
      dispatchCount: JSON.parse(localStorage.getItem('travianOasisDispatchLogV1') || '[]').length
    };
  });

  expect(dialogs).toEqual([]);
  expect(outcome.reason).toBe('DUPLICATE_DISPATCH');
  expect(outcome.resultCode).toBe('DUPLICATE_DISPATCH');
  expect(outcome.tabClosed).toBe(true);
  expect(outcome.notice).toContain('3 小時 30 分鐘');
  expect(outcome.notice).toContain('安全跳過本座');
  expect(outcome.dispatchCount).toBe(1);
});

test('F6 patrol reports the short-interval duplicate-click guard inline without a native alert', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  const dialogs = [];
  page.on('dialog', async dialog => {
    dialogs.push({ type: dialog.type(), message: dialog.message() });
    await dialog.accept();
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();
  const outcome = await page.evaluate(() => {
    document.getElementById('oasisX').value = '15';
    document.getElementById('oasisY').value = '20';
    window.__ttOasisPatrolActive = true;
    window.__ttOasisLastDispatchAttemptAt = Date.now();
    const tab = {
      closed: false,
      close() { this.closed = true; }
    };
    const result = window.openTravianSendPage(null, [], tab);
    return {
      reason: result?.reason || '',
      tabClosed: tab.closed,
      resultCode: document.getElementById('oasisTopResult')?.dataset.ttAutoDispatchResult || '',
      notice: document.getElementById('oasisPatrolInlineNotice')?.textContent || ''
    };
  });

  expect(dialogs).toEqual([]);
  expect(outcome.reason).toBe('DISPATCH_THROTTLED');
  expect(outcome.resultCode).toBe('DISPATCH_THROTTLED');
  expect(outcome.tabClosed).toBe(true);
  expect(outcome.notice).toContain('短時間重複派兵呼叫');
});


test('new oasis coordinates are appended to the end of Toolkit and AHK patrol order', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  const result = await page.evaluate(() => {
    const api = window.TTOasisCoordinateRoster;
    if (!api) throw new Error('Toolkit oasis coordinate roster bridge is unavailable');
    localStorage.removeItem('travianToolkitOasisCoordinateRosterV1');

    const first = api.captureFromPageText('未被佔領的綠洲 (-58|82)\n加成\n25%木材');
    const second = api.captureFromPageText('未被佔領的綠洲 (-59|81)\n加成\n25%泥土');
    const updateFirst = api.captureFromPageText('未被佔領的綠洲 (-58|82)\n加成\n25%木材\n軍隊：\n老鼠 1');

    const beforeNew = api.exportForAhk().split('\n').map(line => line.split('\t')[0]);
    const third = api.captureFromPageText('未被佔領的綠洲 (-60|80)\n加成\n25%鐵礦');
    const afterNew = api.exportForAhk().split('\n').map(line => line.split('\t')[0]);
    const stored = api.getAll().map(item => item.coord);

    return {
      statuses: [first.status, second.status, updateFirst.status, third.status],
      beforeNew,
      afterNew,
      stored
    };
  });

  expect(result.statuses).toEqual(['added', 'added', 'updated', 'added']);
  expect(result.beforeNew).toEqual(['-58|82', '-59|81']);
  expect(result.afterNew).toEqual(['-58|82', '-59|81', '-60|80']);
  expect(result.stored).toEqual(result.afterNew);
});
