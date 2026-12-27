import { test, expect } from '@playwright/test';

async function installPwpMock(page, seed = {}) {
  await page.addInitScript((seedData) => {
    const state = window.__pwpState = {
      planners: [],
      ownerOperations: [],
      ownerOperationDetails: null,
      operation: {
        id: 'op-1', planner_id: 'planner-1', operation_name: 'Northern Gate',
        server_label: '', world_speed: 3, map_size: 401, server_timezone: 'UTC',
        status: 'draft', target_arrival_at: '2026-12-23T12:00:00.000Z', settings_payload:{}
      },
      targets: [
        {id:'target-1',operation_id:'op-1',label:'Fortress Alpha',player_name:'Enemy A',village_name:'Capital A',x:12,y:-34,population:1200,is_true:true},
        {id:'target-2',operation_id:'op-1',label:'Village Beta',player_name:'Enemy B',village_name:'Village B',x:20,y:30,population:800,is_true:false}
      ],
      saved_targets: [{id:'saved-1',label:'Saved Fortress',player_name:'Enemy',village_name:'Saved Village',x:20,y:30,population:800}],
      participants: [{
        id:'part-1',operation_id:'op-1',display_name:'Player One',token:'c'.repeat(64),
        created_at:'2026-12-22T09:00:00Z',revoked_at:null,
        profile_payload:{tribe:'germanic',home_village:'Border Camp',x:0,y:0,arena_level:20,artifact_boots:'large'},
        army_payload:{club1:500,catapults:50},army_updated_at:'2026-12-22T09:00:00Z',
        report_edit_status:'none',report_edit_requested_at:null,report_edit_reviewed_at:null
      }],
      tasks: [], announcements: [], calls: [], participantData: null
    };
    const clone=value=>JSON.parse(JSON.stringify(value));
    if (seedData?.planners) state.planners=clone(seedData.planners);
    if (seedData?.ownerOperations) state.ownerOperations=clone(seedData.ownerOperations);
    if (seedData?.ownerOperationDetails) state.ownerOperationDetails=clone(seedData.ownerOperationDetails);
    if (seedData?.operation) Object.assign(state.operation, seedData.operation);
    if (seedData?.participant) Object.assign(state.participants[0], seedData.participant);
    if (seedData?.participants) state.participants = clone(seedData.participants);
    if (seedData?.tasks) state.tasks = clone(seedData.tasks);
    if (seedData?.announcements) state.announcements = clone(seedData.announcements);
    if (seedData?.travianServerBase) localStorage.setItem('travianServerBase', seedData.travianServerBase);
    const buildTaskTarget=task=>clone(state.targets.find(t=>t.id===task.operation_target_id)||{});
    const participantTasks=()=>state.tasks.filter(t=>t.participant_id==='part-1').map(t=>({...clone(t),target:buildTaskTarget(t)}));
    const api={
      rpc:async(name,args={})=>{
        state.calls.push({name,args:clone(args)});
        let data=null;
        if(name==='pwp_owner_list_planners') data=clone(state.planners);
        else if(name==='pwp_owner_list_planner_operations'){
          const planner=state.planners.find(item=>item.id===args.p_planner_id);
          if(!planner)throw new Error('Planner not found in this Owner workspace');
          data={planner:{id:planner.id,display_name:planner.display_name,created_at:planner.created_at},operations:clone(state.ownerOperations)};
        } else if(name==='pwp_owner_get_operation'){
          if(!state.ownerOperationDetails||state.ownerOperationDetails.operation?.id!==args.p_operation_id)throw new Error('Operation not found in this Owner workspace');
          data=clone(state.ownerOperationDetails);
        } else if(name==='pwp_owner_delete_planner'){
          const existing=state.planners.find(item=>item.id===args.p_planner_id);
          if(!existing)throw new Error('Planner not found in this Owner workspace');
          state.planners=state.planners.filter(item=>item.id!==args.p_planner_id);
          state.ownerOperations=[];
          state.ownerOperationDetails=null;
          data={id:args.p_planner_id,deleted:true};
        } else if(name==='pwp_owner_create_planner'){
          const planner={id:'planner-new',display_name:args.p_display_name,token:'a'.repeat(64),created_at:'2026-12-22T09:00:00Z',operation_count:0};
          state.planners.push(planner);data=clone(planner);
        } else if(name==='pwp_owner_revoke_planner'){
          state.planners=state.planners.filter(p=>p.id!==args.p_planner_id);
          data={id:args.p_planner_id,deleted:true};
        } else if(name==='pwp_planner_dashboard'){
          data={planner:{id:'planner-1',display_name:'Planner Alpha'},operations:[{...clone(state.operation),target_count:state.targets.length,participant_count:state.participants.length}],saved_targets:clone(state.saved_targets)};
        } else if(name==='pwp_planner_create_operation'){
          state.operation={...state.operation,id:'op-created',operation_name:args.p_operation_name,server_label:args.p_server_label,world_speed:args.p_world_speed,map_size:args.p_map_size,server_timezone:args.p_server_timezone,target_arrival_at:args.p_target_arrival_at,status:'draft'};
          data={id:state.operation.id,operation_name:state.operation.operation_name};
        } else if(name==='pwp_planner_get_operation'){
          data={operation:clone(state.operation),targets:clone(state.targets),saved_targets:clone(state.saved_targets),participants:clone(state.participants),tasks:clone(state.tasks),announcements:clone(state.announcements)};
        } else if(name==='pwp_planner_create_participant'){
          const participant={id:'part-new',operation_id:args.p_operation_id,display_name:args.p_display_name,token:'d'.repeat(64),created_at:'2026-12-22T10:00:00Z',revoked_at:null,profile_payload:{},army_payload:{}};
          state.participants.push(participant);data=clone(participant);
        } else if(name==='pwp_planner_add_operation_target'){
          const target={id:'target-new-'+(state.targets.length+1),operation_id:args.p_operation_id,is_true:true,...clone(args.p_target)};
          state.targets.push(target);data=clone(target);
        } else if(name==='pwp_planner_create_saved_target'){
          const target={id:'saved-new',...clone(args.p_target)};state.saved_targets.push(target);data=clone(target);
        } else if(name==='pwp_planner_delete_operation_target'){
          state.targets=state.targets.filter(t=>t.id!==args.p_target_id);state.tasks=state.tasks.filter(t=>t.operation_target_id!==args.p_target_id);data={target_id:args.p_target_id,deleted:true};
        } else if(name==='pwp_planner_set_target_attack_type'){
          const target=state.targets.find(t=>t.id===args.p_target_id);if(target)target.is_true=args.p_is_true;
          state.tasks.forEach(t=>{if(t.operation_target_id===args.p_target_id)t.wave_type=args.p_is_true?'real':'fake';});
          data={id:args.p_target_id,is_true:args.p_is_true};
        } else if(name==='pwp_planner_save_commander_plan'){
          state.operation.target_arrival_at=args.p_target_arrival_at;
          state.operation.settings_payload=state.operation.settings_payload||{};
          state.operation.settings_payload.commander_plan=clone(args.p_commander_plan);
          data={saved:true,source_count:args.p_commander_plan.sources.length,selected_target_count:args.p_commander_plan.selected_target_ids.length,assignment_count:args.p_commander_plan.tasks.length,saved_at:'2026-12-22T10:20:00Z'};
        } else if(name==='pwp_planner_set_operation_arrival'){
          state.operation.target_arrival_at=args.p_target_arrival_at;data={id:args.p_operation_id,target_arrival_at:args.p_target_arrival_at};
        } else if(name==='pwp_planner_replace_tasks'){
          const oldTasks=clone(state.tasks);
          state.tasks=args.p_tasks.map((task,index)=>{
            const previous=oldTasks.find(item=>item.id===task.id);
            return {...(previous||{}),...clone(task),id:task.id||(previous?.id)||('task-'+(index+1)),participant_payload:clone(previous?.participant_payload||{}),participant_updated_at:previous?.participant_updated_at||null};
          });
          state.operation.status=state.tasks.length?'published':'draft';data={count:state.tasks.length,tasks:clone(state.tasks)};
        } else if(name==='pwp_planner_upsert_announcement'){
          if(args.p_announcement_id){
            const item=state.announcements.find(a=>a.id===args.p_announcement_id);
            Object.assign(item,{title:args.p_title,body:args.p_body,priority:args.p_priority,is_pinned:args.p_is_pinned,updated_at:'2026-12-22T10:02:00Z'});data=clone(item);
          } else {
            const item={id:'announcement-'+(state.announcements.length+1),operation_id:args.p_operation_id,title:args.p_title,body:args.p_body,priority:args.p_priority,is_pinned:args.p_is_pinned,created_at:'2026-12-22T10:00:00Z'};
            state.announcements.push(item);data=clone(item);
          }
        } else if(name==='pwp_planner_delete_announcement'){
          state.announcements=state.announcements.filter(a=>a.id!==args.p_announcement_id);data={id:args.p_announcement_id,deleted:true};
        } else if(name==='pwp_planner_revoke_participant'){
          state.participants=state.participants.map(p=>p.id===args.p_participant_id?{...p,token:null,revoked_at:'2026-12-22T10:00:00Z'}:p);data={id:args.p_participant_id,revoked_at:'2026-12-22T10:00:00Z'};
        } else if(name==='pwp_planner_delete_operation') data={id:args.p_operation_id,deleted:true};
        else if(name==='pwp_participant_get_tasks'){
          data={participant:clone(state.participants[0]),operation:{
            id:state.operation.id,operation_name:state.operation.operation_name,server_label:state.operation.server_label,
            world_speed:state.operation.world_speed,map_size:state.operation.map_size,server_timezone:state.operation.server_timezone,
            status:state.operation.status||'published',target_arrival_at:state.operation.target_arrival_at
          },tasks:participantTasks(),announcements:clone(state.announcements)};
          state.participantData=clone(data);
        } else if(name==='pwp_participant_request_report_edit'){
          const participant=state.participants[0];
          if(!participant.army_updated_at)throw new Error('REPORT_NOT_SUBMITTED');
          if(participant.report_edit_status==='pending')throw new Error('REPORT_EDIT_ALREADY_PENDING');
          if(participant.report_edit_status==='approved')throw new Error('REPORT_EDIT_ALREADY_APPROVED');
          participant.report_edit_status='pending';
          participant.report_edit_requested_at='2026-12-22T10:31:00Z';
          participant.report_edit_reviewed_at=null;
          data={requested:true,status:'pending',requested_at:participant.report_edit_requested_at};
        } else if(name==='pwp_planner_review_report_edit'){
          const participant=state.participants.find(p=>p.id===args.p_participant_id);
          if(!participant||participant.report_edit_status!=='pending')throw new Error('REPORT_EDIT_REQUEST_NOT_PENDING');
          participant.report_edit_status=args.p_approve?'approved':'rejected';
          participant.report_edit_reviewed_at='2026-12-22T10:32:00Z';
          data={participant_id:participant.id,status:participant.report_edit_status,reviewed_at:participant.report_edit_reviewed_at};
        } else if(name==='pwp_participant_submit_report'){
          const participant=state.participants[0];
          if(participant.army_updated_at&&participant.report_edit_status!=='approved')throw new Error('REPORT_EDIT_APPROVAL_REQUIRED');
          participant.profile_payload=clone(args.p_profile);
          participant.army_payload=clone(args.p_army);
          participant.army_updated_at='2026-12-22T10:30:00Z';
          participant.report_edit_status='none';
          participant.report_edit_requested_at=null;
          participant.report_edit_reviewed_at=null;
          data={participant_id:participant.id,updated_at:participant.army_updated_at,report_edit_status:'none'};
        }
        return {data,error:null};
      },
      auth:{
        getSession:async()=>({data:{session:{user:{id:'owner-user',email:'owner@example.com'}}},error:null}),
        signInWithPassword:async()=>({data:{session:{user:{id:'owner-user'}}},error:null}),
        signOut:async()=>({error:null}),
        onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})
      }
    };
    window.supabase={createClient:()=>api};
    window.open=url=>{window.__pwpOpenedUrl=url;return {closed:false};};
  }, seed);
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin==='http://127.0.0.1:4173') return route.continue();
    if(url.hostname==='cdn.jsdelivr.net') return route.fulfill({status:200,contentType:'application/javascript',body:'/* Supabase mocked by test init script. */'});
    return route.abort('blockedbyclient');
  });
}

