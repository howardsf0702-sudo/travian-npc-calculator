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
  let draftTasks = [];
  let participantToken = '';
  let pendingParsedTarget = null;
  let countdownInterval = null;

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
  const normalizeDateTimeInput = value => {
    const raw = String(value || '').trim();
    const match = raw.match(/^(\\d{4}-\\d{2}-\\d{2})[ T](\\d{2}:\\d{2})(?::\\d{2})?$/);
    return match ? match[1] + 'T' + match[2] : '';
  };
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
      shell('SYSTEM','Unable to Load Personal War Planner','The Supabase client could not be loaded.','<section class="panel">Check your connection and refresh the page.</section>');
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
    const active = planners.filter(item => !item.revoked_at);
    shell('SYSTEM OWNER','Planner Dashboard','Create independent Planner workspaces. Each Planner receives a private URL and isolated operation data.', `
      <section class="stats">
        <div class="stat-card"><span>Total Planners</span><b>${planners.length}</b></div>
        <div class="stat-card"><span>Active</span><b>${active.length}</b></div>
        <div class="stat-card"><span>Revoked</span><b>${planners.length-active.length}</b></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Create Planner</h2><p class="panel-sub">The original private URL can only be retrieved by the Owner and is never exposed to other Planners.</p></div></div>
        <form id="createPlannerForm" class="row">
          <input class="grow" name="display_name" maxlength="80" placeholder="Planner name, e.g. NT Planner" required>
          <button type="submit">＋ Create Workspace</button>
        </form>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Planner Workspaces</h2><p class="panel-sub">Revoking a Planner URL immediately blocks access without affecting other Planners.</p></div><button class="secondary" data-action="owner-refresh">Refresh</button></div>
        <div class="stack">
          ${planners.length ? planners.map(plannerCard).join('') : '<div class="empty">No Planner workspaces have been created yet.</div>'}
        </div>
      </section>
      <div class="form-actions"><button class="secondary" data-action="sign-out">Sign Out Owner</button></div>`);
  }

  function plannerCard(item) {
    const url = item.token && !item.revoked_at ? makePlannerUrl(item.token) : '';
    return `
      <article class="planner-card">
        <div class="item-head">
          <div><div class="item-title">${esc(item.display_name)}</div><div class="item-meta">Created ${esc(formatEnglishDateTime(item.created_at))} · ${number(item.operation_count)} operations</div></div>
          <span class="pill ${item.revoked_at ? 'warn' : 'good'}">${item.revoked_at ? 'Revoked' : 'Active'}</span>
        </div>
        ${url ? `<div class="link-box"><code>${esc(url)}</code><button class="secondary" data-copy="${esc(url)}">Copy Private URL</button></div>` : ''}
        ${!item.revoked_at ? `<div class="form-actions"><button class="danger" data-revoke-planner="${esc(item.id)}">Revoke Planner URL</button></div>` : ''}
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
        '<div class="panel-head"><div><h2>Create Operation</h2><p class="panel-sub">Set the world speed, server time zone, and shared arrival time. Targets and participants can be added next.</p></div></div>'+
        '<form id="createOperationForm" class="stack">'+
          '<div class="grid">'+
            '<div class="field"><label>Operation Name</label><input name="operation_name" maxlength="100" required placeholder="e.g. Northern Border Operation"></div>'+
            '<div class="field"><label>World Speed</label><input name="world_speed" type="number" min="0.1" max="100" step="0.1" value="3" required></div>'+
            '<div class="field"><label>Server Time Zone</label><input name="server_timezone" value="UTC" required placeholder="UTC"></div>'+
            '<div class="field"><label>Target Arrival Time (optional · server time zone)</label><input class="datetime-text-input" name="target_arrival_at" type="text" inputmode="text" autocomplete="off" spellcheck="false" placeholder="YYYY-MM-DD HH:MM" pattern="[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}"></div>'+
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
      draftTasks = (currentOperation.tasks || []).map(task => ({...task}));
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
    const tasks = draftTasks.length ? draftTasks : (currentOperation.tasks || []);
    const defaultArrival = window.PWPMovement?.isoToServerDateTime(op.target_arrival_at,op.server_timezone||'UTC') || '';
    const targetRows = targets.length ? targets.map(t=>
      '<tr>'+
        '<td><b>'+esc(t.label||t.village_name||'Target')+'</b><small>'+esc(t.player_name||'')+'</small></td>'+
        '<td class="mono">('+t.x+'|'+t.y+')</td>'+
        '<td>'+esc(t.player_name||'—')+(t.alliance_name?'<small>Alliance: '+esc(t.alliance_name)+'</small>':'')+'</td>'+
        '<td>'+(t.tribe?esc(t.tribe):'—')+'</td>'+
        '<td>'+(t.population??'—')+'</td>'+
        '<td><button type="button" class="secondary target-type-button '+(t.is_true===false?'is-fake':'is-real')+'" data-target-type="'+esc(t.id)+'" data-is-true="'+(t.is_true===false?'false':'true')+'">'+(t.is_true===false?'FAKE ATTACK':'REAL WAVE')+'</button></td>'+
        '<td><button type="button" class="danger" data-delete-target="'+esc(t.id)+'">Delete</button></td>'+
      '</tr>').join('') : '<tr><td colspan="7">No targets added yet.</td></tr>';
    shell('PLANNER · OPERATION', op.operation_name, 'Shared target list · x'+op.world_speed+' · '+(op.server_timezone||'UTC')+'. Every active participant receives the same targets and attack types.', 
      '<div class="form-actions"><button class="secondary" data-action="planner-dashboard">← Back to Operations</button></div>'+
      '<section class="stats">'+
        '<div class="stat-card"><span>Shared Targets</span><b>'+targets.length+'</b></div>'+
        '<div class="stat-card"><span>Active Participants</span><b>'+activeParticipants.length+'</b></div>'+
        '<div class="stat-card"><span>Published Assignments</span><b>'+tasks.length+'</b></div>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Shared Target List</h2><p class="panel-sub">Add each target once. Set REAL or FAKE directly in this list; the selection applies to every participant.</p></div></div>'+
        '<form id="addTargetForm" class="grid">'+
          '<div class="field"><label>Target / Village Label</label><input name="label" placeholder="Village name / target"></div>'+
          '<div class="field"><label>Player Name</label><input name="player_name" placeholder="Player"></div>'+
          '<div class="field"><label>Village Name</label><input name="village_name" placeholder="Village"></div>'+
          '<div class="field"><label>Alliance</label><input name="alliance_name" placeholder="Alliance (optional)"></div>'+
          '<div class="field"><label>Tribe</label><input name="tribe" placeholder="Tribe (optional)"></div>'+
          '<div class="grid"><div class="field"><label>X</label><input name="x" type="number" min="-400" max="400" required></div><div class="field"><label>Y</label><input name="y" type="number" min="-400" max="400" required></div></div>'+
          '<div class="field"><label>Population (optional)</label><input name="population" type="number" min="0" placeholder="Optional"></div>'+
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
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Participants</h2><p class="panel-sub">Each participant receives a private page. Their submitted village and army data is used to generate their personal schedule for every shared target.</p></div></div>'+
        '<form id="addParticipantForm" class="row"><input class="grow" name="display_name" maxlength="80" placeholder="Participant display name" required><button type="submit">＋ Invite Participant</button></form>'+
        '<div class="stack" style="margin-top:12px">'+(participants.length?participants.map(participantCard).join(''):'<div class="empty">No participants invited yet.</div>')+'</div>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Shared Arrival Time</h2><p class="panel-sub">One server-time arrival target is used for every participant and every shared target.</p></div><span class="pill">'+esc(op.server_timezone||'UTC')+'</span></div>'+
        '<form id="planArrivalForm" class="grid">'+
          '<div class="field"><label>Target Arrival Time ('+esc(op.server_timezone||'UTC')+')</label><input class="datetime-text-input" name="target_arrival_at" type="text" inputmode="text" autocomplete="off" spellcheck="false" placeholder="YYYY-MM-DD HH:MM" pattern="[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}" value="'+esc(defaultArrival.replace('T',' '))+'" required></div>'+
          '<div class="field"><label>&nbsp;</label><button type="submit">Save Arrival Time</button></div>'+
        '</form>'+
      '</section>'+
      '<section class="panel">'+
        '<div class="panel-head"><div><h2>Personal Plan Generation</h2><p class="panel-sub">Generate one schedule for every eligible reported source village against every shared target. Participants do not select different targets.</p></div><span class="pill">'+tasks.length+' PLAN ROWS</span></div>'+
        '<div class="form-actions"><button type="button" data-action="generate-plans" '+(!targets.length||!activeParticipants.length?'disabled':'')+'>Generate Plans for All Participants</button><button type="button" data-action="publish-plans" '+(!tasks.length?'disabled':'')+'>Publish / Update Participant Plans</button></div>'+
        '<div id="planWarnings" class="status">Add shared targets and collect participant village / army reports, then generate the schedules.</div>'+
        '<div id="generatedPlanPreview" class="task-list">'+(tasks.length?tasks.map(task=>plannerPlanCard(task,targets,participants)).join(''):'<div class="empty">No generated plan rows yet.</div>')+'</div>'+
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
          '<label class="check-field"><input type="checkbox" name="is_pinned"> Pin this announcement</label>'+
          '<div class="form-actions"><button type="submit" id="announcementSubmit">Publish Announcement</button><button class="secondary" type="button" data-action="reset-announcement">Clear</button></div>'+
        '</form>'+
        '<div class="stack announcement-list">'+(announcements.length?announcements.map(announcementCard).join(''):'<div class="empty">No announcements yet.</div>')+'</div>'+
      '</section>');
  }

  function participantCard(p) {
    const url = p.token && !p.revoked_at ? makeParticipantUrl(p.token) : '';
    const sources = getParticipantSources(p);
    const hasReport = !!p.army_updated_at;
    return '<article class="planner-card">'+
      '<div class="item-head"><div><div class="item-title">'+esc(p.display_name)+'</div><div class="item-meta">Invited '+esc(formatEnglishDateTime(p.created_at))+' · '+sources.length+' eligible source villages</div></div><span class="pill '+(p.revoked_at?'warn':'good')+'">'+(p.revoked_at?'Revoked':'Active')+'</span></div>'+
      (url?'<div class="link-box"><code>'+esc(url)+'</code><button class="secondary" data-copy="'+esc(url)+'">Copy Private URL</button></div><div class="form-actions"><button class="danger" data-revoke-participant="'+esc(p.id)+'">Revoke Participant URL</button></div>':'')+
      '<details class="report-details"><summary>Player and Army Report · '+(hasReport?'Submitted':'Not Submitted')+'</summary>'+
      '<div class="report-grid"><div><b>Player / Village Data</b><pre>'+esc(JSON.stringify(p.profile_payload||{},null,2))+'</pre></div><div><b>GT Army / TS Data</b><pre>'+esc(JSON.stringify(p.army_payload||{},null,2))+'</pre></div></div>'+
      '<small class="item-meta">'+(p.army_updated_at?'Last report: '+esc(formatEnglishDateTime(p.army_updated_at)):'No player / army report received yet.')+'</small></details>'+
      '</article>';
  }

  function plannerPlanCard(task,targets,participants) {
    const target = targets.find(item=>item.id===task.operation_target_id)||{};
    const participant = participants.find(item=>item.id===task.participant_id)||{};
    const fake = task.wave_type==='fake';
    const plan = task.plan_payload||{};
    return '<article class="task-card planner-generated-card">'+
      '<div><div class="row"><span class="pill '+(fake?'warn':'good')+'">'+(fake?'FAKE ATTACK':'REAL WAVE')+'</span><b>'+esc(participant.display_name||'Participant')+'</b></div>'+
      '<h3>'+esc(target.label||target.village_name||'Target')+' <span class="mono">('+target.x+'|'+target.y+')</span></h3>'+
      '<p>'+esc(target.player_name||'—')+(target.alliance_name?' · Alliance: '+esc(target.alliance_name):'')+(target.tribe?' · '+esc(target.tribe):'')+' · POP '+(target.population??'—')+'</p>'+
      '<p>Source: '+esc(task.source_village_name||'—')+' ('+(task.source_x??'—')+'|'+(task.source_y??'—')+')</p>'+
      '<p>Slowest unit: '+esc(plan.slowestUnitLabel||'—')+' · Distance: '+(plan.distance??'—')+' · Travel: '+esc(plan.travelLabel||'—')+'</p>'+
      '<p>Send: '+(task.dispatch_at?esc(window.PWPMovement.formatServerDateTime(task.dispatch_at,currentOperation.operation.server_timezone)):'—')+
      ' · Arrive: '+(task.arrival_at?esc(window.PWPMovement.formatServerDateTime(task.arrival_at,currentOperation.operation.server_timezone)):'—')+'</p></div>'+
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
        '<div class="panel-head"><div><h2>My Player and Army Data</h2><p class="panel-sub">Submit your village coordinates, tribe, Arena level, artifact boots, and current army data. GetterTools data is entered manually.</p></div></div>'+
        '<form id="participantReportForm" class="stack">'+
          '<div class="grid">'+
            '<div class="field"><label>Tribe</label><select name="tribe">'+
              '<option value="germanic">Germanic</option><option value="gaul">Gaul</option><option value="roman">Roman</option>'+
            '</select></div>'+
            '<div class="field"><label>Number of Source Villages</label><input type="number" name="village_count" min="0" value="'+esc(participant.profile_payload?.village_count??1)+'"></div>'+
          '</div>'+
          '<div class="field"><label>Player / Village Data (JSON)</label><textarea name="profile_json" rows="5" spellcheck="false">'+esc(JSON.stringify(participant.profile_payload||{},null,2))+'</textarea><small class="item-meta">For multiple villages, use a villages array with name, coord (x|y), tribe, arena_level, and artifact_boots.</small></div>'+
          '<div class="field"><label>GT Army / TS Data (JSON)</label><textarea name="army_json" rows="5" spellcheck="false">'+esc(JSON.stringify(participant.army_payload||{},null,2))+'</textarea><small class="item-meta">For multiple villages, use a villages array with coord and troops, for example {"villages":[{"coord":"0|0","troops":{"club1":500,"catapults":100}}]}.</small></div>'+
          '<div class="form-actions"><button type="submit">Save Player and Army Data</button></div>'+
          '<small class="item-meta">'+(participant.army_updated_at?'Last submitted: '+esc(formatEnglishDateTime(participant.army_updated_at)):'No report submitted yet.')+'</small>'+
        '</form>'+
      '</section>'+
      '<section class="panel announcements-panel">'+
        '<div class="panel-head"><div><h2>Operation Announcements</h2><p class="panel-sub">Updates and instructions from your Planner. This board is read-only.</p></div><span class="pill">'+announcements.length+' POSTS</span></div>'+
        '<div class="stack announcement-list">'+(announcements.length?announcements.map(participantAnnouncementCard).join(''):'<div class="empty">There are no announcements yet.</div>')+'</div>'+
      '</section>'+
      '<section class="panel participant-plan-panel">'+
        '<div class="panel-head"><div><h2>My Personal Operation Plan</h2><p class="panel-sub">Only assignments created for this private participant link are visible here.</p></div><span class="pill">'+tasks.length+' ASSIGNMENTS</span></div>'+
        '<div id="participantPlanList" class="ops-plan-list">'+(tasks.length?tasks.map((task,index)=>participantTaskCard(task,index,operation.server_timezone||'UTC')).join(''):'<div class="empty">Your Planner has not published your personal plan yet. Refresh this page after the plan is published.</div>')+'</div>'+
      '</section>');
    const tribe = participant.profile_payload?.tribe;
    if (tribe && $('select[name="tribe"]')) $('select[name="tribe"]').value = normalizeTribe(tribe);
    if (tasks.length) {
      countdownInterval=setInterval(updateParticipantCountdowns,1000);
      updateParticipantCountdowns();
    }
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
    const sendIso=task.dispatch_at||'';
    const arrivalIso=task.arrival_at||'';
    const sendLabel=sendIso?window.PWPMovement.formatServerDateTime(sendIso,timezone):'Not scheduled';
    const arrivalLabel=arrivalIso?window.PWPMovement.formatServerDateTime(arrivalIso,timezone):'Not scheduled';
    const sendEpoch=sendIso?Math.floor(Date.parse(sendIso)/1000):'';
    const sendParts=sendLabel.split(' ');
    const arrivalParts=arrivalLabel.split(' ');
    const targetName=target.label||target.village_name||'Attack Target';
    const targetCoord=target.x+'|'+target.y;
    const sourceCoord=(task.source_x??'—')+'|'+(task.source_y??'—');
    const slowest=plan.slowestUnitLabel||'—';
    return '<article class="ops-plan-task '+(fake?'is-fake-attack':'is-real-wave')+'" data-participant-plan-task="'+index+'">'+
      '<div class="ops-plan-card-topline">'+
        '<span class="ops-plan-type-badge '+(fake?'is-fake':'is-real')+'"><b>'+(fake?'⚠ FAKE ATTACK':'⚔ REAL WAVE')+'</b></span>'+
      '</div>'+
      '<div class="ops-plan-target-block"><small>TARGET VILLAGE</small><strong>'+esc(targetName)+'</strong><b class="ops-plan-target-coordinate">'+esc(targetCoord)+'</b>'+
        '<small>'+esc(target.player_name||'')+(target.alliance_name?' · '+esc(target.alliance_name):'')+(target.tribe?' · '+esc(target.tribe):'')+(target.population?' · POP '+target.population:'')+'</small></div>'+
      '<div class="ops-plan-route-block">'+
        '<div class="ops-plan-source-block"><small>SOURCE VILLAGE</small><b>'+esc(task.source_village_name||'—')+' · '+esc(sourceCoord)+'</b></div>'+
        '<div class="ops-plan-unit-block"><small class="ops-plan-unit-label">'+esc(slowest).toUpperCase()+'</small><b class="ops-plan-unit-time">'+esc(plan.travelLabel||'—')+'</b><small>TRAVEL TIME</small></div>'+
      '</div>'+
      '<div class="ops-plan-times">'+
        '<div class="ops-plan-time-cell is-send"><small>🚀 SEND AT · SERVER TIME</small><b>'+esc(sendParts[0]||'—')+'</b><strong>'+esc(sendParts[1]||'Not scheduled')+'</strong></div>'+
        '<div class="ops-plan-time-cell is-arrival"><small>🏁 ARRIVE AT · SERVER TIME</small><b>'+esc(arrivalParts[0]||'—')+'</b><strong>'+esc(arrivalParts[1]||'Not scheduled')+'</strong></div>'+
      '</div>'+
      '<div class="ops-plan-countdown-row"><div><small>TIME UNTIL SEND</small><span>SERVER CLOCK</span></div><strong data-plan-send-countdown data-send-epoch="'+esc(sendEpoch)+'">'+(sendEpoch!==''?participantCountdownText(sendEpoch*1000):'Not scheduled')+'</strong></div>'+
      '<div class="ops-plan-send-actions"><button type="button" class="ops-plan-send-btn" data-send-task="'+index+'" '+(!window.PWPMovement.coordinate(targetCoord)?'disabled':'')+'>🚀 OPEN TRAVIAN SEND FORM</button></div>'+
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
    const host=$('#participantPlanList');
    if (!host) return;
    host.querySelectorAll('[data-plan-send-countdown]').forEach(node=>{
      const raw=node.dataset.sendEpoch;
      const epoch=Number(raw);
      if (raw===''||!Number.isFinite(epoch)) { node.textContent='Not scheduled'; return; }
      const remaining=Math.ceil(epoch-Date.now()/1000);
      node.textContent=participantCountdownText(epoch*1000);
      node.classList.toggle('is-imminent',remaining>0&&remaining<=300);
      node.classList.toggle('is-reached',remaining<=0);
    });
  }

  function openParticipantSendPage(index) {
    const task=(window.__pwpParticipantTasks||[])[Number(index)];
    if (!task) { showStatus('This assignment is unavailable.','bad'); return; }
    const target=window.PWPMovement.coordinate(task.target?.x+'|'+task.target?.y);
    if (!target) { showStatus('The target coordinates are invalid. Contact your Planner.','bad'); return; }
    let base='';
    try { base=localStorage.getItem('travianServerBase')||''; } catch {}
    if (!base) base='https://ts21.x2.asia.travian.com';
    try {
      const urlBase=new URL(base);
      if (urlBase.protocol!=='https:'||!(urlBase.hostname==='travian.com'||urlBase.hostname.endsWith('.travian.com'))) throw new Error('Invalid game server URL');
      const params=new URLSearchParams();
      params.set('gid','16'); params.set('tt','2');
      params.set('x',String(target.x)); params.set('y',String(target.y));
      params.set('c','3'); params.set('eventType','3');
      localStorage.setItem('travianServerBase',urlBase.origin);
      const popup=window.open(urlBase.origin+'/build.php?'+params.toString(),'_blank');
      if (!popup) showStatus('Your browser blocked the Travian send form. Allow pop-ups and try again.','bad');
    } catch {
      showStatus('Set a valid Travian server in your Toolkit settings, then try again.','bad');
    }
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
    const raw=normalizeDigits(value).replace(/[()（）]/g,' ');
    const match=raw.match(/(-?\d{1,4})\s*[|｜]\s*(-?\d{1,4})/);
    if (match) return {x:Number(match[1]),y:Number(match[2])};
    return null;
  }

  function parseVillageTargets(raw) {
    const normalized=normalizeDigits(raw);
    const lines=normalized.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
    const coordinatePattern=/\(?\s*(-?\d{1,4})\s*[|｜]\s*(-?\d{1,4})\s*\)?/;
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
        if (lines[i+1]&&!/^-?\d{1,4}\s*[|｜]\s*-?\d{1,4}$/.test(lines[i+1])) return lines[i+1].trim();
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
      const troopSource=armyRow.troops||armyRow.units||armyRow.army||(
        armyRows.length===0&&(profileRows.length===0||profileRows.length===1)?army.troops||army.units||army.attackTroops||army:{});
      const troops={};
      Object.keys(knownUnits).forEach(key=>{
        const count=Number(troopSource?.[key]??0);
        if (Number.isFinite(count)&&count>0) troops[key]=Math.floor(count);
      });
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
    const arrivalInput=$('#planArrivalForm input[name="target_arrival_at"]')?.value||'';
    const timezone=currentOperation.operation.server_timezone||'UTC';
    const arrivalIso=window.PWPMovement.serverLocalDateTimeToIso(normalizeDateTimeInput(arrivalInput),timezone);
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

  window.PWPParser = Object.freeze({parseVillageTargets, normalizeDigits, coordinateFrom, normalizeTribe});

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
        const arrival=String(fd.get('target_arrival_at')||'');
        const timezone=String(fd.get('server_timezone')||'UTC');
        const arrivalIso=arrival?window.PWPMovement.serverLocalDateTimeToIso(normalizeDateTimeInput(arrival),timezone):null;
        if (arrival&&!arrivalIso) throw new Error('The target arrival time could not be parsed. Check the selected time zone.');
        await rpc('pwp_planner_create_operation',{
          p_token:currentPlannerToken,
          p_operation_name:String(fd.get('operation_name')||'').trim(),
          p_server_label:'',
          p_world_speed:number(fd.get('world_speed'),1),
          p_map_size:401,
          p_server_timezone:timezone,
          p_target_arrival_at:arrivalIso
        });
        await loadPlanner();
        showStatus('Operation created. Add the shared target list and invite participants.','good');
      } else if (form.id==='addTargetForm') {
        const target=Object.fromEntries(fd.entries());
        target.x=number(target.x); target.y=number(target.y);
        target.population=target.population===''?null:number(target.population);
        target.label=String(target.label||target.village_name||('Target ('+target.x+'|'+target.y+')')).trim();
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
        const profile=safeJsonObject(fd.get('profile_json'),'Player / Village Data');
        const army=safeJsonObject(fd.get('army_json'),'GT Army / TS Data');
        profile.tribe=String(fd.get('tribe')||'germanic');
        profile.village_count=number(fd.get('village_count'),1);
        await rpc('pwp_participant_submit_report',{
          p_token:participantToken,p_profile:profile,p_army:army
        });
        await loadParticipant();
        showStatus('Your player and army data has been saved.','good');
      } else if (form.id==='planArrivalForm') {
        const timezone=currentOperation.operation.server_timezone||'UTC';
        const arrivalIso=window.PWPMovement.serverLocalDateTimeToIso(normalizeDateTimeInput(fd.get('target_arrival_at')),timezone);
        if (!arrivalIso) throw new Error('Enter a valid target arrival time in '+timezone+'.');
        await rpc('pwp_planner_set_operation_arrival',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target_arrival_at:arrivalIso
        });
        currentOperation.operation.target_arrival_at=arrivalIso;
        showStatus('Shared target arrival time saved.','good');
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

    const revokePlanner=event.target.closest('[data-revoke-planner]');
    if (revokePlanner) {
      if (!confirm('Revoke this Planner private URL? All access through this URL will be blocked.')) return;
      try { await rpc('pwp_owner_revoke_planner',{p_planner_id:revokePlanner.getAttribute('data-revoke-planner')}); await loadOwner(); }
      catch(error) { showStatus(error.message,'bad'); }
      return;
    }

    const revokeParticipant=event.target.closest('[data-revoke-participant]');
    if (revokeParticipant) {
      if (!confirm('Revoke this Participant private URL?')) return;
      try { await rpc('pwp_planner_revoke_participant',{p_token:currentPlannerToken,p_participant_id:revokeParticipant.getAttribute('data-revoke-participant')}); await openOperation(currentOperationId); }
      catch(error) { showStatus(error.message,'bad'); }
      return;
    }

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
        draftTasks=(draftTasks||[]).filter(task=>task.operation_target_id!==id);
        await openOperation(currentOperationId);
        showStatus('Target and its generated assignments deleted.','good');
      } catch(error) { showStatus(error.message,'bad'); }
      return;
    }

    const targetType=event.target.closest('[data-target-type]');
    if (targetType) {
      const id=targetType.getAttribute('data-target-type');
      const isTrue=targetType.getAttribute('data-is-true')!=='false';
      try {
        await rpc('pwp_planner_set_target_attack_type',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target_id:id,p_is_true:!isTrue
        });
        await openOperation(currentOperationId);
        showStatus('Target marked as '+(!isTrue?'REAL WAVE':'FAKE ATTACK')+'. The setting applies to all participants.','good');
      } catch(error) { showStatus(error.message,'bad'); }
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

    const sendTask=event.target.closest('[data-send-task]');
    if (sendTask) {
      const data=window.__pwpParticipantTasks||[];
      const task=data[number(sendTask.getAttribute('data-send-task'))];
      if (!task) { showStatus('This assignment is unavailable.','bad'); return; }
      const target=window.PWPMovement.coordinate(task.target?.x+'|'+task.target?.y);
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
      return;
    }

    const action=event.target.closest('[data-action]')?.getAttribute('data-action');
    if (!action) return;
    try {
      if (action==='owner-refresh') await loadOwner();
      if (action==='planner-refresh') await loadPlanner();
      if (action==='sign-out') { await client.auth.signOut(); renderOwnerLogin('You have been signed out.'); }
      if (action==='planner-dashboard') await loadPlanner();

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
        const target=Object.fromEntries(fd.entries());
        target.x=number(target.x); target.y=number(target.y);
        target.population=target.population===''?null:number(target.population);
        target.label=String(target.label||target.village_name||('Target ('+target.x+'|'+target.y+')')).trim();
        const saved=await rpc('pwp_planner_create_saved_target',{p_token:currentPlannerToken,p_target:target});
        target.saved_target_id=saved.id; target.source_type='saved_target';
        await rpc('pwp_planner_add_operation_target',{p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target:target});
        await openOperation(currentOperationId);
        showStatus('Target added to this operation and saved to your Planner workspace.','good');
      }

      if (action==='generate-plans') {
        const result=generateParticipantTasks();
        await rpc('pwp_planner_set_operation_arrival',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target_arrival_at:result.arrivalIso
        });
        currentOperation.operation.target_arrival_at=result.arrivalIso;
        draftTasks=result.tasks;
        $('#planWarnings').className='status '+(result.warnings.length?'warn':'good');
        $('#planWarnings').textContent='Generated '+result.tasks.length+' participant assignments across '+(currentOperation.targets||[]).length+' shared targets.'+
          (result.warnings.length?' Participants skipped: '+result.warnings.join(' · '):' All active participants had eligible source data.');
        $('#generatedPlanPreview').innerHTML=draftTasks.map(task=>plannerPlanCard(task,currentOperation.targets||[],currentOperation.participants||[])).join('');
        $('[data-action="publish-plans"]').disabled=false;
        showStatus('Personal schedules generated. Review the assignments, then publish them to participants.','good');
      }

      if (action==='publish-plans') {
        if (!draftTasks.length) throw new Error('Generate participant plans before publishing.');
        const result=await rpc('pwp_planner_replace_tasks',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,
          p_tasks:draftTasks.map((task,index)=>({...task,task_order:index}))
        });
        await openOperation(currentOperationId);
        showStatus('Published '+(result?.count??draftTasks.length)+' assignments. Participants can refresh their private pages.','good');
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

  client?.auth?.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && !location.hash) renderOwnerLogin('Your Owner session has ended.');
  });

  init().catch(error => {
    shell('SYSTEM ERROR','Unable to Load Personal War Planner','Refresh the page and try again.',`<section class="panel"><div class="empty">${esc(error.message)}</div></section>`);
  });
})();