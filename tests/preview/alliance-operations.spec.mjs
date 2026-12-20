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
  const opsSurfaceBackground = await page.locator('#opsSetupPanel')
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(opsSurfaceBackground).toContain('rgb(59, 44, 34)');
  const opsPageCanvas = await page.locator('#allianceOpsPage')
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(opsPageCanvas).toContain('rgb(41, 32, 25)');
  await expect(page.locator('#opsCreateForm')).toBeAttached();
  await expect(page.locator('#opsSetupPanel')).toHaveClass(/card/);
  await expect(page.locator('#opsNewParticipantNames')).toBeAttached();
  await expect(page.locator('#opsOperationName')).toBeAttached();
  await expect(page.locator('#opsServerTimezone')).toBeAttached();
  await expect(page.locator('#opsGate')).toBeVisible();
  await expect(page.locator('#opsCommanderPanel')).toBeHidden();
  await expect(page.locator('#opsParticipantNames')).toHaveCount(0);
  await expect(page.locator('#opsAddParticipants')).toBeAttached();
  await expect(page.locator('#opsCalculatePlan')).toBeAttached();
  await expect(page.locator('#opsPublishPlanning')).toBeDisabled();
  await expect(page.locator('#opsVillageCards')).toBeAttached();
  await expect(page.locator('#opsArmyRaw')).toHaveCount(0);

  const setupCardBackground = await page.locator('#opsSetupPanel')
    .evaluate(el => getComputedStyle(el).backgroundImage);
  expect(setupCardBackground).toContain('rgb(59, 44, 34)');

  await expect(page.locator('#opsDashboardPanel')).toBeHidden();
  await expect(page.locator('#opsInviteStep')).toBeAttached();
  await expect(page.locator('#opsReportsStep')).toBeAttached();
  await expect(page.locator('#opsPlannerPanel')).toBeAttached();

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

test('Private member portal shows one English village report form and submits tribe-specific troops and siege engines', async ({ page, context }) => {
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
            operation: { operation_name: 'QA Alliance Operation', server_label: 'Asia 21', world_speed: 2, map_size: 401, server_timezone: 'UTC' },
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
    window.__travianSupabaseClient = fakeClient;
  });
  const token = 'a'.repeat(64);
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.evaluate(value => { location.hash = 'alliance/' + value; }, token);
  await expect(page.locator('html')).toHaveClass(/alliance-participant-portal/);
  await page.waitForTimeout(100);
  const participantPortalDiagnostic = await page.evaluate(() => ({
    hash: location.hash,
    htmlClass: document.documentElement.className,
    pageLanguage: document.documentElement.lang,
    loadingText: document.querySelector('#opsParticipantLoading')?.textContent || '',
    statusText: document.querySelector('#opsStatus')?.textContent || '',
    contentHidden: Boolean(document.querySelector('#opsParticipantContent')?.hidden),
    rpcCalls: window.__opsTestCalls?.map(call => call.name) || [],
    sharedClientReady: Boolean(window.__travianSupabaseClient?.rpc)
  }));
  await expect(page.locator('#opsParticipantContent'), JSON.stringify(participantPortalDiagnostic)).toBeVisible();
  expect(await page.locator('#opsParticipantPanel').evaluate(el => el.parentElement.id)).toBe('allianceOpsPage');
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await expect(page.locator('#opsParticipantTitle')).toHaveText('QA Alliance Operation');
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

  const village = page.locator('#opsVillageCards [data-village-card]').first();
  await expect(page.locator('#opsVillageCards [data-village-card]')).toHaveCount(1);
  await expect(page.locator('#opsAddVillage')).toHaveCount(0);
  await expect(village.locator('[data-village-card-title]')).toHaveCount(0);
  await expect(village.locator('.ops-village-card-head')).toHaveCount(0);
  await expect(village).toContainText('Attack Village Coordinates');
  await expect(village).toContainText('Tournament Square Level');
  await expect(village).toContainText('Hero Boots');
  await expect(village).toContainText('Attack Troop Counts');
  await expect(village).toContainText('Siege Engine Counts');
  await expect(page.locator('#opsSubmitReport')).toHaveText('Submit Report');
  await expect(page.locator('#opsParticipantPlan')).toContainText('The commander has not published your personal operation plan yet.');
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

  await expect(page.locator('#opsStatus')).toContainText('submitted successfully');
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