test('Owner can view a Planner\'s operations, Participant reports, assignments and private Commander plan from the management page',async({page},testInfo)=>{
  const planner={id:'planner-owner-1',display_name:'NT Planner',token:'a'.repeat(64),created_at:'2026-12-22T08:00:00Z',operation_count:1};
  const details={
    planner:{id:'planner-owner-1',display_name:'NT Planner'},
    operation:{
      id:'owner-op-1',planner_id:'planner-owner-1',operation_name:'Northern Campaign',
      server_label:'Asia 21 x2',world_speed:2,map_size:401,server_timezone:'UTC',
      status:'published',target_arrival_at:'2026-12-23T22:00:00Z',
      created_at:'2026-12-22T08:00:00Z',updated_at:'2026-12-22T09:00:00Z',
      settings_payload:{commander_plan:{
        sources:[{coord:'-10|20',x:-10,y:20,tribe:'germanic',arenaLevel:20,artifactBoots:'large',attackTroops:{club1:500},rams:5,catapults:20}],
        selected_target_ids:['owner-target-1'],
        tasks:[{target_id:'owner-target-1',wave_type:'fake',source_village_name:'Commander Capital',source_x:-10,source_y:20,dispatch_at:'2026-12-23T17:00:00Z',arrival_at:'2026-12-23T22:00:00Z',plan_payload:{travelLabel:'05:00:00'}}]
      }}
    },
    targets:[{id:'owner-target-1',operation_id:'owner-op-1',label:'Enemy Capital',player_name:'Enemy Chief',x:12,y:-34,population:2400,is_true:true}],
    participants:[{
      id:'owner-part-1',display_name:'Horrific',created_at:'2026-12-22T08:30:00Z',
      profile_payload:{villages:[{coord:'-35|-4',tribe:'germanic',arenaLevel:20,artifactBoots:'none'}]},
      army_payload:{villages:[{coord:'-35|-4',attackTroops:{club1:1000,knight1:200},rams:10,catapults:50}]},
      army_updated_at:'2026-12-22T08:45:00Z',report_edit_status:'pending',
      report_edit_requested_at:'2026-12-22T08:50:00Z',report_edit_reviewed_at:null,revoked_at:null
    }],
    tasks:[{id:'owner-task-1',operation_id:'owner-op-1',operation_target_id:'owner-target-1',participant_id:'owner-part-1',wave_type:'real',source_village_name:'Horrific Capital',source_x:-35,source_y:-4,dispatch_at:'2026-12-23T16:00:00Z',arrival_at:'2026-12-23T22:00:00Z',plan_payload:{travelLabel:'06:00:00',slowestUnitLabel:'Catapults'}}],
    announcements:[{id:'owner-ann-1',title:'Gentle Reminder',body:'Check Hero Boots and Tournament Square.',priority:'important',is_pinned:true,created_at:'2026-12-22T09:00:00Z'}]
  };
  await installPwpMock(page,{
    planners:[planner],
    ownerOperations:[{id:'owner-op-1',operation_name:'Northern Campaign',server_label:'Asia 21 x2',world_speed:2,server_timezone:'UTC',status:'published',target_count:1,participant_count:1,assignment_count:1,announcement_count:1,commander_assignment_count:1,updated_at:'2026-12-22T09:00:00Z'}],
    ownerOperationDetails:details
  });
  await page.goto('personal-war-planner/index.html',{waitUntil:'domcontentloaded'});

  await expect(page.getByRole('heading',{name:'Planner Dashboard'})).toBeVisible();
  await expect(page.locator('[data-owner-view-plans="planner-owner-1"]')).toBeVisible();
  await page.locator('[data-owner-view-plans="planner-owner-1"]').click();

  await expect(page.getByRole('heading',{name:'NT Planner'})).toBeVisible();
  await expect(page.getByText('Northern Campaign')).toBeVisible();
  await expect(page.locator('[data-owner-open-operation="owner-op-1"]')).toBeVisible();
  await page.locator('[data-owner-open-operation="owner-op-1"]').click();

  await expect(page.getByRole('heading',{name:'Participant Reports'})).toBeVisible();
  await expect(page.locator('.owner-participant-report-card').getByText('Horrific',{exact:true})).toBeVisible();
  await expect(page.getByText('Club Swingers: 1,000')).toBeVisible();
  await expect(page.getByText('Catapults: 50')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Participant Assignments'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Commander Personal Plan'})).toBeVisible();
  await expect(page.getByText('Commander Capital')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Operation Announcements'})).toBeVisible();
  await expect(page.getByText('Check Hero Boots and Tournament Square.')).toBeVisible();

  await expect(page.locator('[data-review-report-edit]')).toHaveCount(0);
  await expect(page.locator('[data-request-report-edit]')).toHaveCount(0);
  await expect(page.locator('[data-send-task]')).toHaveCount(0);
  const calls=await page.evaluate(()=>window.__pwpState.calls.map(call=>call.name));
  expect(calls).toContain('pwp_owner_list_planner_operations');
  expect(calls).toContain('pwp_owner_get_operation');
  await page.screenshot({path:testInfo.outputPath('v662-owner-management.png'),fullPage:true});
});

