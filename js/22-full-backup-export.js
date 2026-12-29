// V799：完整個人資料備份只匯出目前仍使用的 LocalStorage 資料；舊綠洲戰報資料庫已退役。
(function(){
  'use strict';
  const btn=document.getElementById('v301-export-all');
  if(!btn)return;
  btn.addEventListener('click',async()=>{
    const original=btn.textContent;
    btn.disabled=true;btn.textContent='正在整理資料…';
    try{
      const localData={};
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(!key||!key.startsWith('travian')||
           key==='travian_cloud_sync_meta_v291'||
           key==='travian_oasis_battle_database_v1')continue;
        const raw=localStorage.getItem(key);
        try{localData[key]=JSON.parse(raw);}catch(e){localData[key]=raw;}
      }
      const payload={
        format:'travian-toolkit-full-backup',
        version:1,
        appVersion:'V799',
        exportedAt:new Date().toISOString(),
        summary:{localStorageKeys:Object.keys(localData).length},
        localStorage:localData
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
      if(status)status.textContent='✓ 完整備份已匯出：'+Object.keys(localData).length+' 組目前使用中的資料。';
      alert('完整備份匯出完成！\\n\\n資料組數：'+Object.keys(localData).length+'\\n\\n已排除已退役的舊綠洲戰報資料。請確認下載資料夾內有 JSON 檔，並另外保存一份。');
    }catch(err){
      alert('備份匯出失敗：'+(err&&err.message?err.message:err));
    }finally{btn.disabled=false;btn.textContent=original;}
  });
})();
