import { test, expect } from '@playwright/test';

async function installPwpMock(page) {
  await page.addInitScript(() => {
    const state = window.__pwpState = {
      planners: [],
      operation: {
        id: 'op-1',
        planner_id: 'planner-1',
        operation_name: 'Northern Gate',
        server_label: 'Europe 32 x3',
        world_speed: 3,
        map_size: 401,
        server_timezone: 'Europe/Berlin',
        status: 'planning',
        target_arrival_at: null
      },
      targets: [{id:'target-1',operation_id:'op-1',label:'Fortress Alpha',player_name:'Enemy',village_name:'Capital',x:12,y:-34,population:1200}],
      saved_targets: [{id:'saved-1',label:'Saved Fortress',player_name:'Enemy',village_name:'Saved Village',x:20,y:30,population:800}],
      participants: [{id:'part-1',operation_id:'op-1',display_name:'Player One',token:'c'.repeat(64),created_at:'2026-12-22T09:00:00Z',revoked_at:null}],
      tasks: [],
      calls: [],
      participantData: {
        participant:{id:'part-1',display_name:'Player One',profile_payload:{tribe:'germanic'},army_payload:{club1:500},army_updated_at:null},
        operation:{id:'op-1',operation_name:'Northern Gate',server_label:'Europe 32 x3',world_speed:3,map_size:401,server_timezone:'Europe/Berlin',status:'published'},
        tasks:[{
          id:'task-1',task_order:1,wave_type:'real',source_village_name:'Border Camp',source_x:-20,source_y:10,
          arena_level:20,artifact_boots:'large',troop_snapshot:{club1:500},dispatch_at:'2026-12-23T10:00:00Z',
          arrival_at:'2026-12-23T11:00:00Z',plan_payload:{},participant_payload:{},
          target:{id:'target-1',label:'Assigned Fortress',player_name:'Enemy',village_name:'Capital',x:12,y:-34,population:1200}
        }]
      }
    };

    const clone = value => JSON.parse(JSON.stringify(value));
    const api = {
      rpc: async (name,args={}) => {
        state.calls.push({name,args:clone(args)});
        let data = null;
        if (name === 'pwp_owner_list_planners') data = clone(state.planners);
        else if (name === 'pwp_owner_create_planner') {
          const planner = {id:'planner-new',display_name:args.p_display_name,token:'a'.repeat(64),created_at:'2026-12-22T09:00:00Z',operation_count:0};
          state.planners.push(planner); data = clone(planner);
        } else if (name === 'pwp_owner_revoke_planner') {
          state.planners = state.planners.map(p=>p.id===args.p_planner_id?{...p,token:null,revoked_at:'2026-12-22T10:00:00Z'}:p);
          data = {id:args.p_planner_id,revoked_at:'2026-12-22T10:00:00Z'};
        } else if (name === 'pwp_planner_dashboard') {
          data = {planner:{id:'planner-1',display_name:'Planner Alpha'},operations:[{...state.operation,target_count:state.targets.length,participant_count:state.participants.length}],saved_targets:clone(state.saved_targets)};
        } else if (name === 'pwp_planner_create_operation') {
          data = {id:'op-new',operation_name:args.p_operation_name};
        } else if (name === 'pwp_planner_get_operation') {
          data = {operation:clone(state.operation),targets:clone(state.targets),saved_targets:clone(state.saved_targets),participants:clone(state.participants),tasks:clone(state.tasks)};
        } else if (name === 'pwp_planner_create_participant') {
          const participant = {id:'part-new',operation_id:args.p_operation_id,display_name:args.p_display_name,token:'d'.repeat(64),created_at:'2026-12-22T10:00:00Z',revoked_at:null};
          state.participants.push(participant); data = clone(participant);
        } else if (name === 'pwp_planner_add_operation_target') {
          const target = {id:'target-new',operation_id:args.p_operation_id,...args.p_target};
          state.targets.push(target); data = clone(target);
        } else if (name === 'pwp_planner_create_saved_target') {
          const target = {id:'saved-new',...args.p_target}; state.saved_targets.push(target); data = clone(target);
        } else if (name === 'pwp_planner_replace_tasks') {
          state.tasks = args.p_tasks.map((task,i)=>{
            const previous = state.tasks.find(item=>item.id===task.id);
            const assignmentChanged = previous && (
              previous.operation_target_id !== task.operation_target_id
              || previous.participant_id !== task.participant_id
            );
            return {
              ...(previous || {}),
              ...clone(task),
              id:task.id || 'task-'+(i+1),
              participant_payload:assignmentChanged ? {} : clone(previous?.participant_payload || task.participant_payload || {}),
              participant_updated_at:assignmentChanged ? null : (previous?.participant_updated_at || task.participant_updated_at || null)
            };
          });
          data = {count:state.tasks.length,tasks:clone(state.tasks)};
        } else if (name === 'pwp_planner_revoke_participant') {
          state.participants = state.participants.map(p=>p.id===args.p_participant_id?{...p,token:null,revoked_at:'2026-12-22T10:00:00Z'}:p);
          data = {id:args.p_participant_id,revoked_at:'2026-12-22T10:00:00Z'};
        } else if (name === 'pwp_planner_delete_operation') {
          data = {id:args.p_operation_id,deleted:true};
        } else if (name === 'pwp_participant_get_tasks') data = clone(state.participantData);
        else if (name === 'pwp_participant_submit_report') data = {participant_id:'part-1',updated_at:'2026-12-22T10:00:00Z'};
        else if (name === 'pwp_participant_submit_task_report') {
          state.calls.push({name:'participant_report_payload',args:clone(args)});
          state.participantData.tasks[0].participant_payload = clone(args.p_report);
          data = {task_id:args.p_task_id,updated_at:'2026-12-22T10:01:00Z'};
        }
        return {data,error:null};
      },
      auth: {
        getSession: async () => ({data:{session:{user:{id:'owner-user',email:'owner@example.com'}}},error:null}),
        signInWithPassword: async () => ({data:{session:{user:{id:'owner-user'}}},error:null}),
        signOut: async () => ({error:null}),
        onAuthStateChange: () => ({data:{subscription:{unsubscribe(){}}}})
      }
    };
    window.supabase = {createClient:() => api};
  });

  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4173') return route.continue();
    if (url.hostname === 'cdn.jsdelivr.net') {
      return route.fulfill({status:200,contentType:'application/javascript',body:'/* Supabase mocked by test init script. */'});
    }
    return route.abort('blockedbyclient');
  });
}

test('Personal War Planner Owner can create and recover a Planner private URL', async ({page}) => {
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html',{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Planner 管理台'})).toBeVisible();
  await page.locator('#createPlannerForm input[name="display_name"]').fill('Planner Alpha');
  await page.locator('#createPlannerForm button[type="submit"]').click();
  await expect(page.getByText('Planner Alpha',{exact:true})).toBeVisible();
  await expect(page.locator('[data-copy]')).toHaveAttribute('data-copy',/\#planner\/[a-f0-9]{64}$/);
  await expect(page.locator('.planner-card .pill.good')).toBeVisible();
});

test('Personal War Planner Planner can open an operation and publish participant-scoped tasks', async ({page}) => {
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Planner Alpha'})).toBeVisible();
  await page.getByRole('button',{name:'開啟作戰工作區'}).click();
  await expect(page.getByRole('heading',{name:'Northern Gate'})).toBeVisible();
  await expect(page.locator('#savedTargetSelect')).toBeVisible();

  await page.locator('#addParticipantForm input[name="display_name"]').fill('Player Two');
  await page.locator('#addParticipantForm button[type="submit"]').click();
  await expect(page.locator('.planner-card .item-title').filter({hasText:'Player Two'})).toBeVisible();

  await page.locator('#addTaskForm select[name="operation_target_id"]').selectOption('target-1');
  await page.locator('#addTaskForm select[name="participant_id"]').selectOption('part-new');
  await page.locator('#addTaskForm input[name="source_village_name"]').fill('Border Village');
  await page.locator('#addTaskForm input[name="source_x"]').fill('-15');
  await page.locator('#addTaskForm input[name="source_y"]').fill('25');
  await page.locator('#addTaskForm textarea[name="troop_snapshot"]').fill('{"club1":750,"catapults":50}');
  await page.locator('#addTaskForm input[name="arrival_at"]').fill('2026-12-23T12:00');
  await page.locator('#addTaskForm button[data-action="preview-task-time"]').click();
  await expect(page.locator('#taskDispatchPreview')).not.toHaveValue('');
  await expect(page.locator('#taskTravelSummary')).toContainText('投石車');
  await page.locator('#addTaskForm button[type="submit"]').click();
  await expect(page.getByText('任務列已加入草稿')).toBeVisible();
  await page.locator('[data-action="save-tasks"]').click();
  await expect(page.getByText('已儲存 1 筆任務')).toBeVisible();
});