test('Owner portal header provides a direct return to the Toolkit on desktop and mobile',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html',{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Planner Dashboard'})).toBeVisible();
  const back=page.getByRole('link',{name:'Back to Travian Toolkit'});
  await expect(back).toBeVisible();
  await expect(back).toHaveAttribute('href','../index.html');
  await page.setViewportSize({width:390,height:844});
  await expect(back).toBeVisible();
  const bounds=await back.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(390);
  await back.click();
  await expect(page.locator('.v494-feature-grid a.v494-owner-card')).toBeVisible();
  const toolkitPath=new URL(page.url()).pathname;
  expect(toolkitPath.endsWith('/index.html')).toBeTruthy();
  expect(toolkitPath).not.toContain('/personal-war-planner/');
});

test('Owner Delete Planner permanently removes its workspace instead of retaining a Revoked entry',async({page})=>{
  page.on('dialog',dialog=>dialog.accept());
  await installPwpMock(page,{planners:[{
    id:'planner-delete-1',display_name:'Cancelled Planner',token:'b'.repeat(64),
    created_at:'2026-12-22T08:00:00Z',operation_count:2
  }]});
  await page.goto('personal-war-planner/index.html',{waitUntil:'domcontentloaded'});
  await expect(page.getByText('Cancelled Planner')).toBeVisible();
  await page.locator('[data-delete-planner="planner-delete-1"]').click();
  await expect(page.getByText('No Planner workspaces have been created yet.')).toBeVisible();
  const state=await page.evaluate(()=>window.__pwpState);
  expect(state.planners).toHaveLength(0);
  expect(state.calls.some(call=>call.name==='pwp_owner_delete_planner'&&call.args.p_planner_id==='planner-delete-1')).toBeTruthy();
  expect(state.calls.some(call=>call.name==='pwp_owner_revoke_planner')).toBeFalsy();
  await expect(page.getByText('Revoked',{exact:true})).toHaveCount(0);
});

test('Toolkit homepage exposes only a private Owner Portal shortcut, not an ally Planner tab',async({page})=>{
  await page.goto('index.html',{waitUntil:'domcontentloaded'});
  const ownerLink=page.locator('.v494-feature-grid a.v494-owner-card');
  await expect(ownerLink).toHaveCount(1);
  await expect(ownerLink).toHaveAttribute('href','./personal-war-planner/');
  await expect(ownerLink).toHaveAttribute('target','_blank');
  await expect(ownerLink).toHaveAttribute('rel','noopener noreferrer');
  await expect(ownerLink).toContainText('Owner 管理入口');
  await expect(ownerLink).toContainText('OPERATIONS PLANNER');
  await expect(ownerLink).not.toHaveAttribute('data-page');
  await expect(ownerLink).not.toHaveClass(/tool-tab/);
  await expect(page.locator('.tool-tabs .v494-owner-card')).toHaveCount(0);

  await page.setViewportSize({width:390,height:844});
  const grid=page.locator('.v494-feature-grid');
  const cardBox=await ownerLink.boundingBox();
  const gridBox=await grid.boundingBox();
  const titleBox=await ownerLink.locator('.v494-feature-copy strong').boundingBox();
  const arrowBox=await ownerLink.locator('.v494-feature-arrow').boundingBox();
  expect(cardBox).not.toBeNull();
  expect(gridBox).not.toBeNull();
  expect(titleBox).not.toBeNull();
  expect(arrowBox).not.toBeNull();
  expect(cardBox.width).toBeGreaterThan(gridBox.width*.9);
  expect(titleBox.x+titleBox.width).toBeLessThan(arrowBox.x);
  expect(arrowBox.x+arrowBox.width).toBeLessThanOrEqual(cardBox.x+cardBox.width);
});

