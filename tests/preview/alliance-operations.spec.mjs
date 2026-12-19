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
  const opsPageCanvas = await page.locator('#allianceOpsPage')
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(opsPageCanvas).toContain('rgb(41, 32, 25)');
  await expect(page.locator('#opsCreateForm')).toBeAttached();
  await expect(page.locator('#opsVillageCards')).toBeAttached();
  await expect(page.locator('#opsArmyRaw')).toHaveCount(0);

  const createHeading = await page.locator('#opsCommanderPanel .ops-panel-head').first()
    .evaluate(el => getComputedStyle(el));
  expect(createHeading.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  expect(createHeading.backgroundImage).toBe('none');

  const participantNamesBackground = await page.locator('#opsParticipantNames')
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(participantNamesBackground).toContain('rgb(23, 19, 16)');
  expect(participantNamesBackground).not.toContain('rgb(16, 29, 25)');

  await page.evaluate(() => {
    const dashboard = document.querySelector('#opsDashboardPanel');
    dashboard.hidden = false;
    document.querySelector('#opsParticipantsTable').innerHTML =
      '<tr><td>QA Player</td><td>Village report</td><td>Never</td><td>Access</td></tr>';
  });
  const reportCell = page.locator('#opsParticipantsTable tr td').first();
  const reportRowBackground = await reportCell.evaluate(el => getComputedStyle(el).backgroundImage);
  expect(reportRowBackground).toContain('rgb(59, 44, 34)');
  expect(reportRowBackground).not.toContain('rgb(28, 48, 40)');
  const reportHeaderBackground = await page.locator('#opsDashboardPanel .ops-table thead th').first()
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(reportHeaderBackground).toContain('rgb(80, 58, 44)');
});

test('V599 preserves Punch colors on Oasis, training and attack planner pages', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });

  await page.locator('.tool-tab[data-page="oasisPage"]').click();
  await expect(page.locator('#oasisPage')).toBeVisible();
  const oasisCard = await page.locator('#oasisPage .oasis-card')
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(oasisCard).toContain('rgb(59, 42, 32)');
  expect(oasisCard).not.toContain('rgb(28, 48, 40)');
  const oasisPaste = await page.locator('#oasisPage #oasisPaste')
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(oasisPaste).toContain('rgb(27, 20, 16)');
  expect(oasisPaste).not.toContain('rgb(16, 29, 25)');

  await page.locator('.tool-tab[data-page="npcPage"]').click();
  await expect(page.locator('#npcPage')).toBeVisible();
  const trainingPanel = await page.locator('#trainingPage #trainStockPanel')
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(trainingPanel).toContain('rgb(73, 52, 38)');
  expect(trainingPanel).not.toContain('rgb(28, 48, 40)');

  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  await expect(page.locator('#attackTimerPage')).toBeVisible();
  const attackTimeCard = await page.locator('#attackTimerPage .attack-time-card').first()
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(attackTimeCard).toContain('rgb(59, 42, 30)');
  expect(attackTimeCard).not.toContain('rgb(28, 48, 40)');
});

test('Private member portal collects only coordinates, arena, artifact boots, tribe-specific attack troops and siege units', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const calls = [];
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: null }, error: null }),
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args) => {
        calls.push({ name, args });
        if (name === 'get_travian_operation_participant') {
          return { data: {
            operation: { operation_name: 'QA 測試作戰', server_label: 'Asia 21', world_speed: 2, map_size: 401, server_timezone: 'UTC' },
            participant: { display_name: 'QA Tester', profile_payload: { villages: [] }, army_payload: { villages: [] }, plan_payload: {} }
          }, error: null };
        }
        if (name === 'submit_travian_operation_participant_report') return { data: { saved: true }, error: null };
        if (name === 'list_travian_operations') return { data: [], error: null };
        return { data: null, error: null };
      }
    };
    window.__opsTestCalls = calls;
    window.supabase = { createClient: () => fakeClient };
  });
  const token = 'a'.repeat(64);
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.evaluate(value => { location.hash = 'alliance/' + value; }, token);
  await expect(page.locator('#opsParticipantContent')).toBeVisible();
  await expect(page.locator('#opsVillageCards [data-village-card]')).toHaveCount(1);

  const village = page.locator('#opsVillageCards [data-village-card]').first();
  const surface = await village.evaluate(el => getComputedStyle(el).backgroundImage);
  expect(surface).toContain('rgb(59, 44, 34)');
  await expect(village.locator('input[data-village="coord"]')).toBeVisible();
  await expect(village.locator('input[data-village="arena"]')).toBeVisible();
  await expect(village.locator('select[data-village="artifactBoots"]')).toBeVisible();
  await expect(village.locator('select[data-village="tribe"]')).toBeVisible();
  await expect(village.locator('input[data-village="name"]')).toHaveCount(0);
  await expect(page.locator('#opsArmyRaw')).toHaveCount(0);

  await village.locator('input[data-village="coord"]').fill('-20|35');
  await village.locator('input[data-village="arena"]').fill('12');
  await village.locator('select[data-village="artifactBoots"]').selectOption('yes');
  await village.locator('select[data-village="tribe"]').selectOption('gaul');
  await expect(village.locator('[data-attack-unit="swordsman"]')).toBeVisible();
  await expect(village.locator('[data-attack-unit="theutates"]')).toBeVisible();
  await expect(village.locator('[data-attack-unit="haeduan"]')).toBeVisible();
  await village.locator('[data-attack-unit="swordsman"]').fill('12000');
  await village.locator('[data-attack-unit="theutates"]').fill('3400');
  await village.locator('[data-attack-unit="haeduan"]').fill('560');
  await village.locator('input[data-village="rams"]').fill('250');
  await village.locator('input[data-village="catapults"]').fill('80');
  await page.locator('#opsSubmitReport').click();

  await expect(page.locator('#opsStatus')).toContainText('成功回報');
  const submitted = await page.evaluate(() => window.__opsTestCalls.find(call =>
    call.name === 'submit_travian_operation_participant_report'
  ));
  expect(submitted.args.p_profile.villages[0]).toMatchObject({
    coord: '-20|35', x: -20, y: 35, arenaLevel: 12, hasArtifactBoots: true
  });
  expect(submitted.args.p_army.villages[0]).toMatchObject({
    tribe: 'gaul',
    attackTroops: { swordsman: 12000, theutates: 3400, haeduan: 560 },
    rams: 250,
    catapults: 80
  });
  expect(submitted.args.p_profile.villages[0]).not.toHaveProperty('villageName');
  expect(submitted.args.p_army).not.toHaveProperty('rawText');
});
