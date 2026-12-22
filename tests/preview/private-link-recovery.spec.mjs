import { test, expect } from '@playwright/test';

async function openCommanderOperation(page, context, fixture) {
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.addInitScript((state) => {
    const calls = [];
    const participant = {
      participant_id: state.participantId,
      display_name: state.displayName,
      revoked: false,
      profile_payload: { villages: [] },
      army_payload: { villages: [] },
      plan_payload: {},
      report_updated_at: null
    };
    const operation = {
      id: state.operationId,
      operation_name: state.operationName,
      server_label: 'Asia 21 ×2',
      world_speed: 2,
      map_size: 401,
      server_timezone: 'UTC'
    };
    if (state.cachedToken) {
      localStorage.setItem('ttAllianceOpsPrivateLinks:' + state.ownerId, JSON.stringify({
        [state.participantId]: {
          operation_id: state.operationId,
          display_name: state.displayName,
          token: state.cachedToken,
          url: location.origin + location.pathname + location.search + '#alliance/' + state.cachedToken,
          saved_at: '2026-12-22T00:00:00.000Z'
        }
      }));
    }
    const fakeClient = {
      auth: {
        getUser: async () => ({ data: { user: { id: state.ownerId } }, error: null }),
        getSession: async () => ({ data: { session: { user: { id: state.ownerId } } }, error: null }),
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
        if (name === 'get_travian_operation_private_links') return { data: state.cloudLinks, error: null };
        if (name === 'register_travian_operation_private_link') {
          return args.p_participant_id === participant.participant_id && args.p_token === state.expectedToken
            ? { data: { success: true }, error: null }
            : { data: null, error: { message: 'PARTICIPANT_TOKEN_NOT_FOUND_OR_FORBIDDEN' } };
        }
        return { data: null, error: null };
      }
    };
    window.__privateLinkRecoveryCalls = calls;
    window.supabase = { createClient: () => fakeClient };
  }, fixture);

  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="allianceOpsPage"]').click();
  await page.locator('[data-open-operation="' + fixture.operationId + '"]').click();
  return page.locator('#opsParticipantsTable tr').filter({ hasText: fixture.displayName });
}

test('commander restores encrypted participant links from cloud on a new device', async ({ page, context }) => {
  const token = 'd'.repeat(64);
  const fixture = {
    ownerId: 'commander-cloud-owner',
    operationId: 'operation-cloud-1',
    operationName: 'Cloud Link Recovery',
    participantId: 'participant-cloud-1',
    displayName: 'Cloud Ally',
    expectedToken: token,
    cachedToken: '',
    cloudLinks: [{ participant_id: 'participant-cloud-1', display_name: 'Cloud Ally', token }]
  };
  const memberRow = await openCommanderOperation(page, context, fixture);
  const originalUrl = 'http://127.0.0.1:4173/travian-toolkit/#alliance/' + token;

  await expect(memberRow.locator('[data-view-participant-link="participant-cloud-1"]')).toBeVisible();
  await expect(memberRow.locator('[data-register-original-link]')).toHaveCount(0);
  await expect(memberRow).toContainText('原始網址已加密同步至雲端');
  await memberRow.locator('[data-view-participant-link="participant-cloud-1"]').click();
  await expect(memberRow.locator('[data-private-link-detail]')).toContainText(originalUrl);

  const calls = await page.evaluate(() => window.__privateLinkRecoveryCalls);
  expect(calls.find(call => call.name === 'get_travian_operation_private_links')?.args)
    .toEqual({ p_operation_id: fixture.operationId });
  expect(calls.filter(call => call.name === 'register_travian_operation_private_link')).toHaveLength(0);
  const saved = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith('ttAllianceOpsPrivateLinks:'));
    return key ? JSON.parse(localStorage.getItem(key) || '{}') : {};
  });
  expect(saved[fixture.participantId]).toMatchObject({
    operation_id: fixture.operationId,
    token,
    url: originalUrl
  });
});

test('commander automatically migrates a valid legacy token cached on the old device', async ({ page, context }) => {
  const token = 'e'.repeat(64);
  const fixture = {
    ownerId: 'commander-legacy-owner',
    operationId: 'operation-legacy-auto',
    operationName: 'Legacy Link Migration',
    participantId: 'participant-legacy-auto',
    displayName: 'Legacy Ally',
    expectedToken: token,
    cachedToken: token,
    cloudLinks: []
  };
  const memberRow = await openCommanderOperation(page, context, fixture);
  const originalUrl = 'http://127.0.0.1:4173/travian-toolkit/#alliance/' + token;

  await expect(memberRow.locator('[data-view-participant-link="participant-legacy-auto"]')).toBeVisible();
  await expect(memberRow.locator('[data-register-original-link]')).toHaveCount(0);
  await expect(memberRow).toContainText('原始網址已加密同步至雲端');
  await memberRow.locator('[data-view-participant-link="participant-legacy-auto"]').click();
  await expect(memberRow.locator('[data-private-link-detail]')).toContainText(originalUrl);

  const calls = await page.evaluate(() => window.__privateLinkRecoveryCalls);
  const migrationCall = calls.find(call => call.name === 'register_travian_operation_private_link');
  expect(migrationCall?.args).toEqual({
    p_participant_id: fixture.participantId,
    p_token: token
  });
});