test('PWP operation setup is simplified, defaults to UTC and starts at world speed x2',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Planner Alpha'})).toBeVisible();
  await expect(page.locator('#createOperationForm input')).toHaveCount(2);
  await expect(page.locator('#createOperationForm input[name="world_speed"]')).toHaveValue('2');
  await expect(page.locator('#createOperationForm input[name="server_timezone"]')).toHaveCount(0);
  await expect(page.locator('#createOperationForm input[name="target_arrival_at"]')).toHaveCount(0);
  await expect(page.locator('#createOperationForm input[name="server_label"]')).toHaveCount(0);
  await expect(page.locator('#createOperationForm select[name="map_size"]')).toHaveCount(0);
  await page.locator('#createOperationForm input[name="operation_name"]').fill('Northern Gate');
  await page.locator('#createOperationForm button[type="submit"]').click();
  await expect(page.getByText('Northern Gate',{exact:true})).toBeVisible();
  const created=await page.evaluate(()=>window.__pwpState.calls.find(c=>c.name==='pwp_planner_create_operation').args);
  expect(created.p_server_label).toBe('');
  expect(created.p_map_size).toBe(401);
  expect(created.p_server_timezone).toBe('UTC');
  expect(created.p_world_speed).toBe(2);
  expect(created.p_target_arrival_at).toBeNull();
});

test('Planner primary, secondary and REAL/FAKE buttons have a tactile pressed state',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();
  const buttons=[
    ['primary',page.locator('#addTargetForm button[type="submit"]')],
    ['secondary',page.locator('[data-action="parse-target-paste"]')],
    ['REAL/FAKE',page.locator('[data-target-type="target-1"]')]
  ];
  for(const [label,button] of buttons){
    await expect(button).toBeVisible();
    await button.scrollIntoViewIfNeeded();
    const box=await button.boundingBox();
    expect(box,label).not.toBeNull();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();
    await expect.poll(()=>button.evaluate(el=>el.matches(':active'))).toBeTruthy();
    await expect.poll(()=>button.evaluate(el=>getComputedStyle(el).transform))
      .not.toBe('matrix(1, 0, 0, 1, 0, 0)');
    await expect.poll(()=>button.evaluate(el=>getComputedStyle(el).boxShadow))
      .toContain('inset');
    const pressed=await button.evaluate(el=>{
      const style=getComputedStyle(el);
      return {active:el.matches(':active'),transform:style.transform,boxShadow:style.boxShadow};
    });
    expect(pressed.active,label+' button should be held').toBeTruthy();
    expect(pressed.transform,label+' button should visibly move').not.toBe('none');
    expect(pressed.boxShadow,label+' button should show an inset pressed shadow').toContain('inset');
    await page.mouse.up();
  }
});

test('PWP shared target list controls REAL / FAKE status and supports single-target deletion',async({page})=>{
  page.on('dialog',dialog=>dialog.accept());
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();
  await expect(page.getByRole('heading',{name:'Shared Target List'})).toBeVisible();
  await expect(page.locator('#addTaskForm')).toHaveCount(0);
  await expect(page.locator('.report-details')).toHaveCount(0);
  await expect(page.locator('.report-village-card')).toHaveCount(1);
  await expect(page.locator('.report-village-card')).toContainText('Border Camp');
  await expect(page.locator('.report-village-card')).toContainText('(0|0)');
  await expect(page.locator('.report-village-card')).toContainText('Club Swingers');
  await expect(page.locator('.report-village-card')).toContainText('500');
  await expect(page.locator('.report-village-card')).toContainText('Catapults');
  await expect(page.locator('.report-village-card')).toContainText('Tournament Square');
  await expect(page.locator('.report-village-card')).toContainText('Level 20');
  await expect(page.locator('select[name="operation_target_id"]')).toHaveCount(0);
  const operationReadsBefore=await page.evaluate(()=>window.__pwpState.calls.filter(call=>call.name==='pwp_planner_get_operation').length);
  await page.locator('#commanderSourceVillages [data-report-coord]').first().fill('77|88');
  await page.locator('[data-target-type="target-1"]').click();
  await expect(page.locator('#commanderSourceVillages [data-report-coord]').first()).toHaveValue('77|88');
  await expect(page.locator('[data-target-type="target-1"]')).toContainText('FAKE ATTACK');
  await expect(page.locator('[data-target-type="target-1"]')).toHaveClass(/ops-plan-type-badge/);
  await expect(page.locator('[data-target-type="target-1"]')).toHaveClass(/is-fake/);
  await expect(page.locator('[data-target-type="target-1"]')).toHaveAttribute('aria-pressed','false');
  const operationReadsAfter=await page.evaluate(()=>window.__pwpState.calls.filter(call=>call.name==='pwp_planner_get_operation').length);
  expect(operationReadsAfter).toBe(operationReadsBefore);
  await expect(page.locator('[data-send-target]')).toHaveCount(0);
  await expect(page.locator('[data-commander-target-select]')).toHaveCount(0);
  await expect(page.locator('#commanderSelectedTargetCount')).toHaveCount(0);
  await expect(page.getByText('Every target in this list is automatically included in your Commander personal plan when you confirm.')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Commander Source Villages'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'My Personal Operation Plan'})).toBeVisible();
  await page.locator('[data-delete-target="target-2"]').click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  const state=await page.evaluate(()=>window.__pwpState);
  expect(state.targets).toHaveLength(1);
  expect(state.targets[0].is_true).toBe(false);
  expect(state.calls.some(c=>c.name==='pwp_planner_delete_operation_target')).toBeTruthy();
});

test('PWP manual target form only asks for village name and coordinates',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();
  const form=page.locator('#addTargetForm');
  await expect(form.locator('input')).toHaveCount(4);
  await expect(form.locator('input[name="village_name"]')).toBeVisible();
  await expect(form.locator('input[name="coordinates"]')).toBeVisible();
  await expect(form.locator('input[name="x"]')).toBeVisible();
  await expect(form.locator('input[name="y"]')).toBeVisible();
  await form.locator('[name="village_name"]').fill('Manual Village');
  await form.locator('[name="x"]').fill('15');
  await form.locator('[name="y"]').fill('-20');
  await form.locator('button[type="submit"]').click();
  const args=await page.evaluate(()=>window.__pwpState.calls.find(call=>call.name==='pwp_planner_add_operation_target').args.p_target);
  expect(args).toMatchObject({label:'Manual Village',village_name:'Manual Village',x:15,y:-20,source_type:'manual'});
  expect(args.player_name).toBe('');
  expect(args.alliance_name).toBe('');
  expect(args.population).toBeNull();
});