test('Private operation plan shows dated send and arrival times, live countdown, source village and a normal-attack game send button', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.clock.install({ time: new Date('2026-12-21T00:58:00.000Z') });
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
            operation: {
              operation_name: 'QA Send Countdown',
              server_label: 'Asia 21',
              world_speed: 2,
              map_size: 401,
              server_timezone: 'Asia/Taipei'
            },
            participant: {
              display_name: 'QA Attacker',
              profile_payload: { villages: [] },
              army_payload: { villages: [] },
              plan_payload: {
                tasks: [{
                  attackOrder: 1,
                  targetName: 'Enemy Capital',
                  targetCoord: '11|24',
                  sourceCoord: '-59|83',
                  attackType: '假攻',
                  role: '破牆',
                  slowestUnitKey: 'catapults',
                  slowestUnitLabel: '投石車',
                  travelLabel: '05:49:03',
                  sendAt: '2026-12-21 09:00:00',
                  arrivalAt: '2026-12-21 09:19:59',
                  sendAtIso: '2026-12-21T01:00:00.000Z',
                  arrivalAtIso: '2026-12-21T01:19:59.000Z',
                  arrivalOffsetSeconds: -1,
                  estimated: true
                }]
              }
            }
          }, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__opsTestCalls = calls;
    window.__openedSendUrl = '';
    window.open = url => {
      window.__openedSendUrl = String(url);
      return { closed: false, focus() {} };
    };
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });

  const token = 'b'.repeat(64);
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.evaluate(value => { location.hash = 'alliance/' + value; }, token);
  await expect(page.locator('#opsParticipantContent')).toBeVisible();

  const task = page.locator('#opsParticipantPlan [data-participant-plan-task="0"]');
  await expect(task).toContainText('Enemy Capital');
  await expect(task).toContainText('Fake Attack');
  await expect(task).toContainText('Source Village: -59|83');
  await expect(task.locator('.ops-plan-time-cell').nth(0)).toContainText('Send Date (Server)');
  await expect(task.locator('.ops-plan-time-cell').nth(0)).toContainText('2026-12-21');
  await expect(task.locator('.ops-plan-time-cell').nth(0)).toContainText('09:00:00');
  await expect(task.locator('.ops-plan-time-cell').nth(1)).toContainText('Arrival Date (Server)');
  await expect(task.locator('.ops-plan-time-cell').nth(1)).toContainText('09:19:59');
  await expect(task).not.toContainText('Taiwan:');
  const countdown = task.locator('[data-plan-send-countdown]');
  await expect(task.locator('.ops-plan-countdown-row')).toContainText('Time until send (Server)');
  await expect(countdown).toHaveText('00:02:00');

  await page.setViewportSize({ width: 390, height: 844 });
  const sendButton = task.locator('[data-participant-plan-send="0"]');
  await expect(sendButton).toBeVisible();
  await expect(sendButton).toHaveText('🚀 Send');
  await sendButton.click();

  const openedUrl = await page.evaluate(() => window.__openedSendUrl);
  const sendUrl = new URL(openedUrl);
  expect(sendUrl.origin).toBe('https://ts21.x2.asia.travian.com');
  expect(sendUrl.pathname).toBe('/build.php');
  expect(sendUrl.searchParams.get('id')).toBe('168');
  expect(sendUrl.searchParams.get('tt')).toBe('2');
  expect(sendUrl.searchParams.get('x')).toBe('11');
  expect(sendUrl.searchParams.get('y')).toBe('24');
  expect(sendUrl.searchParams.get('eventType')).toBe('3');
  expect(sendUrl.searchParams.get('c')).toBe('3');
  expect(sendUrl.searchParams.get('gid')).toBe('16');
  expect(sendUrl.searchParams.has('troop[t1]')).toBe(false);

  await page.clock.fastForward(125_000);
  await expect(countdown).toHaveText('Send time reached');
});


