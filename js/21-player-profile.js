(()=>{
const KEY='travian_player_profile_v1', $=id=>document.getElementById(id);
const fmt=n=>n==null?'—':Number(n).toLocaleString('en-US');
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=t=>String(t||'').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\uFEFF]/g,'').replace(/[−–]/g,'-').replace(/\r/g,'');
let data={};
try{data=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){}
function save(){localStorage.setItem(KEY,JSON.stringify(data));}
function parse(raw){
 // V579：完整玩家頁會把最後一個導覽連結放在「概要」之前；
 // 真正帳號名稱位於「概要 → 個人資料 → 帳號名稱 → 詳細資料」。
 // 優先讀取個人資料區塊，僅對舊版格式保留原本的概要前名稱回退。
 // 同時正規化 Unicode 負號／全形分隔符，避免座標遺漏。
 const t=clean(raw).replace(/[\u2212\uFE63\uFF0D]/g,'-').replace(/[\uFF5C]/g,'|');
 const lines=t.split('\n').map(x=>x.trim()).filter(Boolean);
 const result={}, found=[];
 function grab(k,re){const m=t.match(re);if(m){result[k]=Number(m[1].replace(/,/g,''));found.push(k);}}
 const overviewIndex=lines.findIndex(x=>/^概要$/.test(x));
 const detailIndex=lines.findIndex(x=>/^詳細資料\\s*[：:]?$/.test(x));
 // In the current Travian copy format the last navigation link appears
 // immediately before 概要. The account name is inside:
 // 概要 → 個人資料 → HowardSN → 詳細資料.
 const personalIndex=lines.findIndex((x,i)=>
  i>overviewIndex && i<detailIndex && /^(個人資料|個人资料)$/.test(x)
 );
 const nameCandidate=personalIndex>=0
  ? lines.slice(personalIndex+1,detailIndex).find(x=>x && !/^(privacy settings|概要|個人資料|詳細資料)$/i.test(x))||''
  : (overviewIndex>0?lines[overviewIndex-1]:'');
 const isValidPlayerName=name=>{
  const value=clean(name);
  if(!value || value.length>50 || /^[\d,\s]+$/.test(value))return false;
  if(/^(privacy settings|隱私設定|settings|概要|個人資料|詳細資料|切換為代管的頭像|英雄|伺服器標準時間|聯盟旗幟|大地圖|連結列表|報告|任務概覽)$/i.test(value))return false;
  if(/[()|]/.test(value))return false;
  return true;
 };
 if(isValidPlayerName(nameCandidate)){result.name=nameCandidate;found.push('name');}
 const tribe=t.match(/種族\s*[：:]\s*(日耳曼人|高盧人|羅馬人)/);if(tribe){result.tribe=tribe[1];found.push('tribe');}
 const alliance=t.match(/公會\s*[：:]\s*([^\n]+)/);if(alliance){result.alliance=alliance[1].trim();found.push('alliance');}
 grab('villageCount',/村莊\s*[：:]\s*(\d+)/);
 grab('days',/遊戲天數\s*[：:]\s*(\d+)/);
 const ranks=[
 ['population','rankPopulation',/人口\s+([\d,]+)\s+([\d,]+)\s*人口/],
 ['attackPoints','rankAttack',/攻擊者\s+([\d,]+)\s+([\d,]+)\s*點數/],
 ['defensePoints','rankDefense',/防禦者\s+([\d,]+)\s+([\d,]+)\s*點數/],
 ['heroXp','heroLevel',/英雄等級\s+([\d,]+)\s+([\d,]+)\s*經驗/]
 ];
 for(const [val,rank,re] of ranks){const m=t.match(re);if(m){result[rank]=Number(m[1].replace(/,/g,''));result[val]=Number(m[2].replace(/,/g,''));found.push(rank,val);}}
 const coord=/\(\s*(-?\d+)\s*\|\s*(-?\d+)\s*\)/;
 const villages=[];
 let villageStart=lines.findIndex(x=>x.includes('村莊名字'));
 if(villageStart>=0){
   const stop=lines.findIndex((x,i)=>i>villageStart && /^(任務概覽|首頁 Discord|©|隱私設定|Privacy settings)$/.test(x));
   const segment=lines.slice(villageStart+1,stop<0?lines.length:stop);
   for(let i=0;i<segment.length;i++){
     const cm=segment[i].match(coord);
     if(!cm)continue;
     let pop=null, name=null;
     const pre=segment[i].slice(0,segment[i].indexOf('(')).trim();
     const pm=pre.match(/([\d,]+)\s*$/);
     if(pm)pop=Number(pm[1].replace(/,/g,''));
     if(pop==null && i>0 && /^[\d,]+$/.test(segment[i-1]))pop=Number(segment[i-1].replace(/,/g,''));
     let j=i-(pop!=null && i>0 && /^[\d,]+$/.test(segment[i-1])?2:1);
     while(j>=0 && /^\(.*\)$/.test(segment[j]))j--;
     if(j>=0)name=segment[j].trim();
     if(name && pop!=null && !/^(坐標|座標|綠州|村莊名字)/.test(name)){
       villages.push([name,pop,cm[1]+'|'+cm[2]]);
     }
   }
 }
 if(villages.length){result.villages=villages;found.push('villages');}
 const bioStart=lines.findIndex(x=>x==='Howard & Showting');
 if(bioStart>=0){
  let bioEnd=lines.findIndex((x,i)=>i>bioStart && (/^medal/i.test(x)||x.includes('村莊名字')));
  if(bioEnd<0)bioEnd=lines.length;
  const bio=lines.slice(bioStart,bioEnd).filter(x=>!/^medal/i.test(x)).join('\n');
  if(bio){result.bio=bio;found.push('bio');}
 }
 if(!found.some(k=>['rankPopulation','rankAttack','rankDefense','heroLevel','villages'].includes(k)))throw Error('沒有辨識到排名或村莊清單，請貼上完整玩家個人資料。');
 return {result,found};
}
function render(){
 $('ppHeroName').textContent='⚔️ '+(data.name||'HowardSN');
 $('ppHeroMeta').textContent=[data.tribe,data.alliance,data.villageCount!=null?fmt(data.villageCount)+' 座村莊':null,data.days!=null?'遊戲第 '+fmt(data.days)+' 天':null].filter(Boolean).join(' · ');
 $('ppHeroPopulation').textContent=fmt(data.population);
 for(const [id,key] of [['ppRankPopulation','rankPopulation'],['ppRankAttack','rankAttack'],['ppRankDefense','rankDefense'],['ppHeroLevel','heroLevel']])$(id).textContent=fmt(data[key]);
 for(const [id,key,suffix] of [['ppPopPoints','population',' 人口'],['ppAttackPoints','attackPoints',' 點數'],['ppDefensePoints','defensePoints',' 點數'],['ppHeroXp','heroXp',' 經驗']])$(id).textContent=fmt(data[key])+suffix;
 $('ppUpdated').textContent=data.updatedAt?'更新：'+data.updatedAt:'尚未更新';
 const villages=Array.isArray(data.villages)?[...data.villages].sort((a,b)=>b[1]-a[1]):[];
 $('ppVillageCountLabel').textContent='('+villages.length+')';
 $('ppVillageRows').innerHTML=villages.length?villages.map(v=>'<tr><td>'+escapeHtml(v[0])+'</td><td>'+fmt(v[1])+'</td><td>'+escapeHtml(v[2])+'</td></tr>').join(''):'<tr><td colspan="3">尚無村莊資料</td></tr>';
 $('ppBioDisplay').textContent=data.bio||'尚未匯入個人介紹';
 const history=Array.isArray(data.history)?data.history:[];
 $('ppHistory').innerHTML=history.length?[...history].reverse().map(h=>'<div class="pp-history-item"><strong>'+escapeHtml(h.date)+'</strong><div class="pp-history-values"><span>人口 '+fmt(h.population)+'</span><span>攻擊排名 #'+fmt(h.rankAttack)+'</span><span>防禦排名 #'+fmt(h.rankDefense)+'</span><span>英雄 Lv.'+fmt(h.heroLevel)+'</span><span>'+fmt(h.villageCount)+' 村</span></div></div>').join(''):'<div class="pp-empty">尚無成長紀錄</div>';
}
$('ppParseBtn').addEventListener('click',()=>{
 try{
  const {result,found}=parse($('ppRawPaste').value);
  data={...data,...result};
  data.updatedAt=new Date().toLocaleString('zh-TW');
  data.history=Array.isArray(data.history)?data.history:[];
  const snap={date:data.updatedAt,population:data.population,rankAttack:data.rankAttack,rankDefense:data.rankDefense,heroLevel:data.heroLevel,villageCount:data.villageCount};
  if(found.some(k=>['rankPopulation','rankAttack','rankDefense','heroLevel','population'].includes(k)))data.history.push(snap);
  save();render();
  $('ppStatus').textContent='✓ 已解析玩家：'+(result.name||data.name||'玩家')+'；更新欄位：'+found.join('、')+(result.villages?'；辨識 '+result.villages.length+' 座村莊':'');
  $('ppRawPaste').value='';
 }catch(e){$('ppStatus').textContent='⚠️ '+e.message;}
});
$('ppClearBtn').addEventListener('click',()=>{$('ppRawPaste').value='';$('ppStatus').textContent='已清空貼上文字，既有紀錄保留。';});
$('ppExportBtn').addEventListener('click',()=>{
 const blob=new Blob([JSON.stringify({type:'travian-player-profile',version:1,exportedAt:new Date().toISOString(),profile:data},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='travian-player-profile-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
});
$('ppImportBtn').addEventListener('click',()=>$('ppImportFile').click());
$('ppImportFile').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{
  const parsed=JSON.parse(await file.text());
  if(parsed.type!=='travian-player-profile'||!parsed.profile||typeof parsed.profile!=='object'||Array.isArray(parsed.profile))throw Error('這不是玩家檔案備份 JSON。');
  if(!confirm('確定以 JSON 備份覆蓋目前玩家檔案與成長紀錄？'))return;
  data=parsed.profile;save();render();$('ppStatus').textContent='✓ 已還原玩家檔案 JSON。';
 }catch(err){$('ppStatus').textContent='⚠️ 匯入失敗：'+err.message;}finally{e.target.value='';}
});
render();
})();