test('Planner uses every Target List entry for the private Commander plan without checkboxes',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();

  await expect(page.locator('[data-commander-target-select]')).toHaveCount(0);
  await expect(page.locator('#commanderSelectedTargetCount')).toHaveCount(0);
  await expect(page.locator('.commander-target-checkbox')).toHaveCount(0);
  await expect(page.getByText('Every target in this list is automatically included in your Commander personal plan when you confirm.')).toBeVisible();
  await expect(page.locator('[data-action="confirm-commander-targets"]')).toContainText('CONFIRM TARGET LIST & BUILD MY PLAN');

  await page.locator('#commanderSourceVillages [data-report-coord]').first().fill('0|0');
  await page.locator('#commanderSourceVillages [data-report-arena]').first().fill('20');
  await page.locator('#commanderSourceVillages [data-report-boots]').first().selectOption('large');
  await page.locator('#commanderSourceVillages [data-report-tribe]').first().selectOption('germanic');
  await page.locator('#commanderSourceVillages [data-report-troop="club1"]').fill('500');
  await page.locator('#commanderSourceVillages [data-report-siege="catapults"]').fill('10');

  await page.locator('#planArrivalForm [name="arrival_date"]').fill('2026-12-23');
  await page.locator('#planArrivalForm [name="arrival_hour"]').selectOption('12');
  await page.locator('#planArrivalForm [name="arrival_minute"]').selectOption('00');
  await page.locator('#planArrivalForm [name="arrival_second"]').selectOption('47');

  await page.locator('[data-action="confirm-commander-targets"]').click();
  await expect(page.locator('#commanderPlanTaskList .ops-plan-task')).toHaveCount(2);
  await expect(page.locator('#commanderPlanTaskList .ops-plan-task.is-real-wave')).toHaveCount(1);
  await expect(page.locator('#commanderPlanTaskList .ops-plan-task.is-fake-attack')).toHaveCount(1);
  const commanderLayout=await page.locator('#commanderPlanTaskList .ops-plan-task').first().evaluate(el=>{
    const css=getComputedStyle(el);
    return {
      display:css.display,
      gridTemplateAreas:css.gridTemplateAreas,
      top:getComputedStyle(el.querySelector('.ops-plan-card-topline')).gridArea,
      target:getComputedStyle(el.querySelector('.ops-plan-target-block')).gridArea,
      route:getComputedStyle(el.querySelector('.ops-plan-route-block')).gridArea,
      times:getComputedStyle(el.querySelector('.ops-plan-times')).gridArea,
      countdown:getComputedStyle(el.querySelector('.ops-plan-countdown-row')).gridArea,
      actions:getComputedStyle(el.querySelector('.ops-plan-send-actions')).gridArea
    };
  });
  expect(commanderLayout.display).toBe('grid');
  expect(commanderLayout.gridTemplateAreas).toContain('top target route times');
  expect(commanderLayout.gridTemplateAreas).toContain('countdown countdown actions actions');
  expect(commanderLayout.top).toBe('top');
  expect(commanderLayout.target).toBe('target');
  expect(commanderLayout.route).toBe('route');
  expect(commanderLayout.times).toBe('times');
  expect(commanderLayout.countdown).toBe('countdown');
  expect(commanderLayout.actions).toBe('actions');
  await expect(page.locator('#commanderPlanTaskList')).toContainText('OPEN TRAVIAN SEND FORM');

  const state=await page.evaluate(()=>window.__pwpState);
  const savedCall=state.calls.find(call=>call.name==='pwp_planner_save_commander_plan');
  expect(savedCall).toBeTruthy();
  expect(savedCall.args.p_target_arrival_at).toBe('2026-12-23T12:00:47.000Z');
  expect(savedCall.args.p_commander_plan.sources).toHaveLength(1);
  expect(savedCall.args.p_commander_plan.selected_target_ids).toEqual(['target-1','target-2']);
  expect(savedCall.args.p_commander_plan.tasks).toHaveLength(2);
  expect(savedCall.args.p_commander_plan.tasks.every(task=>!('participant_id' in task))).toBeTruthy();
  expect(state.operation.settings_payload.commander_plan.tasks).toHaveLength(2);
  expect(state.tasks).toHaveLength(0);
  expect(state.calls.filter(call=>call.name==='pwp_planner_replace_tasks')).toHaveLength(0);

  await page.locator('[data-send-commander-task="0"]').click();
  const opened=new URL(await page.evaluate(()=>window.__pwpOpenedUrl));
  expect(opened.origin).toBe('https://ts21.x2.asia.travian.com');
  expect(opened.pathname).toBe('/build.php');
  expect(opened.searchParams.get('x')).toBe('12');
  expect(opened.searchParams.get('y')).toBe('-34');

  await page.evaluate(async()=>window.supabase.createClient().rpc('pwp_participant_get_tasks',{p_token:'c'.repeat(64)}));
  const participantData=await page.evaluate(()=>window.__pwpState.participantData);
  expect(participantData.operation.settings_payload).toBeUndefined();
  expect(participantData.tasks).toHaveLength(0);
  expect(state.operation.settings_payload.commander_plan.tasks).toHaveLength(2);
});

test('PWP multilingual parser extracts only the primary village from a full Travian page',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  const parsed=await page.evaluate(()=>{
    const raw=[
      'Privacy settings',
      '02. Fufobija (Main Village) (11|24)',
      'Map',
      'Village report',
      'Owner: BETONS',
      'Alliance: WarZ',
      'Population: 877',
      'Tribe: Germanic',
      'Other villages',
      'Nvidia (-59|82)',
      'Lumentum (-58|82)',
      'Sivers (-59|83)'
    ].join('\n');
    return window.PWPParser.parseVillageTargets(raw);
  });
  expect(parsed.label).toBe('Fufobija');
  expect(parsed.x).toBe(11);
  expect(parsed.y).toBe(24);
  expect(parsed.player_name).toBe('BETONS');
  expect(parsed.alliance_name).toBe('WarZ');
  expect(parsed.population).toBe(877);
  expect(parsed.tribe).toBe('Germanic');
  const arabic=await page.evaluate(()=>window.PWPParser.parseVillageTargets('٢. قرية القلعة (١١|٢٤)\nالمالك: لاعب\nالتحالف: WarZ\nعدد السكان: ٨٧٧\n(−٥٩|٨٢)'));
  expect(arabic.x).toBe(11);
  expect(arabic.y).toBe(24);
  expect(arabic.population).toBe(877);
  const slashTarget=await page.evaluate(()=>window.PWPParser.parseVillageTargets('Slash Target 53/5\\nOwner: Test Player'));
  expect(slashTarget.x).toBe(53);
  expect(slashTarget.y).toBe(5);

  const spanish=await page.evaluate(()=>window.PWPParser.parseVillageTargets([
    '3. Aldea Central (11|24)','Propietario: Jugador','Alianza: WarZ','Población: 877','Tribu: Germanos'
  ].join('\n')));
  expect(spanish.player_name).toBe('Jugador');
  expect(spanish.alliance_name).toBe('WarZ');
  expect(spanish.population).toBe(877);

  const coordinateList=await page.evaluate(()=>window.PWPParser.coordinateListFrom('SFS (−٣٥｜−٤)\\nBorder Village (12/20)\\nSlash Village 53/5\\nDuplicate (-35|-4)'));
  expect(coordinateList.map(item=>item.coord)).toEqual(['-35|-4','12|20','53|5']);

  const thai=await page.evaluate(()=>window.PWPParser.parseVillageTargets([
    'หมู่บ้านกลาง (10|20)','เจ้าของ: ผู้เล่น','พันธมิตร: WarZ','ประชากร: 877','ชนเผ่า: Gaul'
  ].join('\n')));
  expect(thai.player_name).toBe('ผู้เล่น');
  expect(thai.alliance_name).toBe('WarZ');
  expect(thai.population).toBe(877);
});

