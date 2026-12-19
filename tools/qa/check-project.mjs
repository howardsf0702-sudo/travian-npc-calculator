  const enemyGreenRuleExcluded =
    read('css/30-responsive-and-surface-overrides.css').includes('[class*="card"]:not(.enemy-player-card)') &&
    read('css/30-responsive-and-surface-overrides.css').includes(':not(.enemy-import-panel)') &&
    read('css/10-theme-and-oasis.css').includes('table:not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table) tbody tr:nth-child(odd)') &&
    read('css/30-responsive-and-surface-overrides.css').includes('table:not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table) tr:nth-child(even) td{background:rgba(77,112,80,.10)!important') &&
    theme.includes('tr.enemy-village-row:nth-child(4n+1)') &&
    theme.includes('tr.enemy-village-row:nth-child(4n+3)') &&
    html.includes('10-theme-and-oasis.css?v=576-exclude-enemy-monitor-table-rows') &&
    html.includes('30-responsive-and-surface-overrides.css?v=576-exclude-enemy-monitor-table-rows');
  if (enemyGreenRuleExcluded) pass('V576 excludes enemy village/history tables from legacy green zebra rules and assigns alternating Punch walnut rows');
  else fail('V576 must exclude both enemy tables from legacy green zebra rules and apply separate walnut odd/even village rows');

}

