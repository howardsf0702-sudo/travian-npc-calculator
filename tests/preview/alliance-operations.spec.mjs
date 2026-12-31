import { test, expect } from '@playwright/test';

test('Existing GetterTools importer preserves each task Start village for alliance export', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  const parsed = await page.evaluate(() => window.__ttParseGetterTasks(
    'Attack | Start Village (-20|35) | Enemy Alpha (-40|50) | Tue 22/12/26 22:00:00 | 23:00:00'
  ));
  expect(parsed).toHaveLength(1);
  expect(parsed[0].sourceCoord).toEqual({ x: -20, y: 35 });
  expect(parsed[0].coord).toEqual({ x: -40, y: 50 });
  expect(parsed[0].isTrue).toBe(true);
});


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
  await expect(page.locator('#opsCreateForm')).toHaveCount(0);
  await expect(page.locator('#opsSetupPanel')).toHaveClass(/card/);
  await expect(page.locator('#opsSetupPanel')).toContainText('從突襲計畫匯入作戰');
  await expect(page.locator('#atkExportAlliancePlan')).toBeAttached();
  await expect(page.locator('#opsNewParticipantNames')).toBeAttached();
  await expect(page.locator('#opsOperationName')).toHaveCount(0);
  await expect(page.locator('#opsGate')).toBeVisible();
  await expect(page.locator('#opsCommanderPanel')).toBeHidden();
  await expect(page.locator('#opsParticipantNames')).toHaveCount(0);
  await expect(page.locator('#opsAddParticipants')).toBeAttached();
  await expect(page.locator('#opsCalculatePlan')).toBeHidden();
  await expect(page.locator('#opsPublishPlanning')).toBeHidden();
  await expect(page.locator('#opsTargetStep')).toBeHidden();
  await expect(page.locator('#opsPlannerPanel')).toBeHidden();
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

test('V800 Alliance Operations handles a missing auth session, opens cloud login and refreshes after sign-in', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    let session = null;
    const listeners = [];
    const fakeClient = {
      auth: {
        // getUser deliberately reproduces the Supabase AuthSessionMissingError seen in the field.
        getUser: async () => ({ data: { user: null }, error: { message: 'Auth session missing!' } }),
        getSession: async () => ({ data: { session }, error: null }),
        onAuthStateChange: callback => {
          listeners.push(callback);
          return { data: { subscription: { unsubscribe() {} } } };
        }
      },
      rpc: async name => {
        if (name === 'list_travian_operations') return { data: [], error: null };
        return { data: null, error: null };
      }
    };
    window.__opsSignInForTest = user => {
      session = { user };
      const operationsListener = listeners.find(callback => callback.toString().includes("['SIGNED_IN','SIGNED_OUT','USER_UPDATED']"));
      operationsListener?.('SIGNED_IN', session);
    };
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();

  await expect(page.locator('#opsGate')).toBeVisible();
  await expect(page.locator('#opsGateMessage')).toContainText('尚未登入');
  await expect(page.locator('#opsGateMessage')).not.toContainText('Auth session missing!');
  const loginEntry = page.locator('#opsOpenCloudLogin');
  await expect(loginEntry).toBeVisible();
  await loginEntry.click();
  await expect(page.locator('#v288-auth-modal')).toBeVisible();

  await page.evaluate(() => window.__opsSignInForTest({ id: 'v800-commander', email: 'commander@example.test' }));
  await expect(page.locator('#opsCommanderPanel')).toBeVisible();
  await expect(page.locator('#opsGate')).toBeHidden();
  await expect(page.locator('#opsOperationsList')).toContainText('尚未建立作戰計畫');
  await expect(loginEntry).toBeHidden();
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


test('Mobile private portal locks the entire homepage and shows only a separate loader before external assets load', async ({ page, context }) => {
  await page.setViewportSize({ width:390, height:844 });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  // Simulate the slow/mobile first-paint case: no external stylesheets and no portal boot script.
  await page.route('**/*.css*', route => route.abort('blockedbyclient'));
  await page.route('**/js/29-alliance-operations.js*', route => route.fulfill({
    status:200,
    contentType:'application/javascript',
    body:'/* Intentionally stubbed to inspect the critical HTML shell before portal boot. */'
  }));

  const token='b'.repeat(64);
  await page.goto(`#alliance/${token}`, { waitUntil:'domcontentloaded' });
  const firstPaint = await page.evaluate(() => {
    const wrap=document.querySelector('.wrap');
    const visibleWrapChildren=[...wrap.children]
      .filter(node=>node.id!=='allianceOpsPage'&&getComputedStyle(node).display!=='none')
      .map(node=>node.id||node.className||node.tagName);
    const participant=document.querySelector('#opsParticipantPanel');
    return {
      privatePortalMode:document.documentElement.classList.contains('alliance-participant-portal'),
      language:document.documentElement.lang,
      visibleWrapChildren,
      opsPageDisplay:getComputedStyle(document.querySelector('#allianceOpsPage')).display,
      gateDisplay:getComputedStyle(document.querySelector('#opsGate')).display,
      commanderDisplay:getComputedStyle(document.querySelector('#opsCommanderPanel')).display,
      homePageDisplay:getComputedStyle(document.querySelector('#npcPage')).display,
      brandMemorialShellDisplay:getComputedStyle(document.querySelector('.brand-memorial-shell')).display,
      tabsDisplay:getComputedStyle(document.querySelector('.tool-tabs')).display,
      bootstrapDisplay:getComputedStyle(document.querySelector('#opsPortalBootstrap')).display,
      bootstrapText:document.querySelector('#opsPortalBootstrap').textContent,
      participantPanelDisplay:getComputedStyle(participant).display,
      participantPanelHidden:participant.hidden,
      loadingDisplay:getComputedStyle(document.querySelector('#opsParticipantLoading')).display,
      contentDisplay:getComputedStyle(document.querySelector('#opsParticipantContent')).display
    };
  });
  expect(firstPaint.privatePortalMode).toBe(true);
  expect(firstPaint.language).toBe('en');
  expect(firstPaint.visibleWrapChildren).toEqual([]);
  expect(firstPaint.opsPageDisplay).not.toBe('none');
  expect(firstPaint.gateDisplay).toBe('none');
  expect(firstPaint.commanderDisplay).toBe('none');
  expect(firstPaint.homePageDisplay).toBe('none');
  expect(firstPaint.brandMemorialShellDisplay).toBe('none');
  expect(firstPaint.tabsDisplay).toBe('none');
  expect(firstPaint.bootstrapDisplay).toBe('block');
  expect(firstPaint.bootstrapText).toBe('Loading your private alliance portal…');
  expect(firstPaint.participantPanelDisplay).toBe('none');
  expect(firstPaint.participantPanelHidden).toBe(true);
  expect(firstPaint.contentDisplay).toBe('none');
});

test('Participant placeholders stay hidden until the private RPC returns real member data', async ({ page, context }) => {
  await page.setViewportSize({ width:390, height:844 });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const payload = {
      operation: { operation_name:'Delayed QA Operation', server_label:'Asia 21', world_speed:2, map_size:401, server_timezone:'UTC' },
      participant: { display_name:'Delayed QA Ally', profile_payload:{villages:[{villageName:'Delayed Village',coord:'-7|9',arenaLevel:12,artifactBoots:'small_unique'}]}, army_payload:{villages:[{villageName:'Delayed Village',coord:'-7|9',tribe:'germanic',attackTroops:{club1:0},rams:0,catapults:0}]}, plan_payload:{}, report_updated_at:null, report_edit_status:'none' }
    };
    const fakeClient = {
      auth: {
        getUser: async () => ({ data:{user:null}, error:null }),
        getSession: async () => ({ data:{session:null}, error:null }),
        onAuthStateChange: () => ({ data:{subscription:{unsubscribe(){}}} })
      },
      rpc: async name => {
        if (name === 'get_travian_operation_participant') {
          return await new Promise(resolve => {
            window.__releaseDelayedParticipant = () => resolve({ data:payload, error:null });
          });
        }
        return { data:null, error:null };
      }
    };
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });

  const token='c'.repeat(64);
  await page.goto(`#alliance/${token}`, { waitUntil:'domcontentloaded' });
  await expect.poll(() => page.evaluate(() => typeof window.__releaseDelayedParticipant)).toBe('function');
  await expect(page.locator('#opsPortalBootstrap')).toBeVisible();
  await expect(page.locator('#opsParticipantPanel')).toBeHidden();
  await expect(page.locator('#opsParticipantTitle')).toBeHidden();
  await expect(page.locator('#opsParticipantMeta')).toBeHidden();
  await expect(page.locator('#opsParticipantServerMeta')).toBeHidden();
  expect(await page.locator('#opsParticipantTitle').textContent()).toBe('');

  await page.evaluate(() => window.__releaseDelayedParticipant());
  await expect(page.locator('#opsParticipantTitle')).toHaveText('Delayed QA Ally');
  await expect(page.locator('#opsParticipantMeta')).toHaveText('Delayed QA Operation');
  const profileSettings = page.locator('#opsParticipantProfileSummary');
  await expect(profileSettings).toBeVisible();
  await expect(profileSettings).not.toContainText('Delayed Village');
  await expect(profileSettings).toContainText('-7|9');
  await expect(profileSettings).toContainText('TS Lv.12');
  await expect(profileSettings).toContainText('Small Boots ×2');
  await expect(profileSettings).toContainText('CataTime');
  await expect(page.locator('#opsParticipantPanel')).toBeVisible();
  await expect(page.locator('#opsPortalBootstrap')).toBeHidden();
});

test('Private member portal shows one English village report form and submits tribe-specific troops and siege engines', async ({ page, context }, testInfo) => {
  await page.setViewportSize({ width:390, height:844 });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const calls = [];
    let reportUpdatedAt = null;
    let reportEditStatus = 'none';
    let reportSubmissionCount = 0;
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: null }, error: null }),
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args) => {
        calls.push({ name, args });
        if (name === 'get_travian_operation_participant') return { data: {
          operation: { operation_name: 'QA Alliance Operation', server_label: 'Asia 21', world_speed: 2, map_size: 401, server_timezone: 'UTC' },
          participant: { display_name: 'QA Tester', profile_payload: { villages: [] }, army_payload: { villages: [] }, plan_payload: {}, report_updated_at: reportUpdatedAt, report_edit_status: reportEditStatus }
        }, error: null };
        if (name === 'submit_travian_operation_participant_report') {
          if (reportUpdatedAt && reportEditStatus !== 'approved') return { data: null, error: { message: 'REPORT_EDIT_APPROVAL_REQUIRED' } };
          reportUpdatedAt = new Date().toISOString(); reportEditStatus = 'none'; reportSubmissionCount += 1;
          return { data: { saved: true, updated_at: reportUpdatedAt, report_edit_status: reportEditStatus }, error: null };
        }
        if (name === 'request_travian_operation_participant_report_edit') {
          if (!reportUpdatedAt || ['pending','approved'].includes(reportEditStatus)) return { data: null, error: { message: 'REPORT_EDIT_REQUEST_NOT_ALLOWED' } };
          reportEditStatus = 'pending';
          return { data: { requested: true, status: reportEditStatus, requested_at: new Date().toISOString() }, error: null };
        }
        if (name === 'list_travian_operations') return { data: [], error: null };
        return { data: null, error: null };
      }
    };
    window.__opsReportState = () => ({ reportUpdatedAt, reportEditStatus, reportSubmissionCount });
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
  await expect(page.locator('#opsParticipantTitle')).toHaveText('QA Tester');
  await expect(page.locator('#opsParticipantMeta')).toHaveText('QA Alliance Operation');
  await expect(page.locator('#opsParticipantServerMeta')).toContainText('Asia 21');
  await expect(page.locator('#opsParticipantServerMeta')).toContainText('UTC');
  await expect(page.locator('.ops-participant-identity-kicker')).toContainText('ALLIANCE MEMBER');
  const ntPortalEmblem = page.locator('.ops-participant-emblem');
  await expect(ntPortalEmblem).toHaveAttribute('src','./assets/images/nt-untouchable-watermark-v656.webp?v=656');
  await expect(ntPortalEmblem).toHaveAttribute('aria-hidden','true');
  await expect(ntPortalEmblem).toHaveCSS('mix-blend-mode','normal');
  await expect(ntPortalEmblem).toHaveCSS('filter','none');
  await expect(ntPortalEmblem).toHaveCSS('opacity','0.18');
  await expect(ntPortalEmblem).toHaveJSProperty('complete',true);
  await expect(ntPortalEmblem).toHaveJSProperty('naturalWidth',126);
  await expect(ntPortalEmblem).toHaveJSProperty('naturalHeight',98);
  const imageStyle = await ntPortalEmblem.evaluate(el => {
    const style=getComputedStyle(el);
    return {borderWidth:style.borderWidth,backgroundColor:style.backgroundColor,boxShadow:style.boxShadow};
  });
  expect(imageStyle.borderWidth).toBe('0px');
  expect(imageStyle.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  expect(imageStyle.boxShadow).toBe('none');
  await expect(page.locator('.ops-participant-access-tag')).toHaveCount(0);
  const mobilePortalEmblem = await ntPortalEmblem.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return {x:rect.x,y:rect.y,bottom:rect.bottom,width:rect.width,height:rect.height};
  });
  expect(mobilePortalEmblem.width).toBeLessThanOrEqual(96.5);
  expect(mobilePortalEmblem.height).toBeLessThanOrEqual(75);
  await page.screenshot({path:testInfo.outputPath('v660-participant-portal.png')});
  const identityTypography = await page.locator('#opsParticipantTitle').evaluate(el => ({size:parseFloat(getComputedStyle(el).fontSize),weight:parseFloat(getComputedStyle(el).fontWeight)}));
  expect(identityTypography.size).toBeGreaterThanOrEqual(27);
  expect(identityTypography.weight).toBeGreaterThanOrEqual(900);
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
  const reportTypography=await page.locator('#opsVillageCards').evaluate(host=>{
    const label=host.querySelector('.ops-village-card label');
    const input=host.querySelector('input[data-village="coord"]');
    return {
      labelSize:parseFloat(getComputedStyle(label).fontSize),
      labelWeight:parseFloat(getComputedStyle(label).fontWeight),
      inputSize:parseFloat(getComputedStyle(input).fontSize),
      inputWeight:parseFloat(getComputedStyle(input).fontWeight),
      inputSynthesis:getComputedStyle(input).fontSynthesis
    };
  });
  expect(reportTypography.labelSize).toBeGreaterThanOrEqual(11);
  expect(reportTypography.labelWeight).toBeLessThanOrEqual(700);
  expect(reportTypography.inputSize).toBeGreaterThanOrEqual(14);
  expect(reportTypography.inputWeight).toBeLessThanOrEqual(700);
  expect(reportTypography.inputSynthesis).toBe('none');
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
  await village.locator('select[data-village="tribe"]').selectOption('germanic');
  await expect(village.locator('[data-attack-unit="axeman"]')).toBeVisible();
  await expect(village.locator('[data-attack-unit="axeman"]')).toHaveAttribute('type','number');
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
  await expect(village.locator('input[data-village="coord"]')).toBeDisabled();
  await expect(page.locator('#opsSubmitReport')).toBeDisabled();
  await expect(page.locator('#opsRequestReportEdit')).toBeVisible();
  await expect(page.locator('#opsParticipantReportNotice')).toContainText('locked');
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
  await page.locator('#opsRequestReportEdit').click();
  await expect(page.locator('#opsParticipantReportNotice')).toContainText('waiting for your commander');
  await expect(page.locator('#opsRequestReportEdit')).toBeHidden();
  await expect(village.locator('input[data-village="coord"]')).toBeDisabled();
  const requestCall = await page.evaluate(() => window.__opsTestCalls.find(call => call.name === 'request_travian_operation_participant_report_edit'));
  expect(requestCall.args).toEqual({ p_token: 'a'.repeat(64) });
  const bypassAttempt = await page.evaluate(async () => window.__travianSupabaseClient.rpc(
    'submit_travian_operation_participant_report',
    { p_token: 'a'.repeat(64), p_profile: {}, p_army: {} }
  ));
  expect(bypassAttempt.error.message).toBe('REPORT_EDIT_APPROVAL_REQUIRED');
  expect(await page.evaluate(() => window.__opsReportState().reportSubmissionCount)).toBe(1);
});