test('Planner generates every active participant against the shared target list and publishes target-level attack types',async({page},testInfo)=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();
  const arrivalDateInput=page.locator('#planArrivalForm input[name="arrival_date"]');
  const arrivalDatePicker=page.locator('#planArrivalForm .arrival-date-picker');
  await expect(arrivalDateInput).toHaveAttribute('type','date');
  await expect(arrivalDateInput).toHaveAttribute('aria-label','Choose arrival date');
  await expect(arrivalDatePicker).toBeVisible();
  const pickerOverlay=await arrivalDateInput.evaluate(el=>({opacity:getComputedStyle(el).opacity,position:getComputedStyle(el).position,zIndex:getComputedStyle(el).zIndex}));
  expect(pickerOverlay).toEqual({opacity:'0',position:'absolute',zIndex:'2'});
  await arrivalDateInput.click();
  await arrivalDateInput.fill('2026-12-23');
  await expect(page.locator('#arrivalDateDisplay')).toHaveText('2026-12-23');
  await arrivalDateInput.fill('');
  await expect(page.locator('#arrivalDateDisplay')).toHaveText('YYYY-MM-DD');
  await arrivalDateInput.fill('2026-12-23');
  await expect(page.locator('#planArrivalForm select[name="arrival_hour"] option')).toHaveCount(24);
  await expect(page.locator('#planArrivalForm select[name="arrival_minute"] option')).toHaveCount(60);
  await expect(page.locator('#planArrivalForm select[name="arrival_second"] option')).toHaveCount(60);
  await expect(page.locator('#planArrivalForm button')).toHaveCount(0);
  await page.locator('#planArrivalForm select[name="arrival_hour"]').selectOption('12');
  await page.locator('#planArrivalForm select[name="arrival_minute"]').selectOption('00');
  await page.locator('#planArrivalForm select[name="arrival_second"]').selectOption('47');
  await expect(page.locator('#arrivalSelectionPreview')).toContainText('Selected arrival: 2026-12-23 12:00:47 UTC');
  await page.locator('#planArrivalForm').scrollIntoViewIfNeeded();
  await page.screenshot({path:testInfo.outputPath('v662-planner-desktop.png'),fullPage:true});
  await expect(page.locator('[data-action="calculate-publish-plans"]')).toBeVisible();
  await expect(page.locator('[data-action="generate-plans"],[data-action="publish-plans"]')).toHaveCount(0);
  await expect(page.locator('#generatedPlanPreview,.planner-generated-card')).toHaveCount(0);
  await page.locator('[data-action="calculate-publish-plans"]').click();
  await expect(page.getByText('2 PUBLISHED ASSIGNMENTS')).toBeVisible();
  const state=await page.evaluate(()=>window.__pwpState);
  expect(state.calls.filter(call=>call.name==='pwp_planner_set_operation_arrival')).toHaveLength(1);
  expect(state.calls.filter(call=>call.name==='pwp_planner_replace_tasks')).toHaveLength(1);
  expect(state.calls.find(call=>call.name==='pwp_planner_set_operation_arrival').args.p_target_arrival_at).toBe('2026-12-23T12:00:47.000Z');
  expect(state.tasks).toHaveLength(2);
  expect(state.tasks.every(task=>task.arrival_at==='2026-12-23T12:00:47.000Z')).toBeTruthy();
  expect(state.tasks.map(t=>t.wave_type).sort()).toEqual(['fake','real']);
  expect(new Set(state.tasks.map(t=>t.participant_id))).toEqual(new Set(['part-1']));
  expect(new Set(state.tasks.map(t=>t.operation_target_id))).toEqual(new Set(['target-1','target-2']));
  expect(state.operation.status).toBe('published');
});

test('Planner Add and Save Target accepts slash-separated coordinates too',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();
  const form=page.locator('#addTargetForm');
  await form.locator('[name="village_name"]').fill('Saved Slash Target');
  await form.locator('[name="coordinates"]').fill('53/5');
  await page.locator('[data-action="save-target"]').click();
  const saved=await page.evaluate(()=>window.__pwpState.calls.find(call=>call.name==='pwp_planner_create_saved_target').args.p_target);
  const added=await page.evaluate(()=>window.__pwpState.calls.find(call=>call.name==='pwp_planner_add_operation_target').args.p_target);
  expect(saved).toMatchObject({label:'Saved Slash Target',x:53,y:5});
  expect(added).toMatchObject({label:'Saved Slash Target',x:53,y:5});
});

test('Planner can publish, pin, edit and delete operation-wide announcements',async({page})=>{
  page.on('dialog',dialog=>dialog.accept());
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();
  await expect(page.locator('#announcementForm label.check-field')).toContainText('Pin to Top');
  await page.locator('#announcementForm input[name="title"]').fill('Wall breakers — read first');
  await page.locator('#announcementForm select[name="priority"]').selectOption('urgent');
  await page.locator('#announcementForm textarea[name="body"]').fill('Arrive five minutes before the main wave.');
  await page.locator('#announcementForm input[name="is_pinned"]').check();
  await page.locator('#announcementForm button[type="submit"]').click();
  await expect(page.getByText('Wall breakers — read first')).toBeVisible();
  await page.locator('[data-edit-announcement="announcement-1"]').click();
  await page.locator('#announcementForm textarea[name="body"]').fill('Updated: arrive five minutes early.');
  await page.locator('#announcementForm button[type="submit"]').click();
  await expect(page.getByText('Updated: arrive five minutes early.')).toBeVisible();
  await page.locator('[data-delete-announcement="announcement-1"]').click();
  await expect(page.getByText('No announcements yet.')).toBeVisible();
});