function checkTrainingQueueOptimizer() {
  const source = read('js/28-training-queue-optimizer.js');
  const stageTwoStart = source.indexOf('function evaluateSecond(counts, best)');
  const stageTwoEnd = source.indexOf('const secondById', stageTwoStart);
  const stageTwoSource = stageTwoStart >= 0 && stageTwoEnd > stageTwoStart
    ? source.slice(stageTwoStart, stageTwoEnd) : '';
  const stageTwoAllocationOptimized =
    stageTwoSource.includes('function visitNear(index, target)') &&
    source.includes('const baseRowIndexById = new Map(baseRows.map') &&
    !stageTwoSource.includes('const options = baseRows.map((row, i)') &&
    !stageTwoSource.includes('const selectedById = new Map(selectedLines.map');
  if (stageTwoAllocationOptimized) pass('V572 Stage 2 uses scalar scoring and reuses target-count buffers to reduce temporary allocations');
  else fail('V572 Stage 2 should avoid per-target option arrays and materialize result objects only for improved candidates');
  const elements = new Map();
  const fakeDocument = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, {
        id, listeners: {}, value: '', textContent: '', innerHTML: '', hidden: false,
        className: '', dataset: {}, addEventListener(name, fn) { this.listeners[name] = fn; }
      });
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    addEventListener() {}
  };
  const context = {
    document: fakeDocument,
    console,
    Math,
    Number,
    String,
    Set,
    Map,
    Object,
    Array,
    Intl
  };
  context.window = context;
  try {
    vm.runInNewContext(source, context, { filename: 'js/28-training-queue-optimizer.js' });
    const build = context.__ttBuildTrainingQueuePlan;
    const classify = context.__ttClassifyTrainingCandidate;
    if (typeof build !== 'function' || typeof classify !== 'function') {
      fail('Training queue optimizer should expose deterministic planner functions for regression checks');
      return;
    }

    const sampleSnapshot = {
      villageData: {
        village: 'Sivers',
        stocks: { wood: 1000000, clay: 1000000, iron: 1000000, crop: 1000000 }
      },
      activeQueue: {
        village: 'Sivers',
        cells: ['5:19:24','2:31:26','11:03:47','9:48:59','0:01:19','190:19:46']
      }
    };
    const candidates = [
      { key: 'club2', name: '大棍棒兵', tribe: 'germanic', category: 'greatInfantry', time: 45, costs: {w:285,c:225,i:120,g:120} },
      { key: 'knight2', name: '大條頓騎士', tribe: 'germanic', category: 'greatCavalry', time: 184, costs: {w:1350,c:1545,i:1440,g:240} },
      { key: 'club1', name: '棍棒兵', tribe: 'germanic', category: 'infantry', time: 45, costs: {w:95,c:75,i:40,g:40} },
      { key: 'knight1', name: '條頓騎士', tribe: 'germanic', category: 'cavalry', time: 184, costs: {w:450,c:515,i:480,g:80} },
      { key: 'ram', name: '衝撞車', tribe: 'germanic', category: 'siege', time: 261, costs: {w:1000,c:300,i:350,g:70} }
    ];
    const baselineSettings = {
      buildingLevels: { greatBarracks:20, greatStable:20, barracks:20, stable:20, workshop:20 },
      worldSpeed: 2
    };
    const plan = build(sampleSnapshot, candidates, baselineSettings);
    if (!plan.ok || plan.village !== 'Sivers') fail('Training queue optimizer should calculate a plan for the active village');
    else pass('Training queue optimizer calculates against the active village');

    if (plan.referenceTime !== (11 * 3600 + 3 * 60 + 47)) {
      fail('Hospital time must not affect the five-lane maximum queue reference');
    } else pass('Training queue optimizer excludes hospital time from the balancing target');

    const expectedIds = ['greatBarracks','greatStable','barracks','stable','workshop'];
    if (plan.lines.map(line => line.id).join('|') !== expectedIds.join('|')) {
      fail('Training queue optimizer maps the first five columns to the five production buildings');
    } else pass('Training queue optimizer maps all five production columns in the defined order');

    const manualStockValues = { w: 1234, c: 2345, i: 3456, g: 4567 };
    const stockInputIds = { w: 'trainStockWood', c: 'trainStockClay', i: 'trainStockIron', g: 'trainStockCrop' };
    Object.entries(manualStockValues).forEach(([key, value]) => {
      const field = elements.get(stockInputIds[key]);
      field.value = String(value);
      field.dataset.ttManualOverride = 'true';
    });
    const manualStockPlan = build(sampleSnapshot, candidates, baselineSettings);
    if (!manualStockPlan.ok || Object.entries(manualStockValues).some(([key, value]) => manualStockPlan.resources[key] !== value)) {
      fail('Manually edited phone stock values should override the values parsed from the pasted page');
    } else pass('Manual phone stock values override parsed resources in the queue optimizer');
    Object.values(stockInputIds).forEach(id => { elements.get(id).dataset.ttManualOverride = 'false'; });

    const unitCore = read('js/11-toolkit-core.js');
    const standardKnight1 = unitCore.match(/\{k:"knight1"[^}]*t:(\d+)/);
    const standardKnight2 = unitCore.match(/\{k:"knight2"[^}]*t:(\d+)/);
    if (Number(standardKnight1?.[1]) !== 184 || Number(standardKnight2?.[1]) !== 184) {
      fail('Germanic Knight and Great Knight must use the no-helmet level-20 x2 standard of 184 seconds (03:04)');
    } else pass('Germanic Knight and Great Knight use the no-helmet standard training time of 184 seconds (03:04)');

    const timeAtSettings = context.__ttTrainingTimeAtSettings;
    if (typeof timeAtSettings !== 'function') fail('Training optimizer should expose the deterministic building-level time conversion helper');
    else {
      const level19 = timeAtSettings(45, 19, 2);
      const level20X3 = timeAtSettings(45, 20, 3);
      const level1 = timeAtSettings(45, 1, 2);
      const standardCavalry20X2 = timeAtSettings(184, 20, 2);
      const standardCavalry20X3 = timeAtSettings(184, 20, 3);
      if (Math.abs(level19 - 50) > 1e-9 || Math.abs(level20X3 - 30) > 1e-9 ||
          Math.abs(level1 - 45 * Math.pow(0.9, -19)) > 1e-8 ||
          Math.abs(standardCavalry20X2 - 184) > 1e-9 ||
          Math.abs(standardCavalry20X3 - (184 * 2 / 3)) > 1e-9) {
        fail('Training times must retain the 184-second no-helmet level-20 x2 cavalry standard while scaling only by building level and world speed');
      } else pass('Training times use the 184-second no-helmet cavalry standard; only building level and world speed affect estimates');
    }

    const nonuniformSettings = {
      buildingLevels: { greatBarracks:19, greatStable:18, barracks:17, stable:16, workshop:15 },
      worldSpeed: 3
    };
    const levelPlan = build(sampleSnapshot, candidates, nonuniformSettings);
    const expectedLineTimes = {
      greatBarracks: 45 * Math.pow(0.9, -1) * 2 / 3,
      greatStable: 184 * Math.pow(0.9, -2) * 2 / 3,
      barracks: 45 * Math.pow(0.9, -3) * 2 / 3,
      stable: 184 * Math.pow(0.9, -4) * 2 / 3,
      workshop: 261 * Math.pow(0.9, -5) * 2 / 3
    };
    const lineTimesCorrect = levelPlan.ok && Object.entries(expectedLineTimes).every(([id, expected]) => {
      const line = levelPlan.lines.find(item => item.id === id);
      return line?.candidate && Math.abs(line.candidate.time - expected) < 1e-8;
    });
    if (!lineTimesCorrect) fail('Each production line must use its own building level and the selected world speed');
    else pass('Great Barracks, Great Stable, Barracks, Stable and Workshop use independent level-aware training times');

    const missingSettingsPlan = build(sampleSnapshot, candidates);
    if (missingSettingsPlan.ok || !missingSettingsPlan.reason.includes('請先設定五座生產建築')) {
      fail('The optimizer must block calculations until actual building levels are selected');
    } else pass('Optimizer blocks calculations when building levels are missing instead of silently assuming level 20');

    const unbuiltSettings = {
      buildingLevels: { greatBarracks:0, greatStable:20, barracks:20, stable:20, workshop:20 },
      worldSpeed: 2
    };
    const unbuiltPlan = build(sampleSnapshot, candidates, unbuiltSettings);
    const unbuiltLine = unbuiltPlan.lines.find(line => line.id === 'greatBarracks');
    if (!unbuiltPlan.ok || unbuiltPlan.recommendations.some(item => item.buildingId === 'greatBarracks') ||
        !unbuiltLine.reason.includes('0 級')) {
      fail('Level-zero buildings must not receive new troop training recommendations');
    } else pass('Level-zero buildings are excluded from new troop recommendations');

    const greatBarracks = plan.lines.find(line => line.id === 'greatBarracks');
    const greatStable = plan.lines.find(line => line.id === 'greatStable');
    if (greatBarracks?.candidate?.time !== 45 || greatStable?.candidate?.time !== 184) {
      fail('Great-building variants should use the NPC per-unit seconds directly, without multiplying them again');
    } else pass('Great Barracks and Great Stable use the NPC large-unit seconds without double multiplication');

    if (!plan.recommendations.some(item => item.buildingId === 'greatBarracks' && item.quantity > 0) ||
        !plan.recommendations.some(item => item.buildingId === 'greatStable' && item.quantity > 0) ||
        !plan.recommendations.some(item => item.buildingId === 'barracks' && item.quantity > 0) ||
        !plan.recommendations.some(item => item.buildingId === 'stable' && item.quantity > 0) ||
        !plan.recommendations.some(item => item.buildingId === 'workshop' && item.quantity > 0)) {
      fail('With ample resources, optimizer should produce final troop quantities for all five selected production lines');
    } else pass('Optimizer creates final troop quantities across all five compatible production lines');

    if (!plan.lines.every(line => line.phaseTwoQuantity > 0) ||
        !plan.lines.every(line => line.quantity === line.phaseOneQuantity + line.phaseTwoQuantity)) {
      fail('Stage 2 should distribute leftover resources to every eligible line and show the combined final quantity');
    } else pass('Stage 2 synchronously distributes leftover resources and returns combined final quantities');

    if (!plan.lines.find(line => line.id === 'barracks')?.phaseTwoQuantity) {
      fail('The original longest queue should also receive Stage 2 training when resources remain');
    } else pass('The original longest queue also receives Stage 2 resources');

    const usedWithinBudget = ['w','c','i','g'].every(key => plan.used[key] <= plan.resources[key] && plan.remaining[key] >= 0);
    if (!usedWithinBudget) fail('Training plan must not exceed any of the four active-village resource stocks');
    else pass('Training plan respects wood, clay, iron and crop budgets');

    const lowResourceSnapshot = {
      villageData: { village: 'Sivers', stocks: { wood: 182, clay: 16783, iron: 27177, crop: 163420 } },
      activeQueue: sampleSnapshot.activeQueue
    };
    const lowPlan = build(lowResourceSnapshot, candidates, baselineSettings);
    if (!lowPlan.ok || ['w','c','i','g'].some(key => lowPlan.used[key] > lowResourceSnapshot.villageData.stocks[
      ({w:'wood',c:'clay',i:'iron',g:'crop'})[key]
    ])) fail('Actual Sivers resource stocks should never be overspent by the recommended queue plan');
    else pass('Optimizer stays within the supplied Sivers resource amounts');

    if (classify({key:'club2'}) !== 'greatInfantry' ||
        classify({key:'knight2'}) !== 'greatCavalry' ||
        classify({key:'club1',type:'inf'}) !== 'infantry' ||
        classify({key:'knight1',type:'cav'}) !== 'cavalry' ||
        classify({key:'ram'}) !== 'siege' ||
        classify({key:'settler',type:'inf'}) !== null) {
      fail('Selected training unit keys should map to the corresponding building families');
    } else pass('Training unit variants map to Great Barracks, Great Stable, Barracks, Stable and Workshop');

    const allIdle = {
      villageData: { village: 'Idle', stocks: { wood: 1000000, clay: 1000000, iron: 1000000, crop: 1000000 } },
      activeQueue: { village: 'Idle', cells: ['-','-','-','-','-','99:00:00'] }
    };
    const idlePlan = build(allIdle, candidates, baselineSettings);
    if (!idlePlan.ok || idlePlan.referenceTime !== 0 || idlePlan.recommendations.length !== 5 ||
        !idlePlan.lines.every(line => line.phaseTwoQuantity > 0) ||
        idlePlan.finalSpread > Math.max(...candidates.map(unit => unit.time)) + 60) {
      fail('When all five queues are idle, Stage 2 should start all selected lines and keep final times within one longest unit plus a 60-second search margin');
    } else pass('Optimizer can start all five idle production lines and synchronize final quantities within the search margin');
  } catch (error) {
    fail('Training queue optimizer regression test failed: ' + error.message);
  }
}