test('Commander creates the operation first, then bulk-invites allies with one private link per name', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const participants = [];
    const dashboard = {
      operation: {
        id: 'operation-invite-flow', operation_name: 'NT WW Operation',
        server_label: 'Asia 21 ×2', world_speed: 2, map_size: 401,
        server_timezone: 'Asia/Taipei', status: 'collecting'
      },
      planning_payload: { schemaVersion: 2, targets: [], assignments: [], desiredArrivalAt: '' },
      participants
    };
    const calls = [];
    let inviteIndex = 0;
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: { id: 'commander-invite-flow' } }, error: null }),
        getSession: async () => ({ data: { session: { user: { id: 'commander-invite-flow' } } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args) => {
        calls.push({ name, args });
        if (name === 'list_travian_operations') return { data: [], error: null };
        if (name === 'create_travian_operation') {
          window.__createdOperationArgs = args;
          return { data: { operation_id: 'operation-invite-flow', participants: [] }, error: null };
        }
        if (name === 'get_travian_operation_dashboard') return { data: dashboard, error: null };
        if (name === 'add_travian_operation_participant') {
          inviteIndex += 1;
          const token = String(inviteIndex).repeat(64);
          const participant = {
            participant_id: 'invite-' + inviteIndex,
            display_name: args.p_display_name,
            token,
            revoked: false,
            report_updated_at: null,
            profile_payload: { villages: [] },
            army_payload: { villages: [] },
            plan_payload: { tasks: [] }
          };
          participants.push(participant);
          return { data: participant, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__opsInviteCalls = calls;
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await expect(page.locator('#opsDashboardPanel')).toBeHidden();
  await page.locator('#opsOperationName').fill('NT WW Operation');
  await page.locator('#opsCreateOperation').click();
  const dashboardDiagnostic = await page.evaluate(() => ({
    commanderHidden: document.querySelector('#opsCommanderPanel')?.hidden,
    dashboardHidden: document.querySelector('#opsDashboardPanel')?.hidden,
    gateMessage: document.querySelector('#opsGateMessage')?.textContent,
    status: document.querySelector('#opsStatus')?.textContent,
    calls: window.__opsInviteCalls?.map(call => call.name) || [],
    clientReady: Boolean(window.__travianSupabaseClient?.rpc)
  }));
  await expect(page.locator('#opsDashboardPanel'), JSON.stringify(dashboardDiagnostic)).toBeVisible();

  const createdArgs = await page.evaluate(() => window.__createdOperationArgs);
  expect(createdArgs.p_operation_name).toBe('NT WW Operation');
  expect(createdArgs.p_participants).toEqual([]);
  await expect(page.locator('#opsInviteStep')).toBeVisible();
  await expect(page.locator('#opsNewParticipantNames')).toBeVisible();

  await page.locator('#opsNewParticipantNames').fill('阿勇\nHoward\n盟友 C');
  await page.locator('#opsAddParticipants').click();

  await expect(page.locator('#opsParticipantsTable tr')).toHaveCount(3);
  await expect(page.locator('#opsGeneratedLinks .ops-link-row')).toHaveCount(3);
  await expect(page.locator('#opsGeneratedLinks')).toContainText('阿勇');
  await expect(page.locator('#opsGeneratedLinks')).toContainText('Howard');
  await expect(page.locator('#opsGeneratedLinks')).toContainText('盟友 C');

  const savedLinks = await page.locator('#opsGeneratedLinks .ops-link-row small').allTextContents();
  expect(savedLinks).toHaveLength(3);
  expect(new Set(savedLinks).size).toBe(3);
  expect(savedLinks.every(url => url.includes('#alliance/'))).toBe(true);

  const inviteCalls = await page.evaluate(() => window.__opsInviteCalls.filter(call => call.name === 'add_travian_operation_participant'));
  expect(inviteCalls.map(call => call.args.p_display_name)).toEqual(['阿勇', 'Howard', '盟友 C']);
  expect(await page.locator('#opsPlanSource option').count()).toBe(1);
  await expect(page.locator('#opsReportReadyCount')).toHaveText('0');
});


test('Commander can paste one shared target order, add each ally once and schedule wall breakers one second early', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const makeParticipant = (id, name) => ({
      participant_id: id,
      display_name: name,
      revoked: false,
      report_updated_at: '2026-12-20T12:00:00.000Z',
      profile_payload: { villages: [{ coord: '-20|35', arenaLevel: 20, artifactBoots: 'large' }] },
      army_payload: { villages: [{
        coord: '-20|35', tribe: 'germanic',
        attackTroops: { club1: 9000, knight1: 5000 }, rams: 300, catapults: 50
      }] },
      plan_payload: { tasks: [] }
    });
    const participants = [
      makeParticipant('participant-breaker', 'Wall Breaker'),
      makeParticipant('participant-main', 'Main Attacker')
    ];
    const dashboard = {
      operation: {
        id: 'operation-shared-1', operation_name: 'QA Shared Target Test', server_label: 'Asia 21',
        world_speed: 2, map_size: 401, server_timezone: 'Asia/Taipei', status: 'collecting'
      },
      planning_payload: { schemaVersion: 2, targets: [], assignments: [], desiredArrivalAt: '' },
      participants
    };
    const calls = [];
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: { id: 'commander-shared-1' } }, error: null }),
        getSession: async () => ({ data: { session: { user: { id: 'commander-shared-1' } } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args) => {
        calls.push({ name, args });
        if (name === 'list_travian_operations') return { data: [{
          id: 'operation-shared-1', operation_name: 'QA Shared Target Test', server_label: 'Asia 21',
          world_speed: 2, map_size: 401, server_timezone: 'Asia/Taipei', participant_count: 2
        }], error: null };
        if (name === 'get_travian_operation_dashboard') return { data: dashboard, error: null };
        if (name === 'save_travian_operation_planning') {
          window.__opsPlanningSave = args;
          return { data: { saved: true, participants_updated: 2 }, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__opsTestCalls = calls;
    window.__refreshMainAttackerReport = () => {
      const participant = dashboard.participants.find(row => row.participant_id === 'participant-main');
      participant.profile_payload.villages[0].arenaLevel = 15;
      participant.report_updated_at = '2026-12-20T13:00:00.000Z';
    };
    window.supabase = { createClient: () => fakeClient };
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await expect(page.locator('#opsOperationsList')).toContainText('QA Shared Target Test');
  await page.locator('[data-open-operation="operation-shared-1"]').click();
  const pressFeedbackButton=page.locator('#opsRefreshDashboard');
  await pressFeedbackButton.hover();
  await page.mouse.down();
  const pressedTransform=await pressFeedbackButton.evaluate(el=>getComputedStyle(el).transform);
  expect(pressedTransform).not.toBe('none');
  await page.mouse.up();
  const plannerDiagnostic = await page.evaluate(() => ({
    commanderHidden: document.querySelector('#opsCommanderPanel')?.hidden,
    dashboardHidden: document.querySelector('#opsDashboardPanel')?.hidden,
    plannerHidden: document.querySelector('#opsPlannerPanel')?.hidden,
    gateMessage: document.querySelector('#opsGateMessage')?.textContent,
    status: document.querySelector('#opsStatus')?.textContent,
    calls: window.__opsTestCalls?.map(call => call.name) || [],
    clientReady: Boolean(window.__travianSupabaseClient?.rpc)
  }));
  await expect(page.locator('#opsTargetStep')).toBeVisible();
  await expect(page.locator('#opsTargetPaste')).toBeVisible();
  await expect(page.locator('#opsPlanArrival')).toBeVisible();
  await expect(page.locator('#opsPlannerPanel'), JSON.stringify(plannerDiagnostic)).toBeVisible();
  await expect(page.locator('#opsTaskForm')).toHaveCount(0);
  await expect(page.locator('#opsPlanArrival')).toHaveAttribute('lang', 'en-GB');
  await expect(page.locator('.ops-workflow-steps button').first()).toContainText('01');
  const workflowNavColumns = await page.locator('.ops-workflow-steps').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(workflowNavColumns).toBe(4);
  const workflowOrder = await page.evaluate(() => ['opsTargetStep','opsInviteStep','opsReportsStep','opsPlannerPanel']
    .map(id => [...document.querySelectorAll('#opsDashboardPanel > *')].indexOf(document.getElementById(id))));
  expect(workflowOrder).toEqual([...workflowOrder].sort((a,b)=>a-b));
  expect(workflowOrder.every(index => index >= 0)).toBe(true);
  await expect(page.locator('#opsPlanArrival')).toHaveAttribute('step', '1');

  const parserAvailable = await page.evaluate(() => typeof window.__ttParseAttackTargets);
  expect(parserAvailable).toBe('function');

  await page.locator('#opsTargetPaste').fill([
    'Player: Enemy A',
    'Village: Village Alpha',
    'Population: 1234',
    '(-40|50)',
    'Player: Enemy B',
    'Village: Village Beta',
    'Population: 1000',
    '(85|105)'
  ].join('\n'));
  await page.locator('#opsParseTargets').click();
  await expect(page.locator('#opsSharedTargetsList [data-shared-target]')).toHaveCount(2);
  await expect(page.locator('#opsSharedTargetsList')).toContainText('Village Alpha');
  await expect(page.locator('#opsSharedTargetsList')).toContainText('Village Beta');

  const targetIdsBeforeReorder = await page.locator('#opsSharedTargetsList [data-shared-target]').evaluateAll(rows => rows.map(row => row.dataset.sharedTarget));
  await page.locator('[data-move-target="up"]').last().click();
  const targetIdsAfterReorder = await page.locator('#opsSharedTargetsList [data-shared-target]').evaluateAll(rows => rows.map(row => row.dataset.sharedTarget));
  expect(targetIdsAfterReorder).toEqual([targetIdsBeforeReorder[1], targetIdsBeforeReorder[0]]);
  await expect(page.locator('#opsSharedTargetsList')).toContainText('Village Beta');
  await expect(page.locator('#opsSharedTargetsList .ops-target-order').first()).toHaveText('01');

  await page.locator('#opsPlanArrival').fill('2026-12-20T23:00:00');
  await page.locator('#opsPlanArrival').dispatchEvent('change');

  await expect(page.locator('#opsPlanAttackType')).toHaveCount(0);
  const targetWaveTypes = page.locator('#opsSharedTargetsList [data-toggle-target-type]');
  await expect(targetWaveTypes).toHaveCount(2);
  await expect(targetWaveTypes.nth(0)).toContainText('真波');
  await expect(targetWaveTypes.nth(1)).toContainText('真波');
  const waveControlBeforeVillageName = await page.locator('#opsSharedTargetsList [data-shared-target]').first().evaluate(row => {
    const waveButton = row.querySelector('[data-toggle-target-type]');
    const villageName = row.querySelector('.ops-shared-target-main');
    return Boolean(waveButton && villageName && (waveButton.compareDocumentPosition(villageName) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  expect(waveControlBeforeVillageName).toBe(true);
  await targetWaveTypes.nth(0).click();
  await expect(page.locator('#opsSharedTargetsList [data-toggle-target-type]').nth(0)).toContainText('假攻');
  await expect(page.locator('#opsSharedTargetsList [data-toggle-target-type]').nth(1)).toContainText('真波');
  await page.locator('#opsPlanSource').selectOption('participant-breaker::-20|35');
  await page.locator('#opsPlanRole').selectOption('破牆');
  await page.locator('#opsPlanSlowest').selectOption('rams');
  await page.locator('#opsAddPlanSource').click();

  await page.locator('#opsPlanSource').selectOption('participant-main::-20|35');
  await page.locator('#opsPlanRole').selectOption('主攻');
  await page.locator('#opsPlanSlowest').selectOption('rams');
  await page.locator('#opsAddPlanSource').click();

  await expect(page.locator('#opsPlanAssignments [data-plan-assignment]')).toHaveCount(2);
  await expect(page.locator('#opsPlanAssignments .ops-assignment-schedule tbody tr')).toHaveCount(4);
  await expect(page.locator('#opsPlanAssignments')).toContainText('Wall Breaker');
  await expect(page.locator('#opsPlanAssignments')).toContainText('Main Attacker');
  await expect(page.locator('#opsPlanAssignments')).toContainText('1 second before main attack');
  await expect(page.locator('#opsPlanAssignments [data-plan-assignment-field="attackType"]')).toHaveCount(0);
  await expect(page.locator('#opsPlanAttackType')).toHaveCount(0);
  await expect(page.locator('#opsSharedTargetsList [data-toggle-target-type]').nth(0)).toContainText('假攻');
  await expect(page.locator('#opsSharedTargetsList [data-toggle-target-type]').nth(1)).toContainText('真波');

  const breakerRow = page.locator('[data-plan-assignment]').filter({ hasText: 'Wall Breaker' }).locator('tbody tr').first();
  const mainRow = page.locator('[data-plan-assignment]').filter({ hasText: 'Main Attacker' }).locator('tbody tr').first();
  const breakerTimes = (await breakerRow.locator('td').allTextContents()).slice(1);
  const mainTimes = (await mainRow.locator('td').allTextContents()).slice(1);
  expect(breakerTimes[1]).toContain('2026-12-20 22:59:59');
  expect(mainTimes[1]).toContain('2026-12-20 23:00:00');
  const breakerSend = breakerTimes[0].match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/)?.[0];
  const mainSend = mainTimes[0].match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/)?.[0];
  expect(new Date(breakerSend.replace(' ', 'T') + '+08:00').getTime()).toBe(new Date(mainSend.replace(' ', 'T') + '+08:00').getTime() - 1000);

  // Refreshing ally reports must update participant data without replacing the unsaved plan
  // with the older cloud planning_payload (which is deliberately empty in this fixture).
  await page.evaluate(() => window.__refreshMainAttackerReport());
  await page.locator('#opsRefreshDashboard').click();
  await expect(page.locator('#opsStatus')).toContainText('未發布的作戰計畫已保留');
  await expect(page.locator('#opsSharedTargetCount')).toHaveText('2');
  await expect(page.locator('#opsSharedTargetsList [data-shared-target]')).toHaveCount(2);
  await expect(page.locator('#opsPlanArrival')).toHaveValue('2026-12-20T23:00');
  await expect(page.locator('#opsPlanAssignments [data-plan-assignment]')).toHaveCount(2);
  await expect(page.locator('#opsPlanAssignments')).toContainText('競技場 Lv.15');
  await expect(page.locator('#opsPlanAttackType')).toHaveCount(0);
  await expect(page.locator('#opsSharedTargetsList [data-toggle-target-type]').nth(0)).toContainText('假攻');
  await expect(page.locator('#opsSharedTargetsList [data-toggle-target-type]').nth(1)).toContainText('真波');
  await expect(page.locator('#opsPublishPlanning')).toBeDisabled();
  await expect(page.locator('#opsPlanningStatus')).toContainText('請重新試算後再發布');

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#opsSharedTargetsList [data-toggle-target-type]').nth(0)).toBeVisible();
  await expect(page.locator('#opsSharedTargetsList [data-toggle-target-type]').nth(1)).toBeVisible();
  const assignmentCard = page.locator('#opsPlanAssignments [data-plan-assignment]').first();
  await expect(assignmentCard).toBeVisible();
  const scheduleWidth = await assignmentCard.locator('.ops-assignment-schedule-wrap').evaluate(el => el.scrollWidth);
  const visibleWidth = await assignmentCard.locator('.ops-assignment-schedule-wrap').evaluate(el => el.clientWidth);
  expect(scheduleWidth).toBeGreaterThanOrEqual(visibleWidth);

  await expect(page.locator('#opsPublishPlanning')).toBeDisabled();
  await page.locator('#opsCalculatePlan').click();
  await expect(page.locator('#opsPublishPlanning')).toBeEnabled();
  await expect(page.locator('#opsPlanningStatus')).toContainText('試算完成');
  await page.locator('#opsPublishPlanning').click();
  await expect.poll(async () => Boolean(await page.evaluate(() => window.__opsPlanningSave))).toBe(true);
  const saved = await page.evaluate(() => window.__opsPlanningSave);
  expect(saved.p_planning_payload.schemaVersion).toBe(2);
  expect(Object.hasOwn(saved.p_planning_payload,'attackType')).toBe(false);
  expect(saved.p_planning_payload.assignments.every(assignment => !Object.hasOwn(assignment, 'attackType'))).toBe(true);
  expect(saved.p_planning_payload.targets).toHaveLength(2);
  expect(saved.p_planning_payload.targets.map(target => target.isTrue)).toEqual([false,true]);
  expect(saved.p_planning_payload.targets[0].name).toBe('Village Beta');
  expect(saved.p_planning_payload.breachLeadSeconds).toBe(1);
  expect(saved.p_planning_payload.assignments).toHaveLength(2);
  expect(saved.p_planning_payload.assignments.find(a => a.role === '破牆').targets[0].arrivalOffsetSeconds).toBe(-1);
  expect(saved.p_planning_payload.assignments.find(a => a.role === '主攻').targets[0].arrivalOffsetSeconds).toBe(0);
  expect(saved.p_participant_plans).toHaveLength(2);
  const breakerPlan = saved.p_participant_plans.find(p => p.participant_id === 'participant-breaker').plan_payload.tasks;
  const mainPlan = saved.p_participant_plans.find(p => p.participant_id === 'participant-main').plan_payload.tasks;
  expect(breakerPlan).toHaveLength(2);
  expect(mainPlan).toHaveLength(2);
  expect(breakerPlan.map(task => task.attackType)).toEqual(['假攻','真波']);
  expect(mainPlan.map(task => task.attackType)).toEqual(['假攻','真波']);
  expect(breakerPlan[0]).toMatchObject({ attackOrder: 1, role: '破牆', targetName: 'Village Beta', arrivalOffsetSeconds: -1, estimated: true });
  expect(mainPlan[0]).toMatchObject({ attackOrder: 1, role: '主攻', targetName: 'Village Beta', arrivalOffsetSeconds: 0, estimated: true });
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