test('Participant page uses Alliance Operations plan cards, countdowns, announcements and no task-comment form',async({page})=>{
  await installPwpMock(page,{
    operation:{status:'published'},
    tasks:[{
      id:'task-real',operation_id:'op-1',operation_target_id:'target-1',participant_id:'part-1',
      task_order:1,wave_type:'real',source_village_name:'Border Camp',source_x:0,source_y:0,
      arena_level:20,artifact_boots:'large',troop_snapshot:{club1:500,catapults:50},
      dispatch_at:'2026-12-23T09:38:35Z',arrival_at:'2026-12-23T12:00:00Z',
      plan_payload:{slowestUnitKey:'catapults',slowestUnitLabel:'Catapults',travelLabel:'02:21:25',travelSeconds:8485,distance:14.142}
    }],
    announcements:[{id:'announcement-1',title:'Important timing update',body:'Refresh your personal plan before launch.',priority:'urgent',is_pinned:true,created_at:'2026-12-22T10:00:00Z'}],
    travianServerBase:'https://ts21.x2.asia.travian.com'
  });
  await page.goto('personal-war-planner/index.html#participant/'+ 'c'.repeat(64),{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Player One'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Operation Announcements'})).toBeVisible();
  const announcementList=page.locator('.announcements-panel .announcement-list');
  await expect(announcementList.locator('.pwp-gentle-reminder')).toHaveCount(1);
  await expect(announcementList.locator('.pwp-gentle-reminder h3')).toHaveText('Gentle Reminder');
  await expect(announcementList.locator('.pwp-gentle-reminder')).toContainText('Check your Hero Boots.');
  await expect(announcementList.locator('.pwp-gentle-reminder')).toContainText('Double-check your Tournament Square level.');
  await expect(announcementList.locator('.pwp-gentle-reminder')).toContainText('Hide Your Troops (Very Important)');
  await expect(announcementList.locator('.pwp-gentle-reminder')).toContainText('Teutons');
  await expect(announcementList.locator('.pwp-gentle-reminder')).toContainText('Brewery');
  const announcementOrder=await announcementList.evaluate(el=>Array.from(el.children).map(child=>child.classList.contains('pwp-gentle-reminder')?'fixed':'normal'));
  expect(announcementOrder[0]).toBe('fixed');
  expect(announcementOrder[1]).toBe('normal');
  await expect(page.getByText('Important timing update')).toBeVisible();
  await expect(page.locator('.ops-plan-task.is-real-wave')).toHaveCount(1);
  await expect(page.locator('#participantPlanList .ops-plan-list')).toHaveCount(1);
  await expect(page.locator('.ops-plan-card-topline')).toContainText('REAL WAVE');
  await expect(page.locator('.ops-plan-target-block')).toContainText('Fortress Alpha');
  await expect(page.locator('.ops-plan-target-coordinate')).toHaveText('12|-34');
  await expect(page.locator('.ops-plan-source-block')).toContainText('0|0');
  await expect(page.locator('.ops-plan-unit-label')).toHaveText('CATA TIME');
  await expect(page.locator('.ops-plan-unit-time')).toHaveText('02:21:25');
  await expect(page.locator('.ops-plan-time-cell.is-send')).toContainText('2026-12-23');
  await expect(page.locator('.ops-plan-time-cell.is-send')).toContainText('09:38:35');
  await expect(page.locator('.ops-plan-time-cell.is-arrival')).toContainText('12:00:00');
  await expect(page.getByText('OPEN TRAVIAN SEND FORM')).toBeVisible();
  await expect(page.locator('[data-task-report-form]')).toHaveCount(0);
  await expect(page.getByText('TIME UNTIL SEND')).toBeVisible();
  const desktopGrid=await page.locator('.ops-plan-task').evaluate(el=>({
    areas:getComputedStyle(el).gridTemplateAreas,
    sendArea:getComputedStyle(el.querySelector('.ops-plan-send-actions')).gridArea
  }));
  expect(desktopGrid.areas).toContain('"top target route times"');
  expect(desktopGrid.areas).toContain('"countdown countdown actions actions"');
  expect(desktopGrid.sendArea).toBe('actions');
  await page.setViewportSize({width:390,height:844});
  const mobileAreas=await page.locator('.ops-plan-task').evaluate(el=>getComputedStyle(el).gridTemplateAreas);
  expect(mobileAreas).toContain('"top" "target" "route" "times" "countdown" "notes" "actions"');
  await page.locator('[data-send-task="0"]').click();
  const opened=await page.evaluate(()=>window.__pwpOpenedUrl);
  expect(opened).toContain('gid=16');
  expect(opened).toContain('x=12');
  expect(opened).toContain('y=-34');
});

test('Planner manual target accepts a pasted Travian coordinate pair',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();
  const form=page.locator('#addTargetForm');
  await form.locator('[name="village_name"]').fill('Pasted Target');
  await form.locator('[name="coordinates"]').fill('53/5');
  await form.locator('[name="x"]').fill('');
  await form.locator('[name="y"]').fill('');
  await form.locator('button[type="submit"]').click();
  const target=await page.evaluate(()=>window.__pwpState.calls.find(call=>call.name==='pwp_planner_add_operation_target').args.p_target);
  expect(target).toMatchObject({label:'Pasted Target',x:53,y:5,source_type:'manual'});
});

test('Participant report form does not show the unnecessary bulk coordinate paste panel',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#participant/'+ 'c'.repeat(64),{waitUntil:'domcontentloaded'});
  await expect(page.locator('#sourceVillageCoordinatePaste')).toHaveCount(0);
  await expect(page.locator('.source-coordinate-import')).toHaveCount(0);
  await expect(page.locator('#participantReportForm [data-action="add-source-village"]')).toBeVisible();
});

test('PWP Participant uses Alliance Operations-style village and troop inputs and locks after first submission',async({page})=>{
  await installPwpMock(page,{participant:{army_updated_at:null,profile_payload:{},army_payload:{},report_edit_status:'none'}});
  await page.goto('personal-war-planner/index.html#participant/'+ 'c'.repeat(64),{waitUntil:'domcontentloaded'});
  await expect(page.locator('#participantReportForm textarea')).toHaveCount(0);
  await expect(page.locator('#participantReportForm [data-report-coord]')).toHaveCount(1);
  await expect(page.locator('#participantReportForm [data-report-arena]')).toHaveCount(1);
  await expect(page.locator('#participantReportForm [data-report-boots]')).toHaveCount(1);
  await page.locator('#participantReportForm [data-report-coord]').fill('-35|4');
  await page.locator('#participantReportForm [data-report-arena]').fill('20');
  await page.locator('#participantReportForm [data-report-boots]').selectOption('large');
  await page.locator('#participantReportForm [data-report-troop="club1"]').fill('700');
  await page.locator('#participantReportForm [data-report-siege="catapults"]').fill('100');

  await page.locator('#participantReportForm [data-action="add-source-village"]').click().catch(()=>{});
  // Add Source Village is delegated through the page's action handler.
  const cards=page.locator('#participantReportForm [data-participant-source-card]');
  if(await cards.count()===1){
    await page.locator('#participantReportForm [data-action="add-source-village"]').click();
  }
  await expect(cards).toHaveCount(2);
  await cards.nth(1).locator('[data-report-coord]').fill('10|20');
  await cards.nth(1).locator('[data-report-arena]').fill('10');
  await cards.nth(1).locator('[data-report-boots]').selectOption('none');
  await cards.nth(1).locator('[data-report-troop="club1"]').fill('300');

  await page.locator('#participantReportForm button[type="submit"]').click();
  const participant=await page.evaluate(()=>window.__pwpState.participants[0]);
  expect(participant.profile_payload.villages).toHaveLength(2);
  expect(participant.profile_payload.villages[0]).toMatchObject({coord:'-35|4',arenaLevel:20,artifactBoots:'large'});
  expect(participant.army_payload.villages[0].attackTroops.club1).toBe(700);
  expect(participant.army_payload.villages[0].catapults).toBe(100);
  expect(participant.army_payload.villages[1].coord).toBe('10|20');
  await expect(page.locator('[data-task-report-form]')).toHaveCount(0);
  await expect(page.locator('#participantReportNotice')).toContainText('Your report has been submitted and is locked');
  await expect(page.locator('#participantReportForm [data-report-coord]').first()).toBeDisabled();
  await expect(page.locator('#participantReportForm [data-action="add-source-village"]')).toBeDisabled();
  await expect(page.locator('#participantReportForm button[type="submit"]')).toBeDisabled();
  await expect(page.locator('#requestParticipantReportEdit')).toBeVisible();
  await expect(page.locator('#requestParticipantReportEdit')).toContainText('Request Permission to Edit');
  await page.locator('#requestParticipantReportEdit').click();
  await expect(page.locator('#participantReportNotice')).toContainText('waiting for your Planner’s approval');
  await expect(page.locator('#participantReportForm [data-report-coord]').first()).toBeDisabled();
  await expect(page.locator('#requestParticipantReportEdit')).toBeHidden();
  const pending=await page.evaluate(()=>window.__pwpState.participants[0]);
  expect(pending.report_edit_status).toBe('pending');
  const requestWasSent=await page.evaluate(()=>window.__pwpState.calls.some(call=>call.name==='pwp_participant_request_report_edit'));
  expect(requestWasSent).toBeTruthy();
});

