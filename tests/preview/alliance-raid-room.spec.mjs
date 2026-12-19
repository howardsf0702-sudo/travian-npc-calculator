import { test, expect } from '@playwright/test';

async function installRaidRoomSupabaseMock(page, role) {
  await page.addInitScript((requestedRole) => {
    const state = {
      user: { id: requestedRole === 'commander' ? 'user-commander' : 'user-member', email: requestedRole + '@example.test' },
      role: requestedRole,
      rooms: [],
      calls: [],
      room: null,
    };
    window.__raidRoomFakeState = state;
    const privateTargetName = requestedRole === 'commander'
      ? 'Commander Private Target'
      : 'Member Private Target';
    localStorage.setItem('travian_attack_tasks_v1', JSON.stringify({
      version: 1,
      rows: [{
        id: 77,
        name: privateTargetName,
        coord: { x: 12, y: -34 },
        isTrue: true,
        distance: 20,
        travel: 1200,
        send: 36000,
        arrival: 37200,
        source: 'manual',
        wavePlan: null
      }]
    }));
    localStorage.setItem('travian_attack_wave_loadout_v1', JSON.stringify({
      club: 777, catapult: 123, mainCatPerTarget: 9, wavesPerTarget: 6
    }));
    localStorage.setItem('travian_attack_wave_summary_v1', JSON.stringify({
      fakeTargets: 1, realTargets: 0, fakeWavesPerTarget: 6, realWavesPerTarget: 6,
      followWavesPerTarget: 0, followClubPerWave: 0, followCatPerWave: 0,
      availableClub: 777, availableCat: 123, totalFakeWaves: 6, fakeClub: 114,
      fakeCat: 6, totalRealFollowWaves: 0, followClub: 0, followCat: 0,
      mainClub: 0, mainCat: 0, mainCatPerTarget: 9, mainCatRequired: 0,
      shortClub: 0, shortCat: 0, enough: true, calculatedAt: Date.now()
    }));

    const sampleTasks = {
      version: 1,
      rows: [{
        id: 1,
        name: 'Shared Target Alpha',
        coord: { x: -42, y: 18 },
        isTrue: false,
        distance: 45.2,
        travel: 2400,
        send: 36000,
        arrival: 38400,
        sendEpoch: Math.floor(Date.now() / 1000) + 3600,
        arrivalEpoch: Math.floor(Date.now() / 1000) + 6000,
        source: 'gettertools',
        wavePlan: {
          kind: 'fake', club: 19, catapult: 1, followClub: 0, followCatapult: 0,
          fakeWavesPerTarget: 8, realWavesPerTarget: 1, followWavesPerTarget: 0, ready: true
        }
      }]
    };

    const makeRoom = (roomRole) => ({
      id: 'room-v594-test',
      room_name: 'NT Test Raid',
      server_label: 'Asia 21 ×2',
      invite_code: roomRole === 'commander' ? 'ABCDEF123456' : null,
      role: roomRole,
      task_payload: roomRole === 'member' ? {
        ...sampleTasks,
        raidWaveLoadout: { club: 333, catapult: 44, mainCatPerTarget: 7, wavesPerTarget: 8 },
        raidWaveSummary: null
      } : { version: 1, rows: [] },
      updated_at: new Date().toISOString(),
      member_count: roomRole === 'commander' ? 1 : 2,
    });

    const client = {
      auth: {
        getSession: async () => ({ data: { session: { user: state.user } }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signOut: async () => ({ error: null }),
      },
      from: () => {
        const builder = {
          select() { return this; },
          eq: async () => ({ data: [], error: null }),
          in: async () => ({ data: [], error: null }),
          upsert: async () => ({ data: null, error: null }),
        };
        return builder;
      },
      rpc: async (name, args = {}) => {
        state.calls.push({ name, args });
        if (name === 'list_travian_raid_rooms') {
          return { data: state.rooms, error: null };
        }
        if (name === 'create_travian_raid_room') {
          state.room = makeRoom('commander');
          state.room.room_name = args.p_room_name || state.room.room_name;
          state.room.server_label = args.p_server_label || state.room.server_label;
          state.rooms = [state.room];
          return { data: state.room, error: null };
        }
        if (name === 'join_travian_raid_room') {
          state.room = makeRoom('member');
          state.rooms = [state.room];
          return { data: state.room, error: null };
        }
        if (name === 'save_travian_raid_room_tasks') {
          if (!state.room || state.role !== 'commander') return { data: null, error: { message: 'COMMANDER_PERMISSION_REQUIRED' } };
          state.room.task_payload = args.p_task_payload;
          state.room.updated_at = new Date().toISOString();
          return { data: { id: state.room.id, updated_at: state.room.updated_at, task_count: state.room.task_payload.rows.length }, error: null };
        }
        if (name === 'leave_travian_raid_room' || name === 'close_travian_raid_room') {
          state.rooms = [];
          state.room = null;
          return { data: { left: true, closed: true }, error: null };
        }
        return { data: null, error: { message: 'Unexpected RPC: ' + name } };
      },
    };
    window.supabase = { createClient: () => client };
  }, role);
}

async function openRaidRoomPage(page, context, role) {
  await installRaidRoomSupabaseMock(page, role);
  await page.addInitScript(() => { window.open = () => null; });
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    return route.abort('blockedbyclient');
  });
  await page.goto('', { waitUntil: 'domcontentloaded' });
  await page.locator('.tool-tab[data-page="attackTimerPage"]').click();
  await expect(page.locator('#raidRoomPanel')).toBeVisible();
  await expect(page.locator('#raidRoomAuthHint')).toBeHidden();
}

