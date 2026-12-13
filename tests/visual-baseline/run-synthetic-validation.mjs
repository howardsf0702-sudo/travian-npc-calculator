import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';
import { battleReport, enemyPaste, enemySeed, identities, npc, oasisBattleReport, oasisCases, oasisText, profileText, training, waveScenarios } from '../fixtures/visual-baseline/synthetic-fixtures.mjs';

const port = Number(process.env.TT_PREVIEW_PORT || 4174);
const origin = `http://127.0.0.1:${port}`;
const baseURL = `${origin}/travian-toolkit/`;
const server = spawn(process.execPath, ['tools/preview/server.mjs'], {
  cwd: process.cwd(), windowsHide: true,
  env: {...process.env, TT_PREVIEW_PORT: String(port)}, stdio: 'ignore'
});
const allResults = [];

async function waitForServer(){
  for(let i=0;i<80;i++){
    try{const r=await fetch(`${baseURL}version.json`);if(r.ok)return;}
    catch{}
    await delay(150);
  }
  throw new Error(`唯讀 Preview Server 未在 ${baseURL} 就緒`);
}

async function isolated(name, action){
  const context = await browser.newContext({serviceWorkers:'block', viewport:{width:1440,height:900}, storageState:{cookies:[],origins:[]}});
  const blocked=[]; const pageErrors=[]; const consoleErrors=[];
  await context.addInitScript(()=>{window.open=()=>null;});
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    const local=url.origin===origin;
    const bundle=url.pathname.endsWith('/data/oasis-battle-reports-v287.js');
    if(local&&!bundle){await route.continue();return;}
    blocked.push({url:url.href,reason:bundle?'synthetic-runner blocks bundled battle dataset':'external network disabled'});
    await route.abort('blockedbyclient');
  });
  const page=await context.newPage();
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
  try{
    await page.goto(baseURL,{waitUntil:'domcontentloaded',timeout:30000});
    await page.waitForSelector('#npcPage');
    await page.waitForTimeout(350);
    const details=await action(page);
    allResults.push({feature:name,status:details?.pass?'通過':'未通過',details,blockedRequests:blocked,pageErrors,consoleErrors});
  }catch(e){allResults.push({feature:name,status:'未通過',error:e.message,blockedRequests:blocked,pageErrors,consoleErrors});}
  finally{await context.close();}
}

async function openTab(page,id){
  const tab=page.locator(`.tool-tab[data-page="${id}"]`).first();
  if(await tab.count())await tab.click();
  else await page.locator(`#${id}`).evaluate(el=>el.classList.add('active'));
}

async function setFutureArrivalDate(page,daysAhead=3){
  const arrivalDate=new Date(Date.now()+daysAhead*86400000).toISOString().slice(0,10);
  await page.locator('#atkArrivalDate').fill(arrivalDate);
  return arrivalDate;
}