test('Personal War Planner Planner can review Participant task and army reports', async ({page}) => {
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.evaluate(() => {
    const state = window.__pwpState;
    state.participants[0].profile_payload = {tribe:'germanic',village_count:3};
    state.participants[0].army_payload = {club1:1500,catapults:100};
    state.participants[0].army_updated_at = '2026-12-22T10:30:00Z';
    state.tasks = [{
      id:'task-report-1',operation_id:'op-1',operation_target_id:'target-1',participant_id:'part-1',
      task_order:1,wave_type:'real',source_village_name:'Border Camp',source_x:-20,source_y:10,
      arena_level:20,artifact_boots:'large',troop_snapshot:{club1:500},dispatch_at:'2026-12-23T10:00:00Z',
      arrival_at:'2026-12-23T11:00:00Z',plan_payload:{slowestUnitLabel:'Clubmen',distance:50,travelLabel:'1h'},
      participant_payload:{notes:'Participant report synced successfully.'},
      participant_updated_at:'2026-12-22T10:45:00Z'
    }];
  });
  await page.getByRole('button',{name:'開啟作戰工作區'}).click();
  await expect(page.locator('.report-details')).toContainText('玩家資料與兵力回報');
  await expect(page.locator('.report-details')).toContainText('club1');
  await expect(page.locator('.participant-task-report')).toContainText('Participant report synced successfully.');
});

test('Personal War Planner Planner can republish assignments without losing task reports or IDs', async ({page}) => {
  await installPwpMock(page);
  await page.addInitScript(() => {
    window.__pwpSeedTasks = true;
  });
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.evaluate(() => {
    window.__pwpState.tasks = [{
      id:'stable-task-1',operation_id:'op-1',operation_target_id:'target-1',participant_id:'part-1',
      task_order:0,wave_type:'real',source_village_name:'Border Camp',source_x:-20,source_y:10,
      arena_level:20,artifact_boots:'large',troop_snapshot:{club1:500},dispatch_at:'2026-12-23T10:00:00Z',
      arrival_at:'2026-12-23T11:00:00Z',plan_payload:{slowestUnitLabel:'Clubmen',distance:50,travelLabel:'1h'},
      participant_payload:{notes:'Keep this Participant report after republish.'},
      participant_updated_at:'2026-12-22T10:45:00Z'
    }];
  });
  await page.getByRole('button',{name:'開啟作戰工作區'}).click();
  await expect(page.locator('.participant-task-report')).toContainText('Keep this Participant report after republish.');
  await page.locator('[data-action="save-tasks"]').click();
  await expect(page.locator('.participant-task-report')).toContainText('Keep this Participant report after republish.');
  const persisted = await page.evaluate(() => window.__pwpState.tasks[0]);
  expect(persisted.id).toBe('stable-task-1');
  expect(persisted.participant_updated_at).toBe('2026-12-22T10:45:00Z');
});

test('Personal War Planner Participant sees only assigned tasks and can submit a task report on mobile', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#participant/'+ 'c'.repeat(64),{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Player One'})).toBeVisible();
  await expect(page.getByText('Assigned Fortress')).toBeVisible();
  await expect(page.getByText('Private Target B')).toHaveCount(0);
  const report = page.locator('[data-task-report-form="task-1"] textarea[name="notes"]');
  await report.fill('Army report checked; GT refreshed.');
  await page.locator('[data-task-report-form="task-1"] button[type="submit"]').click();
  await expect(page.getByText('Army report checked; GT refreshed.')).toBeVisible();
});

test('Personal War Planner movement matches Alliance Operations map, unit, world, boots and Arena rules', async ({page}) => {
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html',{waitUntil:'domcontentloaded'});
  const result = await page.evaluate(() => window.PWPMovement.calculate({
    source:{x:0,y:0},
    target:{x:30,y:40},
    mapSize:401,
    worldSpeed:3,
    tribe:'germanic',
    troopCounts:{club1:500,catapults:10},
    arenaLevel:20,
    artifactBoots:'large'
  }));
  expect(result.distance).toBe(50);
  expect(result.slowestUnitKey).toBe('catapults');
  expect(result.worldMultiplier).toBe(2);
  expect(result.bootsMultiplier).toBe(1.5);
  expect(result.travelSeconds).toBe(10400);
  const wrapDistance = await page.evaluate(() => window.PWPMovement.mapDistance(
    {x:190,y:0},{x:-190,y:0},401
  ));
  expect(wrapDistance).toBe(21);
});
