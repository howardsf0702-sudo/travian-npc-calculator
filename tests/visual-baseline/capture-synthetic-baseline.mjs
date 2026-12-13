import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '@playwright/test';
import { battleReport, enemyPaste, enemySeed, identities, npc, oasisBattleReport, oasisCases, oasisText, profileText, training, waveScenarios } from '../fixtures/visual-baseline/synthetic-fixtures.mjs';

const port=Number(process.env.TT_PREVIEW_PORT||4174);
const origin=`http://127.0.0.1:${port}`;
const baseURL=`${origin}/travian-toolkit/`;
const outputDir=path.resolve('docs/css-governance/visual-baseline/punch/desktop');
const server=spawn(process.execPath,['tools/preview/server.mjs'],{cwd:process.cwd(),windowsHide:true,env:{...process.env,TT_PREVIEW_PORT:String(port)},stdio:'ignore'});
const captures=[];
let browser;

async function waitForServer(){
  for(let i=0;i<80;i++){
    try{const response=await fetch(`${baseURL}version.json`);if(response.ok)return;}
    catch{}
    await delay(150);
  }
  throw new Error(`唯讀 Preview Server 未就緒：${baseURL}`);
}
async function openPage(page){
  await page.goto(baseURL,{waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForSelector('#npcPage');
  await page.waitForTimeout(350);
}
async function openTab(page,id){
  await page.locator(`.tool-tab[data-page="${id}"]`).first().click();
  await page.waitForTimeout(180);
}
async function setFutureArrivalDate(page,daysAhead=3){
  const value=new Date(Date.now()+daysAhead*86400000).toISOString().slice(0,10);
  await page.locator('#atkArrivalDate').fill(value);
  return value;
}
async function setupNpc(page){
  for(const [id,value] of Object.entries(npc.budget))await page.locator(`#${({w:'wood',c:'clay',i:'iron',g:'grain'})[id]}`).fill(String(value));
  for(const unit of Object.keys(npc.units))await page.locator(`.unitrow[data-k="${unit}"] .check`).check();
}
async function setupTraining(page){
  await openTab(page,'npcPage');
  await page.locator('[data-resource-mode="training"]').click();
  const rows=page.locator('#trainRows .train-multi-row');
  await rows.nth(0).locator('.train-tribe').selectOption('germanic');
  await rows.nth(0).locator('.train-unit').selectOption('club1');
  await rows.nth(0).locator('.train-count').fill(String(training.units[0].count));
  await page.locator('#trainAddRow').click();
  const second=page.locator('#trainRows .train-multi-row').nth(1);
  await second.locator('.train-tribe').selectOption('germanic');
  await second.locator('.train-unit').selectOption('knight1');
  await second.locator('.train-count').fill(String(training.units[1].count));
  for(const [id,value] of Object.entries(training.stock))await page.locator(`#trainStock${({w:'Wood',c:'Clay',i:'Iron',g:'Crop'})[id]}`).fill(String(value));
}
async function setupAttackTargets(page){
  const arrivalDate=await setFutureArrivalDate(page);
  await page.locator('#atkSourceCoord').fill(identities.homeCoord.replace(/[()]/g,''));
  await page.locator('#atkTargetPaste').fill(identities.villages.slice(0,3).map(v=>`玩家：${identities.enemy}\n村莊：${v.name}\n人口：${v.pop}\n(${v.x}|${v.y})`).join('\n\n'));
  return arrivalDate;
}
async function setupWave(page,scenario){
  await setupAttackTargets(page);
  await page.locator('#atkCalculate').click();
  await page.waitForSelector('.attack-type-btn');
  for(const index of [1,2]){
    const button=page.locator('.attack-type-btn').nth(index);
    if(await button.evaluate(el=>el.classList.contains('true')))await button.click();
  }
  for(const [selector,value] of [
    ['#attackWaveClubAvailable',scenario.availableClub],
    ['#attackWaveCatapultAvailable',scenario.availableCatapult],
    ['#attackWaveWavesPerTarget',scenario.wavesPerTarget],
    ['#attackWaveMainCatPerTarget',scenario.mainCatPerTarget]
  ]){
    const input=page.locator(selector);await input.fill(String(value));await input.dispatchEvent('change');
  }
}

async function capture(file,feature,action,{seedEnemy=false}={}){
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',storageState:{cookies:[],origins:[]}});
  const blockedRequests=[],pageErrors=[],consoleErrors=[];
  await context.addInitScript(()=>{window.open=()=>null;});
  if(seedEnemy){const seed=enemySeed();await context.addInitScript(value=>localStorage.setItem('travianEnemyPopulationV99',JSON.stringify(value)),seed);}
  if(feature==='NPC 資源計算')await context.addInitScript(value=>localStorage.setItem('travian_training_available_resources_v1',JSON.stringify({w:19000,c:28000,i:20000,g:value})),npc.trainingCropDecoy);
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    const local=url.origin===origin;
    const reportBundle=url.pathname.endsWith('/data/oasis-battle-reports-v287.js');
    if(local&&!reportBundle){await route.continue();return;}
    blockedRequests.push({url:url.href,reason:reportBundle?'正式戰報 bundle 封鎖':'外部網域封鎖'});
    await route.abort('blockedbyclient');
  });
  const page=await context.newPage();
  page.on('pageerror',error=>pageErrors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text());});
  try{
    await openPage(page);
    await action(page);
    await page.evaluate(()=>document.fonts?.ready);
    await page.screenshot({path:path.join(outputDir,file),fullPage:true,animations:'disabled'});
    const dimensions=await page.evaluate(()=>({viewport:{width:innerWidth,height:innerHeight},document:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}}));
    captures.push({file,feature,status:pageErrors.length?'有頁面錯誤':'截圖完成',dimensions,blockedRequests:[...new Map(blockedRequests.map(x=>[x.url,x])).values()],pageErrors,consoleErrors});
  }catch(error){
    captures.push({file,feature,status:'未能截圖',error:error.message,blockedRequests:[...new Map(blockedRequests.map(x=>[x.url,x])).values()],pageErrors,consoleErrors});
  }finally{await context.close();}
}