console.log('\nTravian Toolkit — V576 Quality Assurance\n' + '='.repeat(48));
checkRequiredFiles();
if (exists('version.json') && exists('index.html')) checkVersion();
checkJavaScript();
checkCss();
checkHtmlIdsAndReferences();
checkCssAssetsAndThemeTokens();
checkScriptOrderAndRegressionInvariants();
checkBattleReportBundle();
checkThemeAndVersionHooks();
checkVisualRegressionHooks();
checkVillagePasteParser();
checkEnemyVillageParser();
checkEnemyPlayerProfileParser();
checkEnemyMonitorPlayerCentricUi();
checkOasisTroopInventory();
checkOasisLowHeroRewardTkPolicy();
checkTrainingVillageImport();
checkTrainingQueueOptimizer();
checkTrainingImportPunchUx();

console.log('\nRESULTS');
for (const message of passed) console.log(`  PASS  ${message}`);
for (const message of info) console.log(`  INFO  ${message}`);
for (const message of warnings) console.log(`  WARN  ${message}`);
for (const message of errors) console.error(`  FAIL  ${message}`);
console.log(`\n${passed.length} passed · ${warnings.length} warnings · ${errors.length} failures`);
if (errors.length) process.exit(1);
console.log('Quality gate passed. This is static QA; run the browser checklist before publishing major UI changes.');