test('An approved participant report edit is consumed by one resubmission and then locks again', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    let reportUpdatedAt = '2026-12-20T12:00:00.000Z';
    let reportEditStatus = 'approved';
    let submissionCount = 0;
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: null }, error: null }),
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args) => {
        if (name === 'get_travian_operation_participant') return { data: {
          operation: { operation_name: 'QA Alliance Operation', server_label: 'Asia 21', world_speed: 2, map_size: 401, server_timezone: 'UTC' },
          participant: {
            display_name: 'QA Tester',
            profile_payload: { villages: [{ coord: '-20|35', arenaLevel: 12, artifactBoots: 'large' }] },
            army_payload: { villages: [{ coord: '-20|35', tribe: 'gaul', attackTroops: { swordsman: 12000, theutates: 3400, haeduan: 560 }, rams: 250, catapults: 80 }] },
            plan_payload: {}, report_updated_at: reportUpdatedAt, report_edit_status: reportEditStatus
          }
        }, error: null };
        if (name === 'submit_travian_operation_participant_report') {
          if (reportUpdatedAt && reportEditStatus !== 'approved') return { data: null, error: { message: 'REPORT_EDIT_APPROVAL_REQUIRED' } };
          reportUpdatedAt = new Date().toISOString(); reportEditStatus = 'none'; submissionCount += 1;
          return { data: { saved: true, updated_at: reportUpdatedAt, report_edit_status: reportEditStatus }, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__approvedEditState = () => ({ reportUpdatedAt, reportEditStatus, submissionCount });
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { location.hash = 'alliance/' + 'c'.repeat(64); });
  await expect(page.locator('#opsParticipantContent')).toBeVisible();
  const village = page.locator('#opsVillageCards [data-village-card]').first();
  await expect(village.locator('input[data-village="coord"]')).toBeEnabled();
  await expect(page.locator('#opsSubmitReport')).toHaveText('Submit Approved Changes');
  await expect(page.locator('#opsParticipantReportNotice')).toContainText('approved one change');
  await village.locator('input[data-village="coord"]').fill('-21|36');
  await page.locator('#opsSubmitReport').click();
  await expect(page.locator('#opsStatus')).toContainText('locked again');
  await expect(village.locator('input[data-village="coord"]')).toBeDisabled();
  await expect(page.locator('#opsSubmitReport')).toBeDisabled();
  await expect(page.locator('#opsRequestReportEdit')).toBeVisible();
  const state = await page.evaluate(() => window.__approvedEditState());
  expect(state.reportEditStatus).toBe('none');
  expect(state.submissionCount).toBe(1);
  const secondAttempt = await page.evaluate(async () => window.__travianSupabaseClient.rpc(
    'submit_travian_operation_participant_report',
    { p_token: 'c'.repeat(64), p_profile: {}, p_army: {} }
  ));
  expect(secondAttempt.error.message).toBe('REPORT_EDIT_APPROVAL_REQUIRED');
  expect(await page.evaluate(() => window.__approvedEditState().submissionCount)).toBe(1);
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
                  arrivalOffsetSeconds: -2,
                  estimated: true
                },{
                  attackOrder: 2,
                  targetName: 'Second Target',
                  targetCoord: '12|34',
                  sourceCoord: '-59|83',
                  attackType: '真波',
                  role: '主攻',
                  slowestUnitKey: 'catapults',
                  slowestUnitLabel: '投石車',
                  travelLabel: '05:50:00',
                  sendAt: '2026-12-21 09:01:00',
                  arrivalAt: '2026-12-21 09:20:00',
                  sendAtIso: '2026-12-21T01:01:00.000Z',
                  arrivalAtIso: '2026-12-21T01:20:00.000Z',
                  arrivalOffsetSeconds: -1,
                  estimated: true
                },{
                  attackOrder: 3,
                  targetName: 'Third Target',
                  targetCoord: '14|28',
                  sourceCoord: '-59|83',
                  attackType: '假攻',
                  role: '佯攻',
                  slowestUnitKey: 'catapults',
                  slowestUnitLabel: '投石車',
                  travelLabel: '05:51:00',
                  sendAt: '2026-12-21 09:02:00',
                  arrivalAt: '2026-12-21 09:21:00',
                  sendAtIso: '2026-12-21T01:02:00.000Z',
                  arrivalAtIso: '2026-12-21T01:21:00.000Z',
                  estimated: true
                },{
                  attackOrder: 4,
                  targetName: 'Fourth Target',
                  targetCoord: '15|29',
                  sourceCoord: '-59|83',
                  attackType: '真波',
                  role: '主攻',
                  slowestUnitKey: 'catapults',
                  slowestUnitLabel: '投石車',
                  travelLabel: '05:52:00',
                  sendAt: '2026-12-21 09:03:00',
                  arrivalAt: '2026-12-21 09:22:00',
                  sendAtIso: '2026-12-21T01:03:00.000Z',
                  arrivalAtIso: '2026-12-21T01:22:00.000Z',
                  estimated: true
                },{
                  attackOrder: 5,
                  targetName: 'Fifth Target',
                  targetCoord: '16|30',
                  sourceCoord: '-59|83',
                  attackType: '假攻',
                  role: '佯攻',
                  slowestUnitKey: 'catapults',
                  slowestUnitLabel: '投石車',
                  travelLabel: '05:53:00',
                  sendAt: '2026-12-21 09:04:00',
                  arrivalAt: '2026-12-21 09:23:00',
                  sendAtIso: '2026-12-21T01:04:00.000Z',
                  arrivalAtIso: '2026-12-21T01:23:00.000Z',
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
  await expect(task.locator('.ops-plan-type-badge.is-fake')).toContainText('FAKE ATTACK');
  await expect(task.locator('.ops-plan-type-badge small')).toHaveCount(0);
  await expect(task.locator('.ops-plan-wave-number')).toHaveCount(0);
  await expect(task).not.toContainText('WAVE #');
  await expect(task).toContainText('TARGET VILLAGE');
  await expect(task.locator('.ops-plan-target-coordinate')).toHaveText('11|24');
  await expect(task).toContainText('SOURCE VILLAGE');
  await expect(task).not.toContainText('YOUR');
  await expect(task.locator('.ops-plan-source-block')).toContainText('-59|83');
  await expect(task.locator('.ops-plan-unit-label')).toHaveText('CATA TIME');
  await expect(task.locator('.ops-plan-unit-time')).toHaveText('05:49:03');
  await expect(task.locator('.ops-plan-unit-block')).toBeVisible();
  await expect(task.locator('.ops-plan-time-cell').nth(0)).toContainText('SEND AT · SERVER TIME');
  await expect(task.locator('.ops-plan-time-cell').nth(0)).toContainText('2026-12-21');
  await expect(task.locator('.ops-plan-time-cell').nth(0)).toContainText('09:00:00');
  await expect(task.locator('.ops-plan-time-cell').nth(1)).toContainText('ARRIVE AT · SERVER TIME');
  await expect(task.locator('.ops-plan-time-cell').nth(1)).toContainText('09:19:59');
  await expect(task.locator('.ops-plan-breach-note')).toHaveText('2 secs before main attack');
  const realTask = page.locator('#opsParticipantPlan [data-participant-plan-task="1"]');
  await expect(realTask.locator('.ops-plan-type-badge.is-real')).toContainText('REAL WAVE');
  await expect(realTask.locator('.ops-plan-breach-note')).toHaveText('1 sec before main attack');
  await expect(realTask.locator('.ops-plan-type-badge small')).toHaveCount(0);
  await expect(task).not.toContainText('Taiwan:');
  const countdown = task.locator('[data-plan-send-countdown]');
  await expect(task.locator('.ops-plan-countdown-row')).toContainText('TIME UNTIL SEND');
  await expect(task.locator('.ops-plan-countdown-row')).toContainText('SERVER CLOCK');
  await expect(countdown).toHaveText('00:02:00');

  await page.setViewportSize({ width: 859, height: 900 });
  const screenshotWidthFit = await task.evaluate(card => {
    const unit = card.querySelector('.ops-plan-unit-block');
    const coordinate = card.querySelector('.ops-plan-target-coordinate');
    return {
      unitFits: unit.scrollWidth <= unit.clientWidth,
      unitTimeFits: unit.querySelector('.ops-plan-unit-time').scrollWidth <= unit.querySelector('.ops-plan-unit-time').clientWidth,
      coordinateFont: getComputedStyle(coordinate).fontFamily,
      coordinateSize: parseFloat(getComputedStyle(coordinate).fontSize)
    };
  });
  expect(screenshotWidthFit.unitFits).toBe(true);
  expect(screenshotWidthFit.unitTimeFits).toBe(true);
  expect(screenshotWidthFit.coordinateFont).toContain('monospace');
  expect(screenshotWidthFit.coordinateSize).toBeGreaterThanOrEqual(14);

  await page.setViewportSize({ width: 1365, height: 900 });
  const fivePlanLayout = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#opsParticipantPlan .ops-plan-task')];
    const heading = [...document.querySelectorAll('#opsParticipantContent .ops-dashboard-heading')]
      .find(node => node.textContent.includes('Personal Operation Plan'));
    const headingTop = heading?.getBoundingClientRect().top ?? 0;
    const rects = cards.map(card => {
      const r = card.getBoundingClientRect();
      return { top:r.top, bottom:r.bottom, height:r.height };
    });
    const fifthCardBottom = rects[4] ? rects[4].bottom - headingTop : null;
    return {
      count: cards.length,
      headingTop,
      visibleCount: rects.filter(r => r.top >= headingTop && r.bottom - headingTop <= window.innerHeight).length,
      maxCardHeight: Math.max(0,...rects.map(r => r.height)),
      fifthCardBottom,
      viewportHeight: window.innerHeight
    };
  });
  console.log('V635 five-plan desktop density', JSON.stringify(fivePlanLayout));
  expect(fivePlanLayout.count).toBe(5);
  expect(fivePlanLayout.maxCardHeight).toBeLessThanOrEqual(170);
  expect(fivePlanLayout.fifthCardBottom).toBeLessThanOrEqual(fivePlanLayout.viewportHeight);
  expect(fivePlanLayout.visibleCount).toBe(5);

  const waveFrameStyles = await page.evaluate(() => {
    const readFrame = selector => {
      const card = document.querySelector(selector);
      const style = getComputedStyle(card);
      const badge = getComputedStyle(card.querySelector('.ops-plan-type-badge'));
      return {
        borderTopWidth: style.borderTopWidth,
        borderTopColor: style.borderTopColor,
        outlineWidth: style.outlineWidth,
        outlineStyle: style.outlineStyle,
        backgroundImage: style.backgroundImage,
        badgeBackground: badge.backgroundImage,
        badgeColor: badge.color
      };
    };
    return {
      real: readFrame('#opsParticipantPlan [data-participant-plan-task="1"]'),
      fake: readFrame('#opsParticipantPlan [data-participant-plan-task="0"]')
    };
  });
  const waveTokenDiagnostics = await page.evaluate(() => ({
    realWaveBorderToken: getComputedStyle(document.documentElement).getPropertyValue('--tt-theme-real-wave-border').trim(),
    realWaveAccentToken: getComputedStyle(document.documentElement).getPropertyValue('--tt-theme-real-wave-accent').trim(),
    realWaveSurfaceToken: getComputedStyle(document.documentElement).getPropertyValue('--tt-theme-real-wave-surface').trim(),
    tokenStylesheet: [...document.styleSheets].map(sheet => sheet.href || '').find(href => href.includes('50-theme-tokens.css')) || 'missing',
    themeStylesheet: [...document.styleSheets].map(sheet => sheet.href || '').find(href => href.includes('60-punch-theme-system.css')) || 'missing',
    realCardMatches: document.querySelector('#opsParticipantPlan [data-participant-plan-task="1"]').matches('.ops-plan-task.is-real-wave'),
    matchingBorderRules: (() => {
      const card = document.querySelector('#opsParticipantPlan [data-participant-plan-task="1"]');
      const matches = [];
      const walk = (rules, href) => {
        for (const rule of rules) {
          if (rule.cssRules) { walk(rule.cssRules, href); continue; }
          if (!rule.selectorText || !rule.style) continue;
          try {
            if (card.matches(rule.selectorText)) {
              const declarations = [...rule.style].filter(property => /^(border|border-color|border-top-color)$/.test(property))
                .map(property => [property, rule.style.getPropertyValue(property), rule.style.getPropertyPriority(property)]);
              if (declarations.length) matches.push({href, selector:rule.selectorText, declarations});
            }
          } catch {}
        }
      };
      for (const sheet of document.styleSheets) {
        try { walk(sheet.cssRules, sheet.href || 'inline'); } catch {}
      }
      return matches;
    })()
  }));
  console.log('V635 wave token diagnostics', JSON.stringify(waveTokenDiagnostics));
  expect(waveFrameStyles.real.borderTopWidth).toBe('4px');
  expect(waveFrameStyles.fake.borderTopWidth).toBe('1px');
  expect(waveFrameStyles.real.borderTopColor).not.toBe(waveFrameStyles.fake.borderTopColor);
  expect(waveFrameStyles.real.outlineWidth).toBe('2px');
  expect(waveFrameStyles.real.outlineStyle).toBe('solid');
  expect(waveFrameStyles.fake.outlineStyle).toBe('none');
  expect(waveFrameStyles.real.backgroundImage).not.toBe(waveFrameStyles.fake.backgroundImage);
  expect(waveFrameStyles.real.badgeBackground).not.toBe(waveFrameStyles.fake.badgeBackground);
  expect(waveFrameStyles.real.badgeColor).not.toBe(waveFrameStyles.fake.badgeColor);

  const desktopVisualSizes = await task.evaluate(card => {
    const button=card.querySelector('.ops-plan-send-btn');
    const action=card.querySelector('.ops-plan-send-actions');
    const buttonRect=button.getBoundingClientRect();
    const cardRect=card.getBoundingClientRect();
    const actionStyle=getComputedStyle(action);
    return {
      type: parseFloat(getComputedStyle(card.querySelector('.ops-plan-type-badge b')).fontSize),
      target: parseFloat(getComputedStyle(card.querySelector('.ops-plan-target-block > strong')).fontSize),
      coordinate: parseFloat(getComputedStyle(card.querySelector('.ops-plan-target-coordinate')).fontSize),
      coordinateFont: getComputedStyle(card.querySelector('.ops-plan-target-coordinate')).fontFamily,
      unitLabel: parseFloat(getComputedStyle(card.querySelector('.ops-plan-unit-label')).fontSize),
      unitTime: parseFloat(getComputedStyle(card.querySelector('.ops-plan-unit-time')).fontSize),
      unitOverflows: (() => { const el=card.querySelector('.ops-plan-unit-block'); return el.scrollWidth>el.clientWidth; })(),
      time: parseFloat(getComputedStyle(card.querySelector('.ops-plan-time-cell.is-send strong')).fontSize),
      buttonHeight: buttonRect.height,
      buttonInsideCard: buttonRect.left>=cardRect.left&&buttonRect.right<=cardRect.right&&buttonRect.top>=cardRect.top&&buttonRect.bottom<=cardRect.bottom,
      actionFrame: actionStyle.borderTopWidth==='1px',
      fontSynthesis: getComputedStyle(card).fontSynthesis,
      smallestMetaFont: Math.min(...[...card.querySelectorAll('.ops-plan-wave-number,.ops-plan-type-badge small,.ops-plan-target-block > small,.ops-plan-source-block small,.ops-plan-unit-block small,.ops-plan-time-cell small,.ops-plan-countdown-row small')].map(node=>parseFloat(getComputedStyle(node).fontSize))),
      helperTextCount: action.querySelectorAll('small').length,
      cardNonUnitTransforms: (() => {
        const found=[];
        for(let node=card;node&&node!==document.documentElement;node=node.parentElement){
          const style=getComputedStyle(node);
          let scaledOrRotated=false;
          if(style.transform!=='none'){
            const matrix=new DOMMatrix(style.transform);
            scaledOrRotated=!matrix.is2D||
              Math.abs(matrix.a-1)>0.0001||
              Math.abs(matrix.d-1)>0.0001||
              Math.abs(matrix.b)>0.0001||
              Math.abs(matrix.c)>0.0001;
          }
          if(scaledOrRotated||(style.zoom&&style.zoom!=='1')||(style.scale&&style.scale!=='none')){
            found.push({tag:node.tagName,id:node.id,transform:style.transform,zoom:style.zoom,scale:style.scale});
          }
        }
        return found;
      })()
    };
  });
  expect(desktopVisualSizes.type).toBeGreaterThanOrEqual(14);
  expect(desktopVisualSizes.target).toBeGreaterThanOrEqual(17);
  expect(desktopVisualSizes.coordinate).toBeGreaterThanOrEqual(14);
  expect(desktopVisualSizes.coordinateFont).toContain('monospace');
  expect(desktopVisualSizes.unitLabel).toBeGreaterThanOrEqual(9);
  expect(desktopVisualSizes.unitTime).toBeGreaterThanOrEqual(13);
  expect(desktopVisualSizes.unitOverflows).toBe(false);
  expect(desktopVisualSizes.time).toBeGreaterThanOrEqual(19);
  expect(desktopVisualSizes.buttonHeight).toBeGreaterThanOrEqual(34);
  expect(desktopVisualSizes.buttonInsideCard).toBe(true);
  expect(desktopVisualSizes.actionFrame).toBe(true);
  expect(desktopVisualSizes.fontSynthesis).toBe('none');
  expect(desktopVisualSizes.smallestMetaFont).toBeGreaterThanOrEqual(9);
  expect(desktopVisualSizes.helperTextCount).toBe(0);
  expect(desktopVisualSizes.cardNonUnitTransforms.length).toBe(0);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileWaveFrames = await page.evaluate(() => {
    const real = document.querySelector('#opsParticipantPlan [data-participant-plan-task="1"]');
    const fake = document.querySelector('#opsParticipantPlan [data-participant-plan-task="0"]');
    const realStyle = getComputedStyle(real);
    const fakeStyle = getComputedStyle(fake);
    return {
      realBorder: realStyle.borderTopColor,
      fakeBorder: fakeStyle.borderTopColor,
      realBorderWidth: realStyle.borderTopWidth,
      fakeBorderWidth: fakeStyle.borderTopWidth,
      realWidth: real.getBoundingClientRect().width,
      fakeWidth: fake.getBoundingClientRect().width,
      viewportWidth: document.documentElement.clientWidth
    };
  });
  expect(mobileWaveFrames.realBorder).not.toBe(mobileWaveFrames.fakeBorder);
  expect(mobileWaveFrames.realBorderWidth).toBe('4px');
  expect(mobileWaveFrames.fakeBorderWidth).toBe('1px');
  expect(mobileWaveFrames.realWidth).toBeLessThanOrEqual(mobileWaveFrames.viewportWidth);
  expect(mobileWaveFrames.fakeWidth).toBeLessThanOrEqual(mobileWaveFrames.viewportWidth);
  const mobileCoordinateStyle = await task.locator('.ops-plan-target-coordinate').evaluate(el => ({size:parseFloat(getComputedStyle(el).fontSize),font:getComputedStyle(el).fontFamily}));
  expect(mobileCoordinateStyle.size).toBeGreaterThanOrEqual(16);
  expect(mobileCoordinateStyle.font).toContain('monospace');
  await expect(task.locator('.ops-plan-unit-label')).toHaveText('CATA TIME');
  expect(await task.locator('.ops-plan-unit-block').evaluate(el => el.scrollWidth<=el.clientWidth)).toBe(true);
  const sendButton = task.locator('[data-participant-plan-send="0"]');
  await expect(sendButton).toBeVisible();
  await expect(sendButton).toHaveText('🚀 OPEN TRAVIAN SEND FORM');
  const mobileButtonHeight = await sendButton.evaluate(button => button.getBoundingClientRect().height);
  expect(mobileButtonHeight).toBeGreaterThanOrEqual(52);
  await sendButton.click();

  const openedUrl = await page.evaluate(() => window.__openedSendUrl);
  const sendUrl = new URL(openedUrl);
  expect(sendUrl.origin).toBe('https://ts21.x2.asia.travian.com');
  expect(sendUrl.pathname).toBe('/build.php');
  expect(sendUrl.searchParams.has('id')).toBe(false);
  expect(sendUrl.searchParams.get('gid')).toBe('16');
  expect(sendUrl.searchParams.get('tt')).toBe('2');
  expect(sendUrl.searchParams.get('x')).toBe('11');
  expect(sendUrl.searchParams.get('y')).toBe('24');
  expect(sendUrl.searchParams.get('c')).toBe('3');
  expect(sendUrl.searchParams.get('eventType')).toBe('3');
  expect(sendUrl.searchParams.has('troop[t1]')).toBe(false);

  await page.clock.fastForward(125_000);
  await expect(countdown).toHaveText('Send time reached');
});