let browser;
try{
  browser=await chromium.launch({headless:true});
  await waitForServer();

  await isolated('NPC 資源計算',async page=>{
    await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify({w:19000,c:28000,i:20000,g:value})),{key:'travian_training_available_resources_v1',value:npc.trainingCropDecoy});
    await page.reload({waitUntil:'domcontentloaded'});
    for(const [id,value] of Object.entries(npc.budget))await page.locator(`#${({w:'wood',c:'clay',i:'iron',g:'grain'})[id]}`).fill(String(value));
    for(const [unit,count] of Object.entries(npc.units)){
      const row=page.locator(`.unitrow[data-k="${unit}"]`);
      await row.locator('.check').check();
    }
    await page.locator('#calc').click();
    await page.waitForTimeout(100);
    const got=await page.evaluate(()=>({grain:document.querySelector('#grain')?.value,snapshot:JSON.parse(localStorage.getItem('travian_inputs')||'null'),trainingStock:JSON.parse(localStorage.getItem('travian_training_available_resources_v1')||'null'),result:document.querySelector('#result')?.innerText,status:document.querySelector('#status')?.innerText,history:JSON.parse(localStorage.getItem('travian_npc_history')||'[]')}));
    return {pass:got.grain==='22000'&&got.snapshot?.g===22000&&got.trainingStock?.g===npc.trainingCropDecoy&&got.history.length>0&&!!got.result,inputs:got.snapshot,manualNpcGrain:got.grain,trainingStock:got.trainingStock,status:got.status,resultText:got.result?.slice(0,700)};
  });

  await isolated('綠洲三種野怪組合',async page=>{
    await openTab(page,'oasisPage'); const outcomes=[];
    for(const item of oasisCases){
      await page.locator('#oasisPaste').fill(oasisText(item));
      await page.waitForTimeout(320);
      await page.locator('#oasisCalcTop').click();
      await page.waitForTimeout(250);
      outcomes.push(await page.evaluate(()=>({status:document.querySelector('#oasisParseStatus')?.innerText,result:document.querySelector('#oasisTopResult')?.innerText?.slice(0,1400),cards:document.querySelectorAll('#oasisTopResult .oasis-result-card').length})));
    }
    return {pass:outcomes.every(x=>x.status&&!/找不到|無法|錯誤/.test(x.status))&&outcomes.some(x=>x.result),cases:oasisCases.map(x=>({name:x.name,coord:`(${x.x}|${x.y})`,beasts:x.beasts})),outcomes};
  });

  await isolated('兵力訓練',async page=>{
    await openTab(page,'npcPage'); await page.locator('[data-resource-mode="training"]').click();
    const rows=page.locator('#trainRows .train-multi-row');
    await rows.nth(0).locator('.train-tribe').selectOption('germanic');
    await rows.nth(0).locator('.train-unit').selectOption('club1');
    await rows.nth(0).locator('.train-count').fill('120');
    await page.locator('#trainAddRow').click();
    const second=page.locator('#trainRows .train-multi-row').nth(1);
    await second.locator('.train-tribe').selectOption('germanic');await second.locator('.train-unit').selectOption('knight1');await second.locator('.train-count').fill('30');
    for(const [id,v] of Object.entries(training.stock))await page.locator(`#trainStock${({w:'Wood',c:'Clay',i:'Iron',g:'Crop'})[id]}`).fill(String(v));
    await page.locator('#trainCalc').click();
    const result=await page.locator('#trainResult').innerText();
    return {pass:/24,900|24900/.test(result)&&/5,900|5900/.test(result)&&/1,200|1200/.test(result),expected:training,resultText:result.slice(0,1800)};
  });

  await isolated('出兵排程（虛構目標）',async page=>{
    await openTab(page,'attackTimerPage');
    const arrivalDate=await setFutureArrivalDate(page);
    await page.locator('#atkSourceCoord').fill(identities.homeCoord.replace(/[()]/g,''));
    await page.locator('#atkTargetPaste').fill(identities.villages.slice(0,2).map(v=>`玩家：${identities.enemy}\n村莊：${v.name}\n人口：${v.pop}\n(${v.x}|${v.y})`).join('\n\n'));
    await page.locator('#atkCalculate').click();await page.waitForTimeout(100);
    const got=await page.evaluate(()=>({status:document.querySelector('#atkStatus')?.innerText,rows:JSON.parse(localStorage.getItem('travian_attack_tasks_v1')||'null'),table:document.querySelector('#atkResult')?.innerText?.slice(0,1200)}));
    const scheduled=got.rows?.rows;
    const checkedAt=Date.now()/1000;
    return {pass:Array.isArray(scheduled)&&scheduled.length===2&&scheduled.every(x=>Number.isFinite(x.send)&&Number.isFinite(x.arrival)&&x.send>checkedAt&&x.arrival>checkedAt),arrivalDate,checkedAt,status:got.status,rows:scheduled,rendered:got.table};
  });

  await isolated('波次配置（先產生排程目標）',async page=>{
    await openTab(page,'attackTimerPage');
    const arrivalDate=await setFutureArrivalDate(page);
    await page.locator('#atkSourceCoord').fill(identities.homeCoord.replace(/[()]/g,''));
    await page.locator('#atkTargetPaste').fill(identities.villages.slice(0,3).map(v=>`玩家：${identities.enemy}\n村莊：${v.name}\n人口：${v.pop}\n(${v.x}|${v.y})`).join('\n\n'));
    await page.locator('#atkCalculate').click();await page.waitForSelector('.attack-type-btn');
    const typeBtns=page.locator('.attack-type-btn');
    if(await typeBtns.nth(1).evaluate(el=>el.classList.contains('true')))await typeBtns.nth(1).click();
    if(await typeBtns.nth(2).evaluate(el=>el.classList.contains('true')))await page.locator('.attack-type-btn').nth(2).click();
    const insufficientScenario=waveScenarios.insufficient;
    for(const [selector,value] of [['#attackWaveClubAvailable',String(insufficientScenario.availableClub)],['#attackWaveCatapultAvailable',String(insufficientScenario.availableCatapult)],['#attackWaveWavesPerTarget',String(insufficientScenario.wavesPerTarget)],['#attackWaveMainCatPerTarget',String(insufficientScenario.mainCatPerTarget)]]){
      const input=page.locator(selector);await input.fill(value);await input.dispatchEvent('change');
    }
    await page.locator('#attackWaveCalculate').click();await page.waitForTimeout(100);
    const insufficient=await page.evaluate(()=>({summary:document.querySelector('#attackWaveSummary')?.innerText,status:document.querySelector('#atkWaveAllocationStatus')?.innerText,allocation:JSON.parse(localStorage.getItem('travian_attack_wave_summary_v1')||'null'),taskData:JSON.parse(localStorage.getItem('travian_attack_tasks_v1')||'null')}));
    const shortTasks=insufficient.taskData?.rows;
    const sufficientScenario=waveScenarios.sufficient;
    const catapultInput=page.locator('#attackWaveCatapultAvailable');
    await catapultInput.fill(String(sufficientScenario.availableCatapult));await catapultInput.dispatchEvent('change');
    await page.locator('#attackWaveCalculate').click();await page.waitForTimeout(100);
    const sufficient=await page.evaluate(()=>({summary:document.querySelector('#attackWaveSummary')?.innerText,status:document.querySelector('#atkWaveAllocationStatus')?.innerText,allocation:JSON.parse(localStorage.getItem('travian_attack_wave_summary_v1')||'null'),taskData:JSON.parse(localStorage.getItem('travian_attack_tasks_v1')||'null')}));
    const readyTasks=sufficient.taskData?.rows;
    const shortPass=!!insufficient.allocation&&Array.isArray(shortTasks)&&shortTasks.length===3&&insufficient.allocation.fakeTargets===2&&insufficient.allocation.realTargets===1&&insufficient.allocation.availableClub===600&&insufficient.allocation.availableCat===30&&insufficient.allocation.mainCatPerTarget===10&&insufficient.allocation.fakeClub===152&&insufficient.allocation.fakeCat===8&&insufficient.allocation.followClub===60&&insufficient.allocation.followCat===30&&insufficient.allocation.mainClub===388&&insufficient.allocation.mainCat===-18&&insufficient.allocation.shortCat===18&&insufficient.allocation.enough===false&&shortTasks.every(x=>x.wavePlan?.ready===false);
    const readyPass=!!sufficient.allocation&&Array.isArray(readyTasks)&&readyTasks.length===3&&sufficient.allocation.availableCat===50&&sufficient.allocation.mainCat===2&&sufficient.allocation.shortCat===0&&sufficient.allocation.enough===true&&readyTasks.every(x=>x.wavePlan?.ready===true);
    const checkedAt=Date.now()/1000;
    const tasksFuture=readyTasks?.every(x=>x.send>checkedAt&&x.arrival>checkedAt);
    return {pass:shortPass&&readyPass&&tasksFuture,arrivalDate,checkedAt,insufficient:{scenario:insufficientScenario,summary:insufficient.summary,allocation:insufficient.allocation,tasks:shortTasks?.map(x=>({name:x.name,isTrue:x.isTrue,wavePlan:x.wavePlan}))},sufficient:{scenario:sufficientScenario,summary:sufficient.summary,allocation:sufficient.allocation,tasks:readyTasks?.map(x=>({name:x.name,isTrue:x.isTrue,send:x.send,arrival:x.arrival,wavePlan:x.wavePlan}))}};
  });

  await isolated('野怪戰報資料庫 parser',async page=>{
    await openTab(page,'oasisDatabasePage');await page.waitForTimeout(150);
    const raw=oasisBattleReport();await page.locator('#obdRawInput').fill(raw);await page.locator('#obdParseBtn').click();await page.waitForTimeout(300);
    const got=await page.evaluate(()=>({status:document.querySelector('#obdParseStatus')?.innerText,preview:document.querySelector('#obdPreview')?.innerText,cache:JSON.parse(localStorage.getItem('travian_oasis_battle_database_v1')||'[]'),dbReady:window.__travianBattleDbReady,storage:document.querySelector('#obdStorageStatus')?.innerText}));
    const r=got.cache[0];
    return {pass:!!r&&r.player===identities.player&&r.coord?.x===-62&&r.attacker?.sent>0&&r.beasts?.length===3,status:got.status,parsed:r&&{id:r.id,date:r.date,title:r.title,coord:r.coord,player:r.player,alliance:r.alliance,village:r.village,tribe:r.tribe,attacker:r.attacker,defender:r.defender,beasts:r.beasts,loot:r.loot,totalLoot:r.totalLoot},dbReady:got.dbReady,storage:got.storage};
  });

  await isolated('敵村人口監控',async page=>{
    const seed=enemySeed();await page.evaluate(v=>localStorage.setItem('travianEnemyPopulationV99',JSON.stringify(v)),seed);await page.reload({waitUntil:'domcontentloaded'});await openTab(page,'enemyPage');
    const before=await page.locator('#enemyList').innerText();
    await page.locator('#enemyPaste').fill(enemyPaste(1575));await page.locator('#enemyParse').click();await page.waitForTimeout(80);
    const afterParse={status:await page.locator('#enemyStatus').innerText(),preview:await page.locator('#enemyParsedPreview').innerText(),paste:await page.locator('#enemyPaste').inputValue()};
    const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('travianEnemyPopulationV99')||'[]'));
    const record=records[0];
    await page.locator('[data-view="0"]').click();
    const history=await page.locator('#enemyHist_0').innerText();
    const latest=record?.history?.at(-1)?.pop;
    return {pass:record?.history?.length===5&&latest===1575&&/1,575/.test(history),status:afterParse.status,preview:afterParse.preview,pasteAfterParse:afterParse.paste,parsed:record&&{player:record.player,village:record.village,coords:record.coords,tribe:record.tribe,alliance:record.alliance,storedPopulation:record.population,latestHistoryPopulation:latest,history:record.history},priorList:before.slice(0,500),historyRendered:history};
  });

  await isolated('玩家檔案',async page=>{
    await openTab(page,'playerProfilePage');await page.locator('#ppRawPaste').fill(profileText(421));await page.locator('#ppParseBtn').click();
    await page.locator('#ppRawPaste').fill(profileText(438));await page.locator('#ppParseBtn').click();
    const got=await page.evaluate(()=>({status:document.querySelector('#ppStatus')?.innerText,data:JSON.parse(localStorage.getItem('travian_player_profile_v1')||'{}')}));
    const d=got.data;
    return {pass:d.name===identities.player&&d.population===438&&d.villages?.length===3&&d.history?.length===2&&!d.bio,status:got.status,parsed:{name:d.name,tribe:d.tribe,alliance:d.alliance,villageCount:d.villageCount,days:d.days,population:d.population,rankPopulation:d.rankPopulation,rankAttack:d.rankAttack,rankDefense:d.rankDefense,heroLevel:d.heroLevel,heroXp:d.heroXp,villages:d.villages,history:d.history,bio:d.bio||''}};
  });

  await isolated('戰役回憶錄 parser',async page=>{
    await openTab(page,'battleMemoirPage');
    const d1=new Date('2026-12-12T09:10:00Z'),d2=new Date('2026-12-12T09:12:00Z');
    await page.locator('#memoirRaw').fill(battleReport(d1,1));await page.locator('#memoirParseSave').click();
    await page.locator('#memoirRaw').fill(battleReport(d2,2));await page.locator('#memoirParseSave').click();
    const got=await page.evaluate(()=>({status:document.querySelector('#memoirStatus')?.innerText,records:JSON.parse(localStorage.getItem('travian_battle_memoir_v1')||'[]'),metrics:document.querySelector('#memoirMetrics')?.innerText,list:document.querySelector('#memoirList')?.innerText}));
    const r=got.records[0];
    return {pass:got.records.length===2&&r?.attacker===identities.player&&r?.totalAttack>0&&/2/.test(got.metrics),status:got.status,recordCount:got.records.length,parsed:r&&{id:r.id,title:r.title,date:r.date,attacker:r.attacker,attackerVillage:r.attackerVillage,battleRole:r.battleRole,defenderNames:r.defenderNames,attackerGroups:r.attackerGroups?.map(g=>({tribe:g.tribe,unitLabels:g.unitLabels,rows:g.rows})),attackTroops:r.attackTroops,totalAttack:r.totalAttack,coord:r.coord,attackPower:r.attackPower,defensePower:r.defensePower,resourceLoss:[r.attackerResourceLoss,r.defenderResourceLoss]},campaignText:got.list?.slice(0,1200),metrics:got.metrics};
  });

}catch(e){
  const reason=`Playwright Chromium 無法啟動：${e.message}`;
  for(const feature of ['NPC 資源計算','綠洲三種野怪組合','兵力訓練','出兵排程（虛構目標）','波次配置（先產生排程目標）','野怪戰報資料庫 parser','敵村人口監控','玩家檔案','戰役回憶錄 parser'])
    if(!allResults.some(x=>x.feature===feature))allResults.push({feature,status:'尚待確認',error:reason});
}finally{await browser?.close();server.kill();}

console.log(JSON.stringify({preview:baseURL,results:allResults,summary:{passed:allResults.filter(x=>x.status==='通過').length,failed:allResults.filter(x=>x.status==='未通過').length,total:allResults.length}},null,2));
if(allResults.length!==9||allResults.some(x=>x.status!=='通過'))process.exitCode=1;
