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

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[char]));
  const $ = selector => app.querySelector(selector);
  const number = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const pageBase = () => location.href.split('#')[0];
  const makePlannerUrl = token => pageBase() + '#planner/' + token;
  const makeParticipantUrl = token => pageBase() + '#participant/' + token;
  const rpc = async (name, args = {}) => {
    if (!client) throw new Error('Supabase client 無法載入，請重新整理頁面。');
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
      showStatus('私人網址已複製。', 'good');
    } catch {
      const field = document.createElement('textarea');
      field.value = text;
      document.body.appendChild(field);
      field.select();
      const ok = document.execCommand('copy');
      field.remove();
      showStatus(ok ? '私人網址已複製。' : '複製失敗，請手動選取網址。', ok ? 'good' : 'bad');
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
      <div id="pwpStatus" class="status" role="status" aria-live="polite">工作區已載入。</div>`;
  };
  const loading = message => {
    app.innerHTML = '<section class="loading-panel"><span class="loader"></span><p>' + esc(message) + '</p></section>';
  };
  const safeJsonObject = (raw, label) => {
    let value;
    try { value = JSON.parse(raw || '{}'); } catch { throw new Error(label + '必須是有效 JSON。'); }
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error(label + '必須是 JSON 物件。');
    return value;
  };

  async function init() {
    const route = location.hash.match(/^#(planner|participant)\/([0-9a-f]{64})$/i);
    if (!client) {
      shell('SYSTEM','無法載入作戰規劃系統','Supabase 用戶端沒有成功載入。','<section class="panel">請確認網路連線後重新整理。</section>');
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
    loading('正在確認 Owner 登入狀態…');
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
      shell('OWNER ACCESS','Owner 控制台','此入口使用既有 Howard Owner 帳號。', `
        <section class="panel">
          <div class="empty">${esc(error.message)}</div>
          <div class="form-actions"><button class="secondary" data-action="owner-refresh">重新檢查</button><button class="secondary" data-action="sign-out">登出</button></div>
        </section>`);
    }
  }

  function renderOwnerLogin(message) {
    shell('SYSTEM OWNER','Owner 控制台','使用既有 Howard Supabase 帳號管理 Planner 工作區。Planner 和 Participant 不需要建立一般帳號。', `
      <section class="panel">
        <div class="panel-head"><div><h2>Owner 登入</h2><p class="panel-sub">與 Travian Toolkit 共用同一個 Supabase 登入 session。</p></div><span class="pill">OWNER ONLY</span></div>
        <form id="ownerLoginForm" class="stack">
          <div class="field"><label>Email</label><input type="email" name="email" autocomplete="username" required></div>
          <div class="field"><label>密碼</label><input type="password" name="password" autocomplete="current-password" required></div>
          <div class="form-actions"><button type="submit">登入 Owner 控制台</button></div>
        </form>
        <div class="status ${message ? 'bad' : ''}" role="status">${esc(message || '請使用你現有的 Owner 帳號登入；不需重新註冊。')}</div>
      </section>`);
  }

  function renderOwnerDashboard(planners) {
    const active = planners.filter(item => !item.revoked_at);
    shell('SYSTEM OWNER','Planner 管理台','建立獨立 Planner 工作區。每位 Planner 都會取得自己的私人網址，工作區與作戰資料互相隔離。', `
      <section class="stats">
        <div class="stat-card"><span>Planner 總數</span><b>${planners.length}</b></div>
        <div class="stat-card"><span>啟用中</span><b>${active.length}</b></div>
        <div class="stat-card"><span>已撤銷</span><b>${planners.length-active.length}</b></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>建立 Planner</h2><p class="panel-sub">私人網址只在建立或列表時由 Owner 取回，不會公開列出給其他 Planner。</p></div></div>
        <form id="createPlannerForm" class="row">
          <input class="grow" name="display_name" maxlength="80" placeholder="Planner 名稱，例如 NT Planner" required>
          <button type="submit">＋ 建立工作區</button>
        </form>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Planner 工作區</h2><p class="panel-sub">撤銷後私人網址立即失效，且不會影響其他 Planner。</p></div><button class="secondary" data-action="owner-refresh">更新</button></div>
        <div class="stack">
          ${planners.length ? planners.map(plannerCard).join('') : '<div class="empty">尚未建立 Planner 工作區。</div>'}
        </div>
      </section>
      <div class="form-actions"><button class="secondary" data-action="sign-out">登出 Owner</button></div>`);
  }

  function plannerCard(item) {
    const url = item.token && !item.revoked_at ? makePlannerUrl(item.token) : '';
    return `
      <article class="planner-card">
        <div class="item-head">
          <div><div class="item-title">${esc(item.display_name)}</div><div class="item-meta">建立於 ${esc(new Date(item.created_at).toLocaleString())} · ${number(item.operation_count)} 場作戰</div></div>
          <span class="pill ${item.revoked_at ? 'warn' : 'good'}">${item.revoked_at ? '已撤銷' : '啟用中'}</span>
        </div>
        ${url ? `<div class="link-box"><code>${esc(url)}</code><button class="secondary" data-copy="${esc(url)}">複製私人網址</button></div>` : ''}
        ${!item.revoked_at ? `<div class="form-actions"><button class="danger" data-revoke-planner="${esc(item.id)}">撤銷 Planner 網址</button></div>` : ''}
      </article>`;
  }

  async function loadPlanner() {
    loading('正在驗證 Planner 私人網址…');
    try {
      const dashboard = await rpc('pwp_planner_dashboard', { p_token: currentPlannerToken });
      currentPlanner = dashboard.planner;
      renderPlannerDashboard(dashboard);
    } catch (error) {
      shell('PRIVATE PLANNER','私人網址無法使用','此網址可能已撤銷、輸入錯誤，或已失效。', `
        <section class="panel"><div class="empty">${esc(error.message)}</div></section>`);
    }
  }

  function renderPlannerDashboard(data) {
    const operations = data.operations || [];
    const savedTargets = data.saved_targets || [];
    shell('PLANNER WORKSPACE', data.planner.display_name, '這是獨立的私人作戰空間。你只能查看及管理這個 Planner 建立的作戰、目標與參與者。', `
      <section class="stats">
        <div class="stat-card"><span>作戰計畫</span><b>${operations.length}</b></div>
        <div class="stat-card"><span>已儲存目標</span><b>${savedTargets.length}</b></div>
        <div class="stat-card"><span>待編排</span><b>${operations.filter(o=>o.status!=='published'&&o.status!=='closed').length}</b></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>建立作戰計畫</h2><p class="panel-sub">設定伺服器速度、地圖與時區，之後再加入目標及 Participant。</p></div></div>
        <form id="createOperationForm" class="stack">
          <div class="grid">
            <div class="field"><label>作戰名稱</label><input name="operation_name" maxlength="100" required placeholder="例如：North Border Operation"></div>
            <div class="field"><label>伺服器名稱／標籤</label><input name="server_label" placeholder="例如 Europe 32 x3"></div>
            <div class="field"><label>世界速度</label><input name="world_speed" type="number" min="0.1" max="100" step="0.1" value="3" required></div>
            <div class="field"><label>地圖尺寸</label><select name="map_size"><option value="401">401 × 401</option><option value="801">801 × 801</option></select></div>
            <div class="field"><label>伺服器時區</label><input name="server_timezone" value="Europe/Berlin" required></div>
            <div class="field"><label>預定抵達時間（可稍後設定）</label><input name="target_arrival_at" type="datetime-local"></div>
          </div>
          <div class="form-actions"><button type="submit">建立作戰</button></div>
        </form>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>作戰清單</h2><p class="panel-sub">點選作戰即可編輯目標、Participant 與派工。</p></div><button class="secondary" data-action="planner-refresh">更新</button></div>
        <div class="stack">
          ${operations.length ? operations.map(operationCard).join('') : '<div class="empty">尚未建立作戰計畫。</div>'}
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Saved Targets</h2><p class="panel-sub">只屬於這個 Planner；其他 Planner 無法讀取。</p></div><span class="pill">${savedTargets.length} TARGETS</span></div>
        <div class="stack">
          ${savedTargets.length ? savedTargets.map(t=>`<div class="planner-card"><b>${esc(t.label)}</b><div class="item-meta">${esc(t.player_name)} · ${esc(t.village_name)} · (${t.x}|${t.y}) · POP ${t.population ?? '—'}</div></div>`).join('') : '<div class="empty">目前沒有儲存的目標。</div>'}
        </div>
      </section>`);
  }

  function operationCard(op) {
    return `
      <article class="planner-card">
        <div class="item-head">
          <div><div class="item-title">${esc(op.operation_name)}</div>
            <div class="item-meta">${esc(op.server_label || 'Server not set')} · x${esc(op.world_speed)} · Map ${esc(op.map_size)} · ${esc(op.server_timezone)}<br>${number(op.target_count)} targets · ${number(op.participant_count)} active participants</div>
          </div>
          <span class="pill ${op.status === 'published' ? 'good' : ''}">${esc(op.status)}</span>
        </div>
        <div class="form-actions"><button data-open-operation="${esc(op.id)}">開啟作戰工作區</button><button class="danger" data-delete-operation="${esc(op.id)}">刪除作戰</button></div>
      </article>`;
  }

  async function openOperation(id) {
    loading('正在載入作戰資料…');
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
    const tasks = currentOperation.tasks || [];
    const defaultArrivalInput = window.PWPMovement?.isoToServerDateTime(op.target_arrival_at, op.server_timezone) || '';
    shell('PLANNER · OPERATION', op.operation_name, `${op.server_label || 'Server not set'} · x${op.world_speed} · Map ${op.map_size} · ${op.server_timezone}. 這個頁面只會載入目前 Planner 的資料。`, `
      <div class="form-actions"><button class="secondary" data-action="planner-dashboard">← 回到作戰清單</button></div>
      <section class="stats">
        <div class="stat-card"><span>目標</span><b>${targets.length}</b></div>
        <div class="stat-card"><span>Participant</span><b>${participants.filter(p=>!p.revoked_at).length}</b></div>
        <div class="stat-card"><span>任務列</span><b>${tasks.length}</b></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>加入目標</h2><p class="panel-sub">可貼上 Travian 村莊資料或直接輸入座標。貼上解析先辨識座標，再讓 Planner 確認後加入。</p></div></div>
        <form id="addTargetForm" class="grid">
          <div class="field"><label>目標／村莊標籤</label><input name="label" placeholder="Village name / Target"></div>
          <div class="field"><label>玩家名稱</label><input name="player_name" placeholder="Player"></div>
          <div class="field"><label>村莊名稱</label><input name="village_name" placeholder="Village"></div>
          <div class="grid">
            <div class="field"><label>X</label><input name="x" type="number" min="-400" max="400" required></div>
            <div class="field"><label>Y</label><input name="y" type="number" min="-400" max="400" required></div>
          </div>
          <div class="field"><label>人口</label><input name="population" type="number" min="0" placeholder="Optional"></div>
          <div class="form-actions"><button type="submit">加入作戰目標</button><button class="secondary" type="button" data-action="save-target">加入並存入 Saved Targets</button></div>
        </form>
        <hr>
        <div class="grid">
          <div class="field"><label>從 Saved Targets 加入既有目標</label>
            <select id="savedTargetSelect">
              ${savedTargets.map(t=>`<option value="${esc(t.id)}">${esc(t.label)} (${t.x}|${t.y})</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>&nbsp;</label><button class="secondary" type="button" data-action="add-saved-target" ${savedTargets.length ? '' : 'disabled'}>加入選取目標</button></div>
        </div>
        <hr>
        <div class="field"><label>貼上 Travian village information</label><textarea id="targetPaste" placeholder="貼上 Travian 玩家／村莊資訊全文，包含座標，例如 (12|34)…"></textarea></div>
        <div class="form-actions"><button class="secondary" data-action="parse-target-paste">解析貼上內容</button></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>目標清單</h2><p class="panel-sub">此清單僅屬於目前作戰。</p></div></div>
        <div class="table-wrap"><table><thead><tr><th>目標</th><th>座標</th><th>玩家</th><th>人口</th></tr></thead><tbody>
          ${targets.length ? targets.map(t=>`<tr><td>${esc(t.label || t.village_name)}</td><td>(${t.x}|${t.y})</td><td>${esc(t.player_name)}</td><td>${t.population ?? '—'}</td></tr>`).join('') : '<tr><td colspan="4">尚未加入目標。</td></tr>'}
        </tbody></table></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>Participant 名單</h2><p class="panel-sub">每位 Participant 在這場作戰都有自己的專屬網址。</p></div></div>
        <form id="addParticipantForm" class="row"><input class="grow" name="display_name" maxlength="80" placeholder="Participant display name" required><button type="submit">＋ 邀請 Participant</button></form>
        <div class="stack" style="margin-top:12px">
          ${participants.length ? participants.map(p=>participantCard(p)).join('') : '<div class="empty">尚未邀請 Participant。</div>'}
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>任務編排</h2><p class="panel-sub">每一列任務都明確指定一位 Participant 與一個目標；發布後 Participant 只能讀到自己的列。</p></div><span class="pill">${draftTasks.length} DRAFT ROWS</span></div>
        <form id="addTaskForm" class="stack">
          <div class="grid">
            <div class="field"><label>目標</label><select name="operation_target_id" required>${targets.map(t=>`<option value="${esc(t.id)}">${esc(t.label || t.village_name || 'Target')} (${t.x}|${t.y})</option>`).join('')}</select></div>
            <div class="field"><label>Participant</label><select name="participant_id" required>${participants.filter(p=>!p.revoked_at).map(p=>`<option value="${esc(p.id)}">${esc(p.display_name)}</option>`).join('')}</select></div>
            <div class="field"><label>波次類型</label><select name="wave_type"><option value="real">真攻</option><option value="fake">假攻</option><option value="support">支援</option><option value="other">其他</option></select></div>
            <div class="field"><label>出兵村名稱</label><input name="source_village_name" placeholder="Origin village"></div>
            <div class="field"><label>出兵村 X</label><input name="source_x" type="number" min="-400" max="400"></div>
            <div class="field"><label>出兵村 Y</label><input name="source_y" type="number" min="-400" max="400"></div>
            <div class="field"><label>競技場等級</label><input name="arena_level" type="number" min="0" max="20" value="0"></div>
            <div class="field"><label>神器靴</label><select name="artifact_boots"><option value="none">無</option><option value="large">大型 ×1.5</option><option value="small_unique">小型／唯一 ×2</option><option value="unspecified">未指定</option></select></div>
            <div class="field"><label>兵力部族</label><select name="tribe"><option value="germanic">日耳曼</option><option value="gaul">高盧</option><option value="roman">羅馬</option></select></div>
            <div class="field"><label>預定抵達時間（${esc(op.server_timezone)} 伺服器時間）</label><input name="arrival_at" type="datetime-local" value="${esc(defaultArrivalInput)}" required></div>
            <div class="field"><label>計算出的發兵時間</label><input id="taskDispatchPreview" type="text" readonly placeholder="完成試算後顯示"></div>
            <div class="field"><label>行軍試算</label><div id="taskTravelSummary" class="status">填入出發座標、兵力和抵達時間後即可試算。</div></div>
            <div class="field"><label>兵力 JSON（直接填各兵種數量，例如 {"catapults":100}）</label><textarea name="troop_snapshot" rows="2" required>{}</textarea></div>
            <div class="field"><label>計畫備註 JSON</label><textarea name="plan_payload" rows="2">{}</textarea></div>
          </div>
          <div class="form-actions"><button type="button" class="secondary" data-action="preview-task-time" ${!targets.length ? 'disabled' : ''}>試算行軍／發兵時間</button><button type="submit" ${!targets.length || !participants.some(p=>!p.revoked_at) ? 'disabled' : ''}>＋ 試算並加入任務列</button></div>
        </form>
        <hr>
        <div class="task-list">
          ${draftTasks.length ? draftTasks.map((task,index)=>draftTaskCard(task,index,targets,participants)).join('') : '<div class="empty">目前沒有任務列。先新增目標和 Participant，再建立派工。</div>'}
        </div>
        <div class="form-actions"><button data-action="save-tasks" ${!targets.length || !participants.length ? 'disabled' : ''}>儲存並發布任務清單</button></div>
      </section>`);
  }

  function participantCard(p) {
    const url = p.token && !p.revoked_at ? makeParticipantUrl(p.token) : '';
    const profile = p.profile_payload || {};
    const army = p.army_payload || {};
    const hasProfile = Object.keys(profile).length > 0;
    const hasArmy = Object.keys(army).length > 0;
    const hasReport = hasProfile || hasArmy;
    return `
      <article class="planner-card">
        <div class="item-head"><div><div class="item-title">${esc(p.display_name)}</div><div class="item-meta">邀請於 ${esc(new Date(p.created_at).toLocaleString())}</div></div><span class="pill ${p.revoked_at?'warn':'good'}">${p.revoked_at?'已撤銷':'啟用中'}</span></div>
        ${url ? `<div class="link-box"><code>${esc(url)}</code><button class="secondary" data-copy="${esc(url)}">複製專屬網址</button></div><div class="form-actions"><button class="danger" data-revoke-participant="${esc(p.id)}">撤銷 Participant 網址</button></div>` : ''}
        <details class="report-details">
          <summary>玩家資料與兵力回報 ${hasReport ? '· 已提交' : '· 尚未提交'}</summary>
          <div class="report-grid">
            <div><b>玩家／出兵村資料</b><pre>${esc(JSON.stringify(profile,null,2))}</pre></div>
            <div><b>GT 兵力／TS 資料</b><pre>${esc(JSON.stringify(army,null,2))}</pre></div>
          </div>
          <small class="item-meta">${p.army_updated_at ? '最近回報：' + esc(new Date(p.army_updated_at).toLocaleString()) : '尚無玩家資料／兵力回報時間'}</small>
        </details>
      </article>`;
  }

  function draftTaskCard(task,index,targets,participants) {
    const target = targets.find(item=>item.id===task.operation_target_id) || {};
    const participant = participants.find(item=>item.id===task.participant_id) || {};
    const op = currentOperation?.operation || {};
    const travel = task.plan_payload || {};
    const participantReport = task.participant_payload || {};
    const hasParticipantReport = Object.keys(participantReport).length > 0;
    return `<article class="task-card">
      <div><h3>${esc(target.label || target.village_name || 'Target')} <span class="pill">${esc(task.wave_type)}</span></h3>
        <p>${esc(participant.display_name || 'Participant')} · 出兵村 ${esc(task.source_village_name || '未設定')} (${task.source_x ?? '—'}|${task.source_y ?? '—'})</p>
        <p class="task-meta">目標 (${target.x ?? '—'}|${target.y ?? '—'}) · Arena ${task.arena_level ?? '—'} · ${esc(task.artifact_boots || 'none')}</p>
        <p>兵力：<code>${esc(JSON.stringify(task.troop_snapshot || {}))}</code></p>
        <p>最慢兵種：${esc(travel.slowestUnitLabel || '—')} · 距離：${travel.distance ?? '—'} 格 · 行軍：${esc(travel.travelLabel || '—')}</p>
        <p>發兵（${esc(op.server_timezone || 'UTC')}）：${task.dispatch_at ? esc(window.PWPMovement.formatServerDateTime(task.dispatch_at,op.server_timezone)) : '未設定'} · 抵達：${task.arrival_at ? esc(window.PWPMovement.formatServerDateTime(task.arrival_at,op.server_timezone)) : '未設定'}</p>
        <div class="participant-task-report">
          <b>Participant 任務回報</b>
          <p>${hasParticipantReport ? esc(participantReport.notes || '已提交回報（沒有文字備註）') : '尚未收到回報。'}</p>
          ${task.participant_updated_at ? `<small class="item-meta">更新於 ${esc(new Date(task.participant_updated_at).toLocaleString())}</small>` : ''}
        </div>
      </div>
      <button class="danger" data-remove-task="${index}">移除</button>
    </article>`;
  }

  async function loadParticipant() {
    loading('正在驗證 Participant 私人網址…');
    try {
      const data = await rpc('pwp_participant_get_tasks', { p_token: participantToken });
      renderParticipant(data);
    } catch (error) {
      shell('PRIVATE PARTICIPANT','私人任務網址無法使用','此網址可能已撤銷或輸入錯誤。只有作戰 Planner 可以重新邀請。', `
        <section class="panel"><div class="empty">${esc(error.message)}</div></section>`);
    }
  }

  function renderParticipant(data) {
    const participant = data.participant;
    const operation = data.operation;
    const tasks = data.tasks || [];
    shell('PARTICIPANT PORTAL', participant.display_name, `${operation.operation_name} · ${operation.server_label || ''} · x${operation.world_speed} · ${operation.server_timezone}. 你只會看到指派給你的任務。`, `
      <section class="stats">
        <div class="stat-card"><span>我的任務</span><b>${tasks.length}</b></div>
        <div class="stat-card"><span>作戰狀態</span><b style="font-size:16px">${esc(operation.status)}</b></div>
        <div class="stat-card"><span>世界速度</span><b>x${esc(operation.world_speed)}</b></div>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>我的玩家資料與兵力回報</h2><p class="panel-sub">GT 兵力及 TS 資訊由你手動更新；此版本不會自動登入 GetterTools。</p></div></div>
        <form id="participantReportForm" class="stack">
          <div class="grid">
            <div class="field"><label>部族</label><select name="tribe"><option value="germanic">日耳曼</option><option value="gaul">高盧</option><option value="roman">羅馬</option></select></div>
            <div class="field"><label>目前出兵村數量</label><input type="number" name="village_count" min="0" value="1"></div>
          </div>
          <div class="field"><label>玩家／出兵村資料 JSON</label><textarea name="profile_json" rows="3">${esc(JSON.stringify(participant.profile_payload || {},null,2))}</textarea></div>
          <div class="field"><label>GT 兵力／TS 資料 JSON</label><textarea name="army_json" rows="4">${esc(JSON.stringify(participant.army_payload || {},null,2))}</textarea></div>
          <div class="form-actions"><button type="submit">儲存我的回報</button></div>
        </form>
      </section>
      <section class="panel">
        <div class="panel-head"><div><h2>我的作戰任務</h2><p class="panel-sub">以下只列出指派給此私人網址的任務。</p></div></div>
        <div class="task-list">
          ${tasks.length ? tasks.map(task=>participantTaskCard(task,operation.server_timezone)).join('') : '<div class="empty">目前尚未收到任務。Planner 發布任務後，重新整理此頁即可查看。</div>'}
        </div>
      </section>`);
    const tribe = participant.profile_payload?.tribe;
    if (tribe && $('select[name="tribe"]')) $('select[name="tribe"]').value = tribe;
  }

  function participantTaskCard(task,timezone) {
    const target = task.target || {};
    const payload = task.participant_payload || {};
    return `
      <article class="task-card">
        <div>
          <h3>${esc(target.label || target.village_name || 'Target')} <span class="pill ${task.wave_type==='real'?'good':''}">${esc(task.wave_type)}</span></h3>
          <p>${esc(target.player_name || '')} · ${esc(target.village_name || '')} · (${target.x}|${target.y}) · POP ${target.population ?? '—'}</p>
          <p class="task-meta">出兵村：${esc(task.source_village_name || '待回報')} (${task.source_x ?? '—'}|${task.source_y ?? '—'})</p>
          <p>發兵（${esc(timezone || 'UTC')}）：${task.dispatch_at ? esc(window.PWPMovement.formatServerDateTime(task.dispatch_at,timezone)) : '尚未設定'}<br>抵達：${task.arrival_at ? esc(window.PWPMovement.formatServerDateTime(task.arrival_at,timezone)) : '尚未設定'}</p>
          <p>競技場 Lv.${task.arena_level ?? '—'} · 神器靴：${esc(task.artifact_boots)}</p>
          <p>兵力快照：<code>${esc(JSON.stringify(task.troop_snapshot || {}))}</code></p>
        </div>
        <div class="task-report">
          <form data-task-report-form="${esc(task.id)}" class="stack">
            <div class="field"><label>此任務回報／備註</label><textarea name="notes" rows="2" placeholder="回報已確認、GT 更新時間或其他事項…">${esc(payload.notes || '')}</textarea></div>
            <div class="form-actions"><button type="submit">儲存任務回報</button></div>
            ${task.participant_updated_at ? '<small class="item-meta">上次更新：'+esc(new Date(task.participant_updated_at).toLocaleString())+'</small>' : ''}
          </form>
        </div>
      </article>`;
  }

  function buildTaskSchedule(fd,snapshot,plan) {
    if (!window.PWPMovement) throw new Error('行軍計算模組未載入，請重新整理頁面。');
    const op = currentOperation?.operation || {};
    const target = (currentOperation?.targets || []).find(item=>item.id===String(fd.get('operation_target_id')||''));
    if (!target) throw new Error('請先選擇有效的目標。');
    const source = {
      x: number(fd.get('source_x'),NaN),
      y: number(fd.get('source_y'),NaN)
    };
    if (!Number.isFinite(source.x) || !Number.isFinite(source.y)) {
      throw new Error('請填寫出兵村 X、Y 座標。');
    }
    const arrivalLocal = String(fd.get('arrival_at') || '');
    const arrivalAt = window.PWPMovement.serverLocalDateTimeToIso(arrivalLocal,op.server_timezone || 'UTC');
    if (!arrivalAt) throw new Error('請填寫有效的伺服器抵達時間。');

    const troopCounts = snapshot.attackTroops && typeof snapshot.attackTroops === 'object'
      ? {...snapshot.attackTroops}
      : (snapshot.units && typeof snapshot.units === 'object' ? {...snapshot.units} : {...snapshot});
    if (snapshot.rams != null) troopCounts.rams = snapshot.rams;
    if (snapshot.catapults != null) troopCounts.catapults = snapshot.catapults;

    const schedule = window.PWPMovement.schedule({
      source,
      target:{x:target.x,y:target.y},
      mapSize:op.map_size,
      worldSpeed:op.world_speed,
      tribe:String(fd.get('tribe') || 'germanic'),
      troopCounts,
      arenaLevel:number(fd.get('arena_level'),0),
      artifactBoots:String(fd.get('artifact_boots') || 'none'),
      arrivalAt,
      timezone:op.server_timezone || 'UTC'
    });
    return {
      ...schedule,
      dispatchAt:schedule.dispatchAt,
      arrivalAt:schedule.arrivalAt,
      dispatchLabel:schedule.dispatchLabel,
      arrivalLabel:schedule.arrivalLabel,
      movement:{
        distance:schedule.distance,
        slowestUnitKey:schedule.slowestUnitKey,
        slowestUnitLabel:schedule.slowestUnitLabel,
        unitSpeed:schedule.unitSpeed,
        worldMultiplier:schedule.worldMultiplier,
        bootsMultiplier:schedule.bootsMultiplier,
        effectiveSpeed:schedule.effectiveSpeed,
        travelSeconds:schedule.travelSeconds,
        travelLabel:schedule.travelLabel
      }
    };
  }

  function parseVillageTargets(raw) {
    const lines = String(raw || '').split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
    const results = [];
    const seen = new Set();
    const coordPattern = /\(?\s*(-?\d{1,3})\s*[|,]\s*(-?\d{1,3})\s*\)?/g;
    for (const line of lines) {
      coordPattern.lastIndex = 0;
      const match = coordPattern.exec(line);
      if (!match) continue;
      const x = Number(match[1]), y = Number(match[2]);
      if (x < -400 || x > 400 || y < -400 || y > 400) continue;
      const key = x + '|' + y;
      if (seen.has(key)) continue;
      seen.add(key);
      const before = line.slice(0, match.index).replace(/[|,:\-]+$/,'').trim();
      const label = before.replace(/^(village|村莊|村落)\s*/i,'').trim();
      results.push({label:label || 'Target ' + (results.length+1),village_name:label,player_name:'',x,y,source_type:'travian_paste'});
    }
    return results;
  }

  app.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const fd = new FormData(form);
    try {
      if (form.id === 'ownerLoginForm') {
        const {error} = await client.auth.signInWithPassword({
          email:String(fd.get('email') || '').trim(),
          password:String(fd.get('password') || '')
        });
        if (error) throw error;
        await loadOwner();
      } else if (form.id === 'createPlannerForm') {
        await rpc('pwp_owner_create_planner',{p_display_name:String(fd.get('display_name')||'').trim()});
        const planners = await rpc('pwp_owner_list_planners');
        renderOwnerDashboard(planners || []);
        showStatus('Planner 工作區已建立，私人網址已保存於加密雲端。','good');
      } else if (form.id === 'createOperationForm') {
        const arrival = fd.get('target_arrival_at');
        const timezone = String(fd.get('server_timezone') || 'UTC');
        const arrivalIso = arrival ? window.PWPMovement.serverLocalDateTimeToIso(String(arrival),timezone) : null;
        if (arrival && !arrivalIso) throw new Error('無法解析伺服器抵達時間，請確認時區。');
        await rpc('pwp_planner_create_operation',{
          p_token:currentPlannerToken,
          p_operation_name:String(fd.get('operation_name')||'').trim(),
          p_server_label:String(fd.get('server_label')||'').trim(),
          p_world_speed:number(fd.get('world_speed'),1),
          p_map_size:number(fd.get('map_size'),401),
          p_server_timezone:timezone,
          p_target_arrival_at:arrivalIso
        });
        await loadPlanner();
      } else if (form.id === 'addTargetForm') {
        const target = Object.fromEntries(fd.entries());
        target.x = number(target.x); target.y = number(target.y);
        target.population = target.population === '' ? null : number(target.population);
        await rpc('pwp_planner_add_operation_target',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,
          p_target:{...target,source_type:'manual'}
        });
        await openOperation(currentOperationId);
        showStatus('目標已加入此作戰。','good');
      } else if (form.id === 'addParticipantForm') {
        await rpc('pwp_planner_create_participant',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,
          p_display_name:String(fd.get('display_name')||'').trim()
        });
        await openOperation(currentOperationId);
        showStatus('Participant 專屬網址已建立並加密保存。','good');
      } else if (form.id === 'addTaskForm') {
        const snapshot = safeJsonObject(fd.get('troop_snapshot'),'兵力 JSON');
        const plan = safeJsonObject(fd.get('plan_payload'),'計畫備註 JSON');
        const schedule = buildTaskSchedule(fd,snapshot,plan);
        draftTasks.push({
          operation_target_id:String(fd.get('operation_target_id')||''),
          participant_id:String(fd.get('participant_id')||''),
          task_order:draftTasks.length,
          wave_type:String(fd.get('wave_type')||'real'),
          source_village_name:String(fd.get('source_village_name')||''),
          source_x:fd.get('source_x')===''?null:number(fd.get('source_x')),
          source_y:fd.get('source_y')===''?null:number(fd.get('source_y')),
          arena_level:number(fd.get('arena_level'),0),
          artifact_boots:String(fd.get('artifact_boots')||'none'),
          troop_snapshot:snapshot,
          dispatch_at:schedule.dispatchAt,
          arrival_at:schedule.arrivalAt,
          plan_payload:{...plan,...schedule.movement}
        });
        renderOperation();
        showStatus('任務列已加入草稿；按「儲存並發布任務清單」後才會同步給 Participant。','good');
      } else if (form.id === 'participantReportForm') {
        const profile = safeJsonObject(fd.get('profile_json'),'玩家／村莊資料');
        const army = safeJsonObject(fd.get('army_json'),'GT 兵力／TS 資料');
        profile.tribe = String(fd.get('tribe')||'germanic');
        profile.village_count = number(fd.get('village_count'),1);
        await rpc('pwp_participant_submit_report',{
          p_token:participantToken,p_profile:profile,p_army:army
        });
        await loadParticipant();
      } else if (form.matches('[data-task-report-form]')) {
        const taskId = form.getAttribute('data-task-report-form');
        await rpc('pwp_participant_submit_task_report',{
          p_token:participantToken,p_task_id:taskId,
          p_report:{notes:String(fd.get('notes')||''),updated_at:new Date().toISOString()}
        });
        await loadParticipant();
      }
    } catch (error) {
      showStatus(error.message || '操作失敗。','bad');
    }
  });

  app.addEventListener('click', async event => {
    const copyButton = event.target.closest('[data-copy]');
    if (copyButton) { await copy(copyButton.getAttribute('data-copy')); return; }
    const revokePlanner = event.target.closest('[data-revoke-planner]');
    if (revokePlanner) {
      if (!confirm('確定撤銷這位 Planner 的私人網址？所有後續存取會被拒絕。')) return;
      try { await rpc('pwp_owner_revoke_planner',{p_planner_id:revokePlanner.getAttribute('data-revoke-planner')}); await loadOwner(); }
      catch(error) { showStatus(error.message,'bad'); }
      return;
    }
    const revokeParticipant = event.target.closest('[data-revoke-participant]');
    if (revokeParticipant) {
      if (!confirm('確定撤銷這位 Participant 的專屬網址？')) return;
      try { await rpc('pwp_planner_revoke_participant',{p_token:currentPlannerToken,p_participant_id:revokeParticipant.getAttribute('data-revoke-participant')}); await openOperation(currentOperationId); }
      catch(error) { showStatus(error.message,'bad'); }
      return;
    }
    const open = event.target.closest('[data-open-operation]');
    if (open) { await openOperation(open.getAttribute('data-open-operation')); return; }
    const removeTask = event.target.closest('[data-remove-task]');
    if (removeTask) {
      draftTasks.splice(number(removeTask.getAttribute('data-remove-task')),1);
      draftTasks.forEach((task,index)=>task.task_order=index);
      renderOperation();
      showStatus('已從草稿移除這筆任務；按儲存後才會變更雲端資料。');
      return;
    }
    const deleteOperation = event.target.closest('[data-delete-operation]');
    if (deleteOperation) {
      if (!confirm('確定刪除這場作戰？目標、參與者、任務和私人網址都會被永久移除。')) return;
      try { await rpc('pwp_planner_delete_operation',{p_token:currentPlannerToken,p_operation_id:deleteOperation.getAttribute('data-delete-operation')}); await loadPlanner(); }
      catch(error) { showStatus(error.message,'bad'); }
      return;
    }
    const action = event.target.closest('[data-action]')?.getAttribute('data-action');
    if (!action) return;
    try {
      if (action === 'owner-refresh') await loadOwner();
      if (action === 'planner-refresh') await loadPlanner();
      if (action === 'sign-out') { await client.auth.signOut(); renderOwnerLogin('已登出。'); }
      if (action === 'planner-dashboard') await loadPlanner();
      if (action === 'preview-task-time') {
        const form = $('#addTaskForm');
        if (!form || !form.reportValidity()) return;
        const fd = new FormData(form);
        const snapshot = safeJsonObject(fd.get('troop_snapshot'),'兵力 JSON');
        const plan = safeJsonObject(fd.get('plan_payload'),'計畫備註 JSON');
        const schedule = buildTaskSchedule(fd,snapshot,plan);
        $('#taskDispatchPreview').value = schedule.dispatchLabel;
        $('#taskTravelSummary').textContent =
          '最慢兵種：' + schedule.movement.slowestUnitLabel
          + '（' + schedule.movement.unitSpeed + ' 格／小時）'
          + ' · 距離：' + schedule.movement.distance + ' 格'
          + ' · 行軍時間：' + schedule.movement.travelLabel
          + ' · 抵達：' + schedule.arrivalLabel;
        $('#taskTravelSummary').className = 'status good';
        showStatus('行軍試算完成，時間以 ' + currentOperation.operation.server_timezone + ' 伺服器時區顯示。','good');
      }
      if (action === 'parse-target-paste') {
        const parsed = parseVillageTargets($('#targetPaste')?.value || '');
        if (!parsed.length) throw new Error('找不到有效座標；請確認貼上的內容包含 (x|y)。');
        for (const target of parsed) {
          await rpc('pwp_planner_add_operation_target',{
            p_token:currentPlannerToken,p_operation_id:currentOperationId,
            p_target:target
          });
        }
        await openOperation(currentOperationId);
        showStatus('已解析並加入 ' + parsed.length + ' 個目標。請核對名稱與座標。','good');
      }
      if (action === 'add-saved-target') {
        const id = $('#savedTargetSelect')?.value;
        const saved = (currentOperation.saved_targets || []).find(item=>item.id===id);
        if (!saved) throw new Error('請先選擇已儲存的目標。');
        await rpc('pwp_planner_add_operation_target',{
          p_token:currentPlannerToken,
          p_operation_id:currentOperationId,
          p_target:{
            saved_target_id:saved.id,
            label:saved.label,
            player_name:saved.player_name,
            village_name:saved.village_name,
            x:saved.x,
            y:saved.y,
            population:saved.population,
            source_type:'saved_target'
          }
        });
        await openOperation(currentOperationId);
        showStatus('已從 Saved Targets 複用目標。','good');
      }
      if (action === 'save-target') {
        const form = $('#addTargetForm');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        const target = Object.fromEntries(fd.entries());
        target.x = number(target.x); target.y = number(target.y);
        target.population = target.population === '' ? null : number(target.population);
        const saved = await rpc('pwp_planner_create_saved_target',{p_token:currentPlannerToken,p_target:target});
        target.saved_target_id = saved.id;
        target.source_type='saved_target';
        await rpc('pwp_planner_add_operation_target',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,p_target:target
        });
        await openOperation(currentOperationId);
        showStatus('目標已加入作戰並保存至此 Planner 的 Saved Targets。','good');
      }
      if (action === 'save-tasks') {
        const payload = draftTasks.map((task,index)=>({...task,task_order:index}));
        const result = await rpc('pwp_planner_replace_tasks',{
          p_token:currentPlannerToken,p_operation_id:currentOperationId,p_tasks:payload
        });
        await openOperation(currentOperationId);
        showStatus('已儲存 ' + (result?.count ?? payload.length) + ' 筆任務，Participant 重新載入後即可看到指派內容。','good');
      }
    } catch(error) {
      showStatus(error.message || '操作失敗。','bad');
    }
  });

  client?.auth?.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && !location.hash) renderOwnerLogin('Owner session 已結束。');
  });

  init().catch(error => {
    shell('SYSTEM ERROR','無法載入作戰工作區','請重新整理後再試。',`<section class="panel"><div class="empty">${esc(error.message)}</div></section>`);
  });
})();