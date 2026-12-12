// V301：一鍵匯出工具箱完整個人資料（LocalStorage + 綠洲戰報 IndexedDB）。
(function(){
  'use strict';
  const btn=document.getElementById('v301-export-all');
  if(!btn)return;
  function readOasisIndexedDB(){
    return new Promise((resolve,reject)=>{
      if(!window.indexedDB){resolve([]);return;}
      const req=indexedDB.open('TravianOasisBattleDB',1);
      req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('reports'))db.createObjectStore('reports',{keyPath:'id'});};
      req.onsuccess=()=>{
        const db=req.result;
        if(!db.objectStoreNames.contains('reports')){db.close();resolve([]);return;}
        const tx=db.transaction('reports','readonly');
        const get=tx.objectStore('reports').getAll();
        get.onsuccess=()=>{const rows=get.result||[];db.close();resolve(rows);};
        get.onerror=()=>{const err=get.error||new Error('讀取綠洲戰報失敗');db.close();reject(err);};
      };
      req.onerror=()=>reject(req.error||new Error('無法開啟綠洲戰報資料庫'));
    });
  }
  btn.addEventListener('click',async()=>{
    const original=btn.textContent;
    btn.disabled=true;btn.textContent='正在整理資料…';
    try{
      const localData={};
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(!key||!key.startsWith('travian')||key==='travian_cloud_sync_meta_v291')continue;
        const raw=localStorage.getItem(key);
        try{localData[key]=JSON.parse(raw);}catch(e){localData[key]=raw;}
      }
      const oasisRecords=await readOasisIndexedDB();
      // IndexedDB 為綠洲戰報主資料庫；匯出時以它的最新內容覆蓋快取副本。
      if(Array.isArray(oasisRecords))localData.travian_oasis_battle_database_v1=oasisRecords;
      const payload={
        format:'travian-toolkit-full-backup',
        version:1,
        appVersion:'V515',
        exportedAt:new Date().toISOString(),
        summary:{localStorageKeys:Object.keys(localData).length,oasisBattleReports:oasisRecords.length},
        localStorage:localData,
        indexedDB:{TravianOasisBattleDB:{reports:oasisRecords}}
      };
      const json=JSON.stringify(payload,null,2);
      const blob=new Blob([json],{type:'application/json;charset=utf-8'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      const stamp=new Date().toISOString().replace(/[:.]/g,'-');
      a.href=url;a.download='Travian_Toolkit_Full_Backup_'+stamp+'.json';
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1500);
      const status=document.getElementById('v288-cloud-status');
      if(status)status.textContent='✓ 完整備份已匯出：'+Object.keys(localData).length+' 組資料，綠洲戰報 '+oasisRecords.length+' 筆。請確認 JSON 檔已下載並另存。';
      alert('完整備份匯出完成！\n\n資料組數：'+Object.keys(localData).length+'\n綠洲戰報：'+oasisRecords.length+' 筆\n\n請確認下載資料夾內有 JSON 檔，並另外保存一份。');
    }catch(err){
      alert('備份匯出失敗：'+(err&&err.message?err.message:err));
    }finally{btn.disabled=false;btn.textContent=original;}
  });
})();