test('Planner can approve or reject a pending participant report edit request',async({page})=>{
  page.on('dialog',dialog=>dialog.accept());
  const baseParticipant={
    operation_id:'op-1',token:'c'.repeat(64),revoked_at:null,army_updated_at:'2026-12-22T09:00:00Z',
    report_edit_status:'pending',report_edit_requested_at:'2026-12-22T10:00:00Z',report_edit_reviewed_at:null,
    profile_payload:{villages:[{coord:'0|0',x:0,y:0,tribe:'germanic',arenaLevel:20,artifactBoots:'small_unique'}]},
    army_payload:{villages:[{coord:'0|0',tribe:'germanic',attackTroops:{club1:500},rams:0,catapults:50}]}
  };
  await installPwpMock(page,{participants:[
    {...baseParticipant,id:'part-1',display_name:'Player One'},
    {...baseParticipant,id:'part-2',display_name:'Player Two',token:'d'.repeat(64)}
  ]});
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();
  await expect(page.locator('[data-review-report-edit="approve"]')).toHaveCount(2);
  await expect(page.locator('.ops-report-edit-review').first()).toContainText('Participant requested permission to edit');
  await expect(page.locator('.planner-card').filter({hasText:'Player One'})).toContainText('Small Boots ×2');
  await page.locator('[data-review-report-edit="approve"][data-participant-id="part-1"]').click();
  await expect(page.locator('[data-review-report-edit][data-participant-id="part-1"]')).toHaveCount(0);
  await expect(page.locator('.planner-card').filter({hasText:'Player One'})).toContainText('One edit approved');
  await page.locator('[data-review-report-edit="reject"][data-participant-id="part-2"]').click();
  await expect(page.locator('[data-review-report-edit][data-participant-id="part-2"]')).toHaveCount(0);
  await expect(page.locator('.planner-card').filter({hasText:'Player Two'})).toContainText('edit request was rejected');
  const state=await page.evaluate(()=>window.__pwpState);
  expect(state.participants.find(p=>p.id==='part-1').report_edit_status).toBe('approved');
  expect(state.participants.find(p=>p.id==='part-2').report_edit_status).toBe('rejected');
  expect(state.calls.filter(call=>call.name==='pwp_planner_review_report_edit')).toHaveLength(2);
});

test('A Planner-approved report edit is consumed by one resubmission and locks again',async({page})=>{
  await installPwpMock(page,{participant:{
    army_updated_at:'2026-12-22T09:00:00Z',
    report_edit_status:'approved',
    report_edit_requested_at:'2026-12-22T10:00:00Z',
    report_edit_reviewed_at:'2026-12-22T10:05:00Z'
  }});
  await page.goto('personal-war-planner/index.html#participant/'+ 'c'.repeat(64),{waitUntil:'domcontentloaded'});
  await expect(page.locator('#participantReportNotice')).toContainText('approved one change');
  await expect(page.locator('#participantReportForm [data-report-coord]').first()).toBeEnabled();
  await expect(page.locator('#participantReportForm button[type="submit"]')).toBeEnabled();
  await expect(page.locator('#requestParticipantReportEdit')).toBeHidden();
  await page.locator('#participantReportForm [data-report-coord]').first().fill('-35|4');
  await page.locator('#participantReportForm button[type="submit"]').click();
  await expect(page.locator('#participantReportNotice')).toContainText('locked');
  await expect(page.locator('#participantReportForm [data-report-coord]').first()).toBeDisabled();
  await expect(page.locator('#requestParticipantReportEdit')).toBeVisible();
  const state=await page.evaluate(()=>window.__pwpState);
  expect(state.participants[0].report_edit_status).toBe('none');
  expect(state.participants[0].report_edit_requested_at).toBeNull();
  expect(state.calls.filter(call=>call.name==='pwp_participant_submit_report')).toHaveLength(1);
});


test('Planner shared arrival controls stay within a mobile viewport',async({page},testInfo)=>{
  await page.setViewportSize({width:390,height:844});
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html#planner/'+ 'b'.repeat(64),{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Open Operation Workspace'}).click();
  const dateInput=page.locator('#planArrivalForm input[name="arrival_date"]');
  const hourSelect=page.locator('#planArrivalForm select[name="arrival_hour"]');
  const minuteSelect=page.locator('#planArrivalForm select[name="arrival_minute"]');
  const secondSelect=page.locator('#planArrivalForm select[name="arrival_second"]');
  await expect(dateInput).toBeVisible();
  await expect(hourSelect).toBeVisible();
  await expect(minuteSelect).toBeVisible();
  await expect(secondSelect).toBeVisible();
  await expect(page.locator('#arrivalSelectionPreview')).toBeVisible();
  await dateInput.scrollIntoViewIfNeeded();
  const bounds=await page.locator('.arrival-date-time-controls').boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(391);
  for(const locator of [dateInput,hourSelect,minuteSelect,secondSelect]){
    const box=await locator.boundingBox();
    expect(box).not.toBeNull();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x+box.width).toBeLessThanOrEqual(391);
  }
  await page.screenshot({path:testInfo.outputPath('v662-planner-mobile.png'),fullPage:false});
});

test('PWP movement matches Alliance Operations map, world speed, boots and Arena rules',async({page})=>{
  await installPwpMock(page);
  await page.goto('personal-war-planner/index.html',{waitUntil:'domcontentloaded'});
  const result=await page.evaluate(()=>window.PWPMovement.calculate({
    source:{x:0,y:0},target:{x:30,y:40},mapSize:401,worldSpeed:3,tribe:'germanic',
    troopCounts:{club1:500,catapults:10},arenaLevel:20,artifactBoots:'large'
  }));
  expect(result.distance).toBe(50);
  expect(result.slowestUnitKey).toBe('catapults');
  expect(result.worldMultiplier).toBe(2);
  expect(result.bootsMultiplier).toBe(1.5);
  expect(result.travelSeconds).toBe(10400);
  const wrapDistance=await page.evaluate(()=>window.PWPMovement.mapDistance({x:190,y:0},{x:-190,y:0},401));
  expect(wrapDistance).toBe(21);
  const serverDateTime=await page.evaluate(()=>window.PWPMovement.isoToServerDateTime('2026-12-23T12:00:47.000Z','UTC'));
  expect(serverDateTime).toBe('2026-12-23T12:00:47');
  const serverLabel=await page.evaluate(()=>window.PWPMovement.formatServerDateTime('2026-12-23T12:00:47.000Z','UTC'));
  expect(serverLabel).toBe('2026-12-23 12:00:47');
});
