import { test, expect } from '@playwright/test';

test('TK-priority beast matcher accepts only the five designated oasis types', async ({ page, context }) => {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });

  const result = await page.evaluate(() => ({
    eachDesignatedType: ['spider', 'bat', 'rat', 'boar', 'snake']
      .map(k => shouldPrioritizeTKForOasisBeasts([{ k, count: 1 }])),
    designatedCombination: shouldPrioritizeTKForOasisBeasts([
      { k: 'spider', count: 2 }, { k: 'bat', count: 1 }, { k: 'rat', count: 3 },
      { k: 'boar', count: 1 }, { k: 'snake', count: 2 }
    ]),
    mixedWithOtherBeast: shouldPrioritizeTKForOasisBeasts([
      { k: 'spider', count: 1 }, { k: 'wolf', count: 1 }
    ]),
    otherBeastOnly: shouldPrioritizeTKForOasisBeasts([{ k: 'wolf', count: 1 }]),
    empty: shouldPrioritizeTKForOasisBeasts([])
  }));

  expect(result).toEqual({
    eachDesignatedType: [true, true, true, true, true],
    designatedCombination: true,
    mixedWithOtherBeast: false,
    otherBeastOnly: false,
    empty: false
  });
});

test('safe pure TK is the recommended oasis plan for the designated-only beast set', async ({ page, context }) => {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="oasisPage"]').click();

  await page.evaluate(() => {
    for (const key of ['spider', 'bat', 'rat', 'boar', 'snake']) {
      document.getElementById('beast-' + key).value = '1';
    }
    window.calcOasis();
  });

  await expect(page.locator('.oasis-rec-emblem strong')).toHaveText('指定野怪優先 TK');
  await expect(page.locator('.oasis-rec-emblem small')).toContainText('蜘蛛、蝙蝠、老鼠、野豬、毒蛇');
  await expect(page.locator('.oasis-rec-name')).toContainText('條頓騎士');
  await expect(page.locator('.oasis-plan-option-2')).toContainText('條頓騎士');
});
