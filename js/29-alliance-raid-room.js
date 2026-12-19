/* V594 — Alliance shared raid rooms. Personal toolkit sync data stays isolated. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const panel=$('raidRoomPanel');
  if(!panel)return;

  const ACTIVE_ROOM_KEY='tt_alliance_raid_active_room_v594';
  const SHARED_VIEW_KEY='tt_alliance_raid_shared_view_v594';
  const client=window.__travianSupabaseClient||null;
  let currentUser=null;
  let rooms=[];
  let activeRoom=null;
  let isSharedView=false;
  let applyingRemote=false;
  let refreshBusy=false;
  let pendingSave=false;
  let saveTimer=null;
  let pollTimer=null;
  let lastSnapshotJson='';
  let currentStatus='';
  let statusIsError=false;

  const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,ch=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[ch]);
  const roomRows=payload=>Array.isArray(payload?.rows)?payload.rows:[];
  const snapshotFingerprint=payload=>JSON.stringify({
    version:Number(payload?.version)||1,
    rows:roomRows(payload),
    raidWaveLoadout:payload?.raidWaveLoadout||null,
    raidWaveSummary:payload?.raidWaveSummary||null
  });
  const rpcObject=data=>Array.isArray(data)?(data[0]||{}):(data||{});
  const isCommander=()=>!!activeRoom&&activeRoom.role==='commander';
  const isReadOnly=()=>!!activeRoom&&isSharedView&&!isCommander();

  function setStatus(message,isError=false){
    currentStatus=String(message||'');
    statusIsError=!!isError;
    const node=$('raidRoomStatus');
    if(node){
      node.textContent=currentStatus;
      node.classList.toggle('is-error',statusIsError);
      node.classList.toggle('is-success',!statusIsError&&!!currentStatus);
    }
  }
  function setBusy(value){
    ['raidRoomCreate','raidRoomJoin','raidRoomRefresh','raidRoomShowShared','raidRoomShowPersonal',
     'raidRoomCopyInvite','raidRoomLeave','raidRoomClose'].forEach(id=>{
      const node=$(id);
      if(node)node.disabled=!!value;
    });
  }
  function normaliseRoom(value){
    if(!value||!value.id)return null;
    return {
      id:String(value.id),
      room_name:String(value.room_name||'聯盟突襲計畫'),
      server_label:String(value.server_label||''),
      invite_code:value.invite_code?String(value.invite_code):'',
      role:value.role==='commander'?'commander':'member',
      task_payload:value.task_payload&&typeof value.task_payload==='object'
        ? value.task_payload:{version:1,rows:[]},
      updated_at:String(value.updated_at||''),
      member_count:Math.max(1,Number(value.member_count)||1)
    };
  }
  function persistRoomPreference(){
    try{
      if(activeRoom)localStorage.setItem(ACTIVE_ROOM_KEY,activeRoom.id);
      else localStorage.removeItem(ACTIVE_ROOM_KEY);
      localStorage.setItem(SHARED_VIEW_KEY,isSharedView?'1':'0');
    }catch(e){}
  }
  function setSharedViewClass(){
    const page=$('attackTimerPage');
    if(page){
      page.classList.toggle('raid-room-shared-view',isSharedView);
      page.classList.toggle('raid-room-readonly',isReadOnly());
    }
    persistRoomPreference();
    renderPanel();
  }
  function renderPanel(){
    const loggedIn=!!currentUser;
    $('raidRoomAuthHint').hidden=loggedIn;
    $('raidRoomActions').hidden=!loggedIn;
    $('raidRoomCurrent').hidden=!activeRoom;
    $('raidRoomCreate').disabled=!loggedIn||!!(activeRoom&&isSharedView)||!client;
    $('raidRoomJoin').disabled=!loggedIn||!client;

    if(!loggedIn){
      $('raidRoomAuthHint').textContent=client
        ? '請先使用頁面上方「雲端同步」登入／註冊。每位盟友使用自己的帳號，不需要共用你的帳密。'
        : '雲端服務尚未載入，請確認網路連線後重新整理。';
    }
    if(activeRoom){
      $('raidRoomCurrentName').textContent=activeRoom.room_name;
      $('raidRoomCurrentServer').textContent=activeRoom.server_label||'未指定伺服器';
      $('raidRoomCurrentRole').textContent=isCommander()?'指揮官／可編輯':'盟友／唯讀';
      $('raidRoomMemberCount').textContent=String(activeRoom.member_count);
      $('raidRoomInviteCode').textContent=isCommander()?activeRoom.invite_code:'加入成功';
      $('raidRoomInviteWrap').hidden=!isCommander();
      $('raidRoomCopyInvite').hidden=!isCommander();
      $('raidRoomClose').hidden=!isCommander();
      $('raidRoomLeave').hidden=isCommander();
      $('raidRoomShowShared').hidden=isSharedView;
      $('raidRoomShowPersonal').hidden=!isSharedView;
      $('raidRoomViewState').textContent=isSharedView
        ? (isCommander()?'目前正在編輯並發布共用任務':'目前正在查看指揮官發布的共用任務')
        : '目前顯示個人任務；按「顯示共用計畫」切換至聯盟任務。';
    }
    const select=$('raidRoomSelect');
    if(select){
      const selected=activeRoom?.id||'';
      select.innerHTML='<option value="">選擇已加入的突襲室…</option>'+
        rooms.map(room=>'<option value="'+escapeHtml(room.id)+'">'+
          escapeHtml(room.room_name)+'（'+(room.role==='commander'?'指揮官':'盟友')+'）</option>').join('');
      select.value=selected;
      select.hidden=rooms.length<2;
    }
    const info=$('raidRoomStatus');
    if(info){
      info.textContent=currentStatus;
      info.classList.toggle('is-error',statusIsError);
      info.classList.toggle('is-success',!statusIsError&&!!currentStatus);
    }
  }
  function showMigrationHint(error){
    const message=String(error?.message||error||'');
    if(/function .* does not exist|could not find the function|relation .* does not exist|schema cache/i.test(message)){
      setStatus('共用突襲室資料庫尚未啟用。請由管理者在 Supabase SQL Editor 執行專案中的 supabase/migrations/202612190001_travian_raid_rooms.sql，完成後重新整理。',true);
    }else{
      setStatus('共用突襲室操作失敗：'+message,true);
    }
  }
  function applyRoomSnapshot(room){
    if(typeof window.__travianApplyRaidRoomTasks!=='function'){
      setStatus('突襲計畫模組尚未就緒，請重新整理頁面。',true);
      return false;
    }
    // 先切換權限狀態，再 render；否則盟友第一次載入會短暫取得指揮官操作按鈕。
    activeRoom=room;
    isSharedView=true;
    applyingRemote=true;
    try{
      const ok=window.__travianApplyRaidRoomTasks(room.task_payload||{version:1,rows:[]});
      if(!ok)throw new Error('共用任務資料格式不正確。');
      lastSnapshotJson=snapshotFingerprint(room.task_payload||{version:1,rows:[]});
      pendingSave=false;
      setSharedViewClass();
      return true;
    }catch(e){
      isSharedView=false;
      activeRoom=room;
      setStatus('載入共用任務失敗：'+(e.message||e),true);
      return false;
    }finally{
      applyingRemote=false;
    }
  }
  function restorePersonalTasks(){
    isSharedView=false;
    pendingSave=false;
    if(typeof window.__travianExitRaidRoomView==='function'){
      window.__travianExitRaidRoomView();
    }
    setSharedViewClass();
  }
  async function getSession(){
    if(!client)return null;
    const {data,error}=await client.auth.getSession();
    if(error)throw error;
    return data?.session?.user||null;
  }
  async function fetchRooms({quiet=false}={}){
    if(!client||!currentUser)return [];
    const {data,error}=await client.rpc('list_travian_raid_rooms');
    if(error)throw error;
    const list=(Array.isArray(data)?data:[]).map(normaliseRoom).filter(Boolean);
    rooms=list;

    const oldId=activeRoom?.id||(()=>{try{return localStorage.getItem(ACTIVE_ROOM_KEY)||'';}catch(e){return '';}})();
    if(oldId){
      const fresh=list.find(room=>room.id===oldId);
      if(!fresh){
        if(activeRoom&&isSharedView)restorePersonalTasks();
        activeRoom=null;
        persistRoomPreference();
        if(!quiet)setStatus('此帳號已不在原突襲室內，已切回個人任務。',true);
      }else if(activeRoom&&isSharedView){
        const freshJson=snapshotFingerprint(fresh.task_payload||{version:1,rows:[]});
        const oldJson=snapshotFingerprint(activeRoom.task_payload||{version:1,rows:[]});
        activeRoom=fresh;
        if(freshJson!==oldJson&&freshJson!==lastSnapshotJson&&!pendingSave){
          applyRoomSnapshot(fresh);
          if(!quiet)setStatus('已收到指揮官更新的共用任務。');
        }
      }else if(!activeRoom){
        activeRoom=fresh;
        const showShared=(()=>{try{return localStorage.getItem(SHARED_VIEW_KEY)!=='0';}catch(e){return true;}})();
        if(showShared)applyRoomSnapshot(fresh);
      }else{
        activeRoom=fresh;
      }
    }
    renderPanel();
    return list;
  }
  async function refreshRooms({quiet=false}={}){
    if(refreshBusy)return;
    refreshBusy=true;
    try{
      if(!client){
        currentUser=null;
        renderPanel();
        return;
      }
      currentUser=await getSession();
      if(!currentUser){
        if(activeRoom&&isSharedView)restorePersonalTasks();
        activeRoom=null;
        rooms=[];
        persistRoomPreference();
        setStatus('登入 Toolkit 雲端帳號後，即可建立或加入聯盟突襲室。');
        renderPanel();
        return;
      }
      await fetchRooms({quiet});
      if(!rooms.length&&!activeRoom){
        if(!quiet)setStatus('已登入。建立突襲室，或輸入指揮官提供的 12 位邀請碼加入。');
      }else if(!currentStatus&&!quiet){
        setStatus('共用突襲室已就緒；任務約每 5 秒自動同步。');
      }
    }catch(e){
      showMigrationHint(e);
      renderPanel();
    }finally{
      refreshBusy=false;
    }
  }
  async function activateRoom(roomId){
    const room=rooms.find(item=>item.id===roomId);
    if(!room)return;
    if(applyRoomSnapshot(room)){
      setStatus('已切換至「'+room.room_name+'」共用任務。任務約每 5 秒同步一次。');
      persistRoomPreference();
    }
  }
  async function saveRoomSnapshot(payload){
    if(!activeRoom||!isSharedView||!isCommander()||applyingRemote||!client)return;
    const roomId=activeRoom.id;
    const json=snapshotFingerprint(payload||{version:1,rows:[]});
    if(json===lastSnapshotJson)return;
    pendingSave=true;
    clearTimeout(saveTimer);
    saveTimer=setTimeout(async()=>{
      try{
        const {data,error}=await client.rpc('save_travian_raid_room_tasks',{
          p_room_id:roomId,
          p_task_payload:payload||{version:1,rows:[]}
        });
        if(error)throw error;
        const result=rpcObject(data);
        if(!activeRoom||activeRoom.id!==roomId)return;
        activeRoom.updated_at=String(result.updated_at||new Date().toISOString());
        activeRoom.task_payload=payload||{version:1,rows:[]};
        lastSnapshotJson=json;
        setStatus('✓ 共用任務已更新 · '+roomRows(payload).length+' 筆任務');
      }catch(e){
        showMigrationHint(e);
      }finally{
        pendingSave=false;
        renderPanel();
      }
    },550);
  }
  function onRowsChanged(payload){
    if(!isSharedView||!isCommander()||applyingRemote)return;
    saveRoomSnapshot(payload||window.__travianGetAttackTaskSnapshot?.());
  }
  async function createRoom(){
    if(!client||!currentUser)return;
    if(isSharedView){
      setStatus('請先回到個人任務，再建立新的共用突襲室。',true);
      return;
    }
    const roomName=String($('raidRoomName').value||'').trim();
    const serverLabel=String($('raidRoomServer').value||'').trim();
    if(!roomName){
      setStatus('請輸入突襲室名稱。',true);
      $('raidRoomName').focus();
      return;
    }
    setBusy(true);
    try{
      const {data,error}=await client.rpc('create_travian_raid_room',{
        p_room_name:roomName,
        p_server_label:serverLabel
      });
      if(error)throw error;
      const room=normaliseRoom(rpcObject(data));
      if(!room)throw new Error('伺服器沒有回傳有效的突襲室資料。');
      rooms=[room,...rooms.filter(item=>item.id!==room.id)];
      activeRoom=room;
      const snapshot=window.__travianGetAttackTaskSnapshot?.()||{version:1,savedAt:new Date().toISOString(),rows:[]};
      room.task_payload=snapshot;
      applyRoomSnapshot(room);
      const {data:saveData,error:saveError}=await client.rpc('save_travian_raid_room_tasks',{
        p_room_id:room.id,p_task_payload:snapshot
      });
      if(saveError)throw saveError;
      const saved=rpcObject(saveData);
      activeRoom.updated_at=String(saved.updated_at||new Date().toISOString());
      lastSnapshotJson=snapshotFingerprint(snapshot);
      setStatus('✓ 已建立突襲室「'+room.room_name+'」，目前 '+roomRows(snapshot).length+' 筆任務已發布。邀請盟友使用 12 位代碼加入。');
      await fetchRooms({quiet:true});
    }catch(e){
      showMigrationHint(e);
    }finally{
      setBusy(false);
      renderPanel();
    }
  }
  async function joinRoom(){
    if(!client||!currentUser)return;
    const code=String($('raidRoomInvite').value||'').trim().toUpperCase();
    if(!/^[A-Z0-9]{12}$/.test(code)){
      setStatus('邀請碼格式錯誤，請輸入 12 位英數字代碼。',true);
      $('raidRoomInvite').focus();
      return;
    }
    setBusy(true);
    try{
      const {data,error}=await client.rpc('join_travian_raid_room',{p_invite_code:code});
      if(error)throw error;
      const room=normaliseRoom(rpcObject(data));
      if(!room)throw new Error('找不到有效的突襲室。');
      rooms=[room,...rooms.filter(item=>item.id!==room.id)];
      activeRoom=room;
      $('raidRoomInvite').value='';
      applyRoomSnapshot(room);
      setStatus('✓ 已加入「'+room.room_name+'」，目前以唯讀方式查看指揮官的共用任務。');
      persistRoomPreference();
      renderPanel();
    }catch(e){
      showMigrationHint(e);
    }finally{
      setBusy(false);
    }
  }
  async function copyInvite(){
    if(!activeRoom||!isCommander()||!activeRoom.invite_code)return;
    const url=new URL(window.location.href);
    url.searchParams.set('raid',activeRoom.invite_code);
    const message='Travian Toolkit 聯盟突襲室：'+activeRoom.room_name+'\n加入代碼：'+activeRoom.invite_code+'\n加入連結：'+url.toString();
    try{
      await navigator.clipboard.writeText(message);
      setStatus('已複製突襲室邀請碼與連結。');
    }catch(e){
      setStatus('無法使用剪貼簿，請手動複製邀請碼：'+activeRoom.invite_code,true);
    }
  }
  async function leaveRoom(){
    if(!activeRoom||isCommander())return;
    if(!confirm('確定退出「'+activeRoom.room_name+'」？退出後將無法再查看共用任務，除非重新輸入邀請碼。'))return;
    setBusy(true);
    try{
      const {error}=await client.rpc('leave_travian_raid_room',{p_room_id:activeRoom.id});
      if(error)throw error;
      const id=activeRoom.id;
      rooms=rooms.filter(room=>room.id!==id);
      activeRoom=null;
      restorePersonalTasks();
      persistRoomPreference();
      setStatus('已退出突襲室，已切回個人任務。');
      renderPanel();
    }catch(e){
      showMigrationHint(e);
    }finally{setBusy(false);}
  }
  async function closeRoom(){
    if(!activeRoom||!isCommander())return;
    if(!confirm('確定結束「'+activeRoom.room_name+'」？全體盟友將無法再查看此突襲室。'))return;
    setBusy(true);
    try{
      const {error}=await client.rpc('close_travian_raid_room',{p_room_id:activeRoom.id});
      if(error)throw error;
      const id=activeRoom.id;
      rooms=rooms.filter(room=>room.id!==id);
      activeRoom=null;
      restorePersonalTasks();
      persistRoomPreference();
      setStatus('突襲室已結束；所有盟友的共用檢視已失效。');
      renderPanel();
    }catch(e){
      showMigrationHint(e);
    }finally{setBusy(false);}
  }
  function init(){
    window.__travianRaidRoomIsActive=()=>!!activeRoom&&isSharedView;
    window.__travianRaidRoomIsReadOnly=()=>isReadOnly();
    window.__travianRaidRoomTasksChanged=payload=>onRowsChanged(payload);
    window.__travianRaidRoomOnRowsRendered=()=>onRowsChanged(window.__travianGetAttackTaskSnapshot?.());

    $('raidRoomCreate')?.addEventListener('click',createRoom);
    $('raidRoomJoin')?.addEventListener('click',joinRoom);
    $('raidRoomRefresh')?.addEventListener('click',()=>refreshRooms({quiet:false}));
    $('raidRoomSelect')?.addEventListener('change',event=>{
      if(event.target.value)activateRoom(event.target.value);
    });
    $('raidRoomShowShared')?.addEventListener('click',()=>{
      if(activeRoom)activateRoom(activeRoom.id);
    });
    $('raidRoomShowPersonal')?.addEventListener('click',()=>{
      restorePersonalTasks();
      setStatus('已切回個人任務；共用突襲室仍保留並持續接收更新。');
    });
    $('raidRoomCopyInvite')?.addEventListener('click',copyInvite);
    $('raidRoomLeave')?.addEventListener('click',leaveRoom);
    $('raidRoomClose')?.addEventListener('click',closeRoom);
    $('raidRoomInvite')?.addEventListener('keydown',event=>{
      if(event.key==='Enter')joinRoom();
    });

    const queryCode=new URLSearchParams(window.location.search).get('raid');
    if(queryCode&&$('raidRoomInvite')){
      $('raidRoomInvite').value=queryCode.toUpperCase();
      setStatus('已讀取邀請連結；登入後按「使用邀請碼加入」即可加入。');
    }

    if(client?.auth?.onAuthStateChange){
      client.auth.onAuthStateChange((_event,session)=>{
        const nextUser=session?.user||null;
        const previousId=currentUser?.id||'';
        const nextId=nextUser?.id||'';
        currentUser=nextUser;
        if(previousId!==nextId){
          // 任何帳號切換都先還原本機私人任務，避免上一個帳號的共用資料殘留。
          if(activeRoom&&isSharedView)restorePersonalTasks();
          activeRoom=null;rooms=[];persistRoomPreference();
          refreshRooms({quiet:false});
        }
      });
    }
    renderPanel();
    refreshRooms({quiet:false});
    pollTimer=setInterval(()=>{
      if(document.visibilityState!=='hidden'&&currentUser)refreshRooms({quiet:true});
    },5000);
  }
  init();
})();