test('commander creates an isolated shared raid room and publishes the current task snapshot', async ({ page, context }) => {
  await openRaidRoomPage(page, context, 'commander');
  await page.locator('#raidRoomName').fill('NT Operation Alpha');
  await page.locator('#raidRoomServer').fill('Asia 21 ×2');
  await page.locator('#raidRoomCreate').click();

  await expect(page.locator('#raidRoomCurrent')).toBeVisible();
  await expect(page.locator('#raidRoomCurrentName')).toHaveText('NT Operation Alpha');
  await expect(page.locator('#raidRoomCurrentRole')).toContainText('指揮官');
  await expect(page.locator('#raidRoomInviteCode')).toHaveText('ABCDEF123456');
  await expect(page.locator('#raidRoomCopyInvite')).toBeVisible();
  await expect(page.locator('#atkResult')).toContainText('Commander Private Target');

  const initialSnapshot = await page.evaluate(() => window.__raidRoomFakeState.room.task_payload);
  expect(initialSnapshot.rows).toHaveLength(1);
  expect(initialSnapshot.rows[0].sendEpoch).toEqual(expect.any(Number));
  expect(initialSnapshot.rows[0].arrivalEpoch).toEqual(expect.any(Number));
  expect(initialSnapshot.raidWaveLoadout).toEqual({
    club: 777, catapult: 123, mainCatPerTarget: 9, wavesPerTarget: 6
  });

  await page.locator('.attack-type-btn').click();
  await expect.poll(() => page.evaluate(() => window.__raidRoomFakeState.room.task_payload.rows[0].isTrue)).toBe(false);

  const personalSnapshot = await page.evaluate(() => JSON.parse(localStorage.getItem('travian_attack_tasks_v1')));
  expect(personalSnapshot.rows[0].isTrue).toBe(true);
  const privateWaveLoadout = await page.evaluate(() => JSON.parse(localStorage.getItem('travian_attack_wave_loadout_v1')));
  expect(privateWaveLoadout).toEqual({ club: 777, catapult: 123, mainCatPerTarget: 9, wavesPerTarget: 6 });
  const privateWaveSummary = await page.evaluate(() => JSON.parse(localStorage.getItem('travian_attack_wave_summary_v1')));
  expect(privateWaveSummary.fakeTargets).toBe(1);

  const calls = await page.evaluate(() => window.__raidRoomFakeState.calls.map(call => call.name));
  expect(calls).toContain('create_travian_raid_room');
  expect(calls).toContain('save_travian_raid_room_tasks');
  expect(calls).toContain('list_travian_raid_rooms');
});

test('alliance member joins by invite code and sees the same task table in read-only mode', async ({ page, context }) => {
  await openRaidRoomPage(page, context, 'member');
  await page.locator('#raidRoomInvite').fill('ABCDEF123456');
  await page.locator('#raidRoomJoin').click();

  await expect(page.locator('#raidRoomCurrent')).toBeVisible();
  await expect(page.locator('#raidRoomCurrentRole')).toContainText('盟友');
  await expect(page.locator('#atkResultCard')).toBeVisible();
  await expect(page.locator('#atkResult')).toContainText('Shared Target Alpha');
  await expect(page.locator('#atkResult')).not.toContainText('Member Private Target');
  await expect(page.locator('#attackTimerPage')).toHaveClass(/raid-room-readonly/);
  await expect(page.locator('#getterTaskImport')).toBeHidden();
  await expect(page.locator('#atkManualTargetPanel')).toBeHidden();
  await expect(page.locator('#attackTimerPage .attack-settings-grid')).toBeHidden();
  await expect(page.locator('#attackTimerPage .attack-country-panel')).toBeHidden();
  await expect(page.locator('.attack-type-btn')).toBeDisabled();
  await expect(page.locator('.attack-row-send-btn')).toHaveCount(0);
  await expect(page.locator('.attack-delete-row-btn')).toHaveCount(0);
  await expect(page.locator('.raid-room-member-note')).toContainText('指揮官管理出兵');

  const rpcCalls = await page.evaluate(() => window.__raidRoomFakeState.calls.map(call => call.name));
  expect(rpcCalls).toContain('join_travian_raid_room');
  expect(rpcCalls).not.toContain('save_travian_raid_room_tasks');

  const privateBeforeExit = await page.evaluate(() => JSON.parse(localStorage.getItem('travian_attack_tasks_v1')));
  expect(privateBeforeExit.rows[0].name).toBe('Member Private Target');
  await page.locator('#raidRoomShowPersonal').click();
  await expect(page.locator('#atkResult')).toContainText('Member Private Target');
  await expect(page.locator('#atkResult')).not.toContainText('Shared Target Alpha');
  await expect(page.locator('#attackTimerPage')).not.toHaveClass(/raid-room-readonly/);
  await expect(page.locator('#attackWaveClubAvailable')).toHaveValue('777');
  await expect(page.locator('#attackWaveCatapultAvailable')).toHaveValue('123');
});
