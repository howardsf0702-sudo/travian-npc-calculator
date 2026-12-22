(() => {
  'use strict';

  const SUPABASE_URL = 'https://vfyogsyitqgfsrlfqnnj.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_jLz4ik9M70OB5oxCzn-OLA_R-84-9KM';
  const app = document.getElementById('app');
  const client = window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

  let currentPlannerToken = '';
  let currentPlanner = null;
  let currentOperationId = '';
  let currentOperation = null;
  let isPublishingPlans = false;
  let participantToken = '';
  let currentParticipantReport = null;
  let pendingParsedTarget = null;
  let countdownInterval = null;
  let ownerSelectedPlannerId = '';
  let ownerSelectedPlannerName = '';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[char]));
  const $ = selector => app.querySelector(selector);
  const number = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const formatEnglishDateTime = value => {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit'
    }).format(date);
  };
  const pad2 = value => String(value).padStart(2,'0');
  function readArrivalDateTime(form) {
    if (!form) return '';
    const date = form.querySelector('[name="arrival_date"]')?.value.trim() || '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '';
    const parsedDate = new Date(date+'T00:00:00.000Z');
    if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0,10)!==date) return '';
    const hour = pad2(number(form.querySelector('[name="arrival_hour"]')?.value,0));
    const minute = pad2(number(form.querySelector('[name="arrival_minute"]')?.value,0));
    const second = pad2(number(form.querySelector('[name="arrival_second"]')?.value,0));
    return date+'T'+hour+':'+minute+':'+second;
  }
  function timeSelectOptions(max, selected) {
    return Array.from({length:max+1},(_,value)=>{
      const label=pad2(value),active=label===String(selected);
      return '<option value="'+label+'" '+(active?'selected':'')+'>'+label+'</option>';
    }).join('');
  }
  function arrivalDateTimeParts(value) {
    const match=String(value||'').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
    return match
      ? {date:match[1],hour:match[2],minute:match[3],second:match[4]||'00'}
      : {date:'',hour:'12',minute:'00',second:'00'};
  }
  function updateArrivalSelectionPreview() {
    const form=$('#planArrivalForm');
    const preview=$('#arrivalSelectionPreview');
    if(!form||!preview)return;
    const dateValue=form.querySelector('[name="arrival_date"]')?.value||'';
    const dateDisplay=$('#arrivalDateDisplay');
    if(dateDisplay){
      dateDisplay.textContent=dateValue||'YYYY-MM-DD';
      dateDisplay.classList.toggle('is-empty',!dateValue);
    }
    const value=readArrivalDateTime(form);
    const timezone=currentOperation?.operation?.server_timezone||'UTC';
    preview.textContent=value
      ? 'Selected arrival: '+value.slice(0,10)+' '+value.slice(11)+' '+timezone
      : 'Choose an arrival date and time.';
  }
  const pageBase = () => location.href.split('#')[0];
  const makePlannerUrl = token => pageBase() + '#planner/' + token;
  const makeParticipantUrl = token => pageBase() + '#participant/' + token;
  const rpc = async (name, args = {}) => {
    if (!client) throw new Error('Supabase could not be loaded. Please refresh the page.');
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(error.message || 'Database error');
    return data;
  };
  const showStatus = (message, kind = '') => {
    const node = $('#pwpStatus');
    if (!node) return;
    node.textContent = message;
    node.className = 'status' + (kind ? ' ' + kind : '');
  };
  const copy = async text => {
    try {
      await navigator.clipboard.writeText(text);
      showStatus('Private URL copied.', 'good');
    } catch {
      const field = document.createElement('textarea');
      field.value = text;
      document.body.appendChild(field);
      field.select();
      const ok = document.execCommand('copy');
      field.remove();
      showStatus(ok ? 'Private URL copied.' : 'Copy failed. Select and copy the URL manually.', ok ? 'good' : 'bad');
    }
  };
  const shell = (kicker, title, copyText, body) => {
    app.innerHTML = `
      <section class="hero-panel">
        <div class="hero-row">
          <div>
            <div class="kicker">${esc(kicker)}</div>
            <h1>${esc(title)}</h1>
            <p class="hero-copy">${esc(copyText)}</p>
          </div>
        </div>
      </section>
      ${body}
      <div id="pwpStatus" class="status" role="status" aria-live="polite">Workspace ready.</div>`;
  };
  const loading = message => {
    app.innerHTML = '<section class="loading-panel"><span class="loader"></span><p>' + esc(message) + '</p></section>';
  };
  const safeJsonObject = (raw, label) => {
    let value;
    try { value = JSON.parse(raw || '{}'); } catch { throw new Error(label + ' must be valid JSON.'); }
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error(label + ' must be a JSON object.');
    return value;
  };

  async function init() {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    const route = location.hash.match(/^#(planner|participant)\/([0-9a-f]{64})$/i);
    if (!client) {
      shell('SYSTEM','Unable to Load Travian Operations Planner','The Supabase client could not be loaded.','<section class="panel">Check your connection and refresh the page.</section>');
      return;
    }
    if (route?.[1].toLowerCase() === 'planner') {
      currentPlannerToken = route[2].toLowerCase();
      await loadPlanner();
      return;
    }
    if (route?.[1].toLowerCase() === 'participant') {
      participantToken = route[2].toLowerCase();
      await loadParticipant();
      return;
    }
    await loadOwner();
  }

  async function loadOwner() {
    loading('Checking Owner sign-in…');
    const { data, error } = await client.auth.getSession();
    if (error) {
      renderOwnerLogin(error.message);
      return;
    }
    if (!data?.session) {
      renderOwnerLogin('');
      return;
    }
    try {
      const planners = await rpc('pwp_owner_list_planners');
      renderOwnerDashboard(Array.isArray(planners) ? planners : []);
    } catch (error) {
      shell('OWNER ACCESS','Owner Dashboard','This area uses the existing Howard Owner account.', `
        <section class="panel">
          <div class="empty">${esc(error.message)}</div>
          <div class="form-actions"><button class="secondary" data-action="owner-refresh">Retry</button><button class="secondary" data-action="sign-out">Sign Out</button></div>
        </section>`);
    }
  }

  async function loadOwnerPlannerOperations(plannerId) {
    loading('Loading Planner operations…');
    try {
      const data=await rpc('pwp_owner_list_planner_operations',{p_planner_id:plannerId});
      ownerSelectedPlannerId=data.planner.id;
      ownerSelectedPlannerName=data.planner.display_name;
      renderOwnerPlannerOperations(data);
    } catch(error) {
      shell('OWNER ACCESS','Unable to Load Planner Plans','The Owner account could not access this Planner workspace.',`
        <section class="panel"><div class="empty">${esc(error.message)}</div><div class="form-actions"><button class="secondary" data-action="owner-dashboard">Back to Planner Dashboard</button></div></section>`);
    }
  }

  async function loadOwnerOperation(operationId) {
    loading('Loading operation details…');
    try {
      const data=await rpc('pwp_owner_get_operation',{p_operation_id:operationId});
      ownerSelectedPlannerId=data.planner.id;
      ownerSelectedPlannerName=data.planner.display_name;
      renderOwnerOperationDetail(data);
    } catch(error) {
      shell('OWNER ACCESS','Unable to Load Operation','The operation may have been deleted or does not belong to this Owner.',`
        <section class="panel"><div class="empty">${esc(error.message)}</div><div class="form-actions"><button class="secondary" data-owner-back-operations>Back to Planner Operations</button><button class="secondary" data-action="owner-dashboard">Planner Dashboard</button></div></section>`);
    }
  }

  function renderOwnerPlannerOperations(data) {
    const planner=data.planner||{};
    const operations=data.operations||[];
    const totals={
      targets:operations.reduce((sum,item)=>sum+number(item.target_count),0),
      participants:operations.reduce((sum,item)=>sum+number(item.participant_count),0),
      assignments:operations.reduce((sum,item)=>sum+number(item.assignment_count),0)
    };
    shell('OWNER OVERSIGHT',planner.display_name||'Planner Workspace','Read-only management view. Open any operation to inspect targets, Participant reports, assignments, announcements, and the Commander personal plan.',`
      <div class="form-actions"><button class="secondary" data-owner-back-dashboard>← Back to Planner Dashboard</button></div>
      <section class="stats owner-overview-stats">
        <div class="stat-card"><span>Operations</span><b>${operations.length}</b></div>
        <div class="stat-card"><span>Shared Targets</span><b>${totals.targets}</b></div>
        <div class="stat-card"><span>Participants</span><b>${totals.participants}</b></div>
        <div class="stat-card"><span>Published Assignments</span><b>${totals.assignments}</b></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Operations</h2><p class="panel-sub">All operations belonging to ${esc(planner.display_name||'this Planner')}.</p></div><span class="pill">${operations.length} PLANS</span></div>
        <div class="stack">${operations.length?operations.map(ownerOperationCard).join(''):'<div class="empty">This Planner has not created any operations yet.</div>'}</div>
      </section>`);
  }

  function ownerOperationCard(operation) {
    const commanderCount=number(operation.commander_assignment_count);
    return `
      <article class="planner-card owner-operation-card">
        <div class="item-head">
          <div><div class="item-title">${esc(operation.operation_name||'Untitled Operation')}</div>
            <div class="item-meta">${esc(operation.server_label||'Travian server')} · x${number(operation.world_speed,1)} · ${esc(operation.server_timezone||'UTC')}</div>
            <div class="item-meta">Updated ${esc(formatEnglishDateTime(operation.updated_at))}</div>
          </div>
          <span class="pill ${operation.status==='published'?'good':''}">${esc(String(operation.status||'draft').toUpperCase())}</span>
        </div>
        <div class="owner-operation-metrics">
          <span><b>${number(operation.target_count)}</b> targets</span>
          <span><b>${number(operation.participant_count)}</b> participants</span>
          <span><b>${number(operation.assignment_count)}</b> assignments</span>
          <span><b>${commanderCount}</b> Commander tasks</span>
        </div>
        <div class="form-actions"><button type="button" data-owner-open-operation="${esc(operation.id)}">View Operation Details →</button></div>
      </article>`;
  }

  function ownerDateTime(value) {
    if(!value)return '—';
    const date=new Date(value);
    if(!Number.isFinite(date.getTime()))return esc(value);
    return new Intl.DateTimeFormat('en-CA',{
      timeZone:'UTC',year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
    }).format(date)+' UTC';
  }

  function ownerTribeLabel(value) {
    return ({germanic:'Teutons',gaul:'Gauls',roman:'Romans'})[String(value||'').toLowerCase()]||String(value||'—');
  }

  function ownerTroopLabel(key) {
    const labels={
      club1:'Club Swingers',axeman:'Axemen',knight1:'Teutonic Knights',
      swordsman:'Swordsmen',theutatesThunder:'Theutates Thunder',haeduan:'Haeduans',
      legionnaire:'Legionnaires',imperian:'Imperians',equitesCaesaris:'Equites Caesaris',
      rams:'Rams',catapults:'Catapults'
    };
    if(labels[key])return labels[key];
    return String(key||'Unit').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]+/g,' ').replace(/\b\w/g,char=>char.toUpperCase());
  }

  function ownerVillageReportRows(participant) {
    const profile=participant.profile_payload||{};
    const army=participant.army_payload||{};
    const profileVillages=Array.isArray(profile.villages)?profile.villages:[profile];
    const armyVillages=Array.isArray(army.villages)?army.villages:[army];
    const villages=profileVillages.filter(item=>item&&(item.coord||item.home_village||item.x!==undefined||item.y!==undefined));
    if(!villages.length)return '<div class="empty">No village report submitted.</div>';
    return villages.map((village,index)=>{
      const coord=String(village.coord||((village.x!==undefined||village.y!==undefined)?String(village.x??0)+'|'+String(village.y??0):'—'));
      const armyVillage=armyVillages.find(item=>String(item.coord||'')===coord)||armyVillages[index]||{};
      const troops=armyVillage.attackTroops||armyVillage.troops||(
        Array.isArray(army.villages)?{}:army
      );
      const troopItems=Object.entries(troops||{}).filter(([,count])=>number(count)>0);
      const siegeItems=[
        ['rams',armyVillage.rams??(!Array.isArray(army.villages)?army.rams:0)],
        ['catapults',armyVillage.catapults??(!Array.isArray(army.villages)?army.catapults:0)]
      ].filter(([,count])=>number(count)>0);
      const counts=[...troopItems,...siegeItems].map(([key,count])=>ownerTroopLabel(key)+': '+number(count).toLocaleString('en-US'));
      return `
        <article class="owner-village-report">
          <div class="owner-village-heading"><b>${esc(village.village_name||village.home_village||('Source Village '+(index+1)))}</b><span class="mono">${esc(coord)}</span></div>
          <div class="owner-village-meta"> ${esc(ownerTribeLabel(village.tribe||profile.tribe))} · Tournament Square Lv.${number(village.arenaLevel??village.arena_level??profile.arena_level)} · Hero Boots: ${esc(village.artifactBoots||village.artifact_boots||profile.artifact_boots||'none')}</div>
          <div class="owner-village-troops">${counts.length?counts.map(item=>'<span>'+esc(item)+'</span>').join(''):'No troops reported'}</div>
        </article>`;
    }).join('');
  }

  function ownerTaskTable(tasks,targets,participants,emptyMessage) {
    if(!tasks.length)return '<div class="empty">'+esc(emptyMessage)+'</div>';
    const targetMap=new Map(targets.map(item=>[String(item.id),item]));
    const participantMap=new Map(participants.map(item=>[String(item.id),item]));
    return `
      <div class="table-wrap owner-readonly-table"><table>
        <thead><tr><th>Participant</th><th>Wave</th><th>Target</th><th>Source Village</th><th>Slowest Unit / Travel</th><th>Send At (UTC)</th><th>Arrive At (UTC)</th></tr></thead>
        <tbody>${tasks.map(task=>{
          const target=targetMap.get(String(task.operation_target_id||task.target_id))||{};
          const participant=participantMap.get(String(task.participant_id))||{};
          const isFake=task.wave_type==='fake';
          const travel=task.plan_payload?.travelLabel||task.plan_payload?.slowestUnitLabel||'—';
          return '<tr>'+
            '<td>'+esc(participant.display_name||'Commander')+'</td>'+
            '<td><span class="pill '+(isFake?'warn':'good')+'">'+(isFake?'FAKE ATTACK':'REAL WAVE')+'</span></td>'+
            '<td><b>'+esc(target.label||target.village_name||'Target')+'</b><small class="mono">('+esc(target.x??'—')+'|'+esc(target.y??'—')+')</small></td>'+
            '<td>'+esc(task.source_village_name||'—')+'<small class="mono">('+esc(task.source_x??'—')+'|'+esc(task.source_y??'—')+')</small></td>'+
            '<td>'+esc(travel)+'</td>'+
            '<td class="mono">'+esc(ownerDateTime(task.dispatch_at))+'</td>'+
            '<td class="mono">'+esc(ownerDateTime(task.arrival_at))+'</td>'+
          '</tr>';
        }).join('')}</tbody>
      </table></div>`;
  }

  function renderOwnerOperationDetail(data) {
    const operation=data.operation||{};
    const targets=data.targets||[];
    const participants=data.participants||[];
    const tasks=data.tasks||[];
    const announcements=data.announcements||[];
    const commander=operation.settings_payload?.commander_plan||{};
    const commanderSources=Array.isArray(commander.sources)?commander.sources:[];
    const commanderTasks=Array.isArray(commander.tasks)?commander.tasks:[];
    const targetRows=targets.length?targets.map(target=>'<tr>'+
      '<td><b>'+esc(target.label||target.village_name||'Target')+'</b><small>'+esc(target.player_name||'')+'</small></td>'+
      '<td class="mono">('+esc(target.x)+'|'+esc(target.y)+')</td>'+
      '<td>'+esc(target.player_name||'—')+(target.alliance_name?'<small>'+esc(target.alliance_name)+'</small>':'')+'</td>'+
      '<td>'+(target.is_true===false?'<span class="pill warn">FAKE ATTACK</span>':'<span class="pill good">REAL WAVE</span>')+'</td>'+
    '</tr>').join(''):'<tr><td colspan="4">No shared targets.</td></tr>';
    const participantCards=participants.length?participants.map(participant=>{
      const reportStatus=participant.report_edit_status||'none';
      const reportLabel=participant.army_updated_at?'Submitted':'Not submitted';
      const statusLabel=participant.revoked_at?'Access revoked':reportStatus==='pending'?'Edit request pending':reportStatus==='approved'?'Edit approved':reportStatus==='rejected'?'Edit rejected':reportLabel;
      const participantTasks=tasks.filter(task=>String(task.participant_id)===String(participant.id));
      return `
        <article class="planner-card owner-participant-report-card">
          <div class="item-head">
            <div><div class="item-title">${esc(participant.display_name)}</div>
              <div class="item-meta">${esc(statusLabel)} · ${number(participantTasks.length)} assignments</div>
              <div class="item-meta">Last submitted: ${esc(formatEnglishDateTime(participant.army_updated_at))}</div>
            </div>
            <span class="pill ${participant.revoked_at?'warn':participant.army_updated_at?'good':''}">${participant.revoked_at?'REVOKED':participant.army_updated_at?'SUBMITTED':'NOT SUBMITTED'}</span>
          </div>
          <div class="owner-village-report-list">${ownerVillageReportRows(participant)}</div>
          ${participant.report_edit_requested_at?'<div class="item-meta">Edit requested: '+esc(formatEnglishDateTime(participant.report_edit_requested_at))+(participant.report_edit_reviewed_at?' · Reviewed: '+esc(formatEnglishDateTime(participant.report_edit_reviewed_at)):'')+'</div>':''}
        </article>`;
    }).join(''):'<div class="empty">No Participants invited.</div>';
    const commanderSourcesHtml=commanderSources.length?commanderSources.map((source,index)=>`
      <article class="owner-village-report">
        <div class="owner-village-heading"><b>${esc(source.village_name||('Source Village '+(index+1)))}</b><span class="mono">${esc(source.coord||String(source.x)+'|'+String(source.y))}</span></div>
        <div class="owner-village-meta">${esc(ownerTribeLabel(source.tribe))} · Tournament Square Lv.${number(source.arenaLevel)} · Hero Boots: ${esc(source.artifactBoots||'none')}</div>
        <div class="owner-village-troops">${Object.entries(source.attackTroops||{}).filter(([,count])=>number(count)>0).map(([key,count])=>'<span>'+esc(ownerTroopLabel(key))+': '+number(count).toLocaleString('en-US')+'</span>').concat([
          number(source.rams)>0?'<span>Rams: '+number(source.rams)+'</span>':'',
          number(source.catapults)>0?'<span>Catapults: '+number(source.catapults)+'</span>':''
        ]).filter(Boolean).join('')||'No troops reported'}</div>
      </article>`).join(''):'<div class="empty">No Commander source villages saved.</div>';
    const commanderTaskRows=commanderTasks.length?commanderTasks.map(task=>{
      const target=targets.find(item=>String(item.id)===String(task.target_id))||{};
      return '<tr>'+
        '<td><span class="pill '+(task.wave_type==='fake'?'warn':'good')+'">'+(task.wave_type==='fake'?'FAKE ATTACK':'REAL WAVE')+'</span></td>'+
        '<td><b>'+esc(target.label||target.village_name||'Target')+'</b><small class="mono">('+esc(target.x??'—')+'|'+esc(target.y??'—')+')</small></td>'+
        '<td>'+esc(task.source_village_name||'—')+'<small class="mono">('+esc(task.source_x??'—')+'|'+esc(task.source_y??'—')+')</small></td>'+
        '<td>'+esc(task.plan_payload?.travelLabel||task.plan_payload?.slowestUnitLabel||'—')+'</td>'+
        '<td class="mono">'+esc(ownerDateTime(task.dispatch_at))+'</td>'+
        '<td class="mono">'+esc(ownerDateTime(task.arrival_at))+'</td>'+
      '</tr>';
    }).join(''):'<tr><td colspan="6">No Commander assignments generated.</td></tr>';
    shell('OWNER OVERSIGHT',operation.operation_name||'Operation Details','Read-only operation view · '+esc(data.planner?.display_name||'Planner')+' · Howard Owner access',`
      <div class="form-actions"><button class="secondary" data-owner-back-operations>← Back to Planner Operations</button><button class="secondary" data-owner-back-dashboard>Planner Dashboard</button></div>
      <section class="stats owner-overview-stats">
        <div class="stat-card"><span>Status</span><b>${esc(String(operation.status||'draft').toUpperCase())}</b></div>
        <div class="stat-card"><span>Targets</span><b>${targets.length}</b></div>
        <div class="stat-card"><span>Participants</span><b>${participants.length}</b></div>
        <div class="stat-card"><span>Participant Assignments</span><b>${tasks.length}</b></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Operation Details</h2><p class="panel-sub">${esc(operation.server_label||'Travian server')} · x${number(operation.world_speed,1)} · Map ${number(operation.map_size,401)} · ${esc(operation.server_timezone||'UTC')}</p></div></div>
        <div class="owner-detail-meta"><span>Target arrival</span><b>${esc(ownerDateTime(operation.target_arrival_at))}</b><span>Created</span><b>${esc(formatEnglishDateTime(operation.created_at))}</b><span>Last updated</span><b>${esc(formatEnglishDateTime(operation.updated_at))}</b></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Shared Target List</h2><p class="panel-sub">Targets and operation-wide REAL / FAKE settings.</p></div><span class="pill">${targets.length} TARGETS</span></div>
        <div class="table-wrap owner-readonly-table"><table><thead><tr><th>Target</th><th>Coordinates</th><th>Player / Alliance</th><th>Attack Type</th></tr></thead><tbody>${targetRows}</tbody></table></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Participant Reports</h2><p class="panel-sub">Each Participant's submitted village, troops, Tournament Square, boots, and edit-request status.</p></div><span class="pill">${participants.length} PARTICIPANTS</span></div>
        <div class="stack">${participantCards}</div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Participant Assignments</h2><p class="panel-sub">Published source-village schedules, wave types, and timing.</p></div><span class="pill">${tasks.length} ASSIGNMENTS</span></div>
        ${ownerTaskTable(tasks,targets,participants,'No Participant assignments have been published.')}
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Commander Personal Plan</h2><p class="panel-sub">Private Commander data. Visible here only to the Owner and the Planner.</p></div><span class="pill">${commanderTasks.length} ASSIGNMENTS</span></div>
        <div class="owner-village-report-list">${commanderSourcesHtml}</div>
        <div class="table-wrap owner-readonly-table"><table><thead><tr><th>Wave</th><th>Target</th><th>Source Village</th><th>Slowest Unit / Travel</th><th>Send At (UTC)</th><th>Arrive At (UTC)</th></tr></thead><tbody>${commanderTaskRows}</tbody></table></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Operation Announcements</h2><p class="panel-sub">Read-only copy of every Planner announcement.</p></div><span class="pill">${announcements.length} POSTS</span></div>
        <div class="stack">${announcements.length?announcements.map(item=>'<article class="planner-card"><div class="item-head"><b>'+esc(item.title)+'</b><span class="pill">'+esc(String(item.priority||'normal').toUpperCase())+'</span></div><p class="announcement-body">'+esc(item.body)+'</p><small class="item-meta">Posted '+esc(formatEnglishDateTime(item.created_at))+(item.is_pinned?' · PINNED':'')+'</small></article>').join(''):'<div class="empty">No announcements.</div>'}</div>
      </section>`);
  }

  function renderOwnerLogin(message) {
    shell('SYSTEM OWNER','Owner Dashboard','Manage Planner workspaces with your existing Howard Supabase account. Planners and Participants do not need regular accounts.', `
      <section class="panel">
        <div class="panel-head"><div><h2>Owner Sign In</h2><p class="panel-sub">Uses the same Supabase session as Travian Toolkit.</p></div><span class="pill">OWNER ONLY</span></div>
        <form id="ownerLoginForm" class="stack">
          <div class="field"><label>Email</label><input type="email" name="email" autocomplete="username" required></div>
          <div class="field"><label>Password</label><input type="password" name="password" autocomplete="current-password" required></div>
          <div class="form-actions"><button type="submit">Sign In to Owner Dashboard</button></div>
        </form>
        <div class="status ${message ? 'bad' : ''}" role="status">${esc(message || 'Sign in with your existing Owner account. No new registration is required.')}</div>
      </section>`);
  }

  function renderOwnerDashboard(planners) {
    const totalOperations=planners.reduce((sum,item)=>sum+number(item.operation_count),0);
    shell('SYSTEM OWNER','Planner Dashboard','Manage every Planner workspace from one place. Open plans to inspect operations and Participant reports without using the Planner private URL.', `
      <section class="stats owner-overview-stats">
        <div class="stat-card"><span>Total Planners</span><b>${planners.length}</b></div>
        <div class="stat-card"><span>Total Operations</span><b>${totalOperations}</b></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Create Planner</h2><p class="panel-sub">Each Planner receives an isolated workspace and private URL.</p></div></div>
        <form id="createPlannerForm" class="row">
          <input class="grow" name="display_name" maxlength="80" placeholder="Planner name, e.g. NT Planner" required>
          <button type="submit">＋ Create Workspace</button>
        </form>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Planner Workspaces</h2><p class="panel-sub">View every Planner's operations, Participant reports, personal assignments, and Commander plan. Deleting a Planner permanently removes its entire workspace.</p></div><button class="secondary" data-action="owner-refresh">Refresh</button></div>
        <div class="stack">
          ${planners.length ? planners.map(plannerCard).join('') : '<div class="empty">No Planner workspaces have been created yet.</div>'}
        </div>
      </section>
      <div class="form-actions"><button class="secondary" data-action="sign-out">Sign Out Owner</button></div>`);
  }

  function plannerCard(item) {
    const url = item.token ? makePlannerUrl(item.token) : '';
    return `
      <article class="planner-card owner-planner-card">
        <div class="item-head">
          <div><div class="item-title">${esc(item.display_name)}</div><div class="item-meta">Created ${esc(formatEnglishDateTime(item.created_at))} · ${number(item.operation_count)} operations</div></div>
          <span class="pill good">ACTIVE</span>
        </div>
        ${url ? `<div class="link-box"><code>${esc(url)}</code><button class="secondary" data-copy="${esc(url)}">Copy Private URL</button></div>` : ''}
        <div class="form-actions owner-planner-actions">
          <button type="button" data-owner-view-plans="${esc(item.id)}">VIEW PLANS →</button>
          <button type="button" class="danger" data-delete-planner="${esc(item.id)}">Delete Planner</button>
        </div>
      </article>`;
  }

  async function loadPlanner() {
    loading('Verifying Planner private URL…');
    try {
      const dashboard = await rpc('pwp_planner_dashboard', { p_token: currentPlannerToken });
      currentPlanner = dashboard.planner;
      renderPlannerDashboard(dashboard);
    } catch (error) {
      shell('PRIVATE PLANNER','Private URL Unavailable','This link may have been revoked, entered incorrectly, or expired.', `
        <section class="panel"><div class="empty">${esc(error.message)}</div></section>`);
    }
  }

  function renderPlannerDashboard(data) {
    const operations = data.operations || [];
    const savedTargets = data.saved_targets || [];
    const active = operations.filter(item=>item.status!=='closed');
    shell('PLANNER WORKSPACE', data.planner.display_name, 'A private planning space for your operations, shared targets, participants, and announcements.', 
      '<section class="stats">'+
        '<div class="stat-card"><span>Operations</span><b>'+operations.length+'</b></div>'+
        '<div class="stat-card"><span>Saved Targets</span><b>'+savedTargets.length+'</b></div>'+
        '<div class="stat-card"><span>Active Operations</span><b>'+active.length+'</b></div>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Create Operation</h2><p class="panel-sub">Set the operation name and world speed. Add shared targets and participants in the next step.</p></div></div>'+
        '<form id="createOperationForm" class="stack">'+
          '<div class="grid">'+
            '<div class="field"><label>Operation Name</label><input name="operation_name" maxlength="100" required placeholder="e.g. Northern Border Operation"></div>'+
            '<div class="field"><label>World Speed</label><input name="world_speed" type="number" min="0.1" max="100" step="0.1" value="3" required></div>'+
          '</div>'+
          '<div class="form-actions"><button type="submit">Create Operation</button></div>'+
        '</form>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Operations</h2><p class="panel-sub">Open an operation to manage its shared targets, participants, schedules, and announcements.</p></div><button class="secondary" data-action="planner-refresh">Refresh</button></div>'+
        '<div class="stack">'+(operations.length?operations.map(operationCard).join(''):'<div class="empty">No operations have been created yet.</div>')+'</div>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Saved Targets</h2><p class="panel-sub">Saved Targets belong to this Planner workspace and are not shared with other Planners.</p></div><span class="pill">'+savedTargets.length+' TARGETS</span></div>'+
        '<div class="stack">'+(savedTargets.length?savedTargets.map(t=>'<div class="planner-card"><b>'+esc(t.label)+'</b><div class="item-meta">'+esc(t.player_name||'—')+' · '+esc(t.village_name||'')+' · ('+t.x+'|'+t.y+') · POP '+(t.population??'—')+'</div><div class="item-meta">'+(t.alliance_name?'Alliance: '+esc(t.alliance_name)+' · ':'')+(t.tribe?'Tribe: '+esc(t.tribe):'')+'</div></div>').join(''):'<div class="empty">No Saved Targets yet.</div>')+'</div>'+
      '</section>');
  }

  function operationCard(op) {
    return '<article class="planner-card">'+
      '<div class="item-head"><div><div class="item-title">'+esc(op.operation_name)+'</div>'+
      '<div class="item-meta">x'+esc(op.world_speed)+' · '+esc(op.server_timezone||'UTC')+'<br>'+
      number(op.target_count)+' shared targets · '+number(op.participant_count)+' active participants</div></div>'+
      '<span class="pill '+(op.status==='published'?'good':'')+'">'+esc(op.status)+'</span></div>'+
      '<div class="form-actions"><button data-open-operation="'+esc(op.id)+'">Open Operation Workspace</button><button class="danger" data-delete-operation="'+esc(op.id)+'">Delete Operation</button></div>'+
      '</article>';
  }

  async function openOperation(id) {
    loading('Loading operation data…');
    try {
      currentOperationId = id;
      currentOperation = await rpc('pwp_planner_get_operation', { p_token: currentPlannerToken, p_operation_id: id });
      renderOperation();
    } catch (error) {
      showStatus(error.message, 'bad');
    }
  }

  function renderOperation() {
    const op = currentOperation.operation;
    const targets = currentOperation.targets || [];
    const savedTargets = currentOperation.saved_targets || [];
    const participants = currentOperation.participants || [];
    const activeParticipants = participants.filter(p=>!p.revoked_at);
    const announcements = currentOperation.announcements || [];
    const tasks = currentOperation.tasks || [];
    const commanderPlan=commanderPlanFromOperation();
    const validTargetIds=new Set(targets.map(target=>String(target.id)));
    const commanderSources=Array.isArray(commanderPlan.sources)?commanderPlan.sources:[];
    const commanderTasks=(Array.isArray(commanderPlan.tasks)?commanderPlan.tasks:[]).filter(task=>validTargetIds.has(String(task.target_id)));
    const commanderTaskHtml=commanderTasks.map((task,index)=>commanderTaskCard(task,index,op.server_timezone||'UTC')).join('');
    window.__pwpCommanderTasks=commanderTasks.map(task=>({...task,target:targets.find(target=>String(target.id)===String(task.target_id))||null}));
    const defaultArrival=window.PWPMovement?.isoToServerDateTime(op.target_arrival_at,op.server_timezone||'UTC')||'';
    const arrivalParts=arrivalDateTimeParts(defaultArrival);
    const targetRows=targets.length?targets.map(t=>{
      return '<tr>'+
        '<td><b>'+esc(t.label||t.village_name||'Target')+'</b><small>'+esc(t.player_name||'')+'</small></td>'+
        '<td class="mono">('+t.x+'|'+t.y+')</td>'+
        '<td>'+esc(t.player_name||'—')+(t.alliance_name?'<small>Alliance: '+esc(t.alliance_name)+'</small>':'')+'</td>'+
        '<td>'+(t.tribe?esc(t.tribe):'—')+'</td>'+
        '<td>'+(t.population??'—')+'</td>'+
        '<td><button type="button" class="ops-plan-type-badge target-type-button '+(t.is_true===false?'is-fake':'is-real')+'" data-target-type="'+esc(t.id)+'" data-is-true="'+(t.is_true===false?'false':'true')+'" aria-pressed="'+(t.is_true===false?'false':'true')+'" title="Click to switch REAL WAVE / FAKE ATTACK"><b>'+(t.is_true===false?'⚠ FAKE ATTACK':'⚔ REAL WAVE')+'</b></button></td>'+
        '<td class="target-actions-cell"><button type="button" class="danger" data-delete-target="'+esc(t.id)+'">Delete</button></td>'+
      '</tr>';
    }).join(''):'<tr><td colspan="7">No targets added yet.</td></tr>';
    shell('PLANNER · OPERATION', op.operation_name, 'Shared target list · x'+op.world_speed+' · '+(op.server_timezone||'UTC')+'. Every active participant receives the same targets and attack types.', 
      '<div class="form-actions"><button class="secondary" data-action="planner-dashboard">← Back to Operations</button></div>'+
      '<section class="stats">'+
        '<div class="stat-card"><span>Shared Targets</span><b>'+targets.length+'</b></div>'+
        '<div class="stat-card"><span>Active Participants</span><b>'+activeParticipants.length+'</b></div>'+
        '<div class="stat-card"><span>Published Assignments</span><b>'+tasks.length+'</b></div>'+
        '<div class="stat-card"><span>My Assignments</span><b>'+commanderTasks.length+'</b></div>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Shared Target List</h2><p class="panel-sub">Add each target once. Set REAL or FAKE directly in this list; the selection applies to every participant.</p></div></div>'+
        '<form id="addTargetForm" class="grid manual-target-form">'+
          '<div class="field"><label>Village Name</label><input name="village_name" maxlength="120" placeholder="Village name" required></div>'+
          '<div class="field"><label>Travian Coordinates (x|y or x/y)</label><input name="coordinates" dir="ltr" inputmode="text" placeholder="53/5 or 53|5"></div>'+
          '<div class="grid coordinate-fields"><div class="field"><label>X Coordinate</label><input name="x" type="number" min="-400" max="400"></div><div class="field"><label>Y Coordinate</label><input name="y" type="number" min="-400" max="400"></div></div>'+
          '<div class="form-actions"><button type="submit">Add Shared Target</button><button class="secondary" type="button" data-action="save-target">Add and Save Target</button></div>'+
        '</form>'+
        '<hr>'+
        '<div class="grid">'+
          '<div class="field"><label>Add from Saved Targets</label><select id="savedTargetSelect">'+savedTargets.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.label)+' ('+t.x+'|'+t.y+')</option>').join('')+'</select></div>'+
          '<div class="field"><label>&nbsp;</label><button class="secondary" type="button" data-action="add-saved-target" '+(savedTargets.length?'':'disabled')+'>Add Selected Target</button></div>'+
        '</div>'+
        '<hr>'+
        '<div class="field"><label>Paste Full Travian Village Information</label><textarea id="targetPaste" rows="5" dir="auto" placeholder="Paste the complete Travian village page here. The parser detects the primary village, coordinates, owner, alliance, and population across supported languages."></textarea></div>'+
        '<div class="form-actions"><button class="secondary" type="button" data-action="parse-target-paste">Parse Travian Information</button></div>'+
        '<div id="parsedTargetPreview"></div>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Target List</h2><p class="panel-sub">Use the attack-type control to switch each shared target between REAL and FAKE. Deleting a target also removes its generated assignment rows.</p></div><span class="pill">'+targets.length+' TARGETS</span></div>'+
        '<div class="table-wrap"><table><thead><tr><th>Target</th><th>Coordinates</th><th>Player / Alliance</th><th>Tribe</th><th>Population</th><th>Attack Type</th><th>Action</th></tr></thead><tbody>'+targetRows+'</tbody></table></div>'+
        '<small class="item-meta">Every target in this list is automatically included in your Commander personal plan when you confirm.</small>'+
      '</section>'+
      '<section class="panel commander-source-panel">'+
        '<div class="panel-head"><div><h2>Commander Source Villages</h2><p class="panel-sub">Enter your own village coordinates, Tournament Square level, Hero Boots, tribe, troops and siege engines. This data is private to your Planner workspace and is never sent to participants.</p></div></div>'+
        '<div id="commanderSourceVillages" class="participant-source-list">'+renderCommanderSourceCards(commanderSources)+'</div>'+
        '<div class="form-actions"><button type="button" class="secondary" data-action="add-commander-source-village">＋ Add Source Village</button></div>'+
      '</section>'+

      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Participants</h2><p class="panel-sub">Each participant receives a private page. Their submitted village and army data is used to generate their personal schedule for every shared target.</p></div></div>'+
        '<form id="addParticipantForm" class="row"><input class="grow" name="display_name" maxlength="80" placeholder="Participant display name" required><button type="submit">＋ Invite Participant</button></form>'+
        '<div class="stack" style="margin-top:12px">'+(participants.length?participants.map(participantCard).join(''):'<div class="empty">No participants invited yet.</div>')+'</div>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Shared Arrival Time</h2><p class="panel-sub">One server-time arrival target is used for every participant and every shared target.</p></div><span class="pill">'+esc(op.server_timezone||'UTC')+'</span></div>'+
        '<div id="planArrivalForm" class="arrival-picker-form">'+
          '<div class="arrival-date-time-controls">'+
            '<div class="field arrival-date-field"><label for="arrivalDateInput">Arrival Date</label><div class="arrival-date-picker">'+
              '<span id="arrivalDateDisplay" class="arrival-date-display '+(arrivalParts.date?'':'is-empty')+'" aria-hidden="true">'+esc(arrivalParts.date||'YYYY-MM-DD')+'</span>'+
              '<span class="arrival-date-picker-icon" aria-hidden="true">▦</span>'+
              '<input id="arrivalDateInput" name="arrival_date" type="date" value="'+esc(arrivalParts.date)+'" aria-label="Choose arrival date" title="Choose arrival date" required>'+
            '</div></div>'+
            '<div class="arrival-time-selectors">'+
              '<div class="field"><label>Hour</label><select name="arrival_hour">'+timeSelectOptions(23,arrivalParts.hour)+'</select></div>'+
              '<div class="field"><label>Minute</label><select name="arrival_minute">'+timeSelectOptions(59,arrivalParts.minute)+'</select></div>'+
              '<div class="field"><label>Second</label><select name="arrival_second">'+timeSelectOptions(59,arrivalParts.second)+'</select></div>'+
            '</div>'+
          '</div>'+
          '<div id="arrivalSelectionPreview" class="arrival-selection-preview" aria-live="polite"></div>'+
          '<small class="item-meta">Choose the exact arrival date and time, including seconds. All schedules use '+esc(op.server_timezone||'UTC')+'.</small>'+
        '</div>'+
      '</section>'+
      '<section class="panel commander-personal-plan-panel">'+
        '<div class="panel-head"><div><h2>My Personal Operation Plan</h2><p class="panel-sub">Confirm the selected targets to calculate your own departure times. These assignments remain private to the Planner and are not published to participants.</p></div><span class="pill">'+commanderTasks.length+' ASSIGNMENTS</span></div>'+
        '<div class="form-actions"><button type="button" data-action="confirm-commander-targets" '+(!targets.length?'disabled':'')+'>CONFIRM TARGET LIST &amp; BUILD MY PLAN</button></div>'+
        '<div id="commanderPlanTaskList">'+(commanderTaskHtml?'<div class="ops-plan-list">'+commanderTaskHtml+'</div>':'<div class="empty">Select targets above, enter your source-village army data, and confirm to build your private task cards.</div>')+'</div>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Personal Plan Publishing</h2><p class="panel-sub">Calculate every eligible source village against every shared target and publish each participant’s personal plan in one step.</p></div><span class="pill">'+tasks.length+' PUBLISHED ASSIGNMENTS</span></div>'+
        '<div class="form-actions"><button type="button" data-action="calculate-publish-plans" '+(!targets.length||!activeParticipants.length?'disabled':'')+'>Calculate &amp; Publish Plans for All Participants</button></div>'+
        '<div class="status">Confirm participant reports and the shared arrival time above. One click calculates and sends each participant’s schedule directly to their private page.</div>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Operation Announcements</h2><p class="panel-sub">One-way bulletin board. All active participants in this operation can read the same announcements.</p></div><span class="pill">'+announcements.length+' POSTS</span></div>'+
        '<form id="announcementForm" class="stack">'+
          '<input type="hidden" name="announcement_id" value="">'+
          '<div class="grid">'+
            '<div class="field"><label>Announcement Title</label><input name="title" maxlength="120" placeholder="e.g. Wall breakers — please read" required></div>'+
            '<div class="field"><label>Priority</label><select name="priority"><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select></div>'+
          '</div>'+
          '<div class="field"><label>Message</label><textarea name="body" rows="4" maxlength="4000" placeholder="Share timing changes, instructions, or reminders with all participants..." required></textarea></div>'+
          '<label class="check-field"><input type="checkbox" name="is_pinned"> Pin to Top</label>'+
          '<small class="item-meta">Pinned announcements appear above other posts for all participants.</small>'+
          '<div class="form-actions"><button type="submit" id="announcementSubmit">Publish Announcement</button><button class="secondary" type="button" data-action="reset-announcement">Clear</button></div>'+
        '</form>'+
        '<div class="stack announcement-list">'+(announcements.length?announcements.map(announcementCard).join(''):'<div class="empty">No announcements yet.</div>')+'</div>'+
      '</section>');
    updateArrivalSelectionPreview();
  }

  function participantReportSummary(participant,hasReport) {
    const profile=participant.profile_payload||{};
    const army=participant.army_payload||{};
    const rows=hasReport?participantReportRows(profile,army).filter(row=>row.coord):[];
    const villageCards=rows.map((row,index)=>{
      const tribe=normalizeTribe(row.tribe);
      const tribeLabel=tribe==='gaul'?'Gauls':tribe==='roman'?'Romans':'Teutons';
      const bootsLabel=row.artifactBoots==='large'?'Large Boots ×1.5':row.artifactBoots==='small_unique'?'Small / Unique Boots ×2':'None';
      const troops=PWP_TRIBE_UNITS[tribe]||PWP_TRIBE_UNITS.germanic;
      const troopItems=troops.map(unit=>{
        const count=Math.max(0,Math.floor(number(row.attackTroops?.[unit.key],0)));
        return count>0?'<span class="report-count-chip"><b>'+count.toLocaleString('en-US')+'</b><small>'+esc(unit.label)+'</small></span>':'';
      }).filter(Boolean).join('');
      const siege=[
        {label:'Rams',count:Math.max(0,Math.floor(number(row.rams,0)))},
        {label:'Catapults',count:Math.max(0,Math.floor(number(row.catapults,0)))}
      ].filter(item=>item.count>0);
      const siegeItems=siege.map(item=>'<span class="report-count-chip"><b>'+item.count.toLocaleString('en-US')+'</b><small>'+item.label+'</small></span>').join('');
      return '<article class="report-village-card">'+
        '<div class="report-village-head"><b>'+esc(row.name||'Source Village '+(index+1))+'</b><strong>('+esc(row.coord)+')</strong></div>'+
        '<div class="report-village-meta">'+
          '<span><small>Tribe</small><b>'+tribeLabel+'</b></span>'+
          '<span><small>Tournament Square</small><b>Level '+number(row.arenaLevel,0)+'</b></span>'+
          '<span><small>Hero Boots</small><b>'+bootsLabel+'</b></span>'+
        '</div>'+
        '<div class="report-count-section"><small>Attack Troops</small><div class="report-count-grid">'+(troopItems||'<span class="report-no-data">No attack troops reported</span>')+'</div></div>'+
        '<div class="report-count-section"><small>Siege Engines</small><div class="report-count-grid">'+(siegeItems||'<span class="report-no-data">None reported</span>')+'</div></div>'+
      '</article>';
    }).join('');
    return '<section class="participant-report-summary" aria-label="Player and Army Report">'+
      '<div class="report-summary-head"><b>Player and Army Report</b><span class="pill '+(hasReport?'good':'warn')+'">'+(hasReport?'Submitted':'Not Submitted')+'</span></div>'+
      (villageCards?'<div class="report-village-list">'+villageCards+'</div>':'<div class="report-summary-empty">'+(hasReport?'No readable village details were found in this report.':'No player or army report received yet.')+'</div>')+
      '<small class="item-meta">'+(participant.army_updated_at?'Last report: '+esc(formatEnglishDateTime(participant.army_updated_at)):'')+'</small>'+
    '</section>';
  }

  function participantReportReviewCard(participant) {
    if(participant.revoked_at||!participant.army_updated_at)return '';
    const status=String(participant.report_edit_status||'none');
    const requestedAt=participant.report_edit_requested_at
      ? ' · '+esc(formatEnglishDateTime(participant.report_edit_requested_at))
      : '';
    if(status==='pending'){
      return '<div class="ops-report-edit-review is-pending"><small>Participant requested permission to edit'+requestedAt+'. The report remains locked until you decide.</small><div>'+
        '<button type="button" class="secondary" data-review-report-edit="approve" data-participant-id="'+esc(participant.id)+'">Approve One Edit</button>'+
        '<button type="button" class="secondary" data-review-report-edit="reject" data-participant-id="'+esc(participant.id)+'">Reject</button>'+
      '</div></div>';
    }
    if(status==='approved')return '<small class="ops-report-edit-state is-approved">One edit approved. Waiting for the participant to resubmit; the report will lock again afterwards.</small>';
    if(status==='rejected')return '<small class="ops-report-edit-state is-rejected">The edit request was rejected. The participant may request again; the report remains locked.</small>';
    return '<small class="ops-report-edit-state">Report locked after submission.</small>';
  }

  function participantCard(p) {
    const url = p.token && !p.revoked_at ? makeParticipantUrl(p.token) : '';
    const sources = getParticipantSources(p);
    const hasReport = !!p.army_updated_at;
    return '<article class="planner-card">'+
      '<div class="item-head"><div><div class="item-title">'+esc(p.display_name)+'</div><div class="item-meta">Invited '+esc(formatEnglishDateTime(p.created_at))+' · '+sources.length+' eligible source villages</div></div><span class="pill '+(p.revoked_at?'warn':'good')+'">'+(p.revoked_at?'Revoked':'Active')+'</span></div>'+
      (url?'<div class="link-box"><code>'+esc(url)+'</code><button class="secondary" data-copy="'+esc(url)+'">Copy Private URL</button></div><div class="form-actions"><button class="danger" data-revoke-participant="'+esc(p.id)+'">Revoke Participant URL</button></div>':'')+
      participantReportReviewCard(p)+
      participantReportSummary(p,hasReport)+
      '</article>';
  }

  function announcementCard(item) {
    const priority = item.priority||'normal';
    return '<article class="planner-card announcement-card priority-'+esc(priority)+'">'+
      '<div class="item-head"><div><span class="pill '+(priority==='urgent'?'danger-pill':priority==='important'?'warn':'')+'">'+esc(priority.toUpperCase())+'</span> '+(item.is_pinned?'<span class="pill good">PINNED</span>':'')+
      '<div class="item-title">'+esc(item.title)+'</div><div class="item-meta">Posted '+esc(formatEnglishDateTime(item.created_at))+'</div></div>'+
      '<div class="row"><button class="secondary" type="button" data-edit-announcement="'+esc(item.id)+'">Edit</button><button class="danger" type="button" data-delete-announcement="'+esc(item.id)+'">Delete</button></div></div>'+
      '<p class="announcement-body">'+esc(item.body)+'</p></article>';
  }

  async function loadParticipant() {
    loading('Verifying your private participant link…');
    try {
      const data = await rpc('pwp_participant_get_tasks', { p_token: participantToken });
      renderParticipant(data);
    } catch (error) {
      shell('PRIVATE PARTICIPANT','Private Link Unavailable','This link may have been revoked, entered incorrectly, or expired. Ask your Planner for a new invitation.',
        '<section class="panel"><div class="empty">'+esc(error.message)+'</div></section>');
    }
  }

  function renderParticipant(data) {
    const participant = data.participant || {};
    const operation = data.operation || {};
    const tasks = data.tasks || [];
    window.__pwpParticipantTasks = tasks;
    const announcements = data.announcements || [];
    if (countdownInterval) { clearInterval(countdownInterval); countdownInterval=null; }
    shell('PARTICIPANT PORTAL', participant.display_name || 'Participant',
      (operation.operation_name||'Operation')+' · x'+operation.world_speed+' · '+(operation.server_timezone||'UTC')+'. Your personal plan and shared operation announcements are shown below.',
      '<section class="stats">'+
        '<div class="stat-card"><span>My Assignments</span><b>'+tasks.length+'</b></div>'+
        '<div class="stat-card"><span>Operation Status</span><b style="font-size:16px">'+esc(operation.status||'draft')+'</b></div>'+
        '<div class="stat-card"><span>World Speed</span><b>x'+esc(operation.world_speed)+'</b></div>'+
      '</section>'+
      '<section class="panel participant-report-panel">'+
        '<div class="panel-head"><div><h2>My Player and Army Data</h2><p class="panel-sub">Enter the source village coordinates, Tournament Square level, Hero Boots, tribe, and troop counts used to calculate your personal plan.</p></div></div>'+
        '<div id="participantReportNotice" class="ops-report-lock-notice" hidden></div>'+
        '<form id="participantReportForm" class="stack">'+
          '<div id="participantSourceVillages" class="participant-source-list">'+renderParticipantSourceCards(participant.profile_payload||{},participant.army_payload||{})+'</div>'+
          '<div class="form-actions"><button type="button" class="secondary" data-action="add-source-village">＋ Add Source Village</button><button type="submit">Save Player and Army Data</button></div>'+
          '<small class="item-meta">'+(participant.army_updated_at?'Last submitted: '+esc(formatEnglishDateTime(participant.army_updated_at)):'No report submitted yet.')+'</small>'+
        '</form>'+
        '<div class="form-actions"><button type="button" class="secondary" id="requestParticipantReportEdit" data-request-report-edit hidden>Request Permission to Edit</button></div>'+
      '</section>'+
      '<section class="panel announcements-panel">'+
        '<div class="panel-head"><div><h2>Operation Announcements</h2><p class="panel-sub">Updates and instructions from your Planner. This board is read-only.</p></div><span class="pill">'+announcements.length+' POSTS</span></div>'+
        '<div class="stack announcement-list">'+participantGentleReminderCard()+(announcements.length?announcements.map(participantAnnouncementCard).join(''):'<div class="empty">There are no announcements yet.</div>')+'</div>'+
      '</section>'+
      '<section class="panel participant-plan-panel">'+
        '<div class="panel-head"><div><h2>My Personal Operation Plan</h2><p class="panel-sub">Only assignments created for this private participant link are visible here.</p></div><span class="pill">'+tasks.length+' ASSIGNMENTS</span></div>'+
        '<div id="participantPlanList">'+(tasks.length?'<div class="ops-plan-list">'+tasks.map((task,index)=>participantTaskCard(task,index,operation.server_timezone||'UTC')).join('')+'</div>':'<div class="empty">Your Planner has not published your personal plan yet. Refresh this page after the plan is published.</div>')+'</div>'+
      '</section>');
    setParticipantReportAccess(participant);
    if (tasks.length) {
      countdownInterval=setInterval(updateParticipantCountdowns,1000);
      updateParticipantCountdowns();
    }
  }

  function setParticipantReportAccess(participant={}) {
    currentParticipantReport={...participant};
    const submitted=!!participant.army_updated_at;
    const hasApprovalState=Object.prototype.hasOwnProperty.call(participant,'report_edit_status');
    const editState=hasApprovalState?String(participant.report_edit_status||'none'):(submitted?'migration-required':'none');
    const canEdit=!submitted||editState==='approved';
    const form=$('#participantReportForm');
    if(form){
      form.querySelectorAll('input,select,textarea,button').forEach(control=>{control.disabled=!canEdit;});
      const addVillage=form.querySelector('[data-action="add-source-village"]');
      if(addVillage)addVillage.disabled=!canEdit;
      const submit=form.querySelector('button[type="submit"]');
      if(submit){
        submit.disabled=!canEdit;
        submit.textContent=!submitted?'Save Player and Army Data':editState==='approved'?'Submit Approved Changes':'Report Locked';
      }
    }
    const request=$('#requestParticipantReportEdit');
    if(request){
      request.hidden=!submitted||!hasApprovalState||editState==='pending'||editState==='approved';
      request.disabled=false;
      request.textContent=editState==='rejected'?'Request Another Edit Approval':'Request Permission to Edit';
    }
    const notice=$('#participantReportNotice');
    if(notice){
      notice.hidden=false;
      notice.classList.toggle('is-pending',editState==='pending');
      notice.classList.toggle('is-approved',editState==='approved');
      notice.classList.toggle('is-rejected',editState==='rejected');
      notice.classList.toggle('is-locked',submitted&&editState!=='approved');
      if(!submitted)notice.textContent='You may submit your village and troop report once. After submission, it will be locked. Any change requires your Planner’s approval.';
      else if(!hasApprovalState)notice.textContent='Your report is locked. The edit-approval update is not installed yet; contact your Planner before changing it.';
      else if(editState==='pending')notice.textContent='Your report is locked. Your request to change it is waiting for your Planner’s approval.';
      else if(editState==='approved')notice.textContent='Your Planner approved one change. You may edit and submit once; the report will lock again after submission.';
      else if(editState==='rejected')notice.textContent='Your report remains locked. Your previous request was declined; you may request permission again.';
      else notice.textContent='Your report has been submitted and is locked. Request your Planner’s approval before editing.';
    }
  }

  async function requestParticipantReportEdit(button) {
    if(!currentParticipantReport?.army_updated_at){
      showStatus('Submit your first report before requesting permission to edit.','bad');
      return;
    }
    if(String(currentParticipantReport.report_edit_status||'none')==='pending'){
      showStatus('Your edit request is already waiting for your Planner.','bad');
      return;
    }
    if(button)button.disabled=true;
    try{
      const result=await rpc('pwp_participant_request_report_edit',{p_token:participantToken});
      await loadParticipant();
      showStatus('Your edit request has been sent. Your report remains locked until your Planner approves it.','good');
    }catch(error){
      showStatus(error.message||'Your edit request could not be sent.','bad');
      if(button)button.disabled=false;
    }
  }

  async function reviewParticipantReportEdit(participantId,approve,button) {
    const participant=(currentOperation?.participants||[]).find(p=>String(p.id)===String(participantId));
    if(!participant||participant.report_edit_status!=='pending')return;
    const name=participant.display_name||'this participant';
    const message=approve
      ? 'Approve one report edit for '+name+'? They can submit one change; the report will lock again afterwards.'
      : 'Reject the edit request from '+name+'? Their existing report will remain unchanged.';
    if(!confirm(message))return;
    if(button)button.disabled=true;
    try{
      await rpc('pwp_planner_review_report_edit',{
        p_token:currentPlannerToken,p_participant_id:participantId,p_approve:!!approve
      });
      await openOperation(currentOperationId);
      showStatus(approve?'Approved one edit for '+name+'. Their private page will unlock after refresh.':'Rejected '+name+'’s edit request. Their report remains locked.','good');
    }catch(error){
      showStatus(error.message||'The edit request could not be reviewed.','bad');
      if(button)button.disabled=false;
    }
  }

  const PWP_TRIBE_UNITS = {
    germanic: [
      {key:'club1',label:'Club Swingers'},
      {key:'axeman',label:'Axemen'},
      {key:'knight1',label:'Teutonic Knights'}
    ],
    gaul: [
      {key:'swordsman',label:'Swordsmen'},
      {key:'theutates',label:'Theutates Thunder'},
      {key:'haeduan',label:'Haeduans'}
    ],
    roman: [
      {key:'imperian',label:'Imperians'},
      {key:'imperatoris',label:'Equites Imperatoris'},
      {key:'caesaris',label:'Equites Caesaris'}
    ]
  };

  function participantTroopFields(tribe,values={}) {
    const units=PWP_TRIBE_UNITS[tribe]||PWP_TRIBE_UNITS.germanic;
    return units.map(unit=>
      '<label>'+esc(unit.label)+
      '<input type="number" min="0" step="1" inputmode="numeric" data-report-troop="'+unit.key+'" value="'+esc(values[unit.key]??0)+'">'+
      '</label>'
    ).join('');
  }

  function participantSourceVillageCard(index,row={}) {
    const tribe=normalizeTribe(row.tribe||'germanic');
    const boots=String(row.artifactBoots||row.artifact_boots||'none');
    const arena=number(row.arenaLevel??row.arena_level,0);
    const coord=row.coord||((row.x!=null&&row.y!=null)?row.x+'|'+row.y:'');
    const troops=row.attackTroops||row.troops||{};
    return '<article class="participant-source-card" data-participant-source-card>'+
      '<div class="participant-source-head"><b>Source Village '+(index+1)+'</b>'+
      (index>0?'<button class="danger secondary" type="button" data-remove-source-village>Remove</button>':'')+
      '</div>'+
      '<div class="grid participant-source-fields">'+
        '<div class="field"><label>Attack Village Coordinates</label><input data-report-coord value="'+esc(coord)+'" placeholder="-20|35 or -20/35" required></div>'+
        '<div class="field"><label>Tournament Square Level</label><input data-report-arena type="number" min="0" max="20" step="1" inputmode="numeric" value="'+esc(arena)+'"></div>'+
        '<div class="field"><label>Hero Boots</label><select data-report-boots>'+
          '<option value="none" '+(boots==='none'?'selected':'')+'>No Boots</option>'+
          '<option value="large" '+(boots==='large'?'selected':'')+'>Large Boots ×1.5</option>'+
          '<option value="small_unique" '+(boots==='small_unique'?'selected':'')+'>Small / Unique Boots ×2</option>'+
        '</select></div>'+
        '<div class="field"><label>Tribe</label><select data-report-tribe>'+
          '<option value="germanic" '+(tribe==='germanic'?'selected':'')+'>Teutons</option>'+
          '<option value="gaul" '+(tribe==='gaul'?'selected':'')+'>Gauls</option>'+
          '<option value="roman" '+(tribe==='roman'?'selected':'')+'>Romans</option>'+
        '</select></div>'+
      '</div>'+
      '<div class="participant-source-subtitle">Attack Troop Counts</div>'+
      '<div class="participant-attack-grid" data-report-attack-grid>'+participantTroopFields(tribe,troops)+'</div>'+
      '<div class="participant-source-subtitle">Siege Engine Counts</div>'+
      '<div class="participant-siege-grid">'+
        '<label>Rams<input type="number" min="0" step="1" inputmode="numeric" data-report-siege="rams" value="'+esc(row.rams??troops.rams??0)+'"></label>'+
        '<label>Catapults<input type="number" min="0" step="1" inputmode="numeric" data-report-siege="catapults" value="'+esc(row.catapults??troops.catapults??0)+'"></label>'+
      '</div>'+
    '</article>';
  }

  function participantReportRows(profile={},army={}) {
    const profileRows=Array.isArray(profile.villages)?profile.villages:[];
    const armyRows=Array.isArray(army.villages)?army.villages:[];
    let rows=profileRows.length?profileRows:armyRows;
    if (!rows.length && (profile.coord||profile.coordinates||profile.x!=null||profile.y!=null)) rows=[profile];
    if (!rows.length) return [{}];

    return rows.map((row,index)=>{
      const coord=coordinateFrom(row.coord||row.coordinates||row);
      const matchingArmy=armyRows.find(item=>{
        const itemCoord=coordinateFrom(item.coord||item.coordinates||item);
        return coord&&itemCoord&&coord.x===itemCoord.x&&coord.y===itemCoord.y;
      })||armyRows[index]||{};
      const rawTroops=matchingArmy.attackTroops||matchingArmy.troops||matchingArmy.units||
        row.attackTroops||row.troops||army.attackTroops||army.troops||army.units||army;
      const tribe=normalizeTribe(row.tribe||matchingArmy.tribe||profile.tribe||army.tribe||'germanic');
      const normalizedCoord=coord?coord.x+'|'+coord.y:'';
      return {
        name:String(row.name||row.village_name||row.label||profile.home_village||profile.village_name||'Source Village '+(index+1)),
        coord:normalizedCoord,x:coord?.x??null,y:coord?.y??null,tribe,
        arenaLevel:number(row.arenaLevel??row.arena_level??matchingArmy.arenaLevel??matchingArmy.arena_level,0),
        artifactBoots:row.artifactBoots||row.artifact_boots||matchingArmy.artifactBoots||matchingArmy.artifact_boots||'none',
        attackTroops:rawTroops,
        rams:number(matchingArmy.rams??rawTroops.rams,0),
        catapults:number(matchingArmy.catapults??rawTroops.catapults,0)
      };
    });
  }

  function renderParticipantSourceCards(profile={},army={}) {
    return participantReportRows(profile,army).map((row,index)=>participantSourceVillageCard(index,row)).join('');
  }

  function readParticipantReport(containerSelector='#participantSourceVillages') {
    const cards=[...app.querySelectorAll(containerSelector+' [data-participant-source-card]')];
    if (!cards.length) throw new Error('Add at least one source village.');
    const villages=cards.map((card,index)=>{
      const coordText=card.querySelector('[data-report-coord]')?.value.trim()||'';
      const coord=coordinateFrom(coordText);
      if (!coord) throw new Error('Enter valid source village coordinates for Source Village '+(index+1)+', for example -20|35.');
      const tribe=normalizeTribe(card.querySelector('[data-report-tribe]')?.value);
      const artifactBoots=card.querySelector('[data-report-boots]')?.value||'none';
      const arenaLevel=Math.max(0,Math.min(20,number(card.querySelector('[data-report-arena]')?.value,0)));
      const attackTroops={};
      (PWP_TRIBE_UNITS[tribe]||PWP_TRIBE_UNITS.germanic).forEach(unit=>{
        attackTroops[unit.key]=Math.max(0,Math.floor(number(card.querySelector('[data-report-troop="'+unit.key+'"]')?.value,0)));
      });
      const rams=Math.max(0,Math.floor(number(card.querySelector('[data-report-siege="rams"]')?.value,0)));
      const catapults=Math.max(0,Math.floor(number(card.querySelector('[data-report-siege="catapults"]')?.value,0)));
      const total=Object.values(attackTroops).reduce((sum,count)=>sum+count,0)+rams+catapults;
      if (!total) throw new Error('Enter at least one troop count for Source Village '+(index+1)+'.');
      return {coord:coord.x+'|'+coord.y,x:coord.x,y:coord.y,tribe,arenaLevel,artifactBoots,hasArtifactBoots:artifactBoots!=='none',attackTroops,rams,catapults};
    });
    const seen=new Set();
    for(const village of villages){
      if(seen.has(village.coord)) throw new Error('Source village '+village.coord+' is listed more than once.');
      seen.add(village.coord);
    }
    return villages;
  }

  function commanderPlanFromOperation() {
    const plan=currentOperation?.operation?.settings_payload?.commander_plan;
    return plan&&typeof plan==='object'?plan:{sources:[],selected_target_ids:[],tasks:[]};
  }

  function renderCommanderSourceCards(sources=[]) {
    const rows=Array.isArray(sources)?sources:[];
    const profile={villages:rows.map(source=>({coord:source.coord,x:source.x,y:source.y,tribe:source.tribe,arenaLevel:source.arenaLevel,artifactBoots:source.artifactBoots}))};
    const army={villages:rows.map(source=>({coord:source.coord,tribe:source.tribe,attackTroops:source.attackTroops||{},rams:source.rams||0,catapults:source.catapults||0}))};
    return renderParticipantSourceCards(profile,army);
  }

  function buildCommanderTasks(selectedTargets,sources) {
    if(!window.PWPMovement)throw new Error('The movement calculator is unavailable. Refresh this page and try again.');
    if(!selectedTargets.length)throw new Error('Select at least one target in the Target List.');
    if(!sources.length)throw new Error('Add at least one Commander source village with troops before confirming targets.');
    const timezone=currentOperation.operation.server_timezone||'UTC';
    const arrivalInput=readArrivalDateTime($('#planArrivalForm'));
    const arrivalIso=window.PWPMovement.serverLocalDateTimeToIso(arrivalInput,timezone);
    if(!arrivalIso)throw new Error('Set a valid shared arrival time before confirming your personal plan.');
    const tasks=[];
    sources.forEach((source,sourceIndex)=>{
      const troopCounts={...(source.attackTroops||{})};
      if(number(source.rams,0)>0)troopCounts.rams=number(source.rams,0);
      if(number(source.catapults,0)>0)troopCounts.catapults=number(source.catapults,0);
      selectedTargets.forEach((target,targetIndex)=>{
        const schedule=window.PWPMovement.schedule({
          source:{x:source.x,y:source.y},target:{x:target.x,y:target.y},
          mapSize:currentOperation.operation.map_size||401,
          worldSpeed:currentOperation.operation.world_speed,tribe:source.tribe,
          troopCounts,arenaLevel:source.arenaLevel,
          artifactBoots:source.artifactBoots,arrivalAt:arrivalIso,timezone
        });
        tasks.push({
          task_order:tasks.length,target_id:target.id,
          wave_type:target.is_true===false?'fake':'real',
          source_village_name:'Source Village '+(sourceIndex+1),
          source_x:source.x,source_y:source.y,arena_level:source.arenaLevel,
          artifact_boots:source.artifactBoots,troop_snapshot:source.attackTroops,
          dispatch_at:schedule.dispatchAt,arrival_at:schedule.arrivalAt,
          plan_payload:{
            slowestUnitKey:schedule.slowestUnitKey,slowestUnitLabel:schedule.slowestUnitLabel,
            travelLabel:schedule.travelLabel,travelSeconds:schedule.travelSeconds,
            distance:schedule.distance,unitSpeed:schedule.unitSpeed,
            worldMultiplier:schedule.worldMultiplier,bootsMultiplier:schedule.bootsMultiplier,
            arenaLevel:schedule.arenaLevel,sourceOrder:sourceIndex+1,targetOrder:targetIndex+1
          }
        });
      });
    });
    return {tasks,arrivalIso};
  }

  function commanderTaskCard(task,index,timezone) {
    const target=(currentOperation?.targets||[]).find(item=>String(item.id)===String(task.target_id));
    if(!target)return '';
    const cardTask={...task,participant_id:null,target:{...target},wave_type:target.is_true===false?'fake':'real'};
    return participantTaskCard(cardTask,index,timezone)
      .replace('data-participant-plan-task=','data-commander-plan-task=')
      .replace('data-send-task=','data-send-commander-task=');
  }


  function refreshCommanderTaskWaveType(targetId,isReal) {
    const tasks=window.__pwpCommanderTasks||[];
    tasks.forEach((task,index)=>{
      if(String(task.target_id)!==String(targetId))return;
      task.wave_type=isReal?'real':'fake';
      const card=$('#commanderPlanTaskList [data-commander-plan-task="'+index+'"]');
      if(!card)return;
      card.classList.toggle('is-real-wave',isReal);
      card.classList.toggle('is-fake-attack',!isReal);
      const badge=card.querySelector('.ops-plan-type-badge');
      if(badge){
        badge.classList.toggle('is-real',isReal);
        badge.classList.toggle('is-fake',!isReal);
        badge.innerHTML='<b>'+(isReal?'⚔ REAL WAVE':'⚠ FAKE ATTACK')+'</b>';
      }
    });
  }

  function updateParticipantTribeFields(select) {
    const card=select.closest('[data-participant-source-card]');
    if(!card)return;
    const oldValues={};
    card.querySelectorAll('[data-report-troop]').forEach(input=>oldValues[input.dataset.reportTroop]=number(input.value,0));
    const tribe=normalizeTribe(select.value);
    const host=card.querySelector('[data-report-attack-grid]');
    if(host)host.innerHTML=participantTroopFields(tribe,oldValues);
  }

  function participantGentleReminderCard() {
    return '<article class="announcement-card pwp-gentle-reminder" data-fixed-reminder>'+
      '<div class="announcement-topline"><span class="pill warn">PERMANENT REMINDER</span></div>'+
      '<h3>Gentle Reminder</h3>'+
      '<ul class="gentle-reminder-list">'+
        '<li>Check your Hero Boots.</li>'+
        '<li>Double-check your Tournament Square level.</li>'+
        '<li><strong>Hide Your Troops (Very Important):</strong> Send your troops away and time their return so they are back before your real attack arrives.</li>'+
        '<li><strong>Teutons:</strong> Activate your Brewery and make sure it remains active until your attack arrives.</li>'+
      '</ul>'+
      '</article>';
  }

  function participantAnnouncementCard(item) {
    const priority=item.priority||'normal';
    return '<article class="announcement-card priority-'+esc(priority)+'">'+
      '<div class="announcement-topline"><span class="pill '+(priority==='urgent'?'danger-pill':priority==='important'?'warn':'')+'">'+esc(priority.toUpperCase())+'</span>'+(item.is_pinned?'<span class="pill good">PINNED</span>':'')+'</div>'+
      '<h3>'+esc(item.title)+'</h3><p class="announcement-body">'+esc(item.body)+'</p>'+
      '<small class="item-meta">Posted '+esc(formatEnglishDateTime(item.created_at))+' · Planner</small>'+
      '</article>';
  }

  function participantTaskCard(task,index,timezone) {
    const target=task.target||{};
    const plan=task.plan_payload||{};
    const fake=task.wave_type==='fake'||target.is_true===false;
    const targetName=target.label||target.village_name||'Attack Target';
    const targetPoint=window.PWPMovement.coordinate(target.x+'|'+target.y);
    const targetCoord=targetPoint?targetPoint.x+'|'+targetPoint.y:'';
    const sourcePoint=window.PWPMovement.coordinate((task.source_x??'')+'|'+(task.source_y??''));
    const sourceCoord=sourcePoint?sourcePoint.x+'|'+sourcePoint.y:'—';
    const slowestTimeLabel=({
      club1:'CLUB TIME',axeman:'AXEMAN TIME',knight1:'TK TIME',
      swordsman:'SWORD TIME',theutates:'TT TIME',haeduan:'HAEDUAN TIME',
      imperian:'IMPERIAN TIME',imperatoris:'EI TIME',caesaris:'EC TIME',
      rams:'RAM TIME',catapults:'CATA TIME'
    })[plan.slowestUnitKey]||String(plan.slowestUnitLabel||'UNIT').toUpperCase()+' TIME';
    const sendIso=task.dispatch_at||'';
    const arrivalIso=task.arrival_at||'';
    const sendServer=sendIso?window.PWPMovement.formatServerDateTime(sendIso,timezone):'Not scheduled';
    const arrivalServer=arrivalIso?window.PWPMovement.formatServerDateTime(arrivalIso,timezone):'Not scheduled';
    const sendParts=sendServer.split(' ');
    const arrivalParts=arrivalServer.split(' ');
    const sendEpoch=sendIso?Math.floor(Date.parse(sendIso)/1000):'';
    return '<article class="ops-plan-task '+(fake?'is-fake-attack':'is-real-wave')+'" data-participant-plan-task="'+index+'">'+
      '<div class="ops-plan-card-topline">'+
        '<span class="ops-plan-type-badge '+(fake?'is-fake':'is-real')+'"><b>'+(fake?'⚠ FAKE ATTACK':'⚔ REAL WAVE')+'</b></span>'+
      '</div>'+
      '<div class="ops-plan-target-block"><small>TARGET VILLAGE</small><strong>'+esc(targetName)+'</strong><b class="ops-plan-target-coordinate">'+esc(targetCoord||'—')+'</b></div>'+
      '<div class="ops-plan-route-block">'+
        '<div class="ops-plan-source-block"><small>SOURCE VILLAGE</small><b>'+esc(sourceCoord)+'</b></div>'+
        '<div class="ops-plan-unit-block"><small class="ops-plan-unit-label">'+esc(slowestTimeLabel)+'</small><b class="ops-plan-unit-time">'+esc(plan.travelLabel||'—')+'</b></div>'+
      '</div>'+
      '<div class="ops-plan-times">'+
        '<div class="ops-plan-time-cell is-send"><small>🚀 SEND AT · SERVER TIME</small><b>'+esc(sendParts[0]||'—')+'</b><strong>'+esc(sendParts[1]||'Not scheduled')+'</strong></div>'+
        '<div class="ops-plan-time-cell is-arrival"><small>🏁 ARRIVE AT · SERVER TIME</small><b>'+esc(arrivalParts[0]||'—')+'</b><strong>'+esc(arrivalParts[1]||'Not scheduled')+'</strong></div>'+
      '</div>'+
      '<div class="ops-plan-countdown-row"><div><small>TIME UNTIL SEND</small><span>SERVER CLOCK</span></div><strong data-plan-send-countdown data-send-epoch="'+esc(sendEpoch)+'">'+(sendEpoch!==''?participantCountdownText(sendEpoch*1000):'Not scheduled')+'</strong></div>'+
      '<div class="ops-plan-send-actions"><button type="button" class="ops-plan-send-btn" data-send-task="'+index+'" '+(!targetPoint?'disabled':'')+'>🚀 OPEN TRAVIAN SEND FORM</button></div>'+
    '</article>';
  }

  function participantCountdownText(epochMs) {
    const remaining=Math.ceil((epochMs-Date.now())/1000);
    if (remaining<=0) return 'Send time reached';
    const safe=Math.max(0,remaining);
    const days=Math.floor(safe/86400),hours=Math.floor(safe%86400/3600),minutes=Math.floor(safe%3600/60),seconds=safe%60;
    const clock=[hours,minutes,seconds].map(v=>String(v).padStart(2,'0')).join(':');
    return days>0?days+'d '+clock:clock;
  }

  function updateParticipantCountdowns() {
    app.querySelectorAll('#participantPlanList, #commanderPlanTaskList').forEach(host=>{
      host.querySelectorAll('[data-plan-send-countdown]').forEach(node=>{
        const raw=node.dataset.sendEpoch;
        const epoch=Number(raw);
        if (raw===''||!Number.isFinite(epoch)) { node.textContent='Not scheduled'; return; }
        const remaining=Math.ceil(epoch-Date.now()/1000);
        node.textContent=participantCountdownText(epoch*1000);
        node.classList.toggle('is-imminent',remaining>0&&remaining<=300);
        node.classList.toggle('is-reached',remaining<=0);
      });
    });
  }

  function openTravianSendForm(targetValue) {
    const target=window.PWPMovement.coordinate(
      targetValue&&typeof targetValue==='object'
        ? String(targetValue.x)+'|'+String(targetValue.y)
        : String(targetValue||'')
    );
    if (!target) { showStatus('The target coordinates are invalid.','bad'); return; }
    let base='';
    try { base=localStorage.getItem('travianServerBase')||''; } catch {}
    if (!base) base='https://ts21.x2.asia.travian.com';
    try {
      const game=new URL(base);
      if (game.protocol!=='https:'||!(game.hostname==='travian.com'||game.hostname.endsWith('.travian.com'))) throw new Error('Invalid server URL');
      const params=new URLSearchParams({gid:'16',tt:'2',x:String(target.x),y:String(target.y),c:'3',eventType:'3'});
      const popup=window.open(game.origin+'/build.php?'+params.toString(),'_blank');
      if (!popup) showStatus('Your browser blocked the Travian send form. Allow pop-ups and try again.','bad');
    } catch {
      showStatus('Set a valid Travian server in your Toolkit settings and try again.','bad');
    }
  }

  function openParticipantSendPage(index) {
    const task=(window.__pwpParticipantTasks||[])[Number(index)];
    if (!task) { showStatus('This assignment is unavailable.','bad'); return; }
    openTravianSendForm(task.target);
  }

  function normalizeDigits(value) {
    const arabic='٠١٢٣٤٥٦٧٨٩',persian='۰۱۲۳۴۵۶۷۸۹',full='０１２３４５６７８９';
    return String(value??'')
      .normalize('NFKC')
      .replace(/[٠-٩]/g,ch=>String(arabic.indexOf(ch)))
      .replace(/[۰-۹]/g,ch=>String(persian.indexOf(ch)))
      .replace(/[０-９]/g,ch=>String(full.indexOf(ch)))
      .replace(/[\u2212\u2012\u2013\u2014]/g,'-')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g,'')
      .replace(/\u00A0/g,' ');
  }

  function normalizeTribe(value) {
    const raw=String(value||'').trim().toLowerCase();
    if (/gaul|gallic|高盧|高卢|高盧人|高卢人|gaulois|گال/.test(raw)) return 'gaul';
    if (/roman|romano|羅馬|罗马|romain|romer|روم/.test(raw)) return 'roman';
    return 'germanic';
  }

  function coordinateFrom(value) {
    if (value&&typeof value==='object'&&Number.isFinite(Number(value.x))&&Number.isFinite(Number(value.y))) return {x:Number(value.x),y:Number(value.y)};
    return coordinateListFrom(value)[0]||null;
  }

  function coordinateListFrom(value) {
    const raw=normalizeDigits(value);
    const pattern=/\(?\s*(-?\d{1,4})\s*[|｜/／]\s*(-?\d{1,4})\s*\)?/g;
    const unique=new Map();
    let match;
    while((match=pattern.exec(raw))!==null){
      const x=Number(match[1]),y=Number(match[2]);
      if(!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(x)>400||Math.abs(y)>400) continue;
      const coord=x+'|'+y;
      if(!unique.has(coord)) unique.set(coord,{x,y,coord});
    }
    return [...unique.values()];
  }

  function parseVillageTargets(raw) {
    const normalized=normalizeDigits(raw);
    const lines=normalized.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
    const coordinatePattern=/\(?\s*(-?\d{1,4})\s*[|｜/／]\s*(-?\d{1,4})\s*\)?/;
    let selected=null;
    let selectedIndex=-1;
    for (let i=0;i<Math.min(lines.length,40);i++) {
      const match=coordinatePattern.exec(lines[i]);
      if (!match) continue;
      const x=Number(match[1]),y=Number(match[2]);
      if (Math.abs(x)>400||Math.abs(y)>400) continue;
      selected={x,y,line:lines[i],match};
      selectedIndex=i;
      break;
    }
    if (!selected) return null;

    let before=selected.line.slice(0,selected.match.index).trim();
    if (!before&&selectedIndex>0) before=lines[selectedIndex-1];
    before=before.replace(/^\s*#?\d+\s*[.)、-]?\s*/,'')
      .replace(/\((?:main village|capital|chief village|主村|首都|hauptdorf|capitale|العاصمة)[^)]*\)/ig,'')
      .replace(/\((?:主村|主村莊|主村庄)[^)]*\)/g,'')
      .replace(/[|:：,，\-–—]+$/,'').trim();
    const label=before||'Target ('+selected.x+'|'+selected.y+')';

    function labelledValue(pattern) {
      for (let i=0;i<lines.length;i++) {
        const match=lines[i].match(pattern);
        if (!match) continue;
        const inline=String(match[1]||'').replace(/^[\s:：|\-–]+/,'').trim();
        if (inline) return inline.replace(/[\u200B-\u200F\u202A-\u202E]/g,'').trim();
        if (lines[i+1]&&!/^-?\d{1,4}\s*[|｜/／]\s*-?\d{1,4}$/.test(lines[i+1])) return lines[i+1].trim();
      }
      return '';
    }

    const player=labelledValue(/(?:持有人|持有者|玩家|owner|player|inhaber|besitzer|propri[eé]taire|proprietario|propriet[aà]rio|propietari[oa]|dono|właściciel|владелец|власник|مالك|المالك|صاحب\s*القرية|pemilik|sahibi|เจ้าของ|ผู้ครอบครอง|chủ\s*sở\s*hữu)\s*[:：]?\s*(.*)$/iu);
    const alliance=labelledValue(/(?:公會|公会|聯盟|联盟|alliance|guild|allianz|alianza|alian[cç]a|альянс|союз|التحالف|klan|birlik|ittifak|aliansi|persekutuan|พันธมิตร|กิลด์|sojusz|szövetség)\s*[:：]?\s*(.*)$/iu);
    const populationRaw=labelledValue(/(?:人口|population|einwohner|habitants|abitanti|poblaci[oó]n|habitantes|popula[cç][aã]o|nüfus|население|населення|ludno[sś][cć]|السكان|عدد\s*السكان|populasi|penduduk|ประชากร|จำนวน\s*ประชากร|dân\s*số)\s*[:：]?\s*(.*)$/iu);
    const tribe=labelledValue(/(?:種族|种族|tribe|race|volk|peuple|tribu|tribo|fazione|племя|плем'я|القبيلة|العرق|suku|bangsa|puak|ชนเผ่า|เผ่า|tộc)\s*[:：]?\s*(.*)$/iu);
    const populationDigits=normalizeDigits(populationRaw).replace(/[^0-9]/g,'');
    const population=populationDigits?Number(populationDigits):null;

    return {
      label:label,
      village_name:label,
      player_name:player,
      alliance_name:alliance,
      tribe:tribe,
      x:selected.x,
      y:selected.y,
      population:Number.isFinite(population)?population:null,
      source_type:'travian_paste',
      source_payload:{parser_version:'pwp-multilingual-v1',header_line:selected.line}
    };
  }

  function getParticipantSources(participant) {
    const profile=participant.profile_payload||{};
    const army=participant.army_payload||{};
    const profileRows=Array.isArray(profile.villages)?profile.villages:[];
    const armyRows=Array.isArray(army.villages)?army.villages:[];
    const knownUnits=window.PWPMovement?.UNIT_SPEEDS||{};
    const rows=profileRows.length?profileRows:(armyRows.length?armyRows:[profile]);
    const sources=[];

    rows.forEach((row,index)=>{
      const coord=coordinateFrom(row.coord||row.coordinates||row);
      if (!coord) return;
      const armyRow=armyRows.find(v=>{
        const c=coordinateFrom(v.coord||v.coordinates||v);
        return c&&c.x===coord.x&&c.y===coord.y;
      })||armyRows[index]||{};
      const troopSource=armyRow.attackTroops||armyRow.troops||armyRow.units||armyRow.army||(
        armyRows.length===0&&(profileRows.length===0||profileRows.length===1)?army.attackTroops||army.troops||army.units||army:{});
      const troops={};
      Object.keys(knownUnits).forEach(key=>{
        const count=Number(troopSource?.[key]??armyRow[key]??(armyRows.length===0?army[key]:0)??0);
        if (Number.isFinite(count)&&count>0) troops[key]=Math.floor(count);
      });
      const rams=Number(armyRow.rams??troopSource?.rams??(armyRows.length===0?army.rams:0)??0);
      const catapults=Number(armyRow.catapults??troopSource?.catapults??(armyRows.length===0?army.catapults:0)??0);
      if(rams>0)troops.rams=Math.floor(rams);
      if(catapults>0)troops.catapults=Math.floor(catapults);
      if (!Object.keys(troops).length) return;
      const tribe=normalizeTribe(row.tribe||profile.tribe||armyRow.tribe||'germanic');
      const bootsRaw=String(row.artifact_boots||row.artifactBoots||armyRow.artifact_boots||'none').toLowerCase();
      const boots=/large|大/.test(bootsRaw)?'large':/small|unique|小|唯一/.test(bootsRaw)?'small_unique':'none';
      const arena=Math.max(0,Math.min(20,number(row.arena_level??row.arenaLevel??armyRow.arena_level,0)));
      sources.push({
        name:String(row.name||row.village_name||row.label||profile.home_village||profile.village_name||'Source Village'),
        x:coord.x,y:coord.y,coord:coord.x+'|'+coord.y,
        tribe,artifact_boots:boots,arena_level:arena,troops:troops
      });
    });

    const unique=new Map();
    sources.forEach(source=>unique.set(source.coord,source));
    return [...unique.values()];
  }

  function generateParticipantTasks() {
    if (!window.PWPMovement) throw new Error('The movement calculator is unavailable. Refresh this page and try again.');
    const targets=currentOperation.targets||[];
    const participants=(currentOperation.participants||[]).filter(p=>!p.revoked_at);
    if (!targets.length) throw new Error('Add at least one shared target first.');
    const arrivalInput=readArrivalDateTime($('#planArrivalForm'));
    const timezone=currentOperation.operation.server_timezone||'UTC';
    const arrivalIso=window.PWPMovement.serverLocalDateTimeToIso(arrivalInput,timezone);
    if (!arrivalIso) throw new Error('Set a valid shared arrival time in '+timezone+'.');

    const existing=currentOperation.tasks||[];
    const existingByKey=new Map();
    existing.forEach(task=>{
      const key=[task.participant_id,task.operation_target_id,task.source_x,task.source_y].join('|');
      existingByKey.set(key,task);
    });
    const generated=[];
    const warnings=[];
    participants.forEach(participant=>{
      const sources=getParticipantSources(participant);
      if (!sources.length) {
        warnings.push(participant.display_name+': no valid source village coordinates and troop data were found in the submitted report.');
        return;
      }
      sources.forEach(source=>{
        targets.forEach((target,targetIndex)=>{
          const schedule=window.PWPMovement.schedule({
            source:{x:source.x,y:source.y},
            target:{x:target.x,y:target.y},
            mapSize:currentOperation.operation.map_size||401,
            worldSpeed:currentOperation.operation.world_speed,
            tribe:source.tribe,
            troopCounts:source.troops,
            arenaLevel:source.arena_level,
            artifactBoots:source.artifact_boots,
            arrivalAt:arrivalIso,
            timezone:timezone
          });
          const key=[participant.id,target.id,source.x,source.y].join('|');
          const previous=existingByKey.get(key);
          generated.push({
            ...(previous?{id:previous.id}:{}),
            operation_target_id:target.id,
            participant_id:participant.id,
            task_order:generated.length,
            wave_type:target.is_true===false?'fake':'real',
            source_village_name:source.name,
            source_x:source.x,
            source_y:source.y,
            arena_level:source.arena_level,
            artifact_boots:source.artifact_boots,
            troop_snapshot:source.troops,
            dispatch_at:schedule.dispatchAt,
            arrival_at:schedule.arrivalAt,
            plan_payload:{
              slowestUnitKey:schedule.slowestUnitKey,
              slowestUnitLabel:schedule.slowestUnitLabel,
              travelLabel:schedule.travelLabel,
              travelSeconds:schedule.travelSeconds,
              distance:schedule.distance,
              unitSpeed:schedule.unitSpeed,
              worldMultiplier:schedule.worldMultiplier,
              bootsMultiplier:schedule.bootsMultiplier,
              arenaLevel:schedule.arenaLevel,
              targetOrder:targetIndex+1
            }
          });
        });
      });
    });
    if (!generated.length) throw new Error('No schedules could be generated. Ask participants to submit valid source village coordinates and troop counts first.');
    return {tasks:generated,warnings:warnings,arrivalIso:arrivalIso};
  }

  window.PWPParser = Object.freeze({parseVillageTargets, normalizeDigits, coordinateFrom, coordinateListFrom, normalizeTribe});

  app.addEventListener('submit', async event => {
    event.preventDefault();
    const form=event.target;
    const fd=new FormData(form);
    try {
      if (form.id==='ownerLoginForm') {
        const {error}=await client.auth.signInWithPassword({
          email:String(fd.get('email')||'').trim(),
          password:String(fd.get('password')||'')
        });
        if (error) throw error;
        await loadOwner();
      } else if (form.id==='createPlannerForm') {
        await rpc('pwp_owner_create_planner',{p_display_name:String(fd.get('display_name')||'').trim()});
        const planners=await rpc('pwp_owner_list_planners');
        renderOwnerDashboard(planners||[]);
        showStatus('Planner workspace created. Its private URL is encrypted in the cloud.','good');
      } else if (form.id==='createOperationForm') {
        await rpc('pwp_planner_create_operation',{
          p_token:currentPlannerToken,
          p_operation_name:String(fd.get('operation_name')||'').trim(),
          p_server_label:'',
          p_world_speed:number(fd.get('world_speed'),1),
          p_map_size:401,
          p_server_timezone:'UTC',
          p_target_arrival_at:null
        });
        await loadPlanner();
        showStatus('Operation created. Add the shared target list and invite participants.','good');
      } else if (form.id==='addTargetForm') {
        const villageName=String(fd.get('village_name')||'').trim();
        const pastedCoordinates=coordinateFrom(fd.get('coordinates'));
        const rawX=String(fd.get('x')??'').trim(),rawY=String(fd.get('y')??'').trim();
        if(!pastedCoordinates&&(!rawX||!rawY)) throw new Error('Paste Travian coordinates such as (-35|-4), or enter both X and Y.');
        const x=pastedCoordinates?pastedCoordinates.x:number(rawX),y=pastedCoordinates?pastedCoordinates.y:number(rawY);
        if(!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(x)>400||Math.abs(y)>400) throw new Error('Coordinates must be whole numbers between -400 and 400.');
        const target={label:villageName,village_name:villageName,player_name:'',alliance_name:'',tribe:'',population:null,x,y,source_type:'manual'};
        await rpc('pwp_planner_add_operation_target',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,
          p_target:{...target,source_type:'manual'}
        });
        await openOperation(currentOperationId);
        showStatus('Shared target added. Set its attack type in the Target List.','good');
      } else if (form.id==='addParticipantForm') {
        await rpc('pwp_planner_create_participant',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,
          p_display_name:String(fd.get('display_name')||'').trim()
        });
        await openOperation(currentOperationId);
        showStatus('Participant private URL created and encrypted.','good');
      } else if (form.id==='participantReportForm') {
        const reportSubmitted=!!currentParticipantReport?.army_updated_at;
        const editState=String(currentParticipantReport?.report_edit_status||'none');
        if(reportSubmitted&&editState!=='approved')throw new Error('Your report is locked. Request your Planner’s approval before changing it.');
        const villages=readParticipantReport();
        const profile={villages:villages.map(v=>({
          coord:v.coord,x:v.x,y:v.y,tribe:v.tribe,
          arenaLevel:v.arenaLevel,artifactBoots:v.artifactBoots,
          hasArtifactBoots:v.hasArtifactBoots
        }))};
        const army={villages:villages.map(v=>({
          coord:v.coord,tribe:v.tribe,attackTroops:v.attackTroops,
          rams:v.rams,catapults:v.catapults
        })),submittedAt:new Date().toISOString()};
        await rpc('pwp_participant_submit_report',{
          p_token:participantToken,p_profile:profile,p_army:army
        });
        await loadParticipant();
        showStatus(reportSubmitted?'Your approved changes have been saved. Your report is locked again.':'Your player and army data has been saved and is now locked.','good');
      } else if (form.id==='announcementForm') {
        const announcementId=String(fd.get('announcement_id')||'').trim()||null;
        await rpc('pwp_planner_upsert_announcement',{
          p_token:currentPlannerToken,
          p_operation_id:currentOperationId,
          p_announcement_id:announcementId,
          p_title:String(fd.get('title')||'').trim(),
          p_body:String(fd.get('body')||'').trim(),
          p_priority:String(fd.get('priority')||'normal'),
          p_is_pinned:fd.get('is_pinned')==='on'
        });
        await openOperation(currentOperationId);
        showStatus(announcementId?'Announcement updated.':'Announcement published to all active participants.','good');
      }
    } catch(error) {
      showStatus(error.message||'The operation could not be completed.','bad');
    }
  });

  app.addEventListener('click', async event => {
    const copyButton=event.target.closest('[data-copy]');
    if (copyButton) { await copy(copyButton.getAttribute('data-copy')); return; }

    const deletePlanner=event.target.closest('[data-delete-planner]');
    if (deletePlanner) {
      if (!confirm('Permanently delete this Planner and ALL of its operations, targets, Participant reports, assignments, announcements, Commander data, and private URLs? This cannot be undone.')) return;
      try {
        await rpc('pwp_owner_delete_planner',{p_planner_id:deletePlanner.getAttribute('data-delete-planner')});
        await loadOwner();
      } catch(error) { showStatus(error.message,'bad'); }
      return;
    }

    const viewPlannerPlans=event.target.closest('[data-owner-view-plans]');
    if(viewPlannerPlans){await loadOwnerPlannerOperations(viewPlannerPlans.getAttribute('data-owner-view-plans'));return;}

    const ownerOpenOperation=event.target.closest('[data-owner-open-operation]');
    if(ownerOpenOperation){await loadOwnerOperation(ownerOpenOperation.getAttribute('data-owner-open-operation'));return;}

    const ownerBackOperations=event.target.closest('[data-owner-back-operations]');
    if(ownerBackOperations){await loadOwnerPlannerOperations(ownerSelectedPlannerId);return;}

    const ownerBackDashboard=event.target.closest('[data-owner-back-dashboard]');
    if(ownerBackDashboard){await loadOwner();return;}

    const revokeParticipant=event.target.closest('[data-revoke-participant]');
    if (revokeParticipant) {
      if (!confirm('Revoke this Participant private URL?')) return;
      try { await rpc('pwp_planner_revoke_participant',{p_token:currentPlannerToken,p_participant_id:revokeParticipant.getAttribute('data-revoke-participant')}); await openOperation(currentOperationId); }
      catch(error) { showStatus(error.message,'bad'); }
      return;
    }

    const reviewReportEdit=event.target.closest('[data-review-report-edit]');
    if(reviewReportEdit){
      await reviewParticipantReportEdit(
        reviewReportEdit.getAttribute('data-participant-id'),
        reviewReportEdit.getAttribute('data-review-report-edit')==='approve',
        reviewReportEdit
      );
      return;
    }

    const requestReportEdit=event.target.closest('[data-request-report-edit]');
    if(requestReportEdit){await requestParticipantReportEdit(requestReportEdit);return;}

    const open=event.target.closest('[data-open-operation]');
    if (open) { await openOperation(open.getAttribute('data-open-operation')); return; }

    const deleteOperation=event.target.closest('[data-delete-operation]');
    if (deleteOperation) {
      if (!confirm('Delete this operation permanently? Its targets, participants, announcements, assignments, and private URLs will also be deleted.')) return;
      try { await rpc('pwp_planner_delete_operation',{p_token:currentPlannerToken,p_operation_id:deleteOperation.getAttribute('data-delete-operation')}); await loadPlanner(); }
      catch(error) { showStatus(error.message,'bad'); }
      return;
    }

    const deleteTarget=event.target.closest('[data-delete-target]');
    if (deleteTarget) {
      const id=deleteTarget.getAttribute('data-delete-target');
      if (!confirm('Delete this shared target? All generated assignments for this target will also be removed.')) return;
      try {
        await rpc('pwp_planner_delete_operation_target',{p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target_id:id});
        await openOperation(currentOperationId);
        showStatus('Target and its generated assignments deleted.','good');
      } catch(error) { showStatus(error.message,'bad'); }
      return;
    }

    const targetType=event.target.closest('[data-target-type]');
    if (targetType) {
      const id=targetType.getAttribute('data-target-type');
      const isTrue=targetType.getAttribute('data-is-true')!=='false';
      const nextIsTrue=!isTrue;
      targetType.disabled=true;
      try {
        await rpc('pwp_planner_set_target_attack_type',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target_id:id,p_is_true:nextIsTrue
        });
        const target=(currentOperation.targets||[]).find(item=>item.id===id);
        if(target)target.is_true=nextIsTrue;
        (currentOperation.tasks||[]).forEach(task=>{if(task.operation_target_id===id)task.wave_type=nextIsTrue?'real':'fake';});
        targetType.dataset.isTrue=String(nextIsTrue);
        targetType.innerHTML='<b>'+(nextIsTrue?'⚔ REAL WAVE':'⚠ FAKE ATTACK')+'</b>';
        targetType.setAttribute('aria-pressed',String(nextIsTrue));
        targetType.classList.toggle('is-real',nextIsTrue);
        targetType.classList.toggle('is-fake',!nextIsTrue);
        targetType.disabled=false;
        refreshCommanderTaskWaveType(id,nextIsTrue);
        showStatus('Target marked as '+(nextIsTrue?'REAL WAVE':'FAKE ATTACK')+'. The setting applies to all participants and your Commander plan.','good');
      } catch(error) {
        targetType.disabled=false;
        showStatus(error.message,'bad');
      }
      return;
    }

    const editAnnouncement=event.target.closest('[data-edit-announcement]');
    if (editAnnouncement) {
      const item=(currentOperation.announcements||[]).find(row=>row.id===editAnnouncement.getAttribute('data-edit-announcement'));
      if (!item) return;
      const form=$('#announcementForm');
      form.elements.announcement_id.value=item.id;
      form.elements.title.value=item.title;
      form.elements.body.value=item.body;
      form.elements.priority.value=item.priority||'normal';
      form.elements.is_pinned.checked=!!item.is_pinned;
      $('#announcementSubmit').textContent='Save Announcement';
      form.scrollIntoView({behavior:'smooth',block:'center'});
      return;
    }

    const deleteAnnouncement=event.target.closest('[data-delete-announcement]');
    if (deleteAnnouncement) {
      if (!confirm('Delete this announcement? It will disappear from all active participant pages.')) return;
      try {
        await rpc('pwp_planner_delete_announcement',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,
          p_announcement_id:deleteAnnouncement.getAttribute('data-delete-announcement')
        });
        await openOperation(currentOperationId);
        showStatus('Announcement deleted.','good');
      } catch(error) { showStatus(error.message,'bad'); }
      return;
    }

    const removeSource=event.target.closest('[data-remove-source-village]');
    if(removeSource){
      const host=removeSource.closest('.participant-source-list');
      const cards=[...(host?.querySelectorAll('[data-participant-source-card]')||[])];
      if(cards.length<=1){showStatus('At least one source village is required.','bad');return;}
      removeSource.closest('[data-participant-source-card]')?.remove();
      host?.querySelectorAll('[data-participant-source-card]').forEach((card,index)=>{
        const heading=card.querySelector('.participant-source-head b');
        if(heading)heading.textContent='Source Village '+(index+1);
        const button=card.querySelector('[data-remove-source-village]');
        if(button)button.hidden=index===0;
      });
      return;
    }

    const sendCommanderTask=event.target.closest('[data-send-commander-task]');
    if(sendCommanderTask){
      const task=(window.__pwpCommanderTasks||[])[number(sendCommanderTask.getAttribute('data-send-commander-task'))];
      if(!task?.target){showStatus('This Commander assignment is unavailable.','bad');return;}
      openTravianSendForm(task.target);
      return;
    }

    const sendTask=event.target.closest('[data-send-task]');
    if(sendTask){
      const data=window.__pwpParticipantTasks||[];
      const task=data[number(sendTask.getAttribute('data-send-task'))];
      if(!task){showStatus('This assignment is unavailable.','bad');return;}
      openTravianSendForm(task.target);
      return;
    }

    const action=event.target.closest('[data-action]')?.getAttribute('data-action');
    if (!action) return;
    try {
      if (action==='owner-refresh'||action==='owner-dashboard') await loadOwner();
      if (action==='planner-refresh') await loadPlanner();
      if (action==='sign-out') { await client.auth.signOut(); renderOwnerLogin('You have been signed out.'); }
      if (action==='planner-dashboard') await loadPlanner();

      if (action==='add-source-village') {
        const host=$('#participantSourceVillages');
        const count=host?.querySelectorAll('[data-participant-source-card]').length||0;
        host?.insertAdjacentHTML('beforeend',participantSourceVillageCard(count,{}));
      }

      if (action==='add-commander-source-village') {
        const host=$('#commanderSourceVillages');
        const count=host?.querySelectorAll('[data-participant-source-card]').length||0;
        host?.insertAdjacentHTML('beforeend',participantSourceVillageCard(count,{}));
      }

      if (action==='confirm-commander-targets') {
        const selectedTargets=[...(currentOperation.targets||[])];
        const selectedIds=selectedTargets.map(target=>String(target.id));
        if(!selectedIds.length)throw new Error('Add at least one target to the Target List before building your personal plan.');
        const sources=readParticipantReport('#commanderSourceVillages');
        const generated=buildCommanderTasks(selectedTargets,sources);
        const commanderPlan={
          sources:sources,
          selected_target_ids:selectedIds,
          tasks:generated.tasks
        };
        const result=await rpc('pwp_planner_save_commander_plan',{
          p_token:currentPlannerToken,
          p_operation_id:currentOperationId,
          p_target_arrival_at:generated.arrivalIso,
          p_commander_plan:commanderPlan
        });
        await openOperation(currentOperationId);
        showStatus('Your private plan is ready: '+(result?.assignment_count??generated.tasks.length)+' Commander assignments across '+selectedTargets.length+' selected targets. Nothing was published to participants.','good');
      }

      if (action==='parse-source-coordinates') {
        const paste=$('#sourceVillageCoordinatePaste');
        const parsed=coordinateListFrom(paste?.value||'');
        if(!parsed.length) throw new Error('No Travian coordinates found. Paste village rows such as SFS (-35|-4).');
        const host=$('#participantSourceVillages');
        if(!host) throw new Error('The source-village list is unavailable. Refresh this page and try again.');
        const cards=[...host.querySelectorAll('[data-participant-source-card]')];
        const existing=new Set();
        let emptyCard=cards.find(card=>!(card.querySelector('[data-report-coord]')?.value||'').trim())||null;
        cards.forEach(card=>{
          const coord=coordinateFrom(card.querySelector('[data-report-coord]')?.value||'');
          if(coord) existing.add(coord.x+'|'+coord.y);
        });
        let added=0,duplicates=0;
        parsed.forEach(coord=>{
          if(existing.has(coord.coord)){duplicates++;return;}
          if(emptyCard){
            emptyCard.querySelector('[data-report-coord]').value=coord.coord;
            emptyCard=null;
          } else {
            const count=host.querySelectorAll('[data-participant-source-card]').length;
            host.insertAdjacentHTML('beforeend',participantSourceVillageCard(count,{coord:coord.coord}));
          }
          existing.add(coord.coord);
          added++;
        });
        [...host.querySelectorAll('[data-participant-source-card]')].forEach((card,index)=>{
          const heading=card.querySelector('.participant-source-head b');
          if(heading) heading.textContent='Source Village '+(index+1);
          const remove=card.querySelector('[data-remove-source-village]');
          if(remove) remove.hidden=index===0;
        });
        if(paste) paste.value='';
        showStatus(added
          ? 'Read '+added+' source-village coordinate'+(added===1?'':'s')+'. Add Tournament Square, boots, tribe and troop counts for each village.'+(duplicates?' Skipped '+duplicates+' duplicate'+(duplicates===1?'':'s')+'.':'')
          : 'All detected coordinates are already in your source-village list.','good');
      }

      if (action==='parse-target-paste') {
        const parsed=parseVillageTargets($('#targetPaste')?.value||'');
        if (!parsed) throw new Error('No primary village could be detected. Paste the full Travian village information page.');
        pendingParsedTarget=parsed;
        $('#parsedTargetPreview').innerHTML=
          '<article class="planner-card parsed-target-preview"><div class="item-head"><div><div class="item-title">Parsed Target Preview</div><div class="item-meta">Primary village detected · '+esc(parsed.source_payload.parser_version)+'</div></div><span class="pill good">READY</span></div>'+
          '<h3>'+esc(parsed.label)+'</h3><p class="mono">('+parsed.x+'|'+parsed.y+')</p>'+
          '<div class="grid"><div><small>Player</small><p>'+esc(parsed.player_name||'—')+'</p></div><div><small>Alliance</small><p>'+esc(parsed.alliance_name||'—')+'</p></div><div><small>Population</small><p>'+(parsed.population??'—')+'</p></div><div><small>Tribe</small><p>'+esc(parsed.tribe||'—')+'</p></div></div>'+
          '<div class="form-actions"><button type="button" data-action="confirm-parsed-target">Confirm and Add Target</button><button class="secondary" type="button" data-action="cancel-parsed-target">Cancel</button></div></article>';
        showStatus('Primary village detected. Review the extracted information before adding it.','good');
      }

      if (action==='confirm-parsed-target') {
        if (!pendingParsedTarget) throw new Error('There is no parsed target to add.');
        await rpc('pwp_planner_add_operation_target',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target:pendingParsedTarget
        });
        pendingParsedTarget=null;
        await openOperation(currentOperationId);
        showStatus('Parsed target added to the shared target list.','good');
      }

      if (action==='cancel-parsed-target') {
        pendingParsedTarget=null;
        $('#parsedTargetPreview').innerHTML='';
      }

      if (action==='add-saved-target') {
        const id=$('#savedTargetSelect')?.value;
        const saved=(currentOperation.saved_targets||[]).find(item=>item.id===id);
        if (!saved) throw new Error('Select a Saved Target first.');
        await rpc('pwp_planner_add_operation_target',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,
          p_target:{
            saved_target_id:saved.id,label:saved.label,player_name:saved.player_name,
            village_name:saved.village_name,alliance_name:saved.alliance_name||'',tribe:saved.tribe||'',x:saved.x,y:saved.y,
            population:saved.population,source_type:'saved_target'
          }
        });
        await openOperation(currentOperationId);
        showStatus('Saved Target added to the shared target list.','good');
      }

      if (action==='save-target') {
        const form=$('#addTargetForm');
        if (!form.reportValidity()) return;
        const fd=new FormData(form);
        const villageName=String(fd.get('village_name')||'').trim();
        const pastedCoordinates=coordinateFrom(fd.get('coordinates'));
        const rawX=String(fd.get('x')??'').trim(),rawY=String(fd.get('y')??'').trim();
        if(!pastedCoordinates&&(!rawX||!rawY)) throw new Error('Paste Travian coordinates such as 53/5, or enter both X and Y.');
        const x=pastedCoordinates?pastedCoordinates.x:number(rawX),y=pastedCoordinates?pastedCoordinates.y:number(rawY);
        if(!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(x)>400||Math.abs(y)>400) throw new Error('Coordinates must be whole numbers between -400 and 400.');
        const target={label:villageName,village_name:villageName,player_name:'',alliance_name:'',tribe:'',population:null,x,y,source_type:'manual'};
        const saved=await rpc('pwp_planner_create_saved_target',{p_token:currentPlannerToken,p_target:target});
        target.saved_target_id=saved.id; target.source_type='saved_target';
        await rpc('pwp_planner_add_operation_target',{p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target:target});
        await openOperation(currentOperationId);
        showStatus('Target added to this operation and saved to your Planner workspace.','good');
      }

      if (action==='calculate-publish-plans') {
        if (isPublishingPlans) return;
        const publishButton=event.target.closest('[data-action="calculate-publish-plans"]');
        const originalButtonText=publishButton?.textContent||'Calculate & Publish Plans for All Participants';
        const previousArrival=currentOperation.operation.target_arrival_at||null;
        let arrivalWasSaved=false;
        let tasksWerePublished=false;
        isPublishingPlans=true;
        if(publishButton){publishButton.disabled=true;publishButton.textContent='Calculating & Publishing…';}
        try {
          const result=generateParticipantTasks();
          await rpc('pwp_planner_set_operation_arrival',{
            p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target_arrival_at:result.arrivalIso
          });
          arrivalWasSaved=true;
          const saved=await rpc('pwp_planner_replace_tasks',{
            p_token:currentPlannerToken,p_operation_id:currentOperationId,
            p_tasks:result.tasks.map((task,index)=>({...task,task_order:index}))
          });
          tasksWerePublished=true;
          currentOperation.operation.target_arrival_at=result.arrivalIso;
          let refreshWarning='';
          try {
            currentOperation=await rpc('pwp_planner_get_operation',{
              p_token:currentPlannerToken,p_operation_id:currentOperationId
            });
          } catch {
            currentOperation.tasks=result.tasks;
            refreshWarning=' Refresh the Planner page to reload the saved task rows.';
          }
          isPublishingPlans=false;
          renderOperation();
          const skipped=result.warnings.length?' Participants skipped: '+result.warnings.join(' · '):' All active participants had eligible source data.';
          showStatus('Calculated and published '+(saved?.count??result.tasks.length)+' assignments across '+(currentOperation.targets||[]).length+' shared targets.'+skipped+refreshWarning,'good');
        } catch(error) {
          if(arrivalWasSaved&&!tasksWerePublished){
            try{
              await rpc('pwp_planner_set_operation_arrival',{
                p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target_arrival_at:previousArrival
              });
            }catch{
              error.message=(error.message||'Publishing failed.')+' The previous shared arrival time could not be restored.';
            }
          }
          throw error;
        } finally {
          isPublishingPlans=false;
          if(publishButton?.isConnected){publishButton.disabled=false;publishButton.textContent=originalButtonText;}
        }
      }

      if (action==='reset-announcement') {
        const form=$('#announcementForm');
        form.reset();
        form.elements.announcement_id.value='';
        $('#announcementSubmit').textContent='Publish Announcement';
      }
    } catch(error) {
      showStatus(error.message||'The requested action failed.','bad');
    }
  });

  app.addEventListener('input',event=>{
    if(event.target.matches('#planArrivalForm [name="arrival_date"]'))updateArrivalSelectionPreview();
  });

  app.addEventListener('change',event=>{
    const tribeSelect=event.target.closest('[data-report-tribe]');
    if(tribeSelect)updateParticipantTribeFields(tribeSelect);
    if(event.target.closest('#planArrivalForm'))updateArrivalSelectionPreview();
  });

  client?.auth?.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && !location.hash) renderOwnerLogin('Your Owner session has ended.');
  });

  init().catch(error => {
    shell('SYSTEM ERROR','Unable to Load Travian Operations Planner','Refresh the page and try again.',`<section class="panel"><div class="empty">${esc(error.message)}</div></section>`);
  });
})();