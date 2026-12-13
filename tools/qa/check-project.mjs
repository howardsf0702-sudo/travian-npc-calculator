#!/usr/bin/env node
/**
 * Travian Toolkit static QA / regression guardrails.
 * No third-party packages required. Run: npm run qa
 * This checks repository integrity and critical source invariants; it is not a
 * substitute for real-browser visual testing or authenticated Supabase tests.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, '../..');
const errors = [];
const warnings = [];
const passed = [];
const info = [];

const fail = (message) => errors.push(message);
const pass = (message) => passed.push(message);
const warn = (message) => warnings.push(message);
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const exists = (relative) => fs.existsSync(path.join(ROOT, relative));
const filesUnder = (relative, ext) => {
  const base = path.join(ROOT, relative);
  if (!fs.existsSync(base)) return [];
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (!ext || entry.name.toLowerCase().endsWith(ext)) out.push(path.relative(ROOT, full));
    }
  };
  walk(base);
  return out.sort();
};
const normaliseRef = (value) => value.replaceAll('\\', '/').split(/[?#]/, 1)[0].trim();
const isExternal = (value) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value.trim());

function checkRequiredFiles() {
  const required = [
    'index.html', 'version.json', 'package.json',
    'css/00-foundation.css', 'css/50-theme-tokens.css', 'css/60-punch-theme-system.css',
    'js/11b-oasis-engine.js', 'js/11c-oasis-dispatch.js', 'js/11d-oasis-ui.js',
    'js/17-attack-timer.js', 'js/18-oasis-battle-database.js',
    'data/oasis-battle-reports-v287.js', 'tools/qa/check-project.mjs', 'tools/qa/theme-debt-budget.json',
    '.github/workflows/quality-check.yml'
  ];
  for (const file of required) if (!exists(file)) fail(`Missing required file: ${file}`);
  if (!errors.length) pass(`Required project files present (${required.length} checked)`);
}

function checkVersion() {
  let version;
  try { version = JSON.parse(read('version.json')); }
  catch (error) { fail(`version.json is invalid JSON: ${error.message}`); return; }
  if (version.version !== 540) fail(`Expected version.json version 540, found ${version.version}`);
  if (!String(version.build || '').includes('npc-history-nested-surface')) fail('version.json build should identify the V540 NPC history nested-surface repair');
  const html = read('index.html');
  if (!html.includes('content="540"') || !html.includes('V540')) fail('index.html version markers are not consistently set to V540');
  if (!html.includes('60-punch-theme-system.css?v=540')) fail('Main Punch theme CSS cache-buster is not set to v=540');
  if (!errors.some((e) => e.includes('version.json') || e.includes('index.html'))) pass('Version metadata and HTML build markers agree (V540)');
}

function checkJavaScript() {
  const jsFiles = filesUnder('js', '.js');
  const inline = [];
  const html = read('index.html');
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let match;
  let index = 0;
  while ((match = scriptRe.exec(html))) {
    const attrs = match[1];
    if (/\bsrc\s*=/.test(attrs)) continue;
    const type = (attrs.match(/\btype\s*=\s*["']([^"']+)["']/i) || [])[1] || '';
    if (type && !/(?:text|application)\/(?:java|ecma)script|module/i.test(type)) continue;
    const code = match[2].trim();
    if (code) inline.push({ name: `index.html inline script #${++index}`, code });
  }
  for (const relative of jsFiles) {
    try { new vm.Script(read(relative), { filename: relative }); }
    catch (error) { fail(`JavaScript syntax error in ${relative}: ${error.message}`); }
  }
  for (const item of inline) {
    try { new vm.Script(item.code, { filename: item.name }); }
    catch (error) { fail(`JavaScript syntax error in ${item.name}: ${error.message}`); }
  }
  if (!errors.some((e) => e.includes('JavaScript syntax'))) pass(`JavaScript syntax valid (${jsFiles.length} files + ${inline.length} inline scripts)`);
  info.push(`JavaScript modules: ${jsFiles.length}; inline scripts: ${inline.length}`);
}

function stripCssCommentsAndStrings(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
}

function checkCss() {
  const cssFiles = filesUnder('css', '.css');
  let importantCount = 0;
  let scatteredHexCount = 0;
  let centralTokenHexCount = 0;
  for (const file of cssFiles) {
    const source = read(file);
    const clean = stripCssCommentsAndStrings(source);
    const stack = [];
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (ch === '{' || ch === '(' || ch === '[') stack.push({ ch, i });
      else if (ch === '}' || ch === ')' || ch === ']') {
        const expected = ch === '}' ? '{' : ch === ')' ? '(' : '[';
        const top = stack.pop();
        if (!top || top.ch !== expected) {
          fail(`CSS delimiter mismatch in ${file} at character ${i}`);
          break;
        }
      }
    }
    if (stack.length) fail(`CSS has unclosed ${stack.at(-1).ch} in ${file}`);
    importantCount += (source.match(/!important\b/g) || []).length;
    const hexCount = (source.match(/#[0-9a-f]{3,8}\b/gi) || []).length;
    if (file === 'css/50-theme-tokens.css') centralTokenHexCount += hexCount;
    else scatteredHexCount += hexCount;
  }
  if (!errors.some((e) => e.startsWith('CSS '))) pass(`CSS delimiter/structure checks passed (${cssFiles.length} files)`);
  info.push(`CSS files: ${cssFiles.length}; !important declarations: ${importantCount}; scattered HEX literals: ${scatteredHexCount}; central token HEX values: ${centralTokenHexCount}`);

  const debtBudget = JSON.parse(read('tools/qa/theme-debt-budget.json'));
  if (importantCount > debtBudget.maxV539.importantDeclarations) {
    fail(`!important debt budget exceeded: ${importantCount} > ${debtBudget.maxV539.importantDeclarations}`);
  } else {
    pass(`!important debt within V539 budget (${importantCount}/${debtBudget.maxV539.importantDeclarations}; reduced from ${debtBudget.baselineV537.importantDeclarations})`);
  }
  if (scatteredHexCount > debtBudget.maxV539.scatteredHexColorLiterals) {
    fail(`Scattered color literal budget exceeded: ${scatteredHexCount} > ${debtBudget.maxV539.scatteredHexColorLiterals}`);
  } else {
    pass(`Scattered color literals within V539 budget (${scatteredHexCount}/${debtBudget.maxV539.scatteredHexColorLiterals}; recurring colors moved to central tokens)`);
  }

  const tokenSource = read('css/50-theme-tokens.css');
  const rawTokenDefinitions = [...tokenSource.matchAll(/(--tt-raw-color-[a-f0-9]+)\s*:/g)].map((m) => m[1]);
  const rawTokenRefs = cssFiles
    .filter((file) => file !== 'css/50-theme-tokens.css')
    .flatMap((file) => [...read(file).matchAll(/var\(\s*(--tt-raw-color-[a-f0-9]+)\s*\)/g)].map((m) => m[1]));
  const unused = rawTokenDefinitions.filter((name) => !rawTokenRefs.includes(name));
  const undefinedRaw = [...new Set(rawTokenRefs)].filter((name) => !rawTokenDefinitions.includes(name));
  if (rawTokenDefinitions.length > 281 || unused.length || undefinedRaw.length) {
    fail(`Central raw-color token registry invalid: ${rawTokenDefinitions.length} definitions (maximum 281), ${unused.length} unused, ${undefinedRaw.length} undefined`);
  } else {
    pass(`Central color registry valid (${rawTokenDefinitions.length}/281 transitional aliases; ${rawTokenRefs.length} references)`);
  }
  if (importantCount > 5000) warn(`Remaining !important technical debt: ${importantCount}; continue reducing only when cascade-safe.`);
  if (scatteredHexCount > 1000) warn(`Remaining rare/one-off hard-coded colors: ${scatteredHexCount}; migrate by semantic role in later passes.`);
}

function checkHtmlIdsAndReferences() {
  const html = read('index.html');
  const withoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '<script></script>');
  const ids = new Map();
  const idRe = /\bid\s*=\s*(["'])(.*?)\1/gi;
  let match;
  while ((match = idRe.exec(withoutScripts))) {
    const id = match[2];
    if (ids.has(id)) fail(`Duplicate static HTML id "${id}" (occurrences at ${ids.get(id)} and ${match.index})`);
    else ids.set(id, match.index);
  }
  if (!errors.some((e) => e.startsWith('Duplicate static HTML'))) pass(`No duplicate static HTML IDs (${ids.size} unique IDs)`);

  const attrRe = /<(?:script|link|img|source|video|audio|iframe|object)\b[^>]*>/gi;
  const localRefs = [];
  while ((match = attrRe.exec(withoutScripts))) {
    const tag = match[0];
    for (const attr of ['src', 'href', 'poster']) {
      const a = tag.match(new RegExp(`\\b${attr}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
      if (a && a[2] && !isExternal(a[2])) localRefs.push({ from: 'index.html', ref: a[2] });
    }
  }
  for (const { from, ref } of localRefs) {
    const cleaned = normaliseRef(ref);
    if (!cleaned) continue;
    const target = path.resolve(ROOT, cleaned.startsWith('/') ? `.${cleaned}` : cleaned);
    if (!target.startsWith(ROOT + path.sep) && target !== ROOT) { fail(`Unsafe/out-of-root HTML reference: ${ref}`); continue; }
    if (!fs.existsSync(target)) {
      if (cleaned === 'manifest.webmanifest') warn('manifest.webmanifest is intentionally preserved from the existing repository and is not included in the deployment bundle.');
      else fail(`Missing local HTML asset: ${ref}`);
    }
  }
  if (!errors.some((e) => e.startsWith('Missing local HTML asset') || e.startsWith('Unsafe/out-of-root'))) pass(`HTML local references resolve (${localRefs.length} checked)`);
  info.push(`Static HTML IDs: ${ids.size}; local HTML references: ${localRefs.length}`);
}

function checkCssAssetsAndThemeTokens() {
  const cssFiles = filesUnder('css', '.css');
  const definitions = new Set();
  const references = [];
  let checkedUrls = 0;
  for (const relative of cssFiles) {
    const source = read(relative);
    for (const m of source.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) definitions.add(m[1]);
    for (const m of source.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([^)]*))?\)/g)) {
      references.push({ name: m[1], hasFallback: Boolean(m[2] && m[2].trim()), file: relative });
    }
    for (const m of source.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)) {
      const ref = m[2].trim();
      if (!ref || isExternal(ref) || /^data:/i.test(ref) || ref.startsWith('blob:')) continue;
      checkedUrls++;
      const cleaned = normaliseRef(ref);
      const target = path.resolve(ROOT, cleaned.startsWith('/') ? `.${cleaned}` : path.join(path.dirname(relative), cleaned));
      if (!target.startsWith(ROOT + path.sep) && target !== ROOT) { fail(`Unsafe/out-of-root CSS asset in ${relative}: ${ref}`); continue; }
      if (!fs.existsSync(target)) fail(`Missing CSS asset in ${relative}: ${ref}`);
    }
  }
  const missing = references.filter((r) => !definitions.has(r.name) && !r.hasFallback);
  for (const item of missing) fail(`Undefined CSS variable without fallback: ${item.name} in ${item.file}`);
  if (!errors.some((e) => e.startsWith('Missing CSS asset') || e.startsWith('Undefined CSS variable') || e.startsWith('Unsafe/out-of-root CSS'))) {
    pass(`CSS assets resolve (${checkedUrls} URLs); CSS variables defined or have fallbacks (${references.length} references)`);
  }
  info.push(`Defined CSS variables: ${definitions.size}; variable references: ${references.length}; CSS URLs: ${checkedUrls}`);
}

function checkScriptOrderAndRegressionInvariants() {
  const html = read('index.html');
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  const requiredOrder = [
    './js/11-toolkit-core.js', './js/11b-oasis-engine.js', './js/11c-oasis-dispatch.js',
    './js/11d-oasis-ui.js', './js/12-enemy-population-monitor.js', './js/17-attack-timer.js'
  ];
  const positions = requiredOrder.map((src) => srcs.indexOf(src));
  if (positions.some((p) => p < 0) || positions.some((p, i) => i > 0 && p <= positions[i - 1])) {
    fail(`Critical JavaScript load order is incorrect: ${requiredOrder.join(' → ')}`);
  } else pass('Critical JavaScript module load order preserved');

  const engine = read('js/11b-oasis-engine.js');
  const dispatch = read('js/11c-oasis-dispatch.js');
  const enemy = read('js/12-enemy-population-monitor.js');
  const battleDb = read('js/18-oasis-battle-database.js');
  const cloud = read('js/10-cloud-sync.js');
  const invariants = [
    [engine.includes('40*Math.max(0,clubswingers)') && engine.includes('150*Math.max(0,teutonicKnights)'), 'Oasis mixed-unit weight coefficients (40 / 150)'],
    [engine.includes('const TK_LOW_REWARD_CAP=250'), 'Low-hero-reward TK cap (250)'],
    [dispatch.includes('OASIS_DISPATCH_BLOCK_MS = 90 * 60 * 1000'), 'Oasis repeat-dispatch window (90 minutes)'],
    [enemy.includes("const KEY='travianEnemyPopulationV99'") && enemy.includes('localStorage.setItem(KEY,serialized)'), 'Enemy village monitor storage key/save path'],
    [battleDb.includes('TravianOasisBattleDB') && battleDb.includes("createObjectStore('reports'"), 'IndexedDB battle-report database/store'],
    [cloud.includes('toolkit_sync_data') && cloud.includes('SYNCABLE_KEYS'), 'Supabase sync table and explicit sync allowlist']
  ];
  for (const [ok, label] of invariants) if (!ok) fail(`Regression invariant missing: ${label}`); else pass(`Regression invariant: ${label}`);
}

function checkBattleReportBundle() {
  const source = read('data/oasis-battle-reports-v287.js');
  const match = source.match(/window\.__TT_BUNDLED_OASIS_DATA_V287\s*=\s*({[\s\S]*})\s*;?\s*$/);
  if (!match) { fail('Oasis battle report bundle wrapper not recognised'); return; }
  let bundle;
  try { bundle = JSON.parse(match[1]); }
  catch (error) { fail(`Oasis battle report bundle JSON invalid: ${error.message}`); return; }
  if (bundle.schemaVersion !== 1 || bundle.bundleVersion !== 287) fail('Oasis battle report bundle schema/version mismatch');
  if (bundle.recordCount !== 543 || !Array.isArray(bundle.records) || bundle.records.length !== 543) {
    fail(`Expected 543 bundled oasis battle reports; found ${bundle.records?.length ?? 'invalid'}`);
  } else pass('Oasis battle report bundle valid (543 records)');
  const ids = new Set();
  for (const record of (bundle.records || [])) {
    if (!record?.id) fail('Bundled battle report has a missing ID');
    else if (ids.has(String(record.id))) fail(`Duplicate bundled battle report ID: ${record.id}`);
    else ids.add(String(record.id));
  }
  if (bundle.records?.length === 543 && ids.size === 543) pass('Battle report IDs are present and unique');
}


function checkVisualRegressionHooks() {
  const theme = read('css/60-punch-theme-system.css');
  const checks = [
    [
      theme.includes('div#npcPage.tool-page #result .scroll table tbody tr:nth-child(odd) td') &&
      theme.includes('div#npcPage.tool-page #result .scroll table tbody tr:nth-child(even) td'),
      'NPC result tables: both odd/even TD cells have page-specific warm-theme rules'
    ],
    [
      theme.includes('div#npcHistory.npc-history-card > div.npc-history-list > div.npc-history-item > div.npc-history-item-head') &&
      theme.includes('div#npcHistory.npc-history-card > div.npc-history-list > div.npc-history-item > div.npc-history-detail'),
      'NPC recent history: item header and detail selectors follow the real nested DOM path'
    ],
    [
      theme.includes('NPC 計算結果表格與最近計算紀錄內層底色（V538 回歸驗收）'),
      'V538 baseline visual regression section remains present in the central theme system'
    ],
    [
      theme.includes('NPC 父層背景與間距區域（V539）') &&
      theme.includes('div#npcPage.tool-page') &&
      theme.includes('var(--tt-theme-bg)') &&
      theme.includes('var(--tt-theme-bg-deep)'),
      'NPC page parent shell and exposed spacing areas use warm page background tokens'
    ],
    [
      theme.includes('NPC 歷史紀錄實際 DOM 層級修正（V540）') &&
      theme.includes('> div.npc-history-list > div.npc-history-item') &&
      theme.includes('> div.npc-history-list {') &&
      theme.includes('border: 1px solid var(--tt-theme-border) !important;'),
      'NPC history list and nested record borders override legacy blue styles on the actual DOM path'
    ]
  ];
  for (const [ok, label] of checks) {
    if (ok) pass(`Visual regression guard: ${label}`);
    else fail(`Visual regression guard missing: ${label}`);
  }
}

function checkThemeAndVersionHooks() {
  const html = read('index.html');
  const cssRefs = [...html.matchAll(/<link\b[^>]*rel\s*=\s*["']stylesheet["'][^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi)].map((m) => m[1]);
  const themeIdx = cssRefs.findIndex((ref) => ref.includes('60-punch-theme-system.css'));
  if (themeIdx < 0) fail('Central Punch theme system stylesheet not linked');
  else pass('Central Punch theme system stylesheet linked');
  const tokensIdx = cssRefs.findIndex((ref) => ref.includes('50-theme-tokens.css'));
  if (tokensIdx < 0 || tokensIdx > themeIdx) fail('Central theme tokens must load before the Punch theme system');
  else pass('Central theme tokens load before component theme rules');
  if (!exists('assets/images/punch-memorial-tribute.webp')) fail('Punch memorial hero image missing');
  else pass('Punch memorial hero asset present');
}

console.log('\nTravian Toolkit — V540 Quality Assurance\n' + '='.repeat(48));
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

console.log('\nRESULTS');
for (const message of passed) console.log(`  PASS  ${message}`);
for (const message of info) console.log(`  INFO  ${message}`);
for (const message of warnings) console.log(`  WARN  ${message}`);
for (const message of errors) console.error(`  FAIL  ${message}`);
console.log(`\n${passed.length} passed · ${warnings.length} warnings · ${errors.length} failures`);
if (errors.length) process.exit(1);
console.log('Quality gate passed. This is static QA; run the browser checklist before publishing major UI changes.');
