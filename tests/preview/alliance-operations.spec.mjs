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
    .evaluate(el => getComputedStyle(el).backgroundColor);
  expect(reportHeaderBackground).toBe('rgb(73, 53, 42)');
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
  await expect(page.locator('html')).toHaveClass(/alliance-participant-portal/);
  await expect(page.locator('#opsParticipantContent')).toBeVisible();
  await expect(page.locator('.v494-feature-grid')).toBeHidden();
  await expect(page.locator('#ttCommandCenter')).toBeHidden();
  await expect(page.locator('#v288-cloud-bar')).toBeHidden();
  await expect(page.locator('.tool-tabs')).toBeHidden();
  await expect(page.locator('.tool-tabs-hint')).toBeHidden();
  await expect(page.locator('.tool-tabs .tool-tab:visible')).toHaveCount(0);
  await expect(page.locator('#npcPage')).toBeHidden();
  await expect(page.locator('#attackTimerPage')).toBeHidden();
  await expect(page.locator('#allianceOpsPage')).toBeVisible();
  await expect(page.locator('#allianceOpsPage .ops-hero')).toBeHidden();
  await expect(page.locator('#opsCommanderPanel')).toBeHidden();
  await expect(page.locator('#opsParticipantPanel')).toBeVisible();
  await expect(page.locator('#opsVillageCards [data-village-card]')).toHaveCount(1);

  const singleVillage = page.locator('#opsVillageCards [data-village-card]').first();
  await expect(singleVillage.locator('[data-village-card-title]')).toHaveText('出兵村莊資料 1');
  await expect(singleVillage.locator('[data-remove-village]')).toHaveCount(0);

  await page.locator('#opsAddVillage').click();
  const twoVillages = page.locator('#opsVillageCards [data-village-card]');
  await expect(twoVillages).toHaveCount(2);
  await expect(twoVillages.nth(0).locator('[data-village-card-title]')).toHaveText('出兵村莊資料 1');
  await expect(twoVillages.nth(1).locator('[data-village-card-title]')).toHaveText('出兵村莊資料 2');
  await expect(twoVillages.locator('[data-remove-village]')).toHaveCount(2);
  await twoVillages.nth(1).locator('[data-remove-village]').click();
  await expect(page.locator('#opsVillageCards [data-village-card]')).toHaveCount(1);
  await expect(singleVillage.locator('[data-village-card-title]')).toHaveText('出兵村莊資料 1');
  await expect(singleVillage.locator('[data-remove-village]')).toHaveCount(0);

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
  await village.locator('select[data-village="artifactBoots"]').selectOption('large');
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
    coord: '-20|35', x: -20, y: 35, arenaLevel: 12, artifactBoots: 'large', hasArtifactBoots: true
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


