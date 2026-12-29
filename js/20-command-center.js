(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const safeArray=key=>{try{const v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v:[]}catch(e){return[]}};
  const fmt=n=>Number(n||0).toLocaleString('en-US');
  const set=(id,value)=>{const el=$(id);if(el)el.textContent=value};
  function refresh(){
    const memoir=safeArray('travian_battle_memoir_v1');
    const oasisRoster=safeArray('travianToolkitOasisCoordinateRosterV1');
    const training=safeArray('travian_training_history_v89');
    const attackReports=memoir.filter(r=>(r.battleRole||'attack')==='attack'&&Number(r.attackPower)>0);
    const power=attackReports.reduce((sum,r)=>sum+(Number(r.attackPower)||0),0);
    set('ttMetricReports',fmt(memoir.length));
    set('ttMetricOasis',fmt(oasisRoster.length));
    set('ttMetricTraining',fmt(training.length));
    // 戰績統計：沿用回憶錄中的攻守辨識、結果判斷與五分鐘戰役合併規則。
    const isDefense=r=>r.battleRole==='defense'||(r.defenderNames||[]).some(x=>/HowardSN/i.test(x));
    const reportOutcome=r=>{
      const evidence=((Array.isArray(r.infoLines)?r.infoLines:[]).join('\n')+'\n'+String(r.raw||'')).replace(/\s+/g,' ');
      if(/攻擊者的軍隊都未回歸|攻擊者軍隊都未回歸|所有攻擊部隊都未回歸|攻擊部隊全軍覆沒/.test(evidence))return 'wall';
      const buildingSuccess=(r.buildings||[]).some(x=>x.result==='被摧毀'||/遭到損壞|由等級\s*\d+\s*至\s*\d+/.test(x.text||''));
      const loot=r.loot||{};
      const looted=['wood','clay','iron','crop'].some(k=>Number(loot[k]||0)>0);
      if(buildingSuccess||looted||Number(r.defenderResourceLoss||0)>0)return 'win';
      return 'unknown';
    };
    const campaignKey=r=>[
      String(r.attacker||'').trim().toLowerCase(),
      String(r.attackerVillage||'').trim().toLowerCase(),
      (r.defenderNames||[]).map(x=>String(x).trim().replace(/\s+/g,' ').toLowerCase()).sort().join('|')
    ].join('||');
    const sorted=[...memoir].sort((a,b)=>String(a.date||a.createdAt||'').localeCompare(String(b.date||b.createdAt||'')));
    const campaigns=[];
    sorted.forEach(r=>{
      const ts=Date.parse(r.date||r.createdAt||'');
      const key=campaignKey(r);
      let target=null;
      if(Number.isFinite(ts)){
        for(let i=campaigns.length-1;i>=0;i--){
          const c=campaigns[i]; if(c.key!==key)continue;
          const last=Date.parse(c.items[c.items.length-1].date||c.items[c.items.length-1].createdAt||'');
          if(Number.isFinite(last)&&Math.abs(ts-last)<=5*60*1000){target=c;break;}
        }
      }
      if(!target){target={key,items:[]};campaigns.push(target);}
      target.items.push(r);
    });
    const attackWins=campaigns.filter(c=>!c.items.some(isDefense)&&c.items.every(r=>reportOutcome(r)==='win')).length;
    const defenseWins=memoir.filter(r=>isDefense(r)&&reportOutcome(r)==='wall').length;
    const destroyed=new Set();
    campaigns.forEach(c=>c.items.forEach(r=>(r.buildings||[]).filter(x=>x.result==='被摧毀').forEach(x=>{
      destroyed.add([c.key,String(x.building||''),String(x.level??'')].join('::'));
    })));
    set('ttMetricAttackWins',fmt(attackWins));
    set('ttMetricDefenseWins',fmt(defenseWins));
    set('ttMetricBuildings',fmt(destroyed.size));
    // Travian 兵力表：第 1 列為戰前／出征數量，第 2 列為陣亡數量；
    // 第 3 列為戰後剩餘／其他顯示列，不可拿第 2 列當存活數再相減。
    // 敵軍陣亡直接加總第 2 列；防守報告各援軍組分開加總，不跨波累加戰前快照。
    const sumCasualties=groups=>(groups||[]).reduce((total,g)=>{
      const losses=g.rows?.[1];
      if(!Array.isArray(losses))return total;
      return total+losses.reduce((n,count)=>n+Math.max(0,Number(count||0)),0);
    },0);
    const enemyDeaths=memoir.reduce((total,r)=>{
      const enemyGroups=isDefense(r)?(r.attackerGroups||[]):(r.defenderGroups||[]);
      return total+sumCasualties(enemyGroups);
    },0);
    set('ttMetricEnemyDeaths',fmt(enemyDeaths));


    set('ttMetricPower',power?fmt(power):'—');
    const latest=memoir.filter(r=>r.date||r.dateText).sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||'')))[0];
    const box=$('ttLatestReport');
    if(box){
      const title=latest?(latest.title||`${latest.attacker||'未辨識攻擊者'} 攻擊紀錄`):'尚無戰報資料';
      const date=latest?(latest.dateText||latest.date||''):'';
      box.innerHTML='<span class="tt-latest-label">最近戰報</span><b title="'+String(title).replace(/["<>]/g,'')+'">'+String(title).replace(/[<>&"]/g,'')+'</b>'+(date?'<span>'+String(date).replace(/[<>&"]/g,'')+'</span>':'');
    }
    set('ttDashboardStatus','已讀取本機資料 · '+new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'}));
  }
  // V299：提供雲端同步完成後即時重算首頁儀表板的入口。
  window.__refreshTravianDashboard = refresh;
  document.addEventListener('DOMContentLoaded',()=>{
    refresh();
    $('ttDashboardRefresh')?.addEventListener('click',refresh);
    window.addEventListener('storage',refresh);
  });
})();
