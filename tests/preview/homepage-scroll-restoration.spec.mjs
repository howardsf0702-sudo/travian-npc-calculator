import { test, expect } from '@playwright/test';

test('homepage reload returns to the top and restores browser scroll behavior', async ({ page }) => {
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.brand-hero')).toBeVisible();

  await page.evaluate(() => window.scrollTo(0, 700));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  await page.reload({ waitUntil: 'load' });
  await expect(page.locator('.brand-hero')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect.poll(() => page.evaluate(() => history.scrollRestoration)).toBe('auto');
});