test('Commander exports the existing attack plan into Alliance Operations, then invites allies with private links', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const calls = [];
    const copiedLinks = [];
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>copiedLinks.push(String(value))}});
    window.__opsCopiedParticipantLinks = copiedLinks;
    let operation = null;
    let planningPayload = { schemaVersion: 1, tasks: [] };
    const participants = [];
    let inviteIndex = 0;
    let savedRoster = null;
    const fakeClient = {
      auth: { getUser: async () => ({ data: { user: { id: 'commander-export-test' } }, error: null }) },
      from(table) {
        if (table !== 'toolkit_sync_data') throw new Error('Unexpected table: ' + table);
        const chain = {
          select() { return chain; },
          eq() { return chain; },
          maybeSingle: async () => ({ data: savedRoster ? { payload: savedRoster } : null, error: null }),
          upsert(row) {
            savedRoster = row.payload;
            return {
              select() { return this; },
              single: async () => ({ data: { payload: row.payload }, error: null })
            };
          }
        };
        return chain;
      },
      rpc: async (name, args = {}) => {
        calls.push({ name, args });
        if (name === 'list_travian_operations') return { data: operation ? [{ ...operation, participant_count: participants.length }] : [], error: null };
        if (name === 'create_travian_operation') {
          operation = {
            id: 'operation-export-test',
            operation_name: args.p_operation_name,
            server_label: args.p_server_label,
            world_speed: args.p_world_speed,
            map_size: args.p_map_size,
            server_timezone: args.p_server_timezone,
            status: 'collecting'
          };
          window.__createdOperationArgs = args;
          return { data: { operation_id: operation.id, participants: [] }, error: null };
        }
        if (name === 'save_travian_operation_planning') {
          planningPayload = args.p_planning_payload;
          for (const item of args.p_participant_plans || []) {
            const participant = participants.find(row => row.participant_id === item.participant_id);
            if (participant) participant.plan_payload = item.plan_payload;
          }
          window.__savedExportArgs = args;
          return { data: { saved: true }, error: null };
        }
        if (name === 'get_travian_operation_dashboard') return { data: { operation, planning_payload: planningPayload, participants }, error: null };
        if (name === 'owner_get_travian_player_portal_link') {
          const participant = participants.find(row => row.owner_player_portal_id === args.p_player_portal_id);
          return { data: participant ? { token: participant.player_token, display_name: participant.display_name } : null, error: null };
        }
        if (name === 'add_travian_operation_player') {
          inviteIndex += 1;
          const participant = {
            participant_id: 'export-invite-' + inviteIndex,
            owner_player_portal_id: 'export-portal-' + inviteIndex,
            display_name: args.p_display_name,
            revoked: false,
            report_updated_at: null,
            profile_payload: args.p_profile || { villages: [] },
            army_payload: { villages: [] },
            plan_payload: { tasks: [] },
            player_token: String(inviteIndex).repeat(64)
          };
          participants.push(participant);
          return { data: participant, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__opsExportCalls = calls;
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  await page.locator('#atkSourceCoord').fill('-20|35');
  await page.locator('#atkArrivalDate').fill('2026-12-22');
  await page.locator('#atkArrival').fill('23:00:00');
  await expect(page.locator('#atkCalculate')).toHaveCount(0);
  await expect(page.locator('#atkClear')).toHaveCount(0);
  const attackTargetPaste = page.locator('#atkTargetPaste');
  await attackTargetPaste.fill('Enemy Alpha (-40|50)');
  await attackTargetPaste.dispatchEvent('paste');
  await expect(page.locator('#atkResultCard')).toBeVisible();
  await expect(attackTargetPaste).toHaveValue('');
  await page.locator('#atkExportAlliancePlan').click();

  await expect(page.locator('#allianceOpsPage')).toBeVisible();
  await expect(page.locator('#opsDashboardPanel')).toBeVisible();
  console.log('[roster QA] operation opened');
  await expect(page.locator('#opsImportedPlanSummary')).toContainText('匯入 1 個共同目標');
  const createdArgs = await page.evaluate(() => window.__createdOperationArgs);
  expect(createdArgs.p_operation_name).toContain('OPERATION NIGHTFALL · ');
  expect(createdArgs.p_participants).toEqual([]);

  const saved = await page.evaluate(() => window.__savedExportArgs);
  expect(saved.p_planning_payload.source).toBe('attackTimerExport');
  expect(saved.p_planning_payload.tasks).toHaveLength(1);
  expect(saved.p_planning_payload.tasks[0].sourceCoord).toBe('-20|35');
  expect(saved.p_planning_payload.tasks[0].targetCoord).toBe('-40|50');
  expect(saved.p_planning_payload.tasks[0].attackType).toBe('真波');
  expect(saved.p_planning_payload.tasks[0].sendAtIso).toBeTruthy();
  expect(saved.p_planning_payload.tasks[0].arrivalAtIso).toBeTruthy();

  const reexportPayload = await page.evaluate(() => window.__ttBuildAttackPlanExportPayload());
  expect(reexportPayload.operationId).toBe('operation-export-test');
  await page.evaluate(async payload => window.__ttExportAttackPlanToAlliance(payload), reexportPayload);
  const callsAfterReexport = await page.evaluate(() => window.__opsExportCalls);
  expect(callsAfterReexport.filter(call => call.name === 'create_travian_operation')).toHaveLength(1);
  expect(callsAfterReexport.filter(call => call.name === 'save_travian_operation_planning')).toHaveLength(2);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#opsNewParticipantNames').fill('阿勇\nHoward\n盟友 C');
  await page.locator('#opsAddParticipants').click();
  console.log('[roster QA] participants created');
  await expect(page.locator('#opsParticipantsTable tr')).toHaveCount(3);
  await expect(page.locator('#opsGeneratedLinksWrap')).toHaveCount(0);
  const reportCopyButtons=page.locator('#opsParticipantsTable [data-copy-player-portal-id]');
  await expect(reportCopyButtons).toHaveCount(3);
  await expect(reportCopyButtons.first()).toBeVisible();
  await reportCopyButtons.first().click();
  await expect.poll(()=>page.evaluate(()=>window.__opsCopiedParticipantLinks.length)).toBe(1);
  const copiedPlayerLink=await page.evaluate(()=>window.__opsCopiedParticipantLinks[0]);
  expect(copiedPlayerLink).toContain('#player/');

  const calls = await page.evaluate(() => window.__opsExportCalls);
  expect(calls.filter(call => call.name === 'create_travian_operation')).toHaveLength(1);
  expect(calls.filter(call => call.name === 'add_travian_operation_player').map(call => call.args.p_display_name))
    .toEqual(['阿勇', 'Howard', '盟友 C']);
  await expect(page.locator('#opsPublishExportedPlanWrap')).toBeVisible();
  await expect(page.locator('#opsPublishExportedPlan')).toBeDisabled();
  await expect(page.locator('#opsTargetStep')).toBeHidden();
  await expect(page.locator('#opsPlannerPanel')).toBeHidden();
});


test('V769 commander report table hides revoked participants but preserves their source records', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const operation = {
      id: 'operation-revoked-visibility',
      operation_name: 'Revoked Visibility QA',
      server_label: 'Asia 21 ×2',
      world_speed: 2,
      map_size: 401,
      server_timezone: 'UTC',
      status: 'published'
    };
    const participants = [
      {
        participant_id: 'active-ally',
        display_name: 'Active Ally',
        revoked: false,
        report_updated_at: '2026-12-26T01:00:00.000Z',
        profile_payload: { villages: [{ coord: '-10|20', arenaLevel: 12, artifactBoots: 'small_unique', tribe: 'germanic' }] },
        army_payload: { villages: [{ coord: '-10|20', tribe: 'germanic', attackTroops: { club1: 1000 }, rams: 10, catapults: 5 }] },
        plan_payload: { tasks: [] }
      },
      {
        participant_id: 'revoked-ally',
        display_name: 'Nadrak',
        revoked: true,
        report_updated_at: '2026-12-26T01:02:27.000Z',
        profile_payload: { villages: [{ coord: '-44|4', arenaLevel: 17, artifactBoots: 'small_unique' }] },
        army_payload: { villages: [] },
        plan_payload: { tasks: [] }
      }
    ];
    window.__v769OriginalParticipants = participants;
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: { id: 'commander-revoked-visibility' } }, error: null }),
        getSession: async () => ({ data: { session: { user: { id: 'commander-revoked-visibility' } } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name) => {
        if (name === 'list_travian_operations') {
          return { data: [{ ...operation, participant_count: participants.length }], error: null };
        }
        if (name === 'get_travian_operation_dashboard') {
          return { data: { operation, planning_payload: {}, participants }, error: null };
        }
        if (name === 'get_travian_operation_private_links') return { data: [], error: null };
        return { data: null, error: null };
      }
    };
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await page.locator('[data-open-operation="operation-revoked-visibility"]').click();
  await expect(page.locator('#opsDashboardPanel')).toBeVisible();

  const rows = page.locator('#opsParticipantsTable tr');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Active Ally');
  await expect(page.locator('#opsParticipantsTable')).not.toContainText('Nadrak');
  await expect(page.locator('#opsParticipantsTable')).not.toContainText('已撤銷');
  await expect(page.locator('#opsParticipantsTable')).toContainText('小型神器靴 ×2');
  await expect(page.locator('#opsParticipantsTable')).toContainText('已回報');
  await expect(page.locator('#opsParticipantsTable')).toContainText('競技場 Lv.12');
  const roster = page.locator('.ops-participant-roster');
  const desktopLayout = await roster.evaluate(table => ({
    tableLayout: getComputedStyle(table).tableLayout,
    tableOverflow: table.scrollWidth > table.clientWidth,
    playerFont: parseFloat(getComputedStyle(table.querySelector('.ops-participant-name')).fontSize),
    coordinateFont: parseFloat(getComputedStyle(table.querySelector('.ops-report-village-coordinate')).fontSize),
    factFont: parseFloat(getComputedStyle(table.querySelector('.ops-report-village-facts span')).fontSize),
    reportTimeFont: parseFloat(getComputedStyle(table.querySelector('.ops-report-status-time')).fontSize)
  }));
  expect(desktopLayout.tableLayout).toBe('fixed');
  expect(desktopLayout.tableOverflow).toBeFalsy();
  expect(desktopLayout.playerFont).toBeGreaterThanOrEqual(15);
  expect(desktopLayout.coordinateFont).toBeGreaterThanOrEqual(14);
  expect(desktopLayout.factFont).toBeGreaterThanOrEqual(11);
  expect(desktopLayout.reportTimeFont).toBeGreaterThanOrEqual(11.5);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileLayout = await roster.evaluate(table => ({
    headerDisplay: getComputedStyle(table.querySelector('thead')).display,
    rowDisplay: getComputedStyle(table.querySelector('tbody tr.ops-participant-row')).display,
    documentOverflow: document.documentElement.scrollWidth > window.innerWidth,
    cardRight: table.querySelector('tbody tr.ops-participant-row').getBoundingClientRect().right,
    viewportWidth: window.innerWidth
  }));
  expect(mobileLayout.headerDisplay).toBe('none');
  expect(mobileLayout.rowDisplay).toBe('grid');
  expect(mobileLayout.documentOverflow).toBeFalsy();
  expect(mobileLayout.cardRight).toBeLessThanOrEqual(mobileLayout.viewportWidth + 1);

  const sourceRecords = await page.evaluate(() => ({
    count: window.__v769OriginalParticipants.length,
    revoked: window.__v769OriginalParticipants.find(row => row.participant_id === 'revoked-ally')?.revoked
  }));
  expect(sourceRecords).toEqual({ count: 2, revoked: true });
});