test('Commander can assign village roles to waves and publish private estimated schedules without troop allocation math', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const participant = {
      participant_id: 'participant-1',
      display_name: 'QA Player',
      revoked: false,
      profile_payload: { villages: [{
        coord: '-20|35', arenaLevel: 20, artifactBoots: 'large'
      }] },
      army_payload: { villages: [{
        coord: '-20|35', tribe: 'germanic',
        attackTroops: { club1: 9000, knight1: 5000 }, rams: 300, catapults: 50
      }] },
      plan_payload: { tasks: [] }
    };
    const dashboard = {
      operation: {
        id: 'operation-1', operation_name: 'QA Wave Test', server_label: 'Asia 21',
        world_speed: 2, map_size: 401, server_timezone: 'Asia/Taipei', status: 'collecting'
      },
      planning_payload: { schemaVersion: 1, tasks: [] },
      participants: [participant]
    };
    const calls = [];
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: { id: 'commander-1' } }, error: null }),
        getSession: async () => ({ data: { session: { user: { id: 'commander-1' } } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args) => {
        calls.push({ name, args });
        if (name === 'list_travian_operations') return { data: [{
          id: 'operation-1', operation_name: 'QA Wave Test', server_label: 'Asia 21',
          world_speed: 2, map_size: 401, server_timezone: 'Asia/Taipei', participant_count: 1
        }], error: null };
        if (name === 'get_travian_operation_dashboard') return { data: dashboard, error: null };
        if (name === 'save_travian_operation_planning') {
          window.__opsPlanningSave = args;
          return { data: { saved: true, participants_updated: 1 }, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__opsTestCalls = calls;
    window.supabase = { createClient: () => fakeClient };
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await expect(page.locator('#opsOperationsList')).toContainText('QA Wave Test');
  await page.locator('[data-open-operation="operation-1"]').click();
  await expect(page.locator('#opsPlannerPanel')).toBeVisible();

  await page.locator('#opsTaskLabel').fill('第一波破牆');
  await page.locator('#opsTaskType').selectOption('破牆');
  await page.locator('#opsTaskTarget').fill('85|105');
  await page.locator('#opsTaskArrival').fill('2026-12-20T23:00');
  await page.locator('#opsTaskForm button[type="submit"]').click();
  await expect(page.locator('#opsTasksList .ops-task-card')).toHaveCount(1);

  const source = page.locator('[data-add-source]');
  await source.selectOption('participant-1::-20|35');
  const unit = page.locator('[data-add-unit]');
  await expect(unit.locator('option[value="rams"]')).toHaveCount(1);
  await page.locator('[data-add-role]').selectOption('破牆');
  await unit.selectOption('rams');
  await page.locator('[data-add-assignment]').click();
  await expect(page.locator('#opsTasksList')).toContainText('QA Player · -20|35');
  await expect(page.locator('#opsTasksList')).toContainText('衝撞車');

  await page.setViewportSize({ width: 390, height: 844 });
  const assignmentLayout = await page.locator('.ops-assignment-row').first().evaluate(row => {
    const main = row.querySelector('.ops-assignment-main');
    const remove = row.querySelector('[data-remove-assignment]');
    return {
      rowWidth: row.getBoundingClientRect().width,
      mainWidth: main.getBoundingClientRect().width,
      removeWidth: remove.getBoundingClientRect().width,
      alignItems: getComputedStyle(row).alignItems,
      flexDirection: getComputedStyle(row).flexDirection
    };
  });
  expect(assignmentLayout.alignItems).toBe('stretch');
  expect(assignmentLayout.flexDirection).toBe('column');
  expect(assignmentLayout.mainWidth).toBeGreaterThan(assignmentLayout.rowWidth * 0.85);
  expect(assignmentLayout.removeWidth).toBeLessThan(140);

  await page.locator('#opsPublishPlanning').click();
  await page.waitForTimeout(250);
  const saveDiagnostics = await page.evaluate(() => ({
    saved: Boolean(window.__opsPlanningSave),
    status: document.querySelector('#opsStatus')?.textContent || '',
    buttonDisabled: Boolean(document.querySelector('#opsPublishPlanning')?.disabled),
    taskCount: document.querySelectorAll('#opsTasksList .ops-task-card').length
  }));
  expect(saveDiagnostics.saved, JSON.stringify(saveDiagnostics)).toBe(true);
  const saved = await page.evaluate(() => window.__opsPlanningSave);
  expect(saved.p_planning_payload.tasks).toHaveLength(1);
  expect(saved.p_planning_payload.tasks[0].assignments[0]).toMatchObject({
    participantId: 'participant-1', sourceCoord: '-20|35',
    role: '破牆', slowestUnitKey: 'rams'
  });
  expect(saved.p_participant_plans).toHaveLength(1);
  expect(saved.p_participant_plans[0].plan_payload.tasks[0]).toMatchObject({
    role: '破牆', sourceCoord: '-20|35', targetCoord: '85|105',
    slowestUnitLabel: '衝撞車', estimated: true
  });
  expect(JSON.stringify(saved)).not.toContain('remainingTroop');
  expect(JSON.stringify(saved)).not.toContain('availableTroops');
});


test('Commander can permanently delete a whole operation after one confirmation', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    let deleted = false;
    const calls = [];
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: { id: 'commander-1' } }, error: null }),
        getSession: async () => ({ data: { session: { user: { id: 'commander-1' } } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args) => {
        calls.push({ name, args });
        if (name === 'list_travian_operations') return { data: deleted ? [] : [{
          id: 'operation-delete-1', operation_name: 'QA Delete Test',
          server_label: 'Asia 21', world_speed: 2, participant_count: 3
        }], error: null };
        if (name === 'delete_travian_operation') {
          deleted = true;
          return { data: { deleted: true, operation_id: args.p_operation_id }, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__opsDeleteCalls = calls;
    window.supabase = { createClient: () => fakeClient };
  });
  const dialogs = [];
  page.on('dialog', async dialog => {
    dialogs.push(dialog.message());
    await dialog.accept();
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await expect(page.locator('#opsOperationsList')).toContainText('QA Delete Test');
  const deleteButton = page.locator('[data-delete-operation="operation-delete-1"]');
  await expect(deleteButton).toContainText('刪除作戰');
  const deleteAppearance = await deleteButton.evaluate(el => {
    const style = getComputedStyle(el);
    const matches = [];
    const scan = rules => {
      for (const rule of rules) {
        if (rule.selectorText) {
          try { if (el.matches(rule.selectorText)) matches.push({ selector: rule.selectorText, color: rule.style.color, background: rule.style.background, border: rule.style.border, important: ['color','background','border'].map(k => rule.style.getPropertyPriority(k)) }); } catch {}
        } else if (rule.cssRules) scan(rule.cssRules);
      }
    };
    for (const sheet of document.styleSheets) { try { scan(sheet.cssRules); } catch {} }
    return { bodyClass: document.body.className, className: el.className, inlineStyle: el.getAttribute('style'),
      dangerToken: getComputedStyle(document.documentElement).getPropertyValue('--tt-theme-danger'),
      color: style.color, backgroundColor: style.backgroundColor, backgroundImage: style.backgroundImage,
      borderColor: style.borderColor, matches: matches.filter(x => x.color || x.background || x.border).slice(-35) };
  });
  expect(deleteAppearance.color, JSON.stringify(deleteAppearance)).toBe('rgb(225, 139, 121)');

  await deleteButton.click();
  await expect(page.locator('#opsOperationsList')).toContainText('尚未建立作戰計畫');
  expect(dialogs).toHaveLength(1);
  expect(dialogs[0]).toContain('QA Delete Test');
  expect(dialogs[0]).toContain('無法復原');
  expect(dialogs[0]).toContain('專屬網址將立即失效');
  const deletion = await page.evaluate(() => window.__opsDeleteCalls.find(call =>
    call.name === 'delete_travian_operation'
  ));
  expect(deletion.args).toEqual({ p_operation_id: 'operation-delete-1' });
  await expect(page.locator('#opsStatus')).toContainText('已永久刪除');
});

test('Commander can view the exact original private link and keep it available after reload without rotating it', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  const originalToken = 'b'.repeat(64);
  const originalUrl = 'http://127.0.0.1:4173/#alliance/' + originalToken;
  await page.addInitScript((token) => {
    const participant = {
      participant_id: 'participant-legacy-1',
      display_name: '阿勇',
      revoked: false,
      profile_payload: { villages: [] },
      army_payload: { villages: [] },
      plan_payload: {},
      report_updated_at: null
    };
    const operation = {
      id: 'operation-links-1',
      operation_name: 'NT 聯盟作戰',
      server_label: 'Asia 21 ×2',
      world_speed: 2,
      map_size: 401,
      server_timezone: 'UTC'
    };
    const calls = [];
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: { id: 'commander-link-owner' } }, error: null }),
        getSession: async () => ({ data: { session: { user: { id: 'commander-link-owner' } } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args) => {
        calls.push({ name, args });
        if (name === 'list_travian_operations') return { data: [{
          id: operation.id,
          operation_name: operation.operation_name,
          server_label: operation.server_label,
          world_speed: 2,
          participant_count: 1
        }], error: null };
        if (name === 'get_travian_operation_dashboard') return { data: {
          operation,
          participants: [participant],
          planning_payload: { tasks: [] }
        }, error: null };
        if (name === 'verify_travian_operation_participant_token') {
          return args.p_participant_id === participant.participant_id && args.p_token === token
            ? { data: { verified: true, participant_id: participant.participant_id, display_name: participant.display_name }, error: null }
            : { data: null, error: { message: 'ORIGINAL_LINK_DOES_NOT_MATCH_PARTICIPANT' } };
        }
        return { data: null, error: null };
      }
    };
    window.__privateLinkRecoveryCalls = calls;
    window.supabase = { createClient: () => fakeClient };
  }, originalToken);

  const dialogs = [];
  page.on('dialog', async dialog => {
    dialogs.push({ type: dialog.type(), message: dialog.message() });
    if (dialog.type() === 'prompt') await dialog.accept(originalUrl);
    else await dialog.accept();
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await page.locator('[data-open-operation="operation-links-1"]').click();

  const memberRow = page.locator('#opsParticipantsTable tr').filter({ hasText: '阿勇' });
  await expect(memberRow.locator('[data-register-original-link="participant-legacy-1"]')).toBeVisible();
  await expect(memberRow.locator('[data-regenerate-participant-link]')).toHaveCount(0);
  await memberRow.locator('[data-register-original-link="participant-legacy-1"]').click();

  await expect(memberRow.locator('[data-view-participant-link="participant-legacy-1"]')).toBeVisible();
  const verifyCall = await page.evaluate(() => window.__privateLinkRecoveryCalls.find(call =>
    call.name === 'verify_travian_operation_participant_token'
  ));
  expect(verifyCall.args).toEqual({
    p_participant_id: 'participant-legacy-1',
    p_token: originalToken
  });
  expect(dialogs).toHaveLength(1);
  expect(dialogs[0].type).toBe('prompt');
  expect(dialogs[0].message).toContain('不會產生新網址');

  await memberRow.locator('[data-view-participant-link="participant-legacy-1"]').click();
  const visibleOriginalUrl = memberRow.locator('[data-private-link-detail]');
  await expect(visibleOriginalUrl).toBeVisible();
  await expect(visibleOriginalUrl).toContainText(originalUrl);
  await expect(visibleOriginalUrl.locator('[data-copy-original-link="participant-legacy-1"]')).toBeVisible();

  const stored = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith('ttAllianceOpsPrivateLinks:'));
    return key ? JSON.parse(localStorage.getItem(key) || '{}') : {};
  });
  expect(stored['participant-legacy-1']).toMatchObject({
    operation_id: 'operation-links-1',
    token: originalToken,
    url: originalUrl
  });

  const rotationCalls = await page.evaluate(() => window.__privateLinkRecoveryCalls.filter(call =>
    call.name.includes('rotate_travian_operation_participant_token')
  ));
  expect(rotationCalls).toHaveLength(0);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await page.locator('[data-open-operation="operation-links-1"]').click();
  const restoredRow = page.locator('#opsParticipantsTable tr').filter({ hasText: '阿勇' });
  await expect(restoredRow.locator('[data-view-participant-link="participant-legacy-1"]')).toBeVisible();
  await expect(restoredRow.locator('[data-register-original-link]')).toHaveCount(0);
  await restoredRow.locator('[data-view-participant-link="participant-legacy-1"]').click();
  await expect(restoredRow.locator('[data-private-link-detail]')).toContainText(originalUrl);
});