try{
  await mkdir(outputDir,{recursive:true});
  browser=await chromium.launch({headless:true});
  await waitForServer();

  await capture('synthetic-01-npc-input.png','NPC 資源計算',async page=>{await setupNpc(page);});
  await capture('synthetic-02-npc-result.png','NPC 資源計算',async page=>{await setupNpc(page);await page.locator('#calc').click();await page.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('計算完成'));});

  for(let i=0;i<oasisCases.length;i++){
    const item=oasisCases[i],prefix=String(3+i*2).padStart(2,'0'),slug=['light','mixed','heavy'][i];
    await capture(`synthetic-${prefix}-oasis-${slug}-input.png`,'綠洲計算',async page=>{await openTab(page,'oasisPage');await page.locator('#oasisPaste').fill(oasisText(item));await page.waitForTimeout(320);});
    await capture(`synthetic-${String(4+i*2).padStart(2,'0')}-oasis-${slug}-result.png`,'綠洲計算',async page=>{await openTab(page,'oasisPage');await page.locator('#oasisPaste').fill(oasisText(item));await page.waitForTimeout(320);await page.locator('#oasisCalcTop').click();await page.waitForSelector('#oasisTopResult .oasis-result-card');await page.waitForTimeout(500);});
  }

  await capture('synthetic-09-training-input.png','兵力訓練',async page=>{await setupTraining(page);});
  await capture('synthetic-10-training-result.png','兵力訓練',async page=>{await setupTraining(page);await page.locator('#trainCalc').click();await page.waitForSelector('#trainResult:not(:empty)');});

  await capture('synthetic-11-attack-scheduler-input.png','出兵排程',async page=>{await openTab(page,'attackTimerPage');await setupAttackTargets(page);});
  await capture('synthetic-12-attack-scheduler-result.png','出兵排程',async page=>{await openTab(page,'attackTimerPage');const arrivalDate=await setupAttackTargets(page);await page.locator('#atkCalculate').click();await page.waitForSelector('#atkResult .attack-table');const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('travian_attack_tasks_v1')||'{}').rows||[]);const now=Date.now()/1000;if(!rows.length||rows.some(row=>row.send<=now||row.arrival<=now))throw new Error(`排程出現過去時間；抵達日=${arrivalDate}`);});

  await capture('synthetic-13-wave-config-input.png','真假波配置',async page=>{await openTab(page,'attackTimerPage');await setupWave(page,waveScenarios.insufficient);});
  await capture('synthetic-14-wave-insufficient-result.png','真假波配置不足',async page=>{await openTab(page,'attackTimerPage');await setupWave(page,waveScenarios.insufficient);await page.locator('#attackWaveCalculate').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('travian_attack_wave_summary_v1')||'null')?.enough===false);});
  await capture('synthetic-15-wave-sufficient-result.png','真假波配置足夠',async page=>{await openTab(page,'attackTimerPage');await setupWave(page,waveScenarios.sufficient);await page.locator('#attackWaveCalculate').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('travian_attack_wave_summary_v1')||'null')?.enough===true);});

  await capture('synthetic-16-battle-database-input.png','野怪戰報資料庫',async page=>{await openTab(page,'oasisDatabasePage');await page.waitForFunction(()=>window.__travianBattleDbReady===true);await page.locator('#obdRawInput').fill(oasisBattleReport());});
  await capture('synthetic-17-battle-database-result.png','野怪戰報資料庫',async page=>{await openTab(page,'oasisDatabasePage');await page.waitForFunction(()=>window.__travianBattleDbReady===true);await page.locator('#obdRawInput').fill(oasisBattleReport());await page.locator('#obdParseBtn').click();await page.waitForFunction(()=>/解析成功/.test(document.querySelector('#obdParseStatus')?.textContent||''));});

  await capture('synthetic-18-enemy-monitor-input.png','敵村人口監控',async page=>{await openTab(page,'enemyPage');await page.locator('#enemyPaste').fill(enemyPaste(1575));},{seedEnemy:true});
  await capture('synthetic-19-enemy-monitor-result.png','敵村人口監控',async page=>{await openTab(page,'enemyPage');await page.locator('#enemyPaste').fill(enemyPaste(1575));await page.locator('#enemyParse').click();await page.waitForFunction(()=>/已成功寫入/.test(document.querySelector('#enemyStatus')?.textContent||''));await page.locator('[data-view="0"]').click();},{seedEnemy:true});

  await capture('synthetic-20-player-profile-input.png','玩家檔案',async page=>{await openTab(page,'playerProfilePage');await page.locator('#ppRawPaste').fill(profileText(421));});
  await capture('synthetic-21-player-profile-result.png','玩家檔案',async page=>{await openTab(page,'playerProfilePage');await page.locator('#ppRawPaste').fill(profileText(421));await page.locator('#ppParseBtn').click();await page.locator('#ppRawPaste').fill(profileText(438));await page.locator('#ppParseBtn').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('travian_player_profile_v1')||'{}').history?.length===2);});

  await capture('synthetic-22-battle-memoir-input.png','戰役回憶錄',async page=>{await openTab(page,'battleMemoirPage');await page.locator('#memoirRaw').fill(battleReport(new Date('2026-12-12T09:10:00Z'),1));});
  await capture('synthetic-23-battle-memoir-result.png','戰役回憶錄',async page=>{await openTab(page,'battleMemoirPage');await page.locator('#memoirRaw').fill(battleReport(new Date('2026-12-12T09:10:00Z'),1));await page.locator('#memoirParseSave').click();await page.locator('#memoirRaw').fill(battleReport(new Date('2026-12-12T09:12:00Z'),2));await page.locator('#memoirParseSave').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('travian_battle_memoir_v1')||'[]').length===2);});
}finally{
  await browser?.close();
  server.kill();
  await writeFile(path.join(outputDir,'synthetic-capture-log.json'),JSON.stringify({capturedAt:new Date().toISOString(),browser:'Playwright-managed Chromium',viewport:{width:1440,height:900},fullPage:true,networkPolicy:'local preview only; external domains and formal battle report bundle blocked',captures},null,2),'utf8');
}

console.log(JSON.stringify({preview:baseURL,outputDir,captures,summary:{captured:captures.filter(x=>x.status==='截圖完成').length,withPageErrors:captures.filter(x=>x.pageErrors?.length).length,failed:captures.filter(x=>x.status==='未能截圖').length,total:captures.length}},null,2));
if(captures.length!==23||captures.some(x=>x.status!=='截圖完成'||x.pageErrors?.length))process.exitCode=1;