test('V809 publishes to configured allies without troop reports; reported allies use actual units and every unreported tribe uses CATA Time with saved TS and Hero Boots; owner adjusts one participant arrival and send times without changing other allies', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const operation = { id: 'operation-auto-match', operation_name: 'NT Exported Plan', server_label: 'Asia 21 ×2', world_speed: 2, map_size: 401, server_timezone: 'UTC', status: 'published' };
    const planningPayload = {
      schemaVersion: 3,
      source: 'attackTimerExport',
      sourcePlanId: 'plan-auto-match',
      assignmentMode: 'allTargetsForEachConfiguredAlly',
      tasks: [
        { taskId: 'task-a', taskLabel: 'Enemy Alpha', targetCoord: '-40|50', sourceCoord: '-20|35', attackType: '真波', sendAt: '2026-12-22 22:00:00 UTC', arrivalAt: '2026-12-22 23:00:00 UTC', sendAtIso: '2026-12-22T22:00:00.000Z', arrivalAtIso: '2026-12-22T23:00:00.000Z' },
        { taskId: 'task-b', taskLabel: 'Enemy Beta', targetCoord: '80|-90', sourceCoord: '-21|36', attackType: '假攻', sendAt: '2026-12-22 22:05:00 UTC', arrivalAt: '2026-12-22 23:05:00 UTC', sendAtIso: '2026-12-22T22:05:00.000Z', arrivalAtIso: '2026-12-22T23:05:00.000Z' },
        { taskId: 'task-c', taskLabel: 'Enemy Gamma', targetCoord: '12|34', sourceCoord: '99|99', attackType: '真波', sendAt: '2026-12-22 22:10:00 UTC', arrivalAt: '2026-12-22 23:10:00 UTC', sendAtIso: '2026-12-22T22:10:00.000Z', arrivalAtIso: '2026-12-22T23:10:00.000Z' }
      ]
    };
    const participants = [
      { participant_id: 'ally-a', display_name: 'Wall Breaker', report_updated_at: '2026-12-20T12:00:00.000Z', revoked: false, profile_payload: { villages: [{ coord: '-20|35', arenaLevel: 15, artifactBoots: 'large', tribe: 'germanic' }] }, army_payload: { villages: [{ coord: '-20|35', tribe: 'germanic', attackTroops: { club1: 1000 }, rams: 200, catapults: 100 }] }, plan_payload: { tasks: [] } },
      { participant_id: 'ally-b', display_name: 'Main Attacker', owner_player_portal_id: 'main-attacker-portal', report_updated_at: '2026-12-20T12:00:00.000Z', revoked: false, profile_payload: { villages: [{ coord: '-21|36', arenaLevel: 10, artifactBoots: 'none', tribe: 'gaul' }] }, army_payload: { villages: [{ coord: '-21|36', tribe: 'gaul', attackTroops: { swordsman: 800 } }] }, plan_payload: { tasks: [] } },
      { participant_id: 'ally-c', display_name: 'Follow-up Attacker', report_updated_at: '2026-12-20T12:00:00.000Z', revoked: false, profile_payload: { villages: [{ coord: '1|1', arenaLevel: 0, artifactBoots: 'none', tribe: 'roman' }] }, army_payload: { villages: [{ coord: '1|1', tribe: 'roman', attackTroops: { imperian: 100 } }] }, plan_payload: { tasks: [] } },
      { participant_id: 'ally-no-report', display_name: 'Configured Ally', report_updated_at: null, revoked: false, profile_payload: { villages: [{ coord: '-12|18', arenaLevel: 8, artifactBoots: 'none', tribe: 'germanic' }] }, army_payload: { villages: [] }, plan_payload: { tasks: [] } },
      { participant_id: 'ally-no-report-gaul', display_name: 'Configured Gaul', report_updated_at: null, revoked: false, profile_payload: { villages: [{ coord: '-13|19', arenaLevel: 17, artifactBoots: 'large', tribe: 'gaul' }] }, army_payload: { villages: [] }, plan_payload: { tasks: [] } },
      { participant_id: 'ally-no-report-roman', display_name: 'Configured Roman', report_updated_at: null, revoked: false, profile_payload: { villages: [{ coord: '-14|20', arenaLevel: 12, artifactBoots: 'small_unique', tribe: 'roman' }] }, army_payload: { villages: [] }, plan_payload: { tasks: [] } },
      { participant_id: 'ally-pending', display_name: 'NoName', report_updated_at: null, revoked: false, profile_payload: { villages: [] }, army_payload: { villages: [] }, plan_payload: { tasks: [{ taskId: 'previous-task' }] } }
    ];
    window.__opsAutoMatchParticipants = participants;
    const calls = [];
    const fakeClient = {
      auth: { getUser: async () => ({ data: { user: { id: 'commander-auto-match' } }, error: null }) },
      rpc: async (name, args = {}) => {
        calls.push({ name, args });
        if (name === 'list_travian_operations') return { data: [{ ...operation, participant_count: participants.length }], error: null };
        if (name === 'get_travian_operation_dashboard') return { data: { operation, planning_payload: planningPayload, participants }, error: null };
        if (name === 'save_travian_operation_planning') {
          for (const item of args.p_participant_plans || []) {
            const participant = participants.find(row => row.participant_id === item.participant_id);
            if (participant) participant.plan_payload = item.plan_payload;
          }
          window.__autoMatchedPlans = args.p_participant_plans;
          return { data: { saved: true }, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__opsAutoMatchCalls = calls;
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await page.locator('[data-open-operation="operation-auto-match"]').click();
  await expect(page.locator('#opsDashboardPanel')).toBeVisible();
  await expect(page.locator('#opsReportsStep > .ops-step-heading #opsRefreshDashboard')).toHaveCount(0);
  const reportManagementHeading=page.locator('#opsReportsStep .ops-section-heading');
  await expect(reportManagementHeading).toContainText('盟友基本資料與私人連結管理');
  await expect(reportManagementHeading.locator('#opsRefreshDashboard')).toBeVisible();
  const refreshButtonMetrics=await reportManagementHeading.locator('#opsRefreshDashboard').evaluate(el=>({
    height:el.getBoundingClientRect().height,
    width:el.getBoundingClientRect().width
  }));
  expect(refreshButtonMetrics.height).toBeLessThanOrEqual(33);
  expect(refreshButtonMetrics.width).toBeLessThanOrEqual(170);
  await expect(page.locator('#opsRefreshOperations')).toHaveCount(0);
  await expect(page.locator('.ops-workflow-steps')).toHaveCount(0);
  await expect(page.locator('[data-ops-jump]')).toHaveCount(0);
  await expect(page.locator('#opsImportedPlanSummary')).toContainText('匯入 3 個共同目標');
  await expect(page.locator('#opsImportedPlanSummary')).toContainText('可發布盟友 6 位');
  await expect(page.locator('#opsImportedPlanSummary')).toContainText('18 筆個人任務');
  await expect(page.locator('#opsExportTaskMappingWrap')).toBeVisible();
  await expect(page.locator('.ops-export-task-map-row')).toHaveCount(6);
  await expect(page.locator('#opsExportTaskMappingList')).toContainText('Wall Breaker');
  await expect(page.locator('#opsExportTaskMappingList')).toContainText('衝撞車 200');
  await expect(page.locator('#opsExportTaskMappingList')).toContainText('投石車 100');
  await expect(page.locator('#opsExportTaskMappingList')).toContainText('Configured Ally');
  await expect(page.locator('[data-troop-basis="cata-default"]')).toHaveCount(3);
  await expect(page.locator('#opsExportTaskMappingList')).toContainText('未回報兵量（統一使用 CATA Time）');
  await expect(page.locator('[data-export-task-mapping]')).toHaveCount(0);
  await expect(page.locator('#opsDashboardMeta')).toContainText('Asia 21 ×2 · UTC');
  await expect(page.locator('#opsDashboardMeta')).not.toContainText('×2 · x2');

  await expect(page.locator('#opsPublishExportedPlanWrap')).toBeVisible();
  await expect(page.locator('#opsPublishExportedPlan')).toBeEnabled();
  await expect(page.locator('#opsPublishExportedPlan')).toContainText('直接發布行動計劃給盟友');
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileRefreshMetrics=await reportManagementHeading.evaluate(heading=>{
    const headingRect=heading.getBoundingClientRect();
    const buttonRect=heading.querySelector('#opsRefreshDashboard').getBoundingClientRect();
    return {headingRight:headingRect.right,buttonRight:buttonRect.right,buttonHeight:buttonRect.height};
  });
  expect(mobileRefreshMetrics.buttonRight).toBeLessThanOrEqual(mobileRefreshMetrics.headingRight+1);
  expect(mobileRefreshMetrics.buttonHeight).toBeLessThanOrEqual(33);


  const publishLayout = await page.locator('#opsPublishExportedPlanWrap').evaluate(card => {
    const copy = card.querySelector('.ops-export-publish-copy');
    const title = copy.querySelector('b');
    const status = copy.querySelector('#opsPublishExportedStatus');
    return {
      cardWidth: card.getBoundingClientRect().width,
      copyWidth: copy.getBoundingClientRect().width,
      titleWidth: title.getBoundingClientRect().width,
      statusWidth: status.getBoundingClientRect().width,
      writingMode: getComputedStyle(copy).writingMode,
      gridColumns: getComputedStyle(card).gridTemplateColumns,
      buttonWidth: card.querySelector('#opsPublishExportedPlan').getBoundingClientRect().width
    };
  });
  expect(publishLayout.copyWidth).toBeGreaterThan(publishLayout.cardWidth * 0.75);
  expect(publishLayout.titleWidth).toBeGreaterThan(200);
  expect(publishLayout.statusWidth).toBeGreaterThan(200);
  expect(publishLayout.writingMode).toBe('horizontal-tb');
  expect(publishLayout.buttonWidth).toBeGreaterThan(250);
  const tactileStyle = await page.locator('#opsPublishExportedPlan').evaluate(button => ({
    transition: getComputedStyle(button).transitionDuration,
    transform: getComputedStyle(button).transform
  }));
  expect(tactileStyle.transition).not.toBe('0s');
  await page.locator('#opsPublishExportedPlan').hover();
  await page.mouse.down();
  const pressedTransform = await page.locator('#opsPublishExportedPlan').evaluate(button => getComputedStyle(button).transform);
  expect(pressedTransform).not.toBe('none');
  await page.mouse.move(1, 1);
  await page.mouse.up();
  const saveCallsBeforePublish = await page.evaluate(() => window.__opsAutoMatchCalls.filter(call => call.name === 'save_travian_operation_planning'));
  expect(saveCallsBeforePublish).toHaveLength(0);
  await page.locator('#opsPublishExportedPlan').click();
  await expect(page.locator('#opsStatus')).toContainText('已確認配對並發布 6 位盟友、共 18 筆個人任務');

  const assigned = await page.evaluate(() => window.__autoMatchedPlans);
  expect(assigned).toHaveLength(6);
  for (const [participantId, sourceCoord] of [['ally-a', '-20|35'], ['ally-b', '-21|36'], ['ally-c', '1|1'], ['ally-no-report', '-12|18'], ['ally-no-report-gaul', '-13|19'], ['ally-no-report-roman', '-14|20']]) {
    const personalTasks = assigned.find(p => p.participant_id === participantId).plan_payload.tasks;
    expect(personalTasks).toHaveLength(3);
    expect(personalTasks.map(t => t.taskId).sort()).toEqual(['task-a', 'task-b', 'task-c']);
    expect(personalTasks.every(t => t.sourceCoord === sourceCoord)).toBe(true);
    expect(personalTasks.every(t => t.sendAtIso && t.arrivalAtIso)).toBe(true);
    expect(personalTasks.every(t => t.estimated === true)).toBe(true);
  }
  const wallTasks = assigned.find(p => p.participant_id === 'ally-a').plan_payload.tasks;
  expect(wallTasks[0].slowestUnitKey).toBe('catapults');
  expect(wallTasks[0].artifactBoots).toBe('large');
  expect(wallTasks[0].arenaLevel).toBe(15);
  const mainTasks = assigned.find(p => p.participant_id === 'ally-b').plan_payload.tasks;
  expect(mainTasks[0].slowestUnitKey).toBe('swordsman');
  const noReportTasks = assigned.find(p => p.participant_id === 'ally-no-report').plan_payload.tasks;
  expect(noReportTasks[0].slowestUnitKey).toBe('catapults');
  expect(noReportTasks[0].troopDataBasis).toBe('cata-default');
  expect(noReportTasks[0].artifactBoots).toBe('none');
  expect(noReportTasks[0].arenaLevel).toBe(8);
  expect(noReportTasks.every(t => t.estimated === true)).toBe(true);
  const gaulNoReportTasks = assigned.find(p => p.participant_id === 'ally-no-report-gaul').plan_payload.tasks;
  expect(gaulNoReportTasks[0].slowestUnitKey).toBe('catapults');
  expect(gaulNoReportTasks[0].slowestUnitLabel).toBe('投石車');
  expect(gaulNoReportTasks[0].troopDataBasis).toBe('cata-default');
  expect(gaulNoReportTasks[0].artifactBoots).toBe('large');
  expect(gaulNoReportTasks[0].arenaLevel).toBe(17);
  const romanNoReportTasks = assigned.find(p => p.participant_id === 'ally-no-report-roman').plan_payload.tasks;
  expect(romanNoReportTasks[0].slowestUnitKey).toBe('catapults');
  expect(romanNoReportTasks[0].troopDataBasis).toBe('cata-default');
  expect(romanNoReportTasks[0].artifactBoots).toBe('small_unique');
  expect(romanNoReportTasks[0].arenaLevel).toBe(12);
  const followupTasks = assigned.find(p => p.participant_id === 'ally-c').plan_payload.tasks;
  const allyCGamma = followupTasks.find(t => t.taskId === 'task-c');
  expect(allyCGamma.sourceCoord).toBe('1|1');
  expect(allyCGamma.originalSourceCoord).toBe('99|99');
  expect(allyCGamma.arrivalAtIso).toBe('2026-12-22T23:10:00.000Z');
  expect(allyCGamma.sendAtIso).not.toBe('2026-12-22T22:10:00.000Z');
  expect(allyCGamma.slowestUnitKey).toBe('imperian');

  const reportsAfterSync = await page.evaluate(() => window.__opsAutoMatchParticipants.map(p => ({ id:p.participant_id, profile:p.profile_payload, army:p.army_payload, tasks:p.plan_payload.tasks })));
  expect(reportsAfterSync[0].profile.villages[0].arenaLevel).toBe(15);
  expect(reportsAfterSync[0].army.villages[0].attackTroops.club1).toBe(1000);
  expect(reportsAfterSync.find(p => p.id === 'ally-pending').tasks.map(t => t.taskId)).toEqual(['previous-task']);
  expect(reportsAfterSync.find(p => p.id === 'ally-no-report').tasks).toHaveLength(3);
  expect(reportsAfterSync.find(p => p.id === 'ally-no-report-gaul').tasks).toHaveLength(3);
  expect(reportsAfterSync.find(p => p.id === 'ally-no-report-roman').tasks).toHaveLength(3);

  const saveCall = await page.evaluate(() => window.__opsAutoMatchCalls.find(call => call.name === 'save_travian_operation_planning'));
  expect(saveCall.args.p_planning_payload.source).toBe('attackTimerExport');
  expect(saveCall.args.p_planning_payload.assignmentMode).toBe('allTargetsForEachConfiguredAlly');
  expect(saveCall.args.p_planning_payload.manualAssignments).toBeUndefined();
  expect(saveCall.args.p_planning_payload.matchingSlowSpeed).toBeUndefined();
  expect(saveCall.args.p_participant_plans).toHaveLength(6);
  await expect(page.locator('#opsImportedPlanSummary')).toContainText('目前狀態：已發布');
  await expect(page.locator('#opsTargetStep')).toBeHidden();
  await expect(page.locator('#opsPlannerPanel')).toBeHidden();

  // Owner can adjust one participant's entire personal schedule without changing peers.
  await page.setViewportSize({ width: 1440, height: 960 });
  const mainOffsetCell=page.locator('#opsParticipantsTable [data-private-link-cell][data-participant-id="ally-b"]');
  const wallOffsetCell=page.locator('#opsParticipantsTable [data-private-link-cell][data-participant-id="ally-a"]');
  await expect(mainOffsetCell.locator('.ops-arrival-tune')).toBeVisible();
  const accessMetrics=await mainOffsetCell.locator('.ops-participant-access').evaluate(el=>{
    const buttons=[...el.querySelectorAll(':scope > button')].map(button=>{
      const rect=button.getBoundingClientRect();
      return {top:rect.top,height:rect.height,width:rect.width,minWidth:getComputedStyle(button).minWidth};
    });
    const rect=el.getBoundingClientRect();
    return {display:getComputedStyle(el).display,width:rect.width,height:rect.height,buttons};
  });
  expect(accessMetrics.display).toBe('grid');
  expect(accessMetrics.buttons.every(button=>button.minWidth==='0px')).toBeTruthy();
  expect(accessMetrics.width).toBeLessThanOrEqual(228.5);
  expect(accessMetrics.height).toBeLessThanOrEqual(110);
  expect(accessMetrics.buttons).toHaveLength(3);
  expect(Math.max(...accessMetrics.buttons.map(button=>button.height))).toBeLessThanOrEqual(31);
  expect(Math.max(...accessMetrics.buttons.map(button=>button.top))-Math.min(...accessMetrics.buttons.map(button=>button.top))).toBeLessThanOrEqual(1.5);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileAccessMetrics=await mainOffsetCell.locator('.ops-participant-access').evaluate(el=>{
    const rect=el.getBoundingClientRect();
    const buttons=[...el.querySelectorAll(':scope > button')].map(button=>button.getBoundingClientRect());
    return {width:rect.width,buttonHeights:buttons.map(button=>button.height),buttonTops:buttons.map(button=>button.top)};
  });
  expect(mobileAccessMetrics.width).toBeLessThanOrEqual(228.5);
  expect(Math.max(...mobileAccessMetrics.buttonHeights)).toBeLessThanOrEqual(31);
  expect(Math.max(...mobileAccessMetrics.buttonTops)-Math.min(...mobileAccessMetrics.buttonTops)).toBeLessThanOrEqual(1.5);

  const readArrivalTunerMetrics=()=>mainOffsetCell.locator('.ops-arrival-tune').evaluate(el=>{
    const head=el.querySelector('.ops-arrival-tune-head');
    const value=el.querySelector('[data-arrival-offset-value]');
    const actions=el.querySelector('.ops-arrival-tune-actions');
    const buttons=[...actions.querySelectorAll('button')];
    return {
      width:el.getBoundingClientRect().width,
      maxWidth:getComputedStyle(el).maxWidth,
      height:el.getBoundingClientRect().height,
      headingSize:parseFloat(getComputedStyle(head).fontSize),
      headingWrap:getComputedStyle(head).flexWrap,
      labelWhiteSpace:getComputedStyle(head.querySelector('span')).whiteSpace,
      valueSize:parseFloat(getComputedStyle(value).fontSize),
      valueWhiteSpace:getComputedStyle(value).whiteSpace,
      valueHeight:value.getBoundingClientRect().height,
      buttonSize:parseFloat(getComputedStyle(buttons[0]).fontSize),
      actionDisplay:getComputedStyle(actions).display,
      buttonTopSpread:Math.max(...buttons.map(button=>button.getBoundingClientRect().top))-Math.min(...buttons.map(button=>button.getBoundingClientRect().top))
    };
  });
  await page.setViewportSize({width:1440,height:960});
  const desktopTunerMetrics=await readArrivalTunerMetrics();
  expect(desktopTunerMetrics.width).toBeLessThanOrEqual(228.5);
  expect(desktopTunerMetrics.maxWidth).toBe('228px');
  expect(desktopTunerMetrics.height).toBeLessThanOrEqual(80);
  expect(desktopTunerMetrics.headingSize).toBeGreaterThanOrEqual(11);
  expect(desktopTunerMetrics.headingWrap).toBe('nowrap');
  expect(desktopTunerMetrics.labelWhiteSpace).toBe('nowrap');
  expect(desktopTunerMetrics.valueSize).toBeGreaterThanOrEqual(14);
  expect(desktopTunerMetrics.valueWhiteSpace).toBe('nowrap');
  expect(desktopTunerMetrics.valueHeight).toBeLessThanOrEqual(18);
  expect(desktopTunerMetrics.buttonSize).toBeGreaterThanOrEqual(11.5);
  expect(desktopTunerMetrics.actionDisplay).toBe('grid');
  expect(desktopTunerMetrics.buttonTopSpread).toBeLessThanOrEqual(1.5);

  await page.setViewportSize({width:390,height:844});
  const mobileTunerMetrics=await readArrivalTunerMetrics();
  expect(mobileTunerMetrics.width).toBeLessThanOrEqual(228.5);
  expect(mobileTunerMetrics.height).toBeLessThanOrEqual(80);
  expect(mobileTunerMetrics.valueWhiteSpace).toBe('nowrap');
  expect(mobileTunerMetrics.valueHeight).toBeLessThanOrEqual(18);
  expect(mobileTunerMetrics.actionDisplay).toBe('grid');
  expect(mobileTunerMetrics.buttonTopSpread).toBeLessThanOrEqual(1.5);
  await expect(mainOffsetCell.locator('[data-arrival-offset-value]')).toHaveText('+0 秒');
  await expect(wallOffsetCell.locator('[data-arrival-offset-value]')).toHaveText('+0 秒');
  const mainBaseArrival=Date.parse(mainTasks[0].arrivalAtIso);
  const mainBaseSend=Date.parse(mainTasks[0].sendAtIso);
  const wallBaseArrival=Date.parse(wallTasks[0].arrivalAtIso);
  await mainOffsetCell.locator('[data-arrival-offset-step="1"]').click();
  await expect(mainOffsetCell.locator('[data-arrival-offset-value]')).toHaveText('+1 秒');
  let personalAfterOffset=await page.evaluate(()=>window.__opsAutoMatchParticipants.map(p=>({id:p.participant_id,offset:p.plan_payload?.arrivalOffsetSeconds,tasks:p.plan_payload?.tasks||[]})));
  const updatedMain=personalAfterOffset.find(p=>p.id==='ally-b');
  expect(updatedMain.offset).toBe(1);
  expect(Date.parse(updatedMain.tasks[0].arrivalAtIso)).toBe(mainBaseArrival+1000);
  expect(Date.parse(updatedMain.tasks[0].sendAtIso)).toBe(mainBaseSend+1000);
  expect(personalAfterOffset.find(p=>p.id==='ally-a').offset||0).toBe(0);
  expect(Date.parse(personalAfterOffset.find(p=>p.id==='ally-a').tasks[0].arrivalAtIso)).toBe(wallBaseArrival);
  const offsetSaveCalls=await page.evaluate(()=>window.__opsAutoMatchCalls.filter(call=>call.name==='save_travian_operation_planning'));
  expect(offsetSaveCalls).toHaveLength(2);
  expect(offsetSaveCalls[1].args.p_participant_plans).toHaveLength(1);
  expect(offsetSaveCalls[1].args.p_participant_plans[0].participant_id).toBe('ally-b');
  await mainOffsetCell.locator('[data-arrival-offset-reset]').click();
  await expect(mainOffsetCell.locator('[data-arrival-offset-value]')).toHaveText('+0 秒');
  personalAfterOffset=await page.evaluate(()=>window.__opsAutoMatchParticipants.map(p=>({id:p.participant_id,offset:p.plan_payload?.arrivalOffsetSeconds,tasks:p.plan_payload?.tasks||[]})));
  expect(personalAfterOffset.find(p=>p.id==='ally-b').offset).toBe(0);
  expect(Date.parse(personalAfterOffset.find(p=>p.id==='ally-b').tasks[0].arrivalAtIso)).toBe(mainBaseArrival);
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



test('Commander can approve or reject a pending participant report edit request', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  const participant = {
    participant_id: 'report-edit-member-1', display_name: 'Howard', revoked: false,
    report_updated_at: '2026-12-20T12:00:00.000Z', report_edit_status: 'pending',
    report_edit_requested_at: '2026-12-20T12:30:00.000Z',
    profile_payload: { villages: [{ coord: '-35|-4', arenaLevel: 20, artifactBoots: 'none' }] },
    army_payload: { villages: [{ coord: '-35|-4', tribe: 'germanic', attackTroops: { club1: 1000 }, rams: 200, catapults: 100 }] },
    plan_payload: { tasks: [] }
  };
  const operation = {
    id: 'report-edit-operation-1', operation_name: 'NT Report Edit Approval',
    server_label: 'Asia 21 ×2', world_speed: 2, map_size: 401, server_timezone: 'UTC', status: 'collecting'
  };
  await page.addInitScript(({ participantSeed, operationSeed }) => {
    const calls = [];
    let currentParticipant = { ...participantSeed };
    const currentOperation = { ...operationSeed };
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: { id: 'report-edit-owner' } }, error: null }),
        getSession: async () => ({ data: { session: { user: { id: 'report-edit-owner' } } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args = {}) => {
        calls.push({ name, args });
        if (name === 'list_travian_operations') return { data: [{
          id: currentOperation.id, operation_name: currentOperation.operation_name, server_label: currentOperation.server_label,
          world_speed: currentOperation.world_speed, participant_count: 1, updated_at: new Date().toISOString()
        }], error: null };
        if (name === 'get_travian_operation_dashboard') return { data: {
          operation: currentOperation, planning_payload: { schemaVersion: 1, tasks: [] }, participants: [currentParticipant]
        }, error: null };
        if (name === 'review_travian_operation_participant_report_edit') {
          if (currentParticipant.participant_id !== args.p_participant_id || currentParticipant.report_edit_status !== 'pending') {
            return { data: null, error: { message: 'REPORT_EDIT_REQUEST_NOT_PENDING' } };
          }
          currentParticipant = { ...currentParticipant, report_edit_status: args.p_approve ? 'approved' : 'rejected', report_edit_reviewed_at: new Date().toISOString() };
          return { data: { participant_id: currentParticipant.participant_id, status: currentParticipant.report_edit_status }, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__reportEditReviewCalls = calls;
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  }, { participantSeed: participant, operationSeed: operation });
  page.on('dialog', async dialog => { await dialog.accept(); });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await page.locator('[data-open-operation="report-edit-operation-1"]').click();
  const row = page.locator('#opsParticipantsTable tr').filter({ hasText: 'Howard' });
  await expect(row.locator('[data-review-report-edit="approve"]')).toBeVisible();
  await expect(row.locator('[data-review-report-edit="reject"]')).toBeVisible();
  await row.locator('[data-review-report-edit="approve"]').click();
  const approvalCall = await page.evaluate(() => window.__reportEditReviewCalls.find(call => call.name === 'review_travian_operation_participant_report_edit'));
  expect(approvalCall.args).toEqual({ p_participant_id: 'report-edit-member-1', p_approve: true });
  await expect(row.locator('[data-review-report-edit]')).toHaveCount(0);
  await expect(row).toContainText('已核准一次修改，等待盟友重新提交');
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



test('Owner can select a saved frequent ally and villages, then create one private link with prefilled village metadata', async ({ page, context }) => {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript(() => {
    const calls = [];
    const roster = {
      schemaVersion: 1,
      players: [{
        id: 'roster-howard',
        name: 'Howard',
        villages: [
          { id: 'village-main', name: '主村', coord: '-20|35', arenaLevel: 20, artifactBoots: 'large', tribe: 'germanic' },
          { id: 'village-east', name: '東部分村', coord: '-18|31', arenaLevel: 12, artifactBoots: 'none', tribe: 'gaul' }
        ]
      }]
    };
    const operation = {
      id: 'operation-roster-test',
      operation_name: 'Roster QA',
      server_label: 'Asia 21 ×2',
      world_speed: 2,
      map_size: 401,
      server_timezone: 'UTC',
      status: 'collecting'
    };
    const participants = [];
    const participantCalls = [];
    let savedRoster = null;
    let inviteIndex = 0;
    const fakeClient = {
      auth: { getUser: async () => ({ data: { user: { id: 'owner-roster-test' } }, error: null }) },
      from(table) {
        if (table !== 'toolkit_sync_data') throw new Error('Unexpected table: ' + table);
        const chain = {
          select() { return chain; },
          eq() { return chain; },
          maybeSingle: async () => ({ data: { payload: savedRoster || roster }, error: null }),
          upsert(row) {
            savedRoster = row.payload;
            window.__savedFrequentRoster = row.payload;
            return {
              select() { return this; },
              single: async () => ({ data: { payload: row.payload }, error: null })
            };
          }
        };
        return chain;
      },
      rpc: async (name, args = {}) => {
        calls.push({ name, args });
        if (name === 'list_travian_operations') return { data: [{ ...operation, participant_count: participants.length }], error: null };
        if (name === 'get_travian_operation_dashboard') {
          return { data: { operation, planning_payload: { source: 'attackTimerExport', tasks: [] }, participants }, error: null };
        }
        if (name === 'get_travian_operation_private_links') return { data: [], error: null };
        if (name === 'add_travian_operation_player') {
          inviteIndex += 1;
          participantCalls.push(args);
          const participant = {
            participant_id: 'roster-invite-' + inviteIndex,
            owner_player_portal_id: 'roster-portal-' + inviteIndex,
            display_name: args.p_display_name,
            revoked: false,
            report_updated_at: null,
            profile_payload: args.p_profile,
            army_payload: { villages: [] },
            plan_payload: { tasks: [] },
            player_token: String(inviteIndex).repeat(64)
          };
          participants.push(participant);
          return { data: participant, error: null };
        }
        if (name === 'add_travian_operation_participant_with_profile' || name === 'add_travian_operation_participant') throw new Error('Expected the stable player-portal assignment RPC for saved villages.');
        return { data: null, error: null };
      }
    };
    window.__rosterCalls = calls;
    window.__rosterParticipantCalls = participantCalls;
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await page.locator('[data-open-operation="operation-roster-test"]').click();
  await expect(page.locator('#opsDashboardPanel')).toBeVisible();
  const rosterDisclosure = page.locator('#opsFrequentRosterDisclosure');
  await expect(rosterDisclosure).not.toHaveAttribute('open');
  await expect(page.locator('#opsFrequentRosterBody')).toBeHidden();
  await rosterDisclosure.locator('summary').click();
  await expect(rosterDisclosure).toHaveAttribute('open', '');
  await expect(page.locator('#opsFrequentRosterBody')).toBeVisible();
  console.log('[roster QA] native disclosure expanded');
  await expect(page.locator('#opsFrequentRosterList')).toContainText('Howard');

  await page.setViewportSize({ width: 1280, height: 900 });
  const desktopRosterLayout = await page.locator('#opsFrequentRoster').evaluate(el => {
    const disclosureElement = el.querySelector('#opsFrequentRosterDisclosure');
    const disclosure = disclosureElement.getBoundingClientRect();
    const summary = disclosureElement.querySelector('summary').getBoundingClientRect();
    const add = el.querySelector('#opsFrequentRosterAdd').getBoundingClientRect();
    const list = el.querySelector('#opsFrequentRosterList').getBoundingClientRect();
    const cardElement = el.querySelector('.ops-roster-player');
    const card = cardElement.getBoundingClientRect();
    const style = getComputedStyle(cardElement);
    const actions = cardElement.querySelector('.ops-roster-player-actions');
    const actionButtons = [...actions.querySelectorAll('button')].map(button => button.getBoundingClientRect());
    return {
      disclosureWidth: disclosure.width, addWidth: add.width, listWidth: list.width,
      addButtonTopOffset: add.top - summary.top,
      cardWidth: card.width, cardHeight: card.height,
      gridAreas: style.gridTemplateAreas,
      headDisplay: getComputedStyle(cardElement.querySelector('.ops-roster-player-head')).display,
      actionsDisplay: getComputedStyle(actions).display,
      actionButtonTopSpread: Math.max(...actionButtons.map(rect => rect.top)) - Math.min(...actionButtons.map(rect => rect.top)),
      playerNameFontSize: parseFloat(getComputedStyle(cardElement.querySelector('.ops-roster-player-choice b')).fontSize),
      villageNameFontSize: parseFloat(getComputedStyle(cardElement.querySelector('.ops-roster-village b')).fontSize),
      villageMetaFontSize: parseFloat(getComputedStyle(cardElement.querySelector('.ops-roster-village small')).fontSize)
    };
  });
  expect(desktopRosterLayout.disclosureWidth).toBeGreaterThan(600);
  expect(desktopRosterLayout.addWidth).toBeLessThanOrEqual(220);
  expect(Math.abs(desktopRosterLayout.addButtonTopOffset)).toBeLessThan(12);
  expect(desktopRosterLayout.cardWidth).toBeGreaterThan(desktopRosterLayout.listWidth * 0.9);
  console.log('[V775 roster layout]', JSON.stringify(desktopRosterLayout));
  expect(desktopRosterLayout.cardHeight).toBeLessThan(160);
  expect(desktopRosterLayout.gridAreas).toContain('identity villages actions');
  expect(desktopRosterLayout.headDisplay).toBe('contents');
  expect(desktopRosterLayout.actionsDisplay).toBe('flex');
  expect(desktopRosterLayout.actionButtonTopSpread).toBeLessThan(2);
  expect(desktopRosterLayout.playerNameFontSize).toBeGreaterThanOrEqual(16);
  expect(desktopRosterLayout.villageNameFontSize).toBeGreaterThanOrEqual(13);
  expect(desktopRosterLayout.villageMetaFontSize).toBeGreaterThanOrEqual(11);

  await page.locator('[data-roster-player-choice="roster-howard"]').check();
  await expect(page.locator('[data-roster-village="village-main"]')).toBeChecked();
  await expect(page.locator('[data-roster-village="village-east"]')).toBeChecked();
  await page.locator('#opsNewParticipantNames').fill('Manual Ally');
  await page.locator('#opsFrequentRosterApply').click();
  console.log('[roster QA] one-click roster apply created the dedicated portal');
  await expect(page.locator('#opsNewParticipantNames')).toHaveValue('Manual Ally');
  await expect(page.locator('#opsParticipantsTable [data-copy-player-portal-id]')).toHaveCount(1);
  await expect(page.locator('#opsFrequentRosterSummary')).toContainText('已選 0 位玩家');
  await page.locator('#opsNewParticipantNames').fill('');
  await rosterDisclosure.locator('summary').click();
  await expect(rosterDisclosure).not.toHaveAttribute('open');
  await expect(page.locator('#opsFrequentRosterBody')).toBeHidden();
  await rosterDisclosure.locator('summary').click();
  await expect(rosterDisclosure).toHaveAttribute('open', '');
  await expect(page.locator('[data-roster-player-choice="roster-howard"]')).not.toBeChecked();

  await page.setViewportSize({ width: 390, height: 844 });
  const rosterLayout = await page.locator('#opsFrequentRoster').evaluate(el => {
    const rect = el.getBoundingClientRect();
    const heading = el.querySelector(':scope > .ops-roster-heading');
    const headingStyle = getComputedStyle(heading);
    const summary = el.querySelector('#opsFrequentRosterDisclosure summary').getBoundingClientRect();
    const add = el.querySelector('#opsFrequentRosterAdd').getBoundingClientRect();
    return {
      width: rect.width, right: rect.right, viewport: document.documentElement.clientWidth,
      addButtonTopOffset: add.top - summary.top,
      headingDisplay: headingStyle.display,
      addButtonWidth: add.width
    };
  });
  expect(rosterLayout.width).toBeGreaterThan(0);
  expect(rosterLayout.right).toBeLessThanOrEqual(rosterLayout.viewport + 1);
  expect(Math.abs(rosterLayout.addButtonTopOffset)).toBeLessThan(12);
  expect(rosterLayout.headingDisplay).toBe('block');
  expect(rosterLayout.addButtonWidth).toBeLessThan(160);
  const mobileRosterCard = page.locator('#opsFrequentRosterList .ops-roster-player').first();
  const mobileRosterStyle = await mobileRosterCard.evaluate(card => {
    const style = getComputedStyle(card);
    const actionButtons = [...card.querySelectorAll('.ops-roster-player-actions button')].map(button => button.getBoundingClientRect());
    const cardRect = card.getBoundingClientRect();
    return {
      gridAreas: style.gridTemplateAreas,
      actionButtonTopSpread: Math.max(...actionButtons.map(rect => rect.top)) - Math.min(...actionButtons.map(rect => rect.top)),
      buttonsFit: actionButtons.every(rect => rect.left >= cardRect.left - 1 && rect.right <= cardRect.right + 1),
      nameSize: parseFloat(getComputedStyle(card.querySelector('.ops-roster-player-choice b')).fontSize)
    };
  });
  expect(mobileRosterStyle.gridAreas).toContain('identity');
  expect(mobileRosterStyle.gridAreas).toContain('villages');
  expect(mobileRosterStyle.gridAreas).toContain('actions');
  expect(mobileRosterStyle.actionButtonTopSpread).toBeLessThan(2);
  expect(mobileRosterStyle.buttonsFit).toBe(true);
  expect(mobileRosterStyle.nameSize).toBeGreaterThanOrEqual(16);

  await expect(page.locator('#opsGeneratedLinksWrap')).toHaveCount(0);
  await expect(page.locator('#opsParticipantsTable [data-copy-player-portal-id]')).toHaveCount(1);
  const seeded = await page.evaluate(() => window.__rosterParticipantCalls);
  expect(seeded).toHaveLength(1);
  expect(seeded[0].p_display_name).toBe('Howard');
  expect(seeded[0].p_profile.villages).toHaveLength(2);
  expect(seeded[0].p_profile.villages.map(v => v.coord)).toEqual(['-20|35', '-18|31']);
  expect(seeded[0].p_profile.villages.map(v => v.arenaLevel)).toEqual([20, 12]);
  expect(seeded[0].p_profile.villages.map(v => v.tribe)).toEqual(['germanic', 'gaul']);
  const rpcNames = await page.evaluate(() => window.__rosterCalls.map(x => x.name));
  expect(rpcNames.filter(name => name === 'add_travian_operation_player')).toHaveLength(1);
  expect(rpcNames.filter(name => name === 'add_travian_operation_participant_with_profile' || name === 'add_travian_operation_participant')).toHaveLength(0);
  await expect(page.locator('#opsParticipantsTable tr').first()).toContainText('Howard');

  await page.locator('#opsFrequentRosterAdd').click();
  console.log('[roster QA] add-player editor opened');
  await page.locator('#opsRosterPlayerName').fill('Ally B');
  let editorVillages = page.locator('#opsRosterVillageEdits [data-roster-village-row]');
  await editorVillages.nth(0).locator('[data-roster-village-field="name"]').fill('西方主村');
  await expect(editorVillages.nth(0).locator('[data-roster-village-field="artifactBoots"]')).toContainText('小型神器靴 ×2');
  await editorVillages.nth(0).locator('[data-roster-village-field="coord"]').fill('-10|20');
  await editorVillages.nth(0).locator('[data-roster-village-field="arenaLevel"]').fill('10');
  await editorVillages.nth(0).locator('[data-roster-village-field="artifactBoots"]').selectOption('large');
  await editorVillages.nth(0).locator('[data-roster-village-field="tribe"]').selectOption('germanic');
  await page.locator('#opsRosterAddVillage').click();
  editorVillages = page.locator('#opsRosterVillageEdits [data-roster-village-row]');
  await expect(editorVillages).toHaveCount(2);
  await expect(editorVillages.nth(0).locator('[data-roster-village-field="name"]')).toHaveValue('西方主村');
  await expect(editorVillages.nth(0).locator('[data-roster-village-field="coord"]')).toHaveValue('-10|20');
  await editorVillages.nth(1).locator('[data-roster-village-field="name"]').fill('南方分村');
  await editorVillages.nth(1).locator('[data-roster-village-field="coord"]').fill('-12|18');
  await editorVillages.nth(1).locator('[data-roster-village-field="arenaLevel"]').fill('5');
  await editorVillages.nth(1).locator('[data-roster-village-field="artifactBoots"]').selectOption('none');
  await editorVillages.nth(1).locator('[data-roster-village-field="tribe"]').selectOption('gaul');
  await page.locator('#opsRosterSave').click();
  console.log('[roster QA] player saved');
  await expect(page.locator('#opsFrequentRosterList')).toContainText('Ally B');
  const savedRoster = await page.evaluate(() => window.__savedFrequentRoster);
  const savedAlly = savedRoster.players.find(p => p.name === 'Ally B');
  expect(savedAlly.villages).toHaveLength(2);
  expect(savedAlly.villages.map(v => v.coord)).toEqual(['-10|20', '-12|18']);
  expect(savedAlly.villages[0].artifactBoots).toBe('large');
  expect(savedAlly.villages[1].tribe).toBe('gaul');
});

test('Private participant report renders and submits every prefilled source village', async ({ page, context }) => {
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
      rpc: async (name, args = {}) => {
        calls.push({ name, args });
        if (name === 'get_travian_operation_participant') return { data: {
          operation: { operation_name: 'Multi Village QA', server_label: 'Asia 21 ×2', world_speed: 2, map_size: 401, server_timezone: 'UTC' },
          participant: {
            display_name: 'Howard',
            profile_payload: { villages: [
              { villageName: '主村', coord: '-20|35', x: -20, y: 35, arenaLevel: 20, artifactBoots: 'large', hasArtifactBoots: true, tribe: 'germanic' },
              { villageName: '東部分村', coord: '-18|31', x: -18, y: 31, arenaLevel: 12, artifactBoots: 'none', hasArtifactBoots: false, tribe: 'gaul' }
            ] },
            army_payload: { villages: [
              { villageName: '主村', coord: '-20|35', tribe: 'germanic', attackTroops: { club1: 0, axeman: 0, knight1: 0 }, rams: 0, catapults: 0 },
              { villageName: '東部分村', coord: '-18|31', tribe: 'gaul', attackTroops: { swordsman: 0, theutates: 0, haeduan: 0 }, rams: 0, catapults: 0 }
            ] },
            plan_payload: {},
            report_updated_at: null,
            report_edit_status: 'none'
          }
        }, error: null };
        if (name === 'submit_travian_operation_participant_report') {
          window.__multiVillageSubmission = args;
          return { data: { updated_at: '2026-12-24T14:00:00.000Z' }, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__multiVillageCalls = calls;
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { location.hash = 'alliance/' + 'd'.repeat(64); });
  await expect(page.locator('#opsParticipantContent')).toBeVisible();
  await expect(page.locator('#opsVillageCards [data-village-card]')).toHaveCount(2);
  await expect(page.locator('#opsVillageCards')).toContainText('主村');
  await expect(page.locator('#opsVillageCards')).toContainText('東部分村');

  const villages = page.locator('#opsVillageCards [data-village-card]');
  await villages.nth(0).locator('[data-attack-unit="club1"]').fill('12000');
  await villages.nth(0).locator('input[data-village="rams"]').fill('240');
  await villages.nth(0).locator('input[data-village="catapults"]').fill('60');
  await villages.nth(1).locator('[data-attack-unit="swordsman"]').fill('6000');
  await villages.nth(1).locator('[data-attack-unit="theutates"]').fill('1200');
  await villages.nth(1).locator('input[data-village="rams"]').fill('80');
  await page.locator('#opsSubmitReport').click();

  const submitted = await page.evaluate(() => window.__multiVillageSubmission);
  expect(submitted.p_profile.villages).toHaveLength(2);
  expect(submitted.p_army.villages).toHaveLength(2);
  expect(submitted.p_profile.villages.map(v => v.coord)).toEqual(['-20|35', '-18|31']);
  expect(submitted.p_profile.villages.map(v => v.villageName)).toEqual(['主村', '東部分村']);
  expect(submitted.p_army.villages[0].attackTroops.club1).toBe(12000);
  expect(submitted.p_army.villages[1].attackTroops.swordsman).toBe(6000);
  expect(submitted.p_army.villages[0].rams).toBe(240);
  expect(submitted.p_army.villages[1].catapults).toBe(0);
  await expect(villages.nth(0).locator('input[data-village="coord"]')).toBeDisabled();
  await expect(villages.nth(1).locator('input[data-village="coord"]')).toBeDisabled();
  await expect(page.locator('#opsParticipantReportEditor')).toBeHidden();
  await expect(page.locator('#opsParticipantReportCompact')).toBeVisible();
  await expect(page.locator('#opsRequestReportEdit')).toBeVisible();
  await page.locator('#opsRequestReportEdit').click();
  await expect(page.locator('#opsParticipantReportCompactStatus')).toHaveText('Change request pending approval');
  await expect(page.locator('#opsRequestReportEdit')).toBeHidden();
});


test('V704 fixed player portal shows only current operations and latest synchronized plans', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  const activeA = '11111111-1111-4111-8111-111111111111';
  const activeB = '22222222-2222-4222-8222-222222222222';
  const submittedId = '88888888-8888-4888-8888-888888888888';
  const historyId = '33333333-3333-4333-8333-333333333333';
  await page.addInitScript(({ activeA, activeB, submittedId, historyId }) => {
    const calls = [];
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: null }, error: null }),
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
      },
      rpc: async (name, args = {}) => {
        calls.push({ name, args });
        if (name === 'get_travian_player_portal') return { data: {
          player: { player_portal_id: '44444444-4444-4444-8444-444444444444', display_name: 'Howard QA' },
          operations: [
            {
              participant_id: activeA, operation_id: '55555555-5555-4555-8555-555555555555',
              operation_name: 'Winter Offensive', server_label: 'Asia 21 ×2', world_speed: 2, map_size: 401,
              server_timezone: 'UTC', status: 'published', created_at: '2026-12-24T10:00:00.000Z',
              profile_payload: { villages: [
                { villageName: 'Main Village', coord: '-20|35', arenaLevel: 20, artifactBoots: 'large', hasArtifactBoots: true },
                { villageName: 'East Village', coord: '-18|31', arenaLevel: 10, artifactBoots: 'none', hasArtifactBoots: false }
              ] },
              army_payload: { villages: [
                { villageName: 'Main Village', coord: '-20|35', tribe: 'germanic', attackTroops: { club1: 0, axeman: 0, knight1: 0 }, rams: 0, catapults: 0 },
                { villageName: 'East Village', coord: '-18|31', tribe: 'gaul', attackTroops: { swordsman: 0, theutates: 0, haeduan: 0 }, rams: 0, catapults: 0 }
              ] },
              plan_payload: { tasks: [
                { attackType: '真波', role: '主攻', targetName: 'Enemy Beta - Latest Sync', targetCoord: '-42|52', sourceCoord: '-20|35', slowestUnitLabel: '棍棒兵', estimated: true, travelLabel: '01:20:00', sendAtIso: '2026-12-25T10:00:00.000Z', arrivalAtIso: '2026-12-25T11:20:00.000Z' }
              ] },
              report_updated_at: null, report_edit_status: 'none'
            },
            {
              participant_id: activeB, operation_id: '66666666-6666-4666-8666-666666666666',
              operation_name: 'Spring Defense', server_label: 'Asia 21 ×2', world_speed: 2, map_size: 401,
              server_timezone: 'UTC', status: 'collecting', created_at: '2026-12-23T10:00:00.000Z',
              profile_payload: { villages: [
                { villageName: 'Roman Outpost', coord: '-5|8', arenaLevel: 4, artifactBoots: 'none', hasArtifactBoots: false }
              ] },
              army_payload: { villages: [
                { villageName: 'Roman Outpost', coord: '-5|8', tribe: 'roman', attackTroops: { imperian: 0, imperatoris: 0, caesaris: 0 }, rams: 0, catapults: 0 }
              ] },
              plan_payload: { tasks: [] },
              report_updated_at: null, report_edit_status: 'none'
            },
            {
              participant_id: submittedId, operation_id: '99999999-9999-4999-8999-999999999999',
              operation_name: 'Fortress Defense', server_label: 'Asia 21 ×2', world_speed: 2, map_size: 401,
              server_timezone: 'UTC', status: 'published', created_at: '2026-12-22T10:00:00.000Z',
              profile_payload: { villages: [{ villageName: 'Fortress', coord: '-8|18', arenaLevel: 15, artifactBoots: 'none', hasArtifactBoots: false }] },
              army_payload: { villages: [{ villageName: 'Fortress', coord: '-8|18', tribe: 'germanic', attackTroops: { club1: 8000, axeman: 2500, knight1: 400 }, rams: 40, catapults: 12 }] },
              plan_payload: { tasks: [{ taskLabel: 'Latest Synced Target', targetName: 'Enemy Gamma', targetCoord: '-30|40', sourceCoord: '-8|18', estimated: true, sendAtIso: '2026-12-25T10:00:00.000Z', arrivalAtIso: '2026-12-25T11:00:00.000Z' }] },
              report_updated_at: '2026-12-24T15:29:37.000Z', report_edit_status: 'none'
            },
            {
              participant_id: historyId, operation_id: '77777777-7777-4777-8777-777777777777',
              operation_name: 'Autumn Campaign', server_label: 'Asia 21 ×2', world_speed: 2, map_size: 401,
              server_timezone: 'UTC', status: 'closed', created_at: '2026-11-20T10:00:00.000Z',
              profile_payload: { villages: [{ villageName: 'Old Main', coord: '-10|10', arenaLevel: 5, artifactBoots: 'none', hasArtifactBoots: false }] },
              army_payload: { villages: [{ villageName: 'Old Main', coord: '-10|10', tribe: 'germanic', attackTroops: { club1: 500 }, rams: 0, catapults: 0 }] },
              plan_payload: { tasks: [] },
              report_updated_at: '2026-11-21T12:00:00.000Z', report_edit_status: 'none'
            }
          ]
        }, error: null };
        if (name === 'submit_travian_player_portal_report') {
          window.__fixedPortalSubmissions = window.__fixedPortalSubmissions || [];
          window.__fixedPortalSubmissions.push(args);
          return { data: { saved: true, participant_id: args.p_participant_id, updated_at: '2026-12-24T14:00:00.000Z', report_edit_status: 'none' }, error: null };
        }
        return { data: null, error: null };
      }
    };
    window.__fixedPortalCalls = calls;
    window.supabase = { createClient: () => fakeClient };
    window.__travianSupabaseClient = fakeClient;
  }, { activeA, activeB, submittedId, historyId });

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { location.hash = 'player/' + 'e'.repeat(64); });
  await expect(page.locator('html')).toHaveClass(/alliance-participant-portal/);
  await expect(page.locator('#opsParticipantContent')).toBeVisible();
  await expect(page.locator('#opsParticipantTitle')).toHaveText('Howard QA');
  await expect(page.locator('#opsParticipantMeta')).toHaveText('Personal Mission Hub');
  const profileSettings = page.locator('#opsParticipantProfileSummary');
  await expect(profileSettings).toBeVisible();
  await expect(profileSettings).not.toContainText('Main Village');
  await expect(profileSettings).toContainText('SEND FROM');
  await expect(profileSettings).toContainText('-20|35');
  await expect(profileSettings).toContainText('TS Lv.20');
  await expect(profileSettings).toContainText('Large Boots ×1.5');
  await expect(profileSettings).not.toContainText('East Village');
  await expect(profileSettings).toContainText('-18|31');
  await expect(profileSettings).toContainText('TS Lv.10');
  await expect(profileSettings).toContainText('No Boots');
  await expect(profileSettings).toContainText('CataTime');
  await expect(page.locator('#opsParticipantContent')).toContainText('Current Missions');
  await expect(page.locator('#opsParticipantContent')).not.toContainText('Operation History');
  await expect(page.locator('#opsParticipantContent')).toContainText('Winter Offensive');
  await expect(page.locator('#opsParticipantContent')).toContainText('Spring Defense');
  await expect(page.locator('#opsParticipantContent')).toContainText('Fortress Defense');
  await expect(page.locator('#opsParticipantContent')).not.toContainText('Autumn Campaign');

  const cardA = page.locator('[data-player-operation-card="' + activeA + '"]');
  const cardB = page.locator('[data-player-operation-card="' + activeB + '"]');
  const submittedCard = page.locator('[data-player-operation-card="' + submittedId + '"]');
  const historyCard = page.locator('[data-player-operation-card="' + historyId + '"]');
  await expect(cardA.locator('[data-village-card]')).toHaveCount(2);
  await expect(cardA.locator('[data-player-plan]')).toContainText('Enemy Beta - Latest Sync');
  await expect(cardA.locator('[data-player-plan]')).not.toContainText('Enemy Alpha');
  await expect(cardA.locator('[data-player-plan] .ops-plan-task').first()).toHaveCSS('display', 'grid');
  await expect(cardA.locator('[data-player-plan] .ops-plan-target-block').first()).toHaveCSS('display', 'grid');
  await expect(historyCard).toHaveCount(0);
  await expect(submittedCard.locator('[data-player-report-heading]')).toBeHidden();
  await expect(submittedCard.locator('[data-player-report-editor]')).toBeHidden();
  await expect(submittedCard.locator('[data-player-villages]')).toBeHidden();
  await expect(submittedCard.locator('[data-player-report-compact]')).toBeVisible();
  await expect(submittedCard.locator('[data-player-request-report-edit]')).toBeVisible();

  await cardA.locator('[data-attack-unit="club1"]').fill('12000');
  await cardA.locator('input[data-village="rams"]').first().fill('240');
  await cardA.locator('[data-player-submit-report]').click();
  await cardB.locator('[data-attack-unit="imperian"]').fill('3200');
  await cardB.locator('[data-player-submit-report]').click();
  await submittedCard.locator('[data-player-request-report-edit]').click();
  await expect(submittedCard.locator('[data-player-report-compact-status]')).toHaveText('Change request pending approval');
  await expect(submittedCard.locator('[data-player-request-report-edit]')).toBeHidden();

  const submissions = await page.evaluate(() => window.__fixedPortalSubmissions);
  expect(submissions).toHaveLength(2);
  expect(submissions.map(x => x.p_participant_id)).toEqual([activeA, activeB]);
  expect(submissions[0].p_profile.villages).toHaveLength(2);
  expect(submissions[0].p_army.villages[0].attackTroops.club1).toBe(12000);
  expect(submissions[0].p_army.villages[0].rams).toBe(240);
  expect(submissions[1].p_profile.villages).toHaveLength(1);
  expect(submissions[1].p_army.villages[0].attackTroops.imperian).toBe(3200);
  await expect(cardA.locator('input[data-village="coord"]').first()).toBeDisabled();
  await expect(cardB.locator('input[data-village="coord"]').first()).toBeDisabled();
  expect(await page.evaluate(() => window.__fixedPortalCalls.filter(x => x.name === 'get_travian_player_portal').length)).toBe(1);
});
