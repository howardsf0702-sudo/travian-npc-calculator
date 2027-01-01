#!/usr/bin/env node
/**
 * Travian Toolkit static QA / regression guardrails.
 * Uses the project's existing PostCSS dependency. Run: pnpm run qa
 * This checks repository integrity and critical source invariants; it is not a
 * substitute for real-browser visual testing or authenticated Supabase tests.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { countImportantDeclarations } from '../css-audit/important-count.mjs';
import { cssFiles as cssAuditFiles } from '../css-audit/parse-css.mjs';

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
const hasVersionedStylesheet = (html, relativePath) => {
  const expectedPath = normaliseRef(relativePath).replace(/^\.\//, '');
  return [...html.matchAll(/<link\b[^>]*>/gi)].some(([tag]) => {
    if (!/\brel\s*=\s*["']stylesheet["']/i.test(tag)) return false;
    const href = tag.match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2];
    if (!href) return false;
    const actualPath = normaliseRef(href).replace(/^\.\//, '').split(/[?#]/, 1)[0];
    return actualPath === expectedPath && /[?&]v=[^&#\s]+/.test(href);
  });
};

function checkCssFileRegistry() {
  const actual = filesUnder('css', '.css').map(normaliseRef).sort();
  const registered = cssAuditFiles.map(normaliseRef);
  const registeredSet = new Set(registered);
  const actualSet = new Set(actual);
  const unregistered = actual.filter((file) => !registeredSet.has(file));
  const missing = registered.filter((file) => !actualSet.has(file));
  const duplicates = registered.filter((file, index) => registered.indexOf(file) !== index);

  if (unregistered.length || missing.length || duplicates.length) {
    const details = [
      unregistered.length ? `unregistered CSS files: ${unregistered.join(', ')}` : '',
      missing.length ? `registered files missing from css/: ${missing.join(', ')}` : '',
      duplicates.length ? `duplicate registry entries: ${duplicates.join(', ')}` : '',
    ].filter(Boolean).join('; ');
    fail(`CSS file registry mismatch: ${details}`);
  } else {
    pass(`CSS file registry matches css/ (${registered.length} files)`);
  }
}

function checkRequiredFiles() {
  const required = [
    'index.html', 'version.json', 'package.json',
    'css/00-foundation.css', 'css/50-theme-tokens.css', 'css/60-punch-theme-system.css',
    'js/11b-oasis-engine.js', 'js/11c-oasis-dispatch.js', 'js/11d-oasis-ui.js', 'js/11e-oasis-troop-inventory.js',
    'js/17-attack-timer.js', 'js/29-alliance-operations.js', 'supabase/migrations/202612190002_travian_operations.sql', 'supabase/migrations/202612200001_travian_operation_planning.sql', 'supabase/migrations/202612200002_travian_operation_delete.sql', 'supabase/migrations/202612200004_travian_operation_participant_link_verify.sql', 'supabase/migrations/202612200005_travian_operation_report_edit_approval.sql', 'supabase/migrations/20261224144248_travian_owner_frequent_roster.sql', 'supabase/migrations/20261224170000_travian_fixed_player_portals.sql', 'supabase/migrations/20261224173000_travian_player_portal_backfill_and_stable_upsert.sql', 'supabase/migrations/20261224174000_travian_player_portal_operation_name_readback.sql', 'js/26-travian-village-paste-parser.js', 'js/27-training-village-import.js', 'js/28-training-queue-optimizer.js',
    'tests/preview/oasis-auto-dispatch.spec.mjs', 'tools/qa/check-project.mjs', 'tools/qa/theme-debt-budget.json',
    '.github/workflows/quality-check.yml'
  ];
  for (const file of required) if (!exists(file)) fail(`Missing required file: ${file}`);
  if (!errors.length) pass(`Required project files present (${required.length} checked)`);
}

// V761: read the standalone account name immediately before 詳細資料; never infer it from village names.
function checkVersion() {
  let version;
  try { version = JSON.parse(read('version.json')); }
  catch (error) { fail(`version.json is invalid JSON: ${error.message}`); return; }
  if (version.version !== 826) fail(`Expected version.json version 826, found ${version.version}`);
  let packageMeta;
  try { packageMeta = JSON.parse(read('package.json')); }
  catch (error) { fail(`package.json is invalid JSON: ${error.message}`); }
  if (packageMeta && packageMeta.version !== '826.0.0') fail(`Expected package.json version 826.0.0, found ${packageMeta.version}`);
  else if (packageMeta) pass('package.json version metadata matches V826');
  if (!String(version.build || '').includes('unified-smart-paste-auto-detection-resource-and-training')) fail('version.json build should retain the unified smart paste auto-detection capability');
  const html = read('index.html');
// V761: Battle Memoir uses automatic paste-save while preserving duplicate and invalid drafts.
  const battleMemoirSource = read('js/19-battle-memoir.js');
  const battleMemoirAutoPaste =
    html.includes('js/19-battle-memoir.js?v=761-ahk-battle-memoir-smart-read') &&
    !html.includes('id="memoirParseSave"') &&
    html.includes('id="memoirClear"') &&
    battleMemoirSource.includes("$('memoirRaw').addEventListener('paste'") &&
    battleMemoirSource.includes('parseAndSavePastedBattle()') &&
    battleMemoirSource.includes('all.some(x=>x.raw===r.raw)') &&
    battleMemoirSource.includes('window.clearTimeout(memoirPasteTimer)') &&
    battleMemoirSource.includes('data-delete-campaign') &&
    battleMemoirSource.includes('確定刪除') &&
    battleMemoirSource.includes('writeAll(current.filter(item=>!ids.has(item.id)))') &&
    battleMemoirSource.includes("Object.defineProperty(window, '__ttParseBattleMemoir'");
  if (battleMemoirAutoPaste) pass('V761 Battle Memoir auto-saves on paste, exposes the canonical parser for AHK smart recognition, protects duplicates and invalid drafts, and supports confirmed campaign deletion');
  else fail('V761 Battle Memoir must auto-save valid pasted reports, expose the canonical parser bridge and support confirmed campaign deletion without weakening duplicate/error safeguards');

  if (!html.includes('content="826"') || !html.includes('V826')) fail('index.html version markers are not consistently set to V826');
  const htmlMetaVersion = html.match(/<meta name="tt-build-version" content="(\d+)"/)?.[1];
  const titleVersion = html.match(/<title>Travian Toolkit V(\d+)/)?.[1];
  const brandVersion = html.match(/id="brandVersion">V(\d+)<\/span>/)?.[1];
  if (htmlMetaVersion !== String(version.version) || titleVersion !== String(version.version) ||
      brandVersion !== String(version.version) || packageMeta?.version !== String(version.version) + '.0.0') {
    fail('version.json, package.json, page title, build meta and brand badge must all match exactly');
  } else pass('All five formal version markers match the same release number');

  const oasisRosterPanelIndex = html.indexOf('id="oasisCoordinateRosterPanel"');
  const oasisCalculationResultIndex = html.indexOf('id="oasisTopResult"');
  if (oasisRosterPanelIndex >= 0 && oasisCalculationResultIndex > oasisRosterPanelIndex) {
    pass('V826 oasis coordinate roster renders before the calculation result area');
  } else {
    fail('V826 oasis coordinate roster must appear before the calculation result area');
  }

  const oasisScreenOcrSource = read('js/11d-oasis-ui.js');
  const oasisScreenOcrTests = read('tests/preview/oasis-auto-dispatch.spec.mjs');
  const oasisScreenOcrRegression =
    oasisScreenOcrSource.includes('function parseOasisScreenOcrRosterCounts(text,beastAliases)') &&
    oasisScreenOcrSource.includes('parseOasisScreenOcrRosterCounts(text,beastAliases)') &&
    oasisScreenOcrSource.includes('if(screenOcrCounts){') &&
    oasisScreenOcrTests.includes('iPhone screen-text OCR counts before each beast name') &&
    oasisScreenOcrTests.includes('iPhone oasis paste preserves an early coordinate-only snapshot until the full beast roster arrives') &&
    oasisScreenOcrTests.includes('iPhone oasis paste reads the full ClipboardEvent payload and parses the current 10/8/6 roster') &&
    oasisScreenOcrSource.includes('clipboard?.getData("text/plain")') &&
    oasisScreenOcrSource.includes('function isCompleteOasisScreenClipboardPayload(raw)') &&
    oasisScreenOcrSource.includes('function parseOasisCoordinateMatch(raw)') &&
    oasisScreenOcrSource.includes('function hasOasisRosterEndMarker(raw)') &&
    oasisScreenOcrSource.includes('const hasCoordinate=!!parseOasisCoordinateMatch(normalized)') &&
    oasisScreenOcrTests.includes('iPhone oasis paste prefers a complete HTML clipboard representation over a partial plain-text snapshot') &&
    oasisScreenOcrTests.includes('iPhone oasis paste does not cancel a partial ClipboardEvent snapshot while waiting for native paste completion') &&
    oasisScreenOcrSource.includes('function renderOasisClipboardRecoveryStatus(raw,coordMatch)') &&
    oasisScreenOcrSource.includes('navigator.clipboard.readText()') &&
    oasisScreenOcrSource.includes('window.__ttCancelOasisPendingDispatch=') &&
    oasisScreenOcrTests.includes('incomplete iPhone oasis paste exposes exact received-text diagnostics and a clipboard reread recovery action') &&
    oasisScreenOcrTests.includes('clipboard reread restores the full oasis beast roster even when the initial paste was truncated') &&
    oasisScreenOcrTests.includes('clipboard reread rejects a beast roster without the OCR section end marker') &&
    oasisScreenOcrTests.includes('clipboard reread reports when the system clipboard itself is still truncated') &&
    oasisScreenOcrTests.includes('iPhone OCR recovers a pipe misread as digit 1 and tolerates wrapped/typo roster-end text') &&
    oasisScreenOcrTests.includes('iPhone OCR does not guess an ambiguous coordinate when the pipe-like digit could be a real coordinate digit') &&
    oasisScreenOcrTests.includes('existing oasis paste formats keep their original before-name and after-name parsing') &&
    oasisScreenOcrSource.includes('Do not call calcOasis for coordinate-only or partial OCR snapshots');
  if (oasisScreenOcrRegression) pass('V796 adds a dedicated iPhone oasis OCR parser while retaining the original parser branch with before-name and after-name regression coverage');
  else fail('V796 iPhone oasis OCR support must stay in a dedicated parser branch and include legacy before-name/after-name regression tests');

  const oasisCoordinateRosterSource = read('js/11d-oasis-ui.js');
  const oasisCoordinateRosterCloudSync = read('js/10-cloud-sync.js');
  const oasisDispatchSource = read('js/11c-oasis-dispatch.js');
  const oasisCoordinateRosterRegression =
    oasisCoordinateRosterSource.includes('function parseOasisHeadingCoordinate(raw)') &&
    oasisCoordinateRosterSource.includes('function parseOasisResourceCategory(raw)') &&
    oasisCoordinateRosterSource.includes('function captureOasisCoordinateFromPageText(raw,metadata={})') &&
    oasisCoordinateRosterSource.includes('function markOasisScanResult(coord,result,beasts=[])') &&
    oasisCoordinateRosterSource.includes('if(metadata.scanResult){') &&
    oasisCoordinateRosterSource.includes('function markOasisDispatchOpened(coord,ts=Date.now())') &&
    oasisCoordinateRosterSource.includes('function exportOasisRosterForAhk()') &&
    oasisCoordinateRosterSource.includes('items.push(item)') && !oasisCoordinateRosterSource.includes('items.unshift(item)') &&
    oasisScreenOcrTests.includes('new oasis coordinates are appended to the end of Toolkit and AHK patrol order') &&
    oasisCoordinateRosterSource.includes('OASIS_SCAN_REPEAT_WINDOW_MS=60*60*1000') &&
    oasisCoordinateRosterSource.includes('classifyResourceBonus:parseOasisResourceCategory') &&
    oasisCoordinateRosterSource.includes('磚塊|砖块|泥磚|泥砖') &&
    oasisCoordinateRosterSource.includes('鋼鐵|钢铁|鐵礦') &&
    oasisScreenOcrTests.includes('Travian Taiwanese 25% 磚塊 oasis bonus is classified as clay') &&
    oasisScreenOcrTests.includes('Travian Taiwanese 25% 鋼鐵 and 穀物 oasis bonuses classify as Iron') &&
    oasisCoordinateRosterSource.includes('window.TTOasisCoordinateRoster=Object.freeze(') &&
    oasisCoordinateRosterSource.includes('travianToolkitOasisCoordinateRosterV1') &&
    oasisCoordinateRosterCloudSync.includes('travianToolkitOasisCoordinateRosterV1') &&
    oasisCoordinateRosterCloudSync.includes('travianOasisDispatchLogV1') &&
    oasisDispatchSource.includes('roster.markDispatch(key,now)') &&
    oasisScreenOcrTests.includes('window.saveOasisDispatch({ x: -58, y: 82 })') &&
    html.includes('id="oasisCoordinateRosterPanel"') &&
    html.includes('綠洲種類') &&
    oasisScreenOcrTests.includes('Toolkit owns oasis resource classification, scan history and duplicate-dispatch metadata') &&
    oasisScreenOcrTests.includes('F7 can save a validated oasis coordinate and category from incomplete text without marking it freshly scanned');
  if (oasisCoordinateRosterRegression) pass('V804 keeps Toolkit as the oasis data source and recognizes Travian Taiwanese 磚塊 as clay and 鋼鐵 as Iron, with scan history, duplicate-dispatch protection, AHK export and cloud sync');
  else fail('V804 oasis roster must recognize 磚塊 as clay and 鋼鐵 as Iron while preserving scan/dispatch metadata, the AHK bridge and cloud sync');

  const oasisRosterCollapsedByDefault =
    html.includes('id="oasisCoordinateRosterDetails"') &&
    html.includes('<summary class="oasis-coordinate-roster-summary">') &&
    html.includes('id="oasisCoordinateRosterFilter"') &&
    html.includes('id="oasisCoordinateRosterCount"') &&
    !/<details[^>]*id="oasisCoordinateRosterDetails"[^>]*open/.test(html) &&
    read('css/60-punch-theme-system.css').includes('V801 — keep the long Oasis coordinate roster collapsed until requested') &&
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes('V801 Oasis coordinate roster stays collapsed by default') &&
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes("await expect(details).not.toHaveAttribute('open', '')");
  if (oasisRosterCollapsedByDefault) pass('V801 Oasis coordinate roster is collapsed on page load while count, category filter, saved rows and expansion controls remain available');
  else fail('V801 Oasis coordinate roster must stay collapsed by default while keeping count, filter, saved rows and accessible expansion');


  const backupSource=read('js/22-full-backup-export.js');
  const retiredBattleBackup =
    !backupSource.includes("indexedDB.open('TravianOasisBattleDB'") &&
    backupSource.includes("'travian_oasis_battle_database_v1'") &&
    backupSource.includes("appVersion:'V799'");
  if(retiredBattleBackup) pass('V799 full backup exports current personal data without reopening retired oasis battle-report storage');
  else fail('V799 full backup must no longer open or export the retired oasis battle-report database');

  const enemyMonitorSource=read('js/12-enemy-population-monitor.js');
  const enemySummaryAndAlertNavigation=
    html.includes('id="enemyParsedPreview" hidden') &&
    html.includes('js/12-enemy-population-monitor.js?v=774-enemy-monitor-summary-alert-jumps') &&
    enemyMonitorSource.includes('function alertReason(s,level)') &&
    enemyMonitorSource.includes('enemy-player-summary-table') &&
    enemyMonitorSource.includes('enemy-alert-table') &&
    enemyMonitorSource.includes('data-enemy-jump') &&
    enemyMonitorSource.includes('enemy-history-owner') &&
    enemyMonitorSource.includes("s.d1>=50||s.d7>=100") &&
    enemyMonitorSource.includes("s.d1>=25||s.d7>=50") &&
    read('tests/preview/site-open.spec.mjs').includes('V777 renders the Punch player overview and keeps name/alert controls compact while preserving history jumps') &&
    read('css/40-latest-feature-overrides.css').includes('V774 — Enemy Monitor: cross-player totals');
  if(enemySummaryAndAlertNavigation) pass('V774 Enemy Monitor hides the raw parse preview, renders all-player statistics and alert villages, and supports direct history jumps');
  else fail('V774 Enemy Monitor must hide the duplicate parse preview and expose aggregate/player alert tables with working direct history navigation');

  const frequentRosterPunchLayout =
    html.includes('rosterLayout=775-compact-readable') &&
    read('css/60-punch-theme-system.css').includes('V775 — compact, readable frequent-roster rows') &&
    read('css/60-punch-theme-system.css').includes('grid-template-areas:"identity villages actions";') &&
    read('css/60-punch-theme-system.css').includes('font-size:17px;') &&
    read('css/60-punch-theme-system.css').includes('font-size:13.5px;') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('actionButtonTopSpread') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('villageMetaFontSize');
  if(frequentRosterPunchLayout) pass('V775 frequent roster uses compact identity/village/action columns with readable names and village details');
  else fail('V775 frequent roster must keep player, villages and horizontal actions compact with larger readable type');

  const frequentRosterAddButtonTop =
    html.includes('rosterAdd=776-top-aligned') &&
    read('css/60-punch-theme-system.css').includes('V776 — keep the frequent-roster add-player action pinned to the top') &&
    read('css/60-punch-theme-system.css').includes('#opsFrequentRoster > .ops-roster-heading {\n    display:block;\n    position:relative;') &&
    read('css/60-punch-theme-system.css').includes('#opsFrequentRoster #opsFrequentRosterAdd {\n    position:absolute;\n    top:0;') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('addButtonTopOffset') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('headingDisplay');
  if(frequentRosterAddButtonTop) pass('V776 frequent-roster add-player button aligns to the top of the expanded roster on desktop and mobile');
  else fail('V776 frequent-roster add-player button must stay top-aligned instead of vertically centering beside the expanded list');

  const battleMemoirInlineActionToolbar =
    html.includes('memoirActionRail=779-inline-actions') &&
    read('css/60-punch-theme-system.css').includes('V779 — Battle Memoir controls become one clean inline toolbar') &&
    read('css/30-responsive-and-surface-overrides.css').includes('[class*="card"]:not(.enemy-player-card):not(.memoir-card-head-actions)') &&
    read('css/60-punch-theme-system.css').includes('flex-wrap:nowrap;') &&
    read('css/60-punch-theme-system.css').includes('background:transparent;') &&
    read('css/60-punch-theme-system.css').includes('width:auto;') &&
    read('tests/preview/site-open.spec.mjs').includes('desktopToolbar.removeWidth') &&
    read('tests/preview/site-open.spec.mjs').includes('mobileToolbar.removeLeft');
  if(battleMemoirInlineActionToolbar) pass('V779 Battle Memoir campaign status and delete controls use a compact inline toolbar with no nested panel');
  else fail('V779 Battle Memoir campaign actions must be compact, horizontally aligned controls without an outer panel');

  const attackTaskDispatchCard =
    html.includes('attackActions=782-unified-wave-row-walnut') &&
    read('css/60-punch-theme-system.css').includes('V780 — compact, tiered dispatch card for each attack task') &&
    read('js/17-attack-timer.js').includes('class="attack-row-action-card"') &&
    read('css/60-punch-theme-system.css').includes('V781 — unify attack task cards on the warm Punch surface') &&
    read('css/50-theme-tokens.css').includes('--tt-theme-attack-action-card-raised: #3b2a1e;') &&
    read('css/50-theme-tokens.css').includes('--tt-theme-attack-action-card-deep: #251b15;') &&
    read('css/60-punch-theme-system.css').includes('background:linear-gradient(145deg,var(--tt-theme-attack-action-card-raised),var(--tt-theme-attack-action-card-deep)) !important;') &&
    read('css/60-punch-theme-system.css').includes('border:1px solid var(--tt-theme-attack-action-card-border) !important;') &&
    !read('css/40-latest-feature-overrides.css').includes('min-height:34px!important;') &&
    (read('css/60-punch-theme-system.css').slice(read('css/60-punch-theme-system.css').indexOf('V781 — unify attack task cards'),read('css/60-punch-theme-system.css').indexOf('/* V782 — unify the full attack task row surfaces.')).match(/!important/g)||[]).length === 6 &&
    read('tests/preview/site-open.spec.mjs').includes('V782 attack row and dispatch controls keep a consistent warm Punch surface for true and fake waves');
  if (attackTaskDispatchCard) pass('V781 attack task cards use one enforced warm Punch surface while true-wave blue stays on the compact loadout label');
  else fail('V781 attack task cards must enforce a consistent warm Punch surface independently of wave row styling');

  const attackWaveRowSurfaces =
    html.includes('attackActions=782-unified-wave-row-walnut') &&
    read('css/60-punch-theme-system.css').includes('V782 — unify the full attack task row surfaces') &&
    read('css/60-punch-theme-system.css').includes('background:linear-gradient(145deg,var(--tt-theme-page-panel-raised),var(--tt-theme-page-panel) 70%,var(--tt-theme-page-inset)) !important;') &&
    read('css/60-punch-theme-system.css').includes('border:1px solid var(--tt-theme-page-line-strong) !important;') &&
    read('css/60-punch-theme-system.css').includes('outline:none !important;') &&
    read('tests/preview/site-open.spec.mjs').includes('real-wave badge remains blue while the complete task row stays warm Punch') &&
    read('tests/preview/site-open.spec.mjs').includes('expect(attackEvenRowImage).toBe(attackOddRowImage)');
  if (attackWaveRowSurfaces) pass('V782 true/fake attack rows share the same walnut/champagne surface; only the true-wave badge remains blue');
  else fail('V782 must remove row-level blue backgrounds, outlines and cell borders while retaining the blue true-wave badge');

  const enemyOverviewPunchRework =
    html.includes('enemyOverview=777-punch-table') &&
    read('css/30-responsive-and-surface-overrides.css').includes('[class*="section"]:not(.enemy-overview-section)') &&
    read('css/30-responsive-and-surface-overrides.css').includes('button:not(.enemy-mini):not(.enemy-player-jump)') &&
    read('css/00-foundation.css').includes('button:not(.v494-feature-card):not(.tool-tab):not(.enemy-player-jump)') &&
    read('css/60-punch-theme-system.css').includes('V777 — Enemy Monitor summary is a Punch walnut report') &&
    read('css/60-punch-theme-system.css').includes('.enemy-alert-count-jump') &&
    read('tests/preview/site-open.spec.mjs').includes('visualStyle.alertBorderRadius');
  if(enemyOverviewPunchRework) pass('V777 Enemy Monitor totals use walnut section surfaces, text-only player links and compact champagne alert pills');
  else fail('V777 Enemy Monitor summary must exclude legacy woodland/button skins and expose compact Punch player and alert controls');

  const memoirVictoryTheme = read('css/60-punch-theme-system.css');
  const memoirOutcomeTheme = read('css/30-responsive-and-surface-overrides.css');
  const battleMemoirRealWaveWinPalette =
    memoirVictoryTheme.includes('V762 — Battle Memoir victories share the real-wave cyan-blue tokens.') &&
    memoirVictoryTheme.includes('var(--tt-theme-real-wave-surface-raised)') &&
    memoirVictoryTheme.includes('var(--tt-theme-real-wave-border)') &&
    memoirVictoryTheme.includes('var(--tt-theme-real-wave-accent)') &&
    memoirOutcomeTheme.includes('.memoir-result-win{background:var(--tt-theme-real-wave-surface)!important;border-color:var(--tt-theme-real-wave-border)!important;color:var(--tt-theme-real-wave-accent)!important}') &&
    memoirVictoryTheme.includes('V779 — Battle Memoir controls become one clean inline toolbar') &&
    memoirVictoryTheme.includes('flex-wrap:nowrap;') &&
    memoirVictoryTheme.includes('background:transparent;') &&
    memoirVictoryTheme.includes('.memoir-card-head-actions > .memoir-delete-campaign');
  if (battleMemoirRealWaveWinPalette) pass('V762/V779 Battle Memoir retains real-wave blue outcomes with a clean, frameless inline campaign action toolbar');
  else fail('Battle Memoir must retain real-wave blue victory styling and use the V779 frameless inline campaign action toolbar');

  const brandShellStart = html.indexOf('<div class="brand-memorial-shell"');
  const brandHeaderStart = html.indexOf('<header class="brand-hero">', brandShellStart);
  const brandArtStart = html.indexOf('class="brand-memorial-art punch-memorial-art"', brandHeaderStart);
  const brandToplineStart = html.indexOf('<div class="brand-topline">', brandHeaderStart);
  const brandHeaderEnd = html.indexOf('</header>', brandHeaderStart);
  const featureGridStart = html.indexOf('<div class="v494-feature-grid"', brandHeaderEnd);
  const integratedBrandMemorial =
    brandShellStart >= 0 &&
    brandHeaderStart > brandShellStart &&
    brandArtStart > brandHeaderStart &&
    brandToplineStart > brandArtStart &&
    brandHeaderEnd > brandToplineStart &&
    featureGridStart > brandHeaderEnd &&
    !html.includes('<section class="punch-memorial-card"') &&
    read('css/60-punch-theme-system.css').includes('.brand-memorial-shell > header.brand-hero > .brand-memorial-art') &&
    read('css/60-punch-theme-system.css').includes('.brand-memorial-shell > header.brand-hero > .brand-memorial-shade') &&
    html.includes('class="brand-memorial-shade"');
  if (integratedBrandMemorial) pass('V747 integrates the full Punchi memorial image as a blended right-side layer inside the Toolkit brand masthead');
  else fail('V747 Punchi artwork must sit inside the brand masthead with a blended overlay and no separate memorial card');

  const homepageShortcutFinish =
    (html.match(/class="v494-feature-card/g) || []).length === 3 &&
    (html.match(/class="tool-tab(?: active)?"/g) || []).length === 8 &&
    read('css/40-latest-feature-overrides.css').includes('rgba(211,164,126,.62)') &&
    read('css/40-latest-feature-overrides.css').includes('rgba(226,184,126,.78)') &&
    read('css/60-punch-theme-system.css').includes('V748 — premium metallic finish for the homepage shortcuts and navigation keys') &&
    read('css/60-punch-theme-system.css').includes('.v494-feature-card::before') &&
    read('css/60-punch-theme-system.css').includes('.v494-feature-icon') &&
    read('css/60-punch-theme-system.css').includes('.tool-tab.active:hover') &&
    read('css/60-punch-theme-system.css').includes('#v288-cloud-bar + .tool-tabs > button.tool-tab {') &&
    read('css/60-punch-theme-system.css').includes('#v288-cloud-bar + .tool-tabs > button.tool-tab.active {') &&
    read('css/60-punch-theme-system.css').includes('.tool-tabs .tool-tab::before') &&
    read('css/60-punch-theme-system.css').includes('linear-gradient(180deg,#9a784e 0%,#79572f 54%,#5a3d24 100%) !important;');
  if (homepageShortcutFinish) pass('V748 homepage shortcuts and the remaining eight navigation tabs use the coordinated Punch metallic finish after Oasis Database retirement');
  else fail('V748 homepage shortcuts need refined metallic cards, icon bezels, warm arrows and matched navigation-tab states');

  const homepageShortcutStyleIsolation =
    read('css/00-foundation.css').includes('button:not(.v494-feature-card):not(.tool-tab)') &&
    read('css/30-responsive-and-surface-overrides.css').includes('button:not(.v494-feature-card):not(.tool-tab)') &&
    !read('css/30-responsive-and-surface-overrides.css').includes('html body:not(.light-mode) .tool-tabs button{border-radius:10px!important}') &&
    !read('css/00-foundation.css').includes('button.tool-tab {\n  border-radius:8px !important;') &&
    !read('css/30-responsive-and-surface-overrides.css').includes('line-height:1.15 !important;border-radius:8px !important;') &&
    !read('css/30-responsive-and-surface-overrides.css').includes('.tool-tab { min-width:0 !important; min-height:44px !important;') &&
    read('css/60-punch-theme-system.css').includes('min-height:48px;') &&
    !read('css/40-latest-feature-overrides.css').includes('font-weight:900 !important;\n    border-radius:11px !important;')
    &&
    read('css/00-foundation.css').includes('button:not(.tool-tab):not(.enemy-mini):not(#oasisCalcTop)') &&
    !read('css/00-foundation.css').includes('html body:not(.light-mode) .tool-tab.active{') &&
    !read('css/00-foundation.css').includes('html body:not(.light-mode) .tool-tab,');
  if (homepageShortcutStyleIsolation) pass('V748 excludes homepage cards and navigation tabs from legacy global button skins so dedicated metal geometry can render');
  else fail('V748 legacy global button rules must not override the homepage shortcut-card and navigation-tab metal finish');

  const oasisInventoryRedundantControlsRemoved =
    !html.includes('id="oasisTroopInventoryManualClearBtn"') &&
    !html.includes('id="oasisTroopInventoryClearBtn"') &&
    !html.includes('id="oasisTroopInventorySyncBtn"') &&
    !read('js/11e-oasis-troop-inventory.js').includes('oasisTroopInventoryManualClearBtn') &&
    !read('js/11e-oasis-troop-inventory.js').includes('oasisTroopInventoryClearBtn') &&
    !read('js/11e-oasis-troop-inventory.js').includes('oasisTroopInventorySyncBtn') &&
    !read('js/11e-oasis-troop-inventory.js').includes('if (sync) sync.addEventListener') &&
    read('js/11e-oasis-troop-inventory.js').includes('paste.addEventListener("paste"') &&
    read('js/11e-oasis-troop-inventory.js').includes('function scrollToOasisInventoryAndPaste()') &&
    read('js/11e-oasis-troop-inventory.js').includes('document.querySelector(".oasis-topflow") || document.getElementById("oasisTroopInventory")') &&
    read('js/11e-oasis-troop-inventory.js').includes('block: "start", inline: "nearest"') &&
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes("armyPasteScroll).toEqual({ target: 'oasis-topflow', block: 'start', inline: 'nearest' })") &&
    !read('js/11e-oasis-troop-inventory.js').includes('document.getElementById("oasisPaste") || document.getElementById("oasisPasteWrap")') &&
    read('js/11e-oasis-troop-inventory.js').includes('window.setTimeout(syncPastedArmy, 0);') &&
    html.includes('id="oasisTroopInventoryManualSyncBtn"') &&
    read('js/11e-oasis-troop-inventory.js').includes('if (manualSync) manualSync.addEventListener("click"');
  if (oasisInventoryRedundantControlsRemoved) pass('V745 removes the redundant army parse button while keeping native paste auto-sync and manual troop setup');
  else fail('V745 must remove the army parse button and click handler while preserving native paste auto-sync and manual troop setup');

  const armyPasteScrollTarget =
    read('js/11e-oasis-troop-inventory.js').includes('function scrollToOasisInventoryAndPaste()') &&
    read('js/11e-oasis-troop-inventory.js').includes('document.querySelector(".oasis-topflow")') &&
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes("target: 'oasis-topflow', block: 'start', inline: 'nearest'");
  if (armyPasteScrollTarget) pass('V773 successful army-page paste scrolls to the live troop summary and oasis paste area together');
  else fail('V773 successful army-page paste must scroll to the Oasis top-flow inventory and target paste area');

  const frequentRosterOneClickApply =
    read('js/29-alliance-operations.js').includes('async function applySelectedFrequentRoster(){') &&
    read('js/29-alliance-operations.js').includes('await addParticipants({fromRoster:true});') &&
    read('js/29-alliance-operations.js').includes('async function addParticipants({fromRoster=false}={}){') &&
    read('js/29-alliance-operations.js').includes('const typedNames=fromRoster?[]:') &&
    read('js/29-alliance-operations.js').includes("if(!fromRoster)$('opsNewParticipantNames').value='';") &&
    html.includes('套用並建立專屬連結');
  if (frequentRosterOneClickApply) pass('V743 applying selected frequent players immediately creates their dedicated portals and preserves manually typed names');
  else fail('V743 frequent roster Apply must create selected player portals directly and preserve manual name entries');

  const operationNightfallDefaultName =
    read('js/17-attack-timer.js').includes("operationName:'OPERATION NIGHTFALL · '+new Date().toLocaleString('zh-TW',{hour12:false})") &&
    read('js/29-alliance-operations.js').includes("p_operation_name:String(plan.operationName||('OPERATION NIGHTFALL · '+new Date().toLocaleString('zh-TW',{hour12:false})))") &&
    read('js/29-alliance-operations.js').includes("operationName:String(plan.operationName||('OPERATION NIGHTFALL · '+new Date().toLocaleString('zh-TW',{hour12:false})))");
  if (operationNightfallDefaultName) pass('V743 newly generated alliance operations use OPERATION NIGHTFALL with the existing timestamp');
  else fail('V743 default operation names must use OPERATION NIGHTFALL and retain the timestamp');

  const homepageRefreshScrollGuard =
    html.includes('<script id="v721-homepage-refresh-scroll-top">') &&
    html.includes("navigationEntry?.type === 'reload'") &&
    html.includes("!window.location.hash") &&
    html.includes("history.scrollRestoration = 'manual'") &&
    html.includes("history.scrollRestoration = previousScrollRestoration || 'auto'") &&
    html.includes("window.scrollTo(0, 0)") &&
    html.includes("requestAnimationFrame");
  if (homepageRefreshScrollGuard) pass('V721 homepage reload returns to scroll top while preserving normal navigation and restoring browser scroll behavior afterward');
  else fail('V721 homepage reload must reset scroll restoration only for hash-free reloads and restore browser behavior afterward');

  const v743OperationNameCacheKeys =
    html.includes('30-responsive-and-surface-overrides.css?v=749-training-queue-ahk-bridge') &&
    html.includes('40-latest-feature-overrides.css?v=774-enemy-monitor-summary-alert-links') &&
    html.includes('50-theme-tokens.css?v=781-attack-card-palette-tokens') &&
    html.includes('60-punch-theme-system.css?v=749-oasis-duplicate-log-clear-all') &&
    html.includes('js/17-attack-timer.js?v=743-operation-nightfall-name') &&
    html.includes('css/60-punch-theme-system.css?v=749-oasis-duplicate-log-clear-all&rev=760-battle-campaign-delete&memoir=762-battle-memoir-real-wave-win-actions&arrival=766-compact-owner-actions-refresh-relocation') &&
    read('css/60-punch-theme-system.css').includes('width:min(100%,228px)') &&
    read('css/60-punch-theme-system.css').includes('font-size:14px') &&
    read('css/60-punch-theme-system.css').includes('font-size:11.5px');
  const removedNavigationControls =
    !html.includes('id="opsRefreshOperations"') &&
    !html.includes('class="ops-workflow-steps"') &&
    !html.includes('data-ops-jump=') &&
    !read('js/29-alliance-operations.js').includes('opsRefreshOperations') &&
    !read('js/29-alliance-operations.js').includes('data-ops-jump');
  if (removedNavigationControls) pass('V707 removes the unused operation-list refresh and workflow jump controls');
  else fail('V707 must remove the obsolete refresh and workflow jump controls from markup and JavaScript');
  if (v743OperationNameCacheKeys) pass('V748 CSS40/CSS60, V743 JS17, V766 JS29 and existing CSS50 cache keys match the current assets');
  else fail('V748 CSS40/CSS60, V743 JS17 and V764 JS29 cache keys must match the current assets');
 
  const v739LegacyPagePunchCss = read('css/60-punch-theme-system.css');
  const v739LegacyPageMarker = '/* V739 — Cache-safe Punch surfaces for legacy feature pages.';
  const v739LegacyPageStart = v739LegacyPagePunchCss.indexOf(v739LegacyPageMarker);
  const v739LegacyPageBlock = v739LegacyPageStart >= 0 ? v739LegacyPagePunchCss.slice(v739LegacyPageStart) : '';
  const v739LegacyPageSurfaces =
    ['#battleMemoirPage','#usefulLinksPage','#playerProfilePage'].every(selector => v739LegacyPageBlock.includes(selector)) &&
    ['--tt-theme-page-panel-raised','--tt-theme-page-line-strong','--tt-theme-page-chip','--tt-theme-page-inset','--tt-theme-page-row-a','--tt-theme-page-row-b'].every(token => v739LegacyPageBlock.includes(token)) &&
    !['#102b3e','#132b40','#17334a','rgba(76,151,190','rgba(74,166,206'].some(value => v739LegacyPageBlock.includes(value));
  if (v739LegacyPageSurfaces) pass('V741 Battle Memoir, Useful Links and Player Profile use warm Punch page surfaces; true-wave blue is untouched');
  else fail('V741 legacy feature pages must use warm Punch surfaces without residual blue fills or borders');

  const v741LegacyColorCss = read('css/30-responsive-and-surface-overrides.css');
  const v741LegacyColorTokens = read('css/50-theme-tokens.css');
  const v741LegacyColorTokenization =
    v741LegacyColorTokens.includes('--tt-theme-command-achievements-shell-base: #0b1e31;') &&
    v741LegacyColorTokens.includes('--tt-theme-command-metric-gradient-start: #17334b;') &&
    v741LegacyColorTokens.includes('--tt-theme-npc-history-control-gradient-end: #17334b;') &&
    (v741LegacyColorCss.match(/var\(--tt-theme-command-achievements-shell-base\)/g) || []).length === 2 &&
    v741LegacyColorCss.includes('var(--tt-theme-command-metric-gradient-start)') &&
    v741LegacyColorCss.includes('var(--tt-theme-npc-history-control-gradient-end)') &&
    v741LegacyColorCss.includes('color:var(--riv-muted)!important') &&
    v741LegacyColorCss.includes('border:1px solid var(--riv-mithril) !important') &&
    v741LegacyColorCss.includes('inset 3px 0 0 var(--v335-red-hi)') &&
    !v741LegacyColorCss.includes('#0b1e31') &&
    !v741LegacyColorCss.includes('#17334b') &&
    !v741LegacyColorCss.includes('color:#b7c6b8!important') &&
    !v741LegacyColorCss.includes('border:1px solid #587a67 !important') &&
    !v741LegacyColorCss.includes('inset 3px 0 0 #a94e53');
  if (v741LegacyColorTokenization) pass('V741 centralizes seven repeated CSS30 HEX uses across five exact color groups without changing computed colors or collapsing distinct semantic roles');
  else fail('V741 repeated legacy CSS30 color values must resolve through the exact existing aliases or dedicated CSS50 semantic tokens');

  const v804OasisPasteCacheKeys =
    html.includes('js/11c-oasis-dispatch.js?v=813-f6-nonblocking-patrol-dialogs') &&
    html.includes('js/11d-oasis-ui.js?v=815-oasis-no-beasts-90m-cooldown');
  if (v804OasisPasteCacheKeys) pass('V815 Oasis dispatch and classifier scripts use their current synchronized cache keys');
  else fail('V815 Oasis dispatch and classifier scripts must use the current synchronized cache keys');
 
  const oasisPasteAutoParseOnly =
    !html.includes('id="oasisClipboardPaste"') &&
    !read('js/11d-oasis-ui.js').includes('oasisClipboardPaste') &&
    read('js/11d-oasis-ui.js').includes('function renderOasisClipboardRecoveryStatus(raw,coordMatch)') &&
    read('js/11d-oasis-ui.js').includes('navigator.clipboard.readText') &&
    read('js/11d-oasis-ui.js').includes('input.addEventListener("input"') &&
    read('js/11d-oasis-ui.js').includes('input.addEventListener("paste"') &&
    html.includes('系統便會自動辨識座標與野怪並計算最佳派兵');
  if (oasisPasteAutoParseOnly) pass('V743 removes the redundant clipboard button while keeping native paste and automatic oasis parsing/calculation');
  else fail('V743 Oasis must use the paste field and native paste events for automatic parsing; remove the clipboard shortcut button and handler');

  const oasisPasteScrollToInventory =
    read('js/11d-oasis-ui.js').includes('const scrollToInventory=options.scrollToInventory===true;') &&
    read('js/11d-oasis-ui.js').includes("document.getElementById('oasisTroopInventory')") &&
    read('js/11d-oasis-ui.js').includes('scrollToInventory:true') &&
    read('js/11c-oasis-dispatch.js').includes('const inventoryTarget=$("#oasisTroopInventory");') &&
    !read('js/11c-oasis-dispatch.js').includes('const pasteTarget=$("#oasisPaste");');
  if (oasisPasteScrollToInventory) pass('V723 parsed oasis paste and post-dispatch handoff return the viewport to the current troop inventory panel');
  else fail('V723 oasis paste and post-dispatch flows must target #oasisTroopInventory instead of the oasis paste field');

  const attackPlannerPunchFormPolish =
    html.includes('60-punch-theme-system.css?v=749-oasis-duplicate-log-clear-all') &&
    html.includes('<div class="attack-label-row"><label for="atkServerSpeed">') &&
    html.includes('<div class="attack-label-row"><label for="atkSlowSpeed">') &&
    read('css/60-punch-theme-system.css').includes('height:42px;') &&
    read('css/60-punch-theme-system.css').includes('var(--punch-surface-2), var(--punch-surface-0)') &&
    read('css/60-punch-theme-system.css').includes('grid-template-columns:repeat(2,minmax(0,1fr));');
  if (attackPlannerPunchFormPolish) pass('V724 Attack Planner uses consistent label rows, 42px inputs, warm Punch surfaces and balanced country-time controls');
  else fail('V724 Attack Planner controls must keep unified labels, warm Punch surfaces, consistent sizing and balanced country-time layout');

  const taiwanSendDateMode =
    html.includes('id="atkSendTaiwanDate"') &&
    read('js/17-attack-timer.js').includes("const requestedSendEpoch=localDateTimeToUtcMs(") &&
    read('js/17-attack-timer.js').includes("$('atkSendTaiwanDate').disabled=!useSend;") &&
    read('js/17-attack-timer.js').includes("'atkSendTaiwanDate'");
  if (taiwanSendDateMode) pass('V725 Taiwan send-time mode includes a date field and calculates full date-time epochs');
  else fail('V725 Taiwan send-time mode must include and calculate the selected dispatch date');

  const attackCss40 = read('css/40-latest-feature-overrides.css');
  const attackLabelStart = attackCss40.indexOf('/* V725: Attack Planner label rows');
  const attackLabelEnd = attackCss40.indexOf('html body:not(.light-mode) div#attackTimerPage .attack-label-row::before', attackLabelStart);
  const attackWaveStart = attackCss40.indexOf('#atkResult .attack-wave-command-panel{');
  const attackWaveEnd = attackCss40.indexOf('@media(max-width:650px){', attackWaveStart);
  const attackLabelBlock = attackLabelStart >= 0 && attackLabelEnd > attackLabelStart
    ? attackCss40.slice(attackLabelStart, attackLabelEnd) : '';
  const attackWaveBlock = attackWaveStart >= 0 && attackWaveEnd > attackWaveStart
    ? attackCss40.slice(attackWaveStart, attackWaveEnd) : '';
  const punchAttackTimePalette =
    !read('css/30-responsive-and-surface-overrides.css').includes('linear-gradient(145deg,#174766,#0d2b43)') &&
    !read('css/30-responsive-and-surface-overrides.css').includes('var(--tt-raw-color-17364e),var(--tt-raw-color-10263a)') &&
    attackLabelBlock.length > 0 &&
    !attackLabelBlock.includes('var(--tt-raw-color-0d263b)') &&
    !attackLabelBlock.includes('rgba(30,105,145') &&
    attackWaveBlock.length > 0 &&
    !attackWaveBlock.includes('var(--tt-raw-color-0b1d30)') &&
    !attackWaveBlock.includes('#3b91b8') &&
    !attackWaveBlock.includes('#2a84a5') &&
    !read('js/17-attack-timer.js').includes('rgb(35 174 255)') &&
    !read('js/17-attack-timer.js').includes('var(--tt-theme-wave-fake-bg)') &&
    read('css/60-punch-theme-system.css').includes('V725 — Attack Planner note strips');
  if (punchAttackTimePalette) pass('V725 removes legacy blue/teal Attack Planner backgrounds and uses Punch walnut/champagne/crimson surfaces');
  else fail('V725 Attack Planner must not retain legacy blue/teal surfaces or note-strip backgrounds');

  const compactAttackWaveDock =
    html.includes('attackWaveLoadout=806-compact-command-dock') &&
    read('css/60-punch-theme-system.css').includes('V806 — Compact Punch command dock for the Attack Planner wave loadout') &&
    read('css/60-punch-theme-system.css').includes('grid-template-columns:repeat(2,minmax(0,1fr)) !important;') &&
    read('css/60-punch-theme-system.css').includes('grid-template-columns:minmax(0,1fr) 112px;') &&
    read('css/60-punch-theme-system.css').includes('grid-template-columns:minmax(0,1fr) 88px;') &&
    read('tests/preview/site-open.spec.mjs').includes('V806 attack-wave loadout uses compact paired Punch controls');
  if (compactAttackWaveDock) pass('V806 Attack Planner troop totals and wave settings use a compact responsive Punch command dock');
  else fail('V806 Attack Planner must retain the compact responsive wave loadout layout and browser regression guard');

  const warmAttackWaveStatus =
    html.includes('attackWaveStatus=807-warm-neutral') &&
    read('js/17-attack-timer.js').includes('<span class="attack-wave-status-ok">✓ 兵力足夠，可逐列出兵</span>') &&
    !read('js/17-attack-timer.js').includes('✅ 兵力足夠，可逐列出兵') &&
    read('css/60-punch-theme-system.css').includes('V807 — Remove green success fills from Attack Planner allocation feedback') &&
    read('css/60-punch-theme-system.css').includes('#atkWaveAllocationStatus') &&
    read('css/60-punch-theme-system.css').includes('background:transparent !important;') &&
    read('css/60-punch-theme-system.css').includes('color:var(--tt-theme-page-accent-bright) !important;') &&
    read('tests/preview/site-open.spec.mjs').includes('V807 Attack Planner allocation feedback stays in warm Punch colors');
  if (warmAttackWaveStatus) pass('V807 Attack Planner allocation status and success indicator use warm Punch accents without green fills or emoji');
  else fail('V807 Attack Planner allocation feedback must be warm Punch champagne/bronze rather than green');

  const countryTimezoneResultsRefresh =
    read('js/17-attack-timer.js').includes("document.querySelectorAll('.atk-country-group-check').forEach(el=>{") &&
    !read('js/17-attack-timer.js').includes("document.querySelectorAll('.atk-country-check').forEach(el=>{");
  if (countryTimezoneResultsRefresh) pass('V725 country timezone selection refreshes the result panel through the actual timezone group checkbox controls');
  else fail('V725 country timezone group checkboxes must refresh country-time conversion results');

  const countryTimezoneDirectorySource = read('js/17-attack-timer.js');
  const countryTimezonePresetStart = countryTimezoneDirectorySource.indexOf('const countryPresets=[');
  const countryTimezonePresetEnd = countryTimezoneDirectorySource.indexOf('];', countryTimezonePresetStart);
  const countryTimezonePresetBlock = countryTimezonePresetStart >= 0 && countryTimezonePresetEnd > countryTimezonePresetStart
    ? countryTimezoneDirectorySource.slice(countryTimezonePresetStart, countryTimezonePresetEnd) : '';
  const countryTimezoneDirectory = countryTimezonePresetBlock.length > 0 &&
    !countryTimezonePresetBlock.includes("id:'my'") &&
    !countryTimezonePresetBlock.includes('Malaysia') &&
    !countryTimezonePresetBlock.includes('馬來西亞') &&
    countryTimezonePresetBlock.includes("{id:'id',flag:'🇮🇩',name:'Indonesia',zh:'印尼',tz:'Asia/Jakarta'}") &&
    !countryTimezonePresetBlock.includes('Indonesia (Jakarta)') &&
    countryTimezonePresetBlock.includes("{id:'it',flag:'🇮🇹',name:'Italy',zh:'義大利',tz:'Europe/Rome'}") &&
    countryTimezonePresetBlock.includes("{id:'pl',flag:'🇵🇱',name:'Poland',zh:'波蘭',tz:'Europe/Warsaw'}") &&
    countryTimezonePresetBlock.includes("{id:'lt',flag:'🇱🇹',name:'Lithuania',zh:'立陶宛',tz:'Europe/Vilnius'}") &&
    ['it','pl','lt'].every(code => countryTimezoneDirectorySource.includes("'"+code+"': `<svg"));
  if (countryTimezoneDirectory) pass('V742 removes Malaysia, shortens Indonesia to 印尼, and adds Italy/Poland/Lithuania with DST-aware IANA zones and existing flags');
  else fail('V742 country timezones must omit Malaysia, display Indonesia without Jakarta, and include Italy, Poland and Lithuania with correct IANA zones and flags');

  const pastePurposeStyles = read('css/60-punch-theme-system.css');
  const distinctOasisPasteInputs =
    html.includes('id="oasisTroopInventoryPastePurpose"') &&
    html.includes('class="oasis-paste-purpose oasis-paste-purpose-army"') &&
    html.includes('id="oasisPastePurpose"') &&
    html.includes('class="oasis-paste-purpose oasis-paste-purpose-oasis"') &&
    pastePurposeStyles.includes('#oasisPage #oasisTroopInventoryPaste') &&
    pastePurposeStyles.includes('#oasisPage #oasisPaste') &&
    pastePurposeStyles.includes('border:1px solid var(--tt-theme-success-border)') &&
    pastePurposeStyles.includes('border:2px dashed var(--tt-theme-warning-border)');
  if (distinctOasisPasteInputs) pass('V716 visually distinguishes the army-inventory source from the oasis-target paste area');
  else fail('V716 army and oasis paste areas must keep distinct labels, task IDs and solid/dashed semantic frames');



  const refreshButtonPosition = html.indexOf('id="opsRefreshDashboard"');
  const reportsStepPosition = html.indexOf('id="opsReportsStep"');
  const plannerPosition = html.indexOf('id="opsPlannerPanel"');
  const dashboardPanelPosition = html.indexOf('id="opsDashboardPanel"');
  const refreshButtonPlacement =
    refreshButtonPosition > reportsStepPosition &&
    refreshButtonPosition < plannerPosition &&
    html.indexOf('id="opsRefreshDashboard"') === html.lastIndexOf('id="opsRefreshDashboard"') &&
    dashboardPanelPosition < reportsStepPosition;
  if (refreshButtonPlacement) pass('V707 ally report refresh button is placed in the reports section');
  else fail('V707 ally report refresh button must appear inside the reports section, not the dashboard header');

  const frequentRosterClient = read('js/29-alliance-operations.js');
  const rosterMarkupGuard =
    html.includes('<details class="ops-roster-disclosure" id="opsFrequentRosterDisclosure">') &&
    html.includes('id="opsFrequentRosterBody"') &&
    !html.includes('id="opsFrequentRosterDisclosure" open') &&
    frequentRosterClient.includes('function setFrequentRosterExpanded(expanded)') &&
    frequentRosterClient.includes('disclosure.open=!!expanded') &&
    frequentRosterClient.includes("setFrequentRosterExpanded(true)");
  if (rosterMarkupGuard) pass('V707 frequent ally roster is collapsed by default and expands for editing');
  else fail('V707 frequent ally roster must stay hidden by default and expand when opened or edited');

  const rosterLayoutCss = read('css/30-responsive-and-surface-overrides.css');
  const rosterHeaderLayout =
    rosterLayoutCss.includes('#opsFrequentRoster > .ops-roster-heading') &&
    rosterLayoutCss.includes('grid-template-columns:minmax(0,1fr) auto') &&
    rosterLayoutCss.includes('#opsFrequentRoster #opsFrequentRosterAdd') &&
    rosterLayoutCss.includes('width:190px');
  if (rosterHeaderLayout) pass('V707 frequent roster uses a balanced full-width desktop heading and compact add action');
  else fail('V707 frequent roster heading must remain full-width with a compact add-player action');

  const participantPlanTheme = read('css/60-punch-theme-system.css')
    .includes(':is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan)');
  if (participantPlanTheme) pass('V707 fixed player portal reuses the original private-portal attack plan styling');
  else fail('V707 fixed player portal must reuse the original private-portal attack plan styling');

  const frequentRosterMigration = read('supabase/migrations/20261224144248_travian_owner_frequent_roster.sql');
  const frequentRosterOwnerGuard =
    html.includes('id="opsFrequentRoster"') &&
    frequentRosterClient.includes("const FREQUENT_ROSTER_DATA_KEY='travian_alliance_frequent_roster_v1'") &&
    frequentRosterClient.includes("client.from('toolkit_sync_data')") &&
    frequentRosterClient.includes("add_travian_operation_player") &&
    frequentRosterClient.includes("selectedFrequentRoster()") &&
    frequentRosterClient.includes("function captureFrequentRosterEditor()") &&
    frequentRosterClient.includes("function saveFrequentRosterEditor()") &&
    frequentRosterClient.includes("data-roster-remove-village") &&
    frequentRosterClient.includes("villages:rows.map") &&
    frequentRosterMigration.includes('v_user uuid := auth.uid()') &&
    frequentRosterMigration.includes('owner_user_id=v_user') &&
    frequentRosterMigration.includes('to authenticated') &&
    !frequentRosterMigration.includes('to anon');
  if (frequentRosterOwnerGuard) pass('V703 owner-scoped frequent roster uses per-user cloud sync, owner-checked participant creation and multi-village report payloads');
  else fail('V703 frequent roster must remain owner-only, use the user-scoped sync row and seed only validated multi-village metadata');
  const fixedPlayerPortalMigration = read('supabase/migrations/20261224170000_travian_fixed_player_portals.sql');
  const currentMissionPortalMigration = read('supabase/migrations/20261224180000_travian_player_portal_current_operations_only.sql');
  const fixedPlayerPortalGuard =
    frequentRosterClient.includes("const current=operations.filter(o=>String(o.status||'')!=='closed')") &&
    currentMissionPortalMigration.includes("and o.status <> 'closed'") &&
    frequentRosterClient.includes('data-player-report-editor') &&
    frequentRosterClient.includes('data-player-report-compact') &&
    frequentRosterClient.includes("const collapsed=submitted&&editState!=='approved'&&!closed") &&
    frequentRosterClient.includes('request.hidden=closed||!collapsed') &&
    frequentRosterClient.includes("const collapsed=submitted&&editState!=='approved'") &&
    frequentRosterClient.includes("opsParticipantReportEditor") &&
    frequentRosterClient.includes("opsParticipantReportCompactStatus") &&
    html.includes('id="opsParticipantReportEditor"') &&
    html.includes('id="opsParticipantReportCompact"') &&
    !frequentRosterClient.includes("Operation History") &&
    frequentRosterClient.includes("rpc('add_travian_operation_player'") &&
    frequentRosterClient.includes("rpc('get_travian_player_portal'") &&
    frequentRosterClient.includes("rpc('submit_travian_player_portal_report'") &&
    frequentRosterClient.includes("rpc('request_travian_player_portal_report_edit'") &&
    frequentRosterClient.includes("rpc('owner_get_or_create_travian_player_portal'") &&
    frequentRosterClient.includes("rpc('owner_revoke_travian_player_portal'") &&
    frequentRosterClient.includes('function loadPlayerPortal') &&
    frequentRosterClient.includes('function submitPlayerPortalReport') &&
    frequentRosterClient.includes('const playerToken=()=>') &&
    fixedPlayerPortalMigration.includes('owner_player_portal_id') &&
    fixedPlayerPortalMigration.includes('unique (owner_user_id, roster_player_id)') &&
    fixedPlayerPortalMigration.includes('auth.uid()') &&
    fixedPlayerPortalMigration.includes('SECURITY INVOKER');
  if (fixedPlayerPortalGuard) pass('V707 fixed player portal uses owner-scoped identities, separate operation reports and legacy-link compatibility');
  else fail('V707 fixed player portal must preserve owner isolation and per-operation report boundaries');
  const operationsClient = read('js/29-alliance-operations.js');
  const operationsSql = read('supabase/migrations/202612190002_travian_operations.sql');
  const operationsSeparatePage = html.includes('data-page="allianceOpsPage"') &&
    html.includes('id="allianceOpsPage"') &&
    html.includes('js/29-alliance-operations.js?v=811-dynamic-personal-arrival-offset-copy') &&
    !html.includes('raidRoomPanel') &&
    !html.includes('29-alliance-raid-room.js');
  const operationsPrivatePortal = [
    "rpc('create_travian_operation'",
    "rpc('get_travian_operation_participant'",
    "rpc('submit_travian_operation_participant_report'",
    "rpc('request_travian_operation_participant_report_edit'",
    "rpc('review_travian_operation_participant_report_edit'",
    'function setParticipantReportAccess',
    'function requestParticipantReportEdit',
    'function reviewParticipantReportEdit',
    "rpc('get_travian_operation_dashboard'",
    'location.hash',
    'function renderPlan',
    'function participantCountdownText',
    'TIME UNTIL SEND',
    'SEND AT · SERVER TIME',
    'ARRIVE AT · SERVER TIME',
    'function updateParticipantPlanCountdowns',
    'function openParticipantPlanSendPage',
    'data-plan-send-countdown',
    'data-participant-plan-send',
    'travianServerBase',
    'const TRIBE_UNITS',
    'hasArtifactBoots',
    'attackTroops',
    'function attackFields',
    'function reportVillages',
    "rpc('save_travian_operation_planning'",
    'function renderPlanner',
    'function scheduleForTarget',
    'planning_payload'
  ].every(fragment => operationsClient.includes(fragment)) &&
    !operationsClient.includes('Taiwan:') &&
    !operationsClient.includes('Time until send (Taiwan)');
  const operationsSendEntry = operationsClient.includes("params.set('gid','16')") &&
    operationsClient.includes("params.set('tt','2')") &&
    operationsClient.includes("params.set('c','3')") &&
    operationsClient.includes("params.set('eventType','3')") &&
    operationsClient.includes("params.set('x',String(target.x))") &&
    operationsClient.includes("params.set('y',String(target.y))") &&
    !operationsClient.includes("params.set('id','39')") &&
    !operationsClient.includes("params.set('troop[t1]'");
  const operationsCompactReport = !html.includes('id="opsArmyRaw"') &&
    !html.includes('data-village="name"') &&
    operationsClient.includes('data-village="coord"') &&
    operationsClient.includes('data-village="arena"') &&
    operationsClient.includes("select('artifactBoots'") &&
    operationsClient.includes('data-village="tribe"') &&
    operationsClient.includes('data-village="rams"') &&
    operationsClient.includes('data-village="catapults"') &&
    operationsClient.includes('attackTroops') &&
    operationsClient.includes("['none','No Boots']") &&
    operationsClient.includes("['large','Large Boots ×1.5']") &&
    operationsClient.includes("['small_unique','Small Boots ×2']") &&
    operationsClient.includes("['germanic','Teutons']") &&
    operationsClient.includes("['gaul','Gauls']") &&
    operationsClient.includes("['roman','Romans']");
  const operationsSecureSchema = [
    'create table if not exists public.travian_operations',
    'create table if not exists public.travian_operation_participants',
    'enable row level security',
    'travian_ops_token_hash',
    'get_travian_operation_participant',
    'submit_travian_operation_participant_report',
    'auth.uid()',
    'revoke all on table public.travian_operation_participants from public,anon,authenticated',
    'grant execute on function public.get_travian_operation_participant(text) to anon,authenticated'
  ].every(fragment => operationsSql.toLowerCase().includes(fragment.toLowerCase()));
  const planningSql = read('supabase/migrations/202612200001_travian_operation_planning.sql');
  const savePlanningSql = (planningSql.split('create or replace function public.save_travian_operation_planning')[1] || '').split('$;')[0] || '';
  const operationsPlanning = planningSql.includes('planning_payload jsonb') &&
    planningSql.includes('save_travian_operation_planning') &&
    planningSql.includes('owner_user_id=v_user') &&
    savePlanningSql.includes('set plan_payload=') &&
    !savePlanningSql.includes('profile_payload=') &&
    !savePlanningSql.includes('army_payload=') &&
    planningSql.includes('grant execute on function public.save_travian_operation_planning(uuid,jsonb,jsonb) to authenticated');
  const deleteMigration = read('supabase/migrations/202612200002_travian_operation_delete.sql');
  const operationsDeleteGuard = deleteMigration.includes('public.delete_travian_operation(p_operation_id uuid)') &&
    deleteMigration.includes('owner_user_id=v_user') &&
    deleteMigration.includes('security definer') &&
    deleteMigration.includes('grant execute on function public.delete_travian_operation(uuid) to authenticated') &&
    operationsSql.includes('references public.travian_operations(id) on delete cascade');
  const operationsDeleteConfirmation = operationsClient.includes("rpc('delete_travian_operation'") &&
    operationsClient.includes('data-delete-operation') &&
    operationsClient.includes("if(!confirm('確定要刪除整場") &&
    !operationsClient.includes('第二次確認') &&
    operationsClient.includes('所有專屬網址將立即失效');
  const compactParticipantActions =
    html.includes('盟友基本資料與私人連結管理') &&
    html.indexOf('id="opsRefreshDashboard"') > html.indexOf('盟友基本資料與私人連結管理') &&
    !html.slice(html.indexOf('id="opsReportsStep"'), html.indexOf('id="opsReportsStep"') + 900).includes('id="opsRefreshDashboard"') &&
    operationsClient.includes('複製網址') && operationsClient.includes('停用入口') && operationsClient.includes('撤銷作戰') &&
    read('css/60-punch-theme-system.css').includes('grid-template-columns:repeat(3,minmax(0,1fr))') &&
    read('css/60-punch-theme-system.css').includes('height:30px') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('refreshButtonMetrics') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('accessMetrics.buttons');
  if (compactParticipantActions) pass('V766 participant actions are compact inline controls and report refresh is beside the report-status management heading');
  else fail('V766 participant actions must remain compact and the refresh button must live beside report-status management');

  const revokedParticipantPresentation =
    operationsClient.includes("$('opsParticipantsTable').innerHTML=live.length?live.map(p=>{") &&
    operationsClient.includes('const live=ps.filter(p=>!p.revoked)') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('commander report table hides revoked participants') &&
    read('tests/preview/alliance-operations.spec.mjs').includes("not.toContainText('Nadrak')");
  if (revokedParticipantPresentation) pass('V769 hides revoked players from the commander report table while preserving their participant records');
  else fail('V769 commander report table must omit revoked players without deleting source records');

  const bootsDisplayLabels =
    operationsClient.includes("['small_unique','小型神器靴 ×2']") &&
    operationsClient.includes("small_unique:'小型神器靴 ×2'") &&
    operationsClient.includes("Small Boots ×2") &&
    read('personal-war-planner/pwp.js').includes('Small Boots ×2') &&
    read('personal-war-planner/index.html').includes('pwp.js?v=770-small-boots-label') &&
    !operationsClient.includes('小型／唯一神器靴') &&
    !operationsClient.includes('Small / Unique Boots ×2') &&
    !read('personal-war-planner/pwp.js').includes('Small / Unique Boots ×2') &&
    read('tests/preview/personal-war-planner.spec.mjs').includes("toContainText('Small Boots ×2')");
  if (bootsDisplayLabels) pass('V770 small Hero Boots are labelled Small Boots ×2 consistently without the Unique wording');
  else fail('V770 small Hero Boots display labels must say Small Boots ×2 and omit Unique');
  
  const participantRosterLayout =
    html.includes('class="ops-table ops-participant-roster"') &&
    operationsClient.includes('class="ops-participant-row"') &&
    operationsClient.includes('class="ops-report-status-pill is-reported"') &&
    operationsClient.includes('class="ops-report-village-coordinate"') &&
    read('css/60-punch-theme-system.css').includes('table-layout:fixed;') &&
    read('css/60-punch-theme-system.css').includes('.ops-participant-roster tbody tr.ops-participant-row') &&
    read('css/60-punch-theme-system.css').includes('grid-template-areas:') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('desktopLayout.coordinateFont') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('mobileLayout.documentOverflow');
  if (participantRosterLayout) pass('V771 commander roster keeps balanced desktop columns, readable data labels and mobile participant cards');
  else fail('V771 commander roster must use readable fixed-width desktop columns and stacked mobile participant cards');

  const arrivalTunerSingleLineValue =
    read('css/60-punch-theme-system.css').includes('flex-flow:row nowrap;') &&
    read('css/60-punch-theme-system.css').includes('min-width:max-content;') &&
    read('css/60-punch-theme-system.css').includes('grid-template-columns:repeat(3,minmax(0,1fr));') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('desktopTunerMetrics.valueWhiteSpace') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('mobileTunerMetrics.buttonTopSpread');
  if (arrivalTunerSingleLineValue) pass('V772 arrival tuner keeps the signed seconds value on one line and aligns all three controls on desktop and mobile');
  else fail('V772 arrival tuner value must stay on one line with three aligned controls');

  const participantHeaderSettings =
    html.includes('id="opsParticipantProfileSummary"') &&
    operationsClient.includes('function mergeProfileAndArmyVillages') &&
    operationsClient.includes('function renderParticipantHeaderSettings') &&
    operationsClient.includes('CataTime') &&
    operationsClient.includes('SEND FROM') &&
    !operationsClient.includes("const name=String(v.villageName||v.name||('Village '+(i+1))).trim()") &&
    read('css/60-punch-theme-system.css').includes('.ops-participant-profile-summary') &&
    read('css/60-punch-theme-system.css').includes('var(--tt-theme-page-panel-raised)') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('Small Boots ×2') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('CataTime');
  if (participantHeaderSettings) pass('V769 participant portal header shows source coordinates, TS level, Hero Boots and CataTime without non-editable village names');
  else fail('V769 participant portal header must show source coordinates, TS level, Hero Boots and CataTime while hiding village names');

  const participantArrivalOffset =
    operationsClient.includes('function participantArrivalOffsetSeconds') &&
    operationsClient.includes('function participantArrivalOffsetCopy') &&
    operationsClient.includes('participantArrivalOffsetCopy(offset)') &&
    operationsClient.includes('participantArrivalOffsetCopy(calc.arrivalOffsetSeconds)') &&
    operationsClient.includes('function shiftParticipantTaskSchedule') &&
    operationsClient.includes('data-arrival-offset-step') &&
    operationsClient.includes('data-arrival-offset-reset') &&
    operationsClient.includes('participant?.plan_payload?.arrivalOffsetSeconds') &&
    operationsClient.includes('p_participant_plans:[generated]') &&
    operationsClient.includes('refreshParticipantAccessCells(dashboardSnapshot?.participants') &&
    html.includes('js/29-alliance-operations.js?v=811-dynamic-personal-arrival-offset-copy') &&
    html.includes('arrival=766-compact-owner-actions-refresh-relocation') &&
    html.includes('profile=768-send-coord-only') &&
    read('css/60-punch-theme-system.css').includes('width:min(100%,228px)') &&
    read('css/60-punch-theme-system.css').includes('height:30px') &&
    read('css/60-punch-theme-system.css').includes('font-size:14px') &&
    read('css/60-punch-theme-system.css').includes('font-size:11.5px') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('owner adjusts one participant arrival and send times without changing other allies');
  if (participantArrivalOffset) pass('V766 keeps compact participant actions in one row, moves report refresh beside the report-management heading, and preserves per-player arrival tuning');
  else fail('V766 participant management actions must stay compact, with report refresh beside the report-management heading and V764 schedule behavior preserved');

  const participantLinkMigration = read('supabase/migrations/202612200004_travian_operation_participant_link_verify.sql');
  const operationsOriginalPrivateLinks =
    operationsClient.includes('ttAllianceOpsPrivateLinks:') &&
    operationsClient.includes('function restorePrivateLinks') &&
    operationsClient.includes('data-view-participant-link') &&
    operationsClient.includes('data-register-original-link') &&
    operationsClient.includes('function toggleOriginalLink') &&
    operationsClient.includes('function savedPrivateUrl') &&
    operationsClient.includes("rpc('verify_travian_operation_participant_token'") &&
    !operationsClient.includes('data-regenerate-participant-link') &&
    !operationsClient.includes('rotate_travian_operation_participant_token') &&
    participantLinkMigration.includes('drop function if exists public.rotate_travian_operation_participant_token(uuid)') &&
    participantLinkMigration.includes('public.verify_travian_operation_participant_token') &&
    participantLinkMigration.includes('o.owner_user_id=v_user') &&
    participantLinkMigration.includes('p.token_hash=public.travian_ops_token_hash(lower(p_token))') &&
    participantLinkMigration.includes('security definer') &&
    participantLinkMigration.includes('grant execute on function public.verify_travian_operation_participant_token(uuid,text) to authenticated');
  if (operationsOriginalPrivateLinks) pass('V606 commanders can view the exact original participant URLs; legacy URLs can be registered after owner-only hash verification without token rotation');
  else fail('V606 must display stored original participant URLs and verify pasted legacy links without rotating or invalidating the original token');
  const privateLinkCloudRecovery =
    operationsClient.includes('async function restorePrivateLinks') &&
    operationsClient.includes("rpc('get_travian_operation_private_links'") &&
    operationsClient.includes('const restoreOperationId=operationId') &&
    operationsClient.includes('if(restoreOperationId!==operationId)return') &&
    operationsClient.includes('function refreshParticipantAccessCells') &&
    operationsClient.includes('data-private-link-cell') &&
    operationsClient.includes('refreshParticipantAccessCells(all)') &&
    operationsClient.includes("rpc('register_travian_operation_private_link'") &&
    operationsClient.includes('Promise.all(legacy.map') &&
    operationsClient.includes('cloudPrivateLinkIds') &&
    operationsClient.includes('data-sync-private-link');
  if (privateLinkCloudRecovery) pass('Participant private links restore from cloud and refresh the commander table without cross-operation races');
  else fail('Participant private-link cloud restore must refresh access controls and ignore stale operation responses');
  const revokePrivateLinkMigration = read('supabase/migrations/20261222054618_clear_revoked_travian_participant_private_tokens.sql');
  const revokedTokenCleanup = revokePrivateLinkMigration.includes('private_link_token_ciphertext = null') &&
    revokePrivateLinkMigration.includes('owner_user_id = v_user') &&
    revokePrivateLinkMigration.includes('revoked_at = coalesce(p.revoked_at, now())');
  if (revokedTokenCleanup) pass('Revoking a participant link clears its recoverable encrypted token while retaining owner checks');
  else fail('Revoking a participant link must clear encrypted token ciphertext and retain owner authorization');
  const reportEditApprovalSql = read('supabase/migrations/202612200005_travian_operation_report_edit_approval.sql');
  const reportEditSubmitBody = (reportEditApprovalSql.split('create or replace function public.submit_travian_operation_participant_report')[1] || '').split('$;')[0] || '';
  const reportEditApprovalGuard =
    reportEditApprovalSql.includes('add column if not exists report_edit_status') &&
    reportEditApprovalSql.includes('request_travian_operation_participant_report_edit') &&
    reportEditApprovalSql.includes('review_travian_operation_participant_report_edit') &&
    reportEditApprovalSql.includes('owner_user_id=v_user') &&
    reportEditApprovalSql.includes('for update of p') &&
    reportEditSubmitBody.includes("v_part.report_edit_status<>'approved'") &&
    reportEditSubmitBody.includes('REPORT_EDIT_APPROVAL_REQUIRED') &&
    reportEditSubmitBody.includes("report_edit_status='none'") &&
    reportEditApprovalSql.includes('grant execute on function public.review_travian_operation_participant_report_edit(uuid,boolean) to authenticated') &&
    reportEditApprovalSql.includes('grant execute on function public.request_travian_operation_participant_report_edit(text) to anon,authenticated');
  const reportEditApprovalClient =
    operationsClient.includes('function setParticipantReportAccess') &&
    operationsClient.includes("rpc('request_travian_operation_participant_report_edit'") &&
    operationsClient.includes("rpc('review_travian_operation_participant_report_edit'") &&
    operationsClient.includes('data-review-report-edit="approve"') &&
    operationsClient.includes('data-review-report-edit="reject"') &&
    html.includes('id="opsParticipantReportNotice"') &&
    html.includes('id="opsRequestReportEdit"');
  const reportEditApprovalRegression =
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('#opsSubmitReport')).toBeDisabled()") &&
    read('tests/preview/alliance-operations.spec.mjs').includes('REPORT_EDIT_APPROVAL_REQUIRED') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('Commander can approve or reject a pending participant report edit request') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('An approved participant report edit is consumed by one resubmission and then locks again');
  if (reportEditApprovalGuard && reportEditApprovalClient && reportEditApprovalRegression) pass('V636 participant reports lock server-side after first submit; only the operation owner can approve one edit, which is consumed on resubmission');
  else fail('V636 must enforce one-time commander approval for participant report edits in Supabase RPCs and the participant/commander UI');
  const operationsParticipantPortalShell =
    html.includes('<div class="card ops-portal-bootstrap" id="opsPortalBootstrap" role="status" aria-live="polite" style="display:none">') &&
    html.includes('id="opsParticipantPanel" hidden') &&
    html.includes('id="v607-early-private-portal-mode"') &&
    html.includes("location.hash.toLowerCase().startsWith('#alliance/')") &&
    html.includes("document.documentElement.lang = 'en'") &&
    html.includes('document.documentElement.classList.add(\'alliance-participant-portal\')') &&
    operationsClient.includes("function setParticipantPortalShell(enabled)") &&
    operationsClient.includes("classList.toggle('alliance-participant-portal',!!enabled)") &&
    operationsClient.includes("document.documentElement.lang=enabled?'en':'zh-Hant'") &&
    html.includes('class="ops-participant-identity"') && html.includes('id="opsParticipantTitle"') &&
    operationsClient.includes("node.style.setProperty('display','none','important')") &&
    operationsClient.includes("node.style.removeProperty('display')") &&
    !operationsClient.includes("function boot(){const t=token();if(t){activate();loadPortal(t)}else initCommander()}") &&
    read('css/60-punch-theme-system.css').includes('html.alliance-participant-portal body .v494-feature-grid') &&
    read('css/60-punch-theme-system.css').includes('html.alliance-participant-portal body #ttCommandCenter') &&
    read('css/60-punch-theme-system.css').includes('html.alliance-participant-portal body #v288-cloud-bar') &&
    read('css/60-punch-theme-system.css').includes('html.alliance-participant-portal body .tool-tabs') &&
    read('css/60-punch-theme-system.css').includes('html.alliance-participant-portal body .tool-page:not(#allianceOpsPage)');
  const privatePortalFirstPaintGuard =
    html.includes('<style id="v660-private-portal-data-gated-shell">') &&
    html.includes('html.alliance-participant-portal body > .wrap > :not(#allianceOpsPage)') &&
    html.includes('html.alliance-participant-portal body > .wrap > #allianceOpsPage > :not(#opsPortalBootstrap):not(#opsParticipantPanel):not(.ops-status)') &&
    html.includes('html.alliance-participant-portal body > .wrap > #allianceOpsPage > #opsPortalBootstrap:not([hidden])') &&
    html.includes('html.alliance-participant-portal body > .wrap > #allianceOpsPage > #opsParticipantPanel[hidden]') &&
    html.includes('display:none!important;') &&
    html.includes('id="opsPortalBootstrap"') &&
    html.includes('id="opsParticipantPanel" hidden') &&
    html.includes('id="opsParticipantTitle"></div>') &&
    html.includes('<script id="v636-alliance-operations-script" src="./js/29-alliance-operations.js?v=811-dynamic-personal-arrival-offset-copy"></script>');
  const loadPortalStart = operationsClient.indexOf("async function loadPortal(t)");
  const loadPortalEnd = operationsClient.indexOf("async function submitReport()", loadPortalStart);
  const loadPortalSource = operationsClient.slice(loadPortalStart, loadPortalEnd);
  const rpcDataReady = loadPortalSource.indexOf("await rpc('get_travian_operation_participant'") >= 0 &&
    loadPortalSource.indexOf("mode('participant')") > loadPortalSource.indexOf("await rpc('get_travian_operation_participant'") &&
    loadPortalSource.includes("if(bootstrap)bootstrap.hidden=true") &&
    loadPortalSource.includes("bootstrap.dataset.state='error'");
  if (privatePortalFirstPaintGuard && rpcDataReady) pass('V660 private portal keeps participant placeholders hidden and reveals the member card only after RPC data is rendered');
  else fail('V660 private portal must show a separate loader and keep the participant card hidden until private RPC data is rendered');

  const participantPortalRegression = read('tests/preview/alliance-operations.spec.mjs').includes('Participant placeholders stay hidden until the private RPC returns real member data') &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('#opsPortalBootstrap')).toBeVisible()") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('#opsParticipantPanel')).toBeHidden()") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('#ttCommandCenter')).toBeHidden()") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('.tool-tabs .tool-tab:visible')).toHaveCount(0)") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('#opsParticipantPanel')).toBeVisible()") &&
    read('tests/preview/alliance-operations.spec.mjs').includes('Private operation plan shows dated send and arrival times, live countdown, source village and a normal-attack game send button') &&
    read('tests/preview/alliance-operations.spec.mjs').includes("sendUrl.searchParams.get('y')).toBe('24')") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(countdown).toHaveText('Send time reached')") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("toContainText('TIME UNTIL SEND')") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("ops-plan-type-badge.is-fake") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("ops-plan-type-badge.is-real") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("desktopVisualSizes.time).toBeGreaterThanOrEqual(19)") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("reportTypography.inputSize).toBeGreaterThanOrEqual(14)") &&
    read('css/60-punch-theme-system.css').includes('#opsParticipantPanel input') &&
    read('tests/preview/alliance-operations.spec.mjs').includes("not.toContainText('Taiwan:')") &&
    read('css/60-punch-theme-system.css').includes('.ops-plan-type-badge.is-fake') &&
    read('css/60-punch-theme-system.css').includes('.ops-plan-type-badge.is-real') &&
    read('css/60-punch-theme-system.css').includes('.ops-plan-task.is-real-wave') &&
    !read('css/60-punch-theme-system.css').includes('border:3px solid var(--tt-theme-fake-wave-border)') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('waveFrameStyles.real.borderTopColor') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('waveFrameStyles.fake.backgroundImage') &&
    read('css/60-punch-theme-system.css').includes('.ops-plan-send-actions') &&
    read('css/60-punch-theme-system.css').includes('grid-template-areas:') &&
    read('css/60-punch-theme-system.css').includes('font-size:18px') &&
    read('css/60-punch-theme-system.css').includes('min-height:34px') &&
    read('css/60-punch-theme-system.css').includes('font-synthesis:none') &&
    read('css/60-punch-theme-system.css').includes('font-variant-numeric:tabular-nums') &&
    !read('js/29-alliance-operations.js').includes('Verify the source village and troop quantities before confirming in Travian') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('cardNonUnitTransforms.length).toBe(0') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('fivePlanLayout.maxCardHeight).toBeLessThanOrEqual(170)') &&
    read('index.html').includes('50-theme-tokens.css?v=781-attack-card-palette-tokens') &&
    !read('index.html').includes('ops-personal-plan-guidance') &&
    read('tests/preview/alliance-operations.spec.mjs').includes("waveFrameStyles.fake.borderTopWidth).toBe('1px')") &&
    !read('index.html').includes('id="opsGeneratedLinksWrap"') &&
     !read('css/60-punch-theme-system.css').includes('#opsInviteStep #opsGeneratedLinksWrap') &&
    read('js/29-alliance-operations.js').includes('function rememberCreatedParticipantLinks') &&
     !read('js/29-alliance-operations.js').includes('function revealGeneratedLinksOnMobile') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('#opsParticipantsTable [data-copy-player-portal-id]') &&
     read('tests/preview/alliance-operations.spec.mjs').includes("copiedPlayerLink).toContain('#player/')");
  if (operationsSendEntry) pass('V636 keeps REAL WAVE high-contrast, improves participant-plan text rendering, and removes redundant Send helper copy');
  else fail('V636 requires clear participant-plan text, compact Send controls, and the existing real/fake visual distinction');
  if (operationsParticipantPortalShell && participantPortalRegression) pass('V607 participant private URLs open a focused reporting shell with the Toolkit hub, cloud sync, navigation and unrelated tools hidden');
  else fail('V607 participant URLs must hide the Toolkit hub, cloud sync and unrelated tools before the page is shown, with browser regression coverage');
  const participantMultiVillageEnglish =
    !html.includes('id="opsAddVillage"') &&
    !operationsClient.includes('opsAddVillage') &&
    !operationsClient.includes('syncVillageCardControls') &&
    !operationsClient.includes('data-village-card-title') &&
    !operationsClient.includes('data-remove-village') &&
    operationsClient.includes("function villageCard(v={})") &&
    operationsClient.includes('const items=Array.isArray(rows)&&rows.length?rows:[{}]') &&
    operationsClient.includes('host.innerHTML=items.map(villageCard).join(\'\')') &&
    operationsClient.includes('villageName:String(card.dataset.villageName||\'\')') &&
    operationsClient.includes('const profile={villages:rows.map') &&
    operationsClient.includes('const army={villages:rows.map') &&
    operationsClient.includes('Attack Village Coordinates (x|y)') &&
    operationsClient.includes('Tournament Square Level') &&
    operationsClient.includes('Hero Boots') &&
    operationsClient.includes('Attack Troop Counts') &&
    operationsClient.includes('Siege Engine Counts') &&
    operationsClient.includes('Please select') &&
    html.includes('Submit Report') &&
    html.includes('id="opsParticipantReportNotice"') &&
    html.includes('id="opsRequestReportEdit"') &&
    operationsClient.includes('The commander has not published your personal operation plan yet.') &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('#opsAddVillage')).toHaveCount(0)") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('html')).toHaveAttribute('lang','en')") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(village.locator('[data-village-card-title]')).toHaveCount(0)") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('#opsSubmitReport')).toHaveText('Submit Report')") &&
    read('tests/preview/alliance-operations.spec.mjs').includes('Private participant report renders and submits every prefilled source village') &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await expect(page.locator('#opsVillageCards [data-village-card]')).toHaveCount(2)");
  if (participantMultiVillageEnglish) pass('V609/V703 participant portal remains English-only, supports all prefilled village cards, and has no add-row, index or remove controls');
  else fail('V609/V703 participant portal must stay English-only, render all prefilled villages, and avoid add-row, index or remove controls');

  const attackTargetParser = read('js/17-attack-timer.js');
  const manualTargetPasteOnly =
    html.includes('id="atkTargetPaste"') &&
    !html.includes('id="atkCalculate"') &&
    !html.includes('id="atkClear"') &&
    html.includes('id="atkStatus"') &&
    attackTargetParser.includes("manualTargetPaste.addEventListener('paste',()=>{") &&
    attackTargetParser.includes("if(String(manualTargetPaste.value||'').trim())calculate();") &&
    attackTargetParser.includes('function clearManualTargetPaste(){') &&
    attackTargetParser.includes('clearManualTargetPaste();') &&
    attackTargetParser.includes('貼上內容已清空。') &&
    !attackTargetParser.includes("const btn=$('atkCalculate')") &&
    !attackTargetParser.includes("btn.addEventListener('click',calculate)") &&
    !attackTargetParser.includes("$('atkClear').addEventListener");
  if (manualTargetPasteOnly) pass('V719 manual attack targets auto-calculate on paste; redundant calculate/clear buttons are removed and successful paste still clears the draft');
  else fail('V719 manual attack target input must auto-calculate on paste without calculate/clear buttons, retaining status and success-only draft clearing');

  const attackSettingsMarkup = html.slice(
    html.indexOf('<div class="attack-settings-grid">'),
    html.indexOf('<div class="attack-time-pair">')
  );
  const attackTimeMarkup = html.slice(
    html.indexOf('<div class="attack-time-pair">'),
    html.indexOf('<div class="attack-country-panel">')
  );
  const attackPlannerLayoutV720 =
    html.includes('class="attack-settings-caption"') &&
    attackSettingsMarkup.indexOf('id="atkServerSpeed"') < attackSettingsMarkup.indexOf('id="atkArena"') &&
    attackSettingsMarkup.indexOf('id="atkArena"') < attackSettingsMarkup.indexOf('id="atkSlowSpeed"') &&
    attackSettingsMarkup.indexOf('id="atkSlowSpeed"') < attackSettingsMarkup.indexOf('id="atkSourceCoord"') &&
    (attackTimeMarkup.match(/class="attack-time-card attack-time-card-/g) || []).length === 3 &&
    attackTimeMarkup.indexOf('id="atkArrival"') < attackTimeMarkup.indexOf('id="atkArrivalTaiwan"') &&
    attackTimeMarkup.indexOf('id="atkArrivalTaiwan"') < attackTimeMarkup.indexOf('id="atkSendTaiwan"') &&
    html.indexOf('<div class="attack-country-panel">') > html.indexOf('<div class="attack-time-pair">') &&
    ['useAtkArrival','useAtkArrivalTaiwan','useAtkSendTaiwan','useAtkCountry','atkArrivalDate','atkArrivalTaiwanDate','atkSendTaiwanDate','atkCountryDate','atkCountryArrival','atkCountryList','atkCountryResult'].every(id => html.includes('id="' + id + '"'));
  if (attackPlannerLayoutV720) pass('V720 attack planner uses four aligned march settings, three balanced time-mode cards and a separate country-time section with existing controls');
  else fail('V720 attack planner layout must retain all four march settings, the three time modes and country-time controls in the new visual hierarchy');

  const operationsAttackPlanExport =
    attackTargetParser.includes('window.__ttParseAttackTargets=parseTargets') &&
    attackTargetParser.includes('window.__ttParseGetterTasks=parseGetterTaskTable') &&
    attackTargetParser.includes('sourceCoord:sourceCoord') &&
    attackTargetParser.includes('sourceCoord:taskSourceCoord') &&
    attackTargetParser.includes('window.__ttBuildAttackPlanExportPayload=buildAttackPlanExportPayload') &&
    !attackTargetParser.includes('matchingSlowSpeed:Number($(') &&
    operationsClient.includes('window.__ttExportAttackPlanToAlliance=exportAttackPlanToAlliance') &&
    operationsClient.includes('function reportedSourceVillage(participant)') &&
    operationsClient.includes('function reportVillageTroopSummary(village)') &&
    operationsClient.includes('function calculateExportTaskForVillage(task,village,plan,operation)') &&
    operationsClient.includes('function buildExportedParticipantPlans(plan,participants,operation={})') &&
    operationsClient.includes('const slowestUnitKey=village?.planningSlowestUnitKey||defaultSlowestUnit(village||{})') &&
    operationsClient.includes('const assigned=tasks.map(task=>{') &&
    operationsClient.includes("assignmentMode:'allTargetsForEachConfiguredAlly'") &&
    operationsClient.includes('function operationServerLabel(op={})') &&
    operationsClient.includes('const hasMultiplier=/[x×][ ]*[0-9]+([.][0-9]+)?[ ]*$/i.test(label)') &&
    operationsClient.includes('function buildExportTaskMappingSummary(plan,participants)') &&
    operationsClient.includes('async function syncExportedPlanToParticipants(data)') &&
    operationsClient.includes('async function publishExportedPlan()') &&
    operationsClient.includes("addEventListener('click',publishExportedPlan)") &&
    operationsClient.includes('const invalidRoutes=proposedPlans.reduce') &&
    !operationsClient.includes('function resolveExportTaskMapping') &&
    !operationsClient.includes('data-export-task-mapping') &&
    !operationsClient.includes('manualAssignments') &&
    !operationsClient.includes('mappingDraftDirty') &&
    html.includes('id="atkExportAlliancePlan"') &&
    html.includes('id="opsImportedPlanSummary"') &&
    html.includes('id="opsPublishExportedPlanWrap"') &&
    html.includes('id="opsPublishExportedPlan"') &&
    html.includes('id="v636-alliance-operations-script"') &&
    html.includes('id="v635-attack-timer-script"') &&
    html.includes('id="opsExportTaskMappingWrap"') &&
    html.includes('id="opsExportTaskMappingList"') &&
    html.includes('直接發布行動計劃給盟友') &&
    !html.includes('opsExportMappingSlowSpeed') &&
    !html.includes('id="opsCreateForm"') &&
    !html.includes('id="opsOperationName"') &&
    html.includes('id="opsTargetStep" hidden') &&
    html.includes('id="opsPlannerPanel" hidden') &&
    read('css/60-punch-theme-system.css').includes('grid-template-columns:repeat(2,minmax(0,1fr))') &&
    read('css/60-punch-theme-system.css').includes('.ops-export-publish-card') &&
    read('css/60-punch-theme-system.css').includes('.ops-export-mapping-card') &&
    read('css/60-punch-theme-system.css').includes('.ops-export-task-map-row') &&
    read('css/60-punch-theme-system.css').includes('.ops-export-task-map-mode') &&
    !read('css/60-punch-theme-system.css').includes('.ops-export-mapping-toolbar') &&
    read('css/60-punch-theme-system.css').includes('writing-mode:horizontal-tb') &&
    read('css/60-punch-theme-system.css').includes(':active {\n  transform:translateY(2px) scale(.985)') &&
    read('css/60-punch-theme-system.css').includes('touch-action:manipulation') &&
    read('tests/preview/alliance-operations.spec.mjs').includes('V809 publishes to configured allies without troop reports; reported allies use actual units and every unreported tribe uses CATA Time with saved TS and Hero Boots') &&
    read('tests/preview/alliance-operations.spec.mjs').includes("expect(personalTasks).toHaveLength(3)") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("expect(allyCGamma.slowestUnitKey).toBe('imperian')") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("expect(wallTasks[0].slowestUnitKey).toBe('catapults')") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("expect(reportsAfterSync.find(p => p.id === 'ally-pending').tasks.map(t => t.taskId)).toEqual(['previous-task'])") &&
    read('tests/preview/alliance-operations.spec.mjs').includes("await page.locator('#opsPublishExportedPlan').click()") &&
    read('docs/ops/SUPABASE-ALLIANCE-OPERATIONS-SETUP.md').includes('未回報兵量者一律使用 CATA Time') &&
    operationsClient.includes("planningSlowestUnitKey:'catapults'") &&
    operationsClient.includes("village?.planningSlowestUnitKey||defaultSlowestUnit(village||{})") &&
    operationsClient.includes('統一使用 CATA Time') &&
    operationsClient.includes('function commanderSourceVillage(participant)') &&
    operationsClient.includes("troopDataBasis:village.planningBasis") &&
    operationsClient.includes('function buildExportTaskMappingSummary(plan,participants)');
  if (operationsAttackPlanExport) pass('V636 assigns every exported target to each fully reported ally, uses each ally actual slowest unit and village data to recalculate send times, and confirms all personal plans in one action');
  else fail('V636 must automatically give every exported target to each eligible ally, recalculate send times from their actual village reports, preserve existing reports, and publish all personal plans with one action');
  const operationsDeleteStyle = (read('css/60-punch-theme-system.css').split('/* V603 — explicit destructive action for deleting a complete alliance operation. */')[1] || '').split('/* V605 —')[0] || '';
  const operationsDeletePunch = operationsDeleteStyle.includes('.ops-delete-operation') &&
    operationsDeleteStyle.includes('color:var(--tt-theme-danger) !important;') &&
    (operationsDeleteStyle.match(/!important/g)||[]).length === 3;
  const operationsNoInventoryMath = html.includes('系統不計算剩餘兵力、不扣除兵力') &&
    html.includes('也不限制同一村莊參與多個波次') &&
    !operationsClient.includes('remainingTroop') && !operationsClient.includes('availableTroops');
  const oldRoomRemoved = !exists('js/29-alliance-raid-room.js') &&
    !exists('supabase/migrations/202612190001_travian_raid_rooms.sql') &&
    !exists('docs/ops/SUPABASE-RAID-ROOM-SETUP.md') &&
    !exists('tests/preview/alliance-raid-room.spec.mjs') &&
    !read('js/17-attack-timer.js').includes('travianRaidRoom');
  if (operationsSeparatePage && operationsPrivatePortal && operationsCompactReport && operationsSecureSchema && operationsPlanning && operationsDeleteGuard && operationsDeleteConfirmation && operationsOriginalPrivateLinks && operationsParticipantPortalShell && participantPortalRegression && participantMultiVillageEnglish && operationsAttackPlanExport && operationsDeletePunch && operationsNoInventoryMath && oldRoomRemoved) {
    pass('V636 automatic all-target ally assignments, individual send-time recalculation and private plan readability are guarded');
  } else {
    fail('V636 requires a compact in-card Send action, readable real/fake labels, and visible mobile ally private links');
  }

  const warmCanvasCss = read('css/60-punch-theme-system.css');
  const semanticTokensCss = read('css/50-theme-tokens.css');
  const themeAndOasisCss = read('css/10-theme-and-oasis.css');
  const attackOverridesCss = read('css/40-latest-feature-overrides.css');
  const responsiveSurfaceCss = read('css/30-responsive-and-surface-overrides.css');
  const foundationCss = read('css/00-foundation.css');
  const commandCenterSemanticTokens =
    semanticTokensCss.includes('--tt-theme-command-secondary: #d3bd83;') &&
    semanticTokensCss.includes('--tt-theme-command-metric-label: #d5c89f;') &&
    semanticTokensCss.includes('--tt-theme-command-metric-value: #f4efdf;') &&
    (responsiveSurfaceCss.match(/var\(--tt-theme-command-secondary\)/g) || []).length === 2 &&
    (responsiveSurfaceCss.match(/var\(--tt-theme-command-metric-label\)/g) || []).length === 2 &&
    (responsiveSurfaceCss.match(/var\(--tt-theme-command-metric-value\)/g) || []).length === 2 &&
    !responsiveSurfaceCss.includes('#d3bd83') &&
    !responsiveSurfaceCss.includes('#d5c89f') &&
    !responsiveSurfaceCss.includes('#f4efdf');
  if (commandCenterSemanticTokens) pass('V658 command-center text roles use three shared Punch semantic tokens in both rule scopes');
  else fail('V658 command-center text roles must use shared secondary, metric-label and metric-value tokens');
  const v664ResponsiveSemanticTokens = [
    '--tt-theme-ui-button-mid: #86683c;',
    '--tt-theme-ui-button-deep: #554329;',
    '--tt-theme-button-disabled-top: #514737;',
    '--tt-theme-button-disabled-mid: #393229;',
    '--tt-theme-button-disabled-text: #d8cdb8;',
    '--tt-theme-control-focus-edge: #d2b16e;',
    '--tt-theme-feature-note-surface-top: #30271f;',
    '--tt-theme-feature-note-copy: #cbbda5;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#86683c','#554329','#514737','#393229','#d8cdb8','#d2b16e','#30271f','#cbbda5'].every(color => !responsiveSurfaceCss.toLowerCase().includes(color)) &&
    ['--tt-theme-ui-button-mid','--tt-theme-ui-button-deep','--tt-theme-button-disabled-top','--tt-theme-button-disabled-mid','--tt-theme-button-disabled-text','--tt-theme-control-focus-edge','--tt-theme-feature-note-surface-top','--tt-theme-feature-note-copy'].every(name => responsiveSurfaceCss.split('var(' + name + ')').length - 1 === 2);
  if (v664ResponsiveSemanticTokens) pass('V664 responsive Punch buttons, disabled states, focus edges and feature notes use eight role-specific semantic tokens');
  else fail('V664 repeated CSS30 button, disabled, focus and note colors must use exact role-specific semantic tokens');


  const v666LightModeSurfaceToken =
    semanticTokensCss.includes('--tt-theme-light-mode-surface-soft: #edf4f8;') &&
    !responsiveSurfaceCss.toLowerCase().includes('#edf4f8') &&
    (responsiveSurfaceCss.split('var(--tt-theme-light-mode-surface-soft)').length - 1 === 3);
  if (v666LightModeSurfaceToken) pass('V666 light-mode page, card and alternating table-row surfaces share the exact soft-surface token');
  else fail('V666 light-mode page, card and alternating table-row surfaces must use the exact shared soft-surface token three times');


  const v667FeatureComponentTokens = [
    '--tt-theme-oasis-card-surface-deep: #261a13;',
    '--tt-theme-oasis-net-label: #b8d9e9;',
    '--tt-theme-oasis-dispatch-edge: #63cbea;',
    '--tt-theme-memoir-heading-top: #173d59;',
    '--tt-theme-memoir-heading-deep: #0d2237;',
    '--tt-theme-memoir-heading-edge: #58d4f0;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#261a13','#b8d9e9','#63cbea','#173d59','#0d2237','#58d4f0'].every(color => !attackOverridesCss.toLowerCase().includes(color)) &&
    ['--tt-theme-oasis-card-surface-deep','--tt-theme-oasis-net-label','--tt-theme-oasis-dispatch-edge','--tt-theme-memoir-heading-top','--tt-theme-memoir-heading-deep','--tt-theme-memoir-heading-edge'].every(name => attackOverridesCss.split('var(' + name + ')').length - 1 === 2);
  if (v667FeatureComponentTokens) pass('V667 Oasis card/dispatch and Battle Memoir heading colors use six component-role semantic tokens');
  else fail('V667 repeated Oasis card/dispatch and Battle Memoir heading colors must use six exact semantic tokens');


  const v668OasisStatTotalTokens = [
    '--tt-theme-oasis-stat-total-surface: #103149;',
    '--tt-theme-oasis-stat-total-label: #b5d7e6;',
    '--tt-theme-oasis-stat-total-gradient-start: #194660;',
    '--tt-theme-oasis-stat-total-gradient-end: #102f48;',
    '--tt-theme-oasis-plan-stat-value: #f2faff;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#103149','#b5d7e6','#194660','#102f48','#f2faff'].every(color => !attackOverridesCss.toLowerCase().includes(color)) &&
    ['--tt-theme-oasis-stat-total-surface','--tt-theme-oasis-stat-total-label','--tt-theme-oasis-stat-total-gradient-start','--tt-theme-oasis-stat-total-gradient-end','--tt-theme-oasis-plan-stat-value'].every(name => attackOverridesCss.split('var(' + name + ')').length - 1 === 2);
  if (v668OasisStatTotalTokens) pass('V668 Oasis total-stat surfaces, labels, gradients and plan values use five role-specific semantic tokens');
  else fail('V668 repeated Oasis total-stat colors must use five exact role-specific semantic tokens');


  const v669OasisFeatureSupportingTokens = [
    '--tt-theme-oasis-plan-dispatch-gradient-top: #2d8bb7;',
    '--tt-theme-oasis-plan-dispatch-gradient-mid: #1b6388;',
    '--tt-theme-feature-card-arrow-copy: #f2d99e;',
    '--tt-theme-oasis-plan-stat-gradient-start: #1a3e59;',
    '--tt-theme-oasis-recommendation-progress-fill: #55c4e8;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#2d8bb7','#1b6388','#f2d99e','#1a3e59','#55c4e8'].every(color => !attackOverridesCss.toLowerCase().includes(color)) &&
    ['--tt-theme-oasis-plan-dispatch-gradient-top','--tt-theme-oasis-plan-dispatch-gradient-mid','--tt-theme-feature-card-arrow-copy','--tt-theme-oasis-plan-stat-gradient-start','--tt-theme-oasis-recommendation-progress-fill'].every(name => attackOverridesCss.split('var(' + name + ')').length - 1 === 2);
  if (v669OasisFeatureSupportingTokens) pass('V669 Oasis dispatch gradients, stat-card surface, recommendation progress and shortcut arrow use five role-specific semantic tokens');
  else fail('V669 repeated Oasis dispatch/stat and feature-arrow colors must use five exact role-specific semantic tokens');


  const v670OasisOptionsAndAttackWaveTokens = [
    '--tt-theme-oasis-dispatch-gradient-top: #287fa8;',
    '--tt-theme-oasis-option-one-accent: #55baf0;',
    '--tt-theme-oasis-option-two-accent: #52d5c8;',
    '--tt-theme-oasis-option-three-accent: #9aa8f5;',
    '--tt-theme-attack-wave-action-copy: #f1fcff;',
    '--tt-theme-attack-wave-control-edge: #b38a61;',
    '--tt-theme-attack-type-true-gradient-top: #d45a43;',
    '--tt-theme-attack-type-true-gradient-mid: #a9362d;',
    '--tt-theme-attack-type-true-indicator: #ffd18a;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#287fa8','#55baf0','#52d5c8','#9aa8f5','#f1fcff','#4a7892','#d45a43','#a9362d','#ffd18a'].every(color => !attackOverridesCss.toLowerCase().includes(color)) &&
    ['--tt-theme-oasis-dispatch-gradient-top','--tt-theme-oasis-option-one-accent','--tt-theme-oasis-option-two-accent','--tt-theme-oasis-option-three-accent','--tt-theme-attack-wave-action-copy','--tt-theme-attack-wave-control-edge','--tt-theme-attack-type-true-gradient-top','--tt-theme-attack-type-true-gradient-mid','--tt-theme-attack-type-true-indicator'].every(name => attackOverridesCss.split('var(' + name + ')').length - 1 === 2);
  if (v670OasisOptionsAndAttackWaveTokens) pass('V670 Oasis dispatch/options and Attack Wave action/control/true-state colors use nine role-specific semantic tokens');
  else fail('V670 repeated Oasis option and Attack Wave component colors must use nine exact semantic tokens');


  const v671ToolTabSemanticTokens = [
    '--tt-theme-tool-tab-border: #674044;',
    '--tt-theme-tool-tab-copy: #d8c8c3;',
    '--tt-theme-tool-tab-active-gradient-top: #a34b4e;',
    '--tt-theme-tool-tab-active-gradient-mid: #81383d;',
    '--tt-theme-tool-tab-active-gradient-deep: #5a292e;',
    '--tt-theme-tool-tab-active-edge: #c16b6b;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#674044','#d8c8c3','#a34b4e','#81383d','#5a292e','#c16b6b'].every(color => !responsiveSurfaceCss.toLowerCase().includes(color)) &&
    ['--tt-theme-tool-tab-border','--tt-theme-tool-tab-copy','--tt-theme-tool-tab-active-gradient-top','--tt-theme-tool-tab-active-gradient-mid','--tt-theme-tool-tab-active-gradient-deep','--tt-theme-tool-tab-active-edge'].every(name => responsiveSurfaceCss.split('var(' + name + ')').length - 1 === 2);
  if (v671ToolTabSemanticTokens) pass('V671 inactive and active navigation tabs use six shared role-specific semantic tokens across the paired tab rules');
  else fail('V671 repeated navigation-tab border, copy, active gradient and edge colors must use six exact semantic tokens');


  const v672SurfaceCopyAndPrimaryTabTokens = [
    '--tt-theme-tool-tab-primary-gradient-top: #352629;',
    '--tt-theme-tool-tab-primary-gradient-mid: #282022;',
    '--tt-theme-oasis-field-hint-copy: #a99b96;',
    '--tt-theme-positive-status-copy: #8de0b0;',
    '--tt-theme-table-body-copy: #e6ded9;',
    '--tt-theme-oasis-muted-copy: #b9aaa5;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#352629','#282022','#a99b96','#8de0b0','#e6ded9','#b9aaa5'].every(color => !responsiveSurfaceCss.toLowerCase().includes(color)) &&
    ['--tt-theme-tool-tab-primary-gradient-top','--tt-theme-tool-tab-primary-gradient-mid','--tt-theme-oasis-field-hint-copy','--tt-theme-positive-status-copy','--tt-theme-table-body-copy','--tt-theme-oasis-muted-copy'].every(name => responsiveSurfaceCss.split('var(' + name + ')').length - 1 === 2);
  if (v672SurfaceCopyAndPrimaryTabTokens) pass('V672 primary tab gradients, Oasis supporting copy, positive status and table body text use six semantic tokens');
  else fail('V672 repeated primary-tab, Oasis copy, positive-status and table-body colors must use six exact semantic tokens');


  const v673OasisGradientSemanticTokens = [
    '--tt-theme-oasis-stat-tile-gradient-start: #252326;',
    '--tt-theme-oasis-dispatch-gradient-deep: #59272d;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#252326','#59272d'].every(color => !responsiveSurfaceCss.toLowerCase().includes(color)) &&
    ['--tt-theme-oasis-stat-tile-gradient-start','--tt-theme-oasis-dispatch-gradient-deep'].every(name => responsiveSurfaceCss.split('var(' + name + ')').length - 1 === 2);
  if (v673OasisGradientSemanticTokens) pass('V673 Oasis statistic-tile and dispatch CTA gradient endpoints use two component-role semantic tokens');
  else fail('V673 repeated Oasis statistic-tile and dispatch CTA gradient colors must use two exact semantic tokens');


  const v674NavigationCloudSyncTokens = [
    '--tt-theme-navigation-active-gradient-top: #80643A;',
    '--tt-theme-navigation-active-gradient-bottom: #5C472B;',
    '--tt-theme-navigation-active-copy: #FFF4DF;',
    '--tt-theme-command-achievements-heading-copy: #d5f3ff;',
    '--tt-theme-body-link-copy: #E0C38D;',
    '--tt-theme-control-focus-outline: #5ce5ff;',
    '--tt-theme-cloud-sync-panel-copy: #D8CDBB;',
    '--tt-theme-cloud-sync-panel-surface: #292622;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#80643A','#5C472B','#FFF4DF','#d5f3ff','#E0C38D','#5ce5ff','#D8CDBB','#292622'].every(color => !responsiveSurfaceCss.toLowerCase().includes(color.toLowerCase())) &&
    ['--tt-theme-navigation-active-gradient-top','--tt-theme-navigation-active-gradient-bottom','--tt-theme-navigation-active-copy','--tt-theme-command-achievements-heading-copy','--tt-theme-body-link-copy','--tt-theme-control-focus-outline','--tt-theme-cloud-sync-panel-copy','--tt-theme-cloud-sync-panel-surface'].every(name => responsiveSurfaceCss.split('var(' + name + ')').length - 1 === 2);
  if (v674NavigationCloudSyncTokens) pass('V674 navigation active state, Command Center heading, global links, focus and Cloud Sync surfaces use eight semantic tokens');
  else fail('V674 repeated navigation, Command Center, link, focus and Cloud Sync colors must use eight exact semantic tokens');


  const v675NpcActionButtonTokens = [
    '--tt-theme-npc-action-gradient-top: #304a38;',
    '--tt-theme-npc-action-gradient-bottom: #203629;',
    '--tt-theme-npc-action-button-edge: #6b8a70;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#304a38','#203629','#6b8a70'].every(color => !responsiveSurfaceCss.toLowerCase().includes(color)) &&
    ['--tt-theme-npc-action-gradient-top','--tt-theme-npc-action-gradient-bottom','--tt-theme-npc-action-button-edge'].every(name => responsiveSurfaceCss.split('var(' + name + ')').length - 1 === 2);
  if (v675NpcActionButtonTokens) pass('V675 NPC select and production action buttons share three exact semantic color tokens');
  else fail('V675 NPC select and production action buttons must use three exact semantic color tokens');


  const v676CommandCenterAchievementTokens = [
    '--tt-theme-command-achievement-card-surface-top: #234331;',
    '--tt-theme-command-latest-copy: #bdcbbb;',
    '--tt-theme-command-achievement-label-copy: #d9d0ad;',
    '--tt-theme-command-achievement-detail-copy: #afc1b1;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#234331','#bdcbbb','#d9d0ad','#afc1b1'].every(color => !responsiveSurfaceCss.toLowerCase().includes(color)) &&
    ['--tt-theme-command-achievement-card-surface-top','--tt-theme-command-latest-copy','--tt-theme-command-achievement-label-copy','--tt-theme-command-achievement-detail-copy'].every(name => responsiveSurfaceCss.split('var(' + name + ')').length - 1 === 2);
  if (v676CommandCenterAchievementTokens) pass('V676 Command Center achievement surface, latest, label and detail colors use four shared semantic tokens');
  else fail('V676 Command Center achievement component colors must use four exact shared semantic tokens');


  const v677FeaturePanelAndAttackIndicatorTokens = [
    '--tt-theme-feature-panel-gradient-deep: #0d2236;',
    '--tt-theme-feature-caption-copy: #cceeff;',
    '--tt-theme-secondary-action-edge: #5795b5;',
    '--tt-theme-attack-type-true-marker-glow: #ffd18b;',
    '--tt-theme-attack-type-focus-outline: #ffd18b;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#0d2236','#cceeff','#5795b5','#ffd18b'].every(color => !attackOverridesCss.toLowerCase().includes(color)) &&
    attackOverridesCss.split('var(--tt-theme-feature-panel-gradient-deep)').length - 1 === 2 &&
    attackOverridesCss.split('var(--tt-theme-feature-caption-copy)').length - 1 === 2 &&
    attackOverridesCss.split('var(--tt-theme-secondary-action-edge)').length - 1 === 2 &&
    attackOverridesCss.split('var(--tt-theme-attack-type-true-marker-glow)').length - 1 === 1 &&
    attackOverridesCss.split('var(--tt-theme-attack-type-focus-outline)').length - 1 === 1;
  if (v677FeaturePanelAndAttackIndicatorTokens) pass('V677 feature-panel surfaces/captions, secondary-action edges and separate attack marker/focus roles use five semantic tokens');
  else fail('V677 feature-panel, secondary-action and attack indicator/focus colors must use five exact semantic tokens');


  const v678TableKpiAndControlTokens = [
    '--tt-theme-light-mode-table-copy: #203b4d;',
    '--tt-theme-data-table-heading-copy: #e0c3b6;',
    '--tt-theme-kpi-value-copy: #f4eeea;',
    '--tt-theme-oasis-positive-gradient-start: #31945c;',
    '--tt-theme-control-accent: #50d9f4;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#203b4d','#e0c3b6','#f4eeea','#31945c','#50d9f4'].every(color => !responsiveSurfaceCss.toLowerCase().includes(color)) &&
    ['--tt-theme-light-mode-table-copy','--tt-theme-data-table-heading-copy','--tt-theme-kpi-value-copy','--tt-theme-oasis-positive-gradient-start','--tt-theme-control-accent'].every(name => responsiveSurfaceCss.split('var(' + name + ')').length - 1 === 2);
  if (v678TableKpiAndControlTokens) pass('V678 light-mode tables, data-table headings, KPI values, Oasis positive fills and input controls use five semantic tokens');
  else fail('V678 repeated table, KPI, Oasis positive-fill and input-control colors must use five exact semantic tokens');


  const v679OasisDispatchShadowToken =
    semanticTokensCss.includes('--tt-theme-oasis-send-shadow-edge: #3d1b19;') &&
    !responsiveSurfaceCss.toLowerCase().includes('#3d1b19') &&
    responsiveSurfaceCss.split('var(--tt-theme-oasis-send-shadow-edge)').length - 1 === 2;
  if (v679OasisDispatchShadowToken) pass('V679 Oasis dispatch normal and pressed states share the exact semantic shadow-edge token twice');
  else fail('V679 Oasis dispatch normal and pressed states must use the exact shared shadow-edge token');


  const v680AttackEdgeAndCountdownCopyTokens = [
    '--tt-theme-attack-type-true-edge: #ffad83;',
    '--tt-theme-attack-countdown-imminent-copy: #ffad83;'
  ].every(token => semanticTokensCss.includes(token)) &&
    !attackOverridesCss.toLowerCase().includes('#ffad83') &&
    attackOverridesCss.split('var(--tt-theme-attack-type-true-edge)').length - 1 === 1 &&
    attackOverridesCss.split('var(--tt-theme-attack-countdown-imminent-copy)').length - 1 === 1;
  if (v680AttackEdgeAndCountdownCopyTokens) pass('V680 attack true-state edge and imminent countdown copy keep separate semantic tokens');
  else fail('V680 attack true-state edge and imminent countdown copy must use separate exact semantic tokens');


  const v681TableGridEdgeToken =
    semanticTokensCss.includes('--tt-theme-table-grid-edge: #35536b;') &&
    !responsiveSurfaceCss.toLowerCase().includes('#35536b') &&
    responsiveSurfaceCss.split('var(--tt-theme-table-grid-edge)').length - 1 === 2;
  if (v681TableGridEdgeToken) pass('V681 data-table and table-header grid borders share one exact semantic edge token');
  else fail('V681 repeated table and header grid edges must use the exact shared table-grid semantic token');


  const v682FeatureCheckboxAndOasisActionTokens = [
    '--tt-theme-feature-checkbox-accent: #d5a66f;',
    '--tt-theme-oasis-action-edge: #6b8c70;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#55dff6','#6b8c70'].every(color => !responsiveSurfaceCss.toLowerCase().includes(color)) &&
    ['--tt-theme-feature-checkbox-accent','--tt-theme-oasis-action-edge'].every(name => responsiveSurfaceCss.split('var(' + name + ')').length - 1 === 2);
  if (v682FeatureCheckboxAndOasisActionTokens) pass('V682 feature checkbox accents and Oasis action-control edges use two exact component-role semantic tokens');
  else fail('V682 repeated feature checkbox and Oasis action-edge colors must use two exact semantic tokens');

  const v686ReportSecondaryCopyToken =
    semanticTokensCss.includes('--tt-theme-report-secondary-copy: #9eb8ca;') &&
    !responsiveSurfaceCss.toLowerCase().includes('#9eb8ca') &&
    responsiveSurfaceCss.split('var(--tt-theme-report-secondary-copy)').length - 1 === 2 &&
    responsiveSurfaceCss.includes('html body:not(.light-mode) #npcPage .npc-history-detail,\nhtml body:not(.light-mode) #npcHistory .npc-history-detail{background:rgba(5,15,26,.68);border-top-color:var(--tt-theme-legacy-table-divider-blue);color:var(--tt-theme-report-secondary-copy)}') &&
    responsiveSurfaceCss.includes('html body:not(.light-mode) #battleMemoirPage .memoir-meta,\nhtml body:not(.light-mode) #battleMemoirPage .memoir-report-mini{color:var(--tt-theme-report-secondary-copy)!important}');
  if (v686ReportSecondaryCopyToken) pass('V686 NPC history and compact Battle Memoir secondary copy share one semantic token with original selector groups preserved');
  else fail('V686 report secondary-copy token must retain both original grouped selector blocks');

  const v687AttackWaveAndNpcResourceSurfaceTokens = [
    '--tt-theme-attack-type-false-gradient-deep: #332319;',
    '--tt-theme-npc-resource-mode-active-gradient-start: #17445f;',
    '--tt-theme-attack-wave-command-panel-gradient-start: #4b3427;',
    '--tt-theme-npc-resource-mode-active-gradient-end: #102d45;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#17445f','#102d45'].every(color => !attackOverridesCss.toLowerCase().includes(color)) &&
    [
      '--tt-theme-attack-type-false-gradient-deep',
      '--tt-theme-npc-resource-mode-active-gradient-start',
      '--tt-theme-attack-wave-command-panel-gradient-start',
      '--tt-theme-npc-resource-mode-active-gradient-end'
    ].every(name => attackOverridesCss.split('var(' + name + ')').length - 1 === 1);
  if (v687AttackWaveAndNpcResourceSurfaceTokens) pass('V687 Attack Type, Attack Wave and NPC resource-mode gradients use four exact component-role semantic tokens');
  else fail('V687 Attack Type, Attack Wave and NPC resource-mode gradient colors must use four exact role-specific tokens');

  const v691Css30LegacySurfaceTokens =
    semanticTokensCss.includes('--tt-theme-legacy-obsidian-bg: #11110f;') &&
    semanticTokensCss.includes('--tt-theme-legacy-panel-copy: #e9e0d1;') &&
    !responsiveSurfaceCss.toLowerCase().includes('#11110f') &&
    !responsiveSurfaceCss.toLowerCase().includes('#e9e0d1') &&
    responsiveSurfaceCss.split('var(--tt-theme-legacy-obsidian-bg)').length - 1 === 2 &&
    responsiveSurfaceCss.split('var(--tt-theme-legacy-panel-copy)').length - 1 === 2;
  if (v691Css30LegacySurfaceTokens) pass('V691 CSS30 legacy Obsidian background and panel copy use two exact semantic tokens with resolved colors unchanged');
  else fail('V691 CSS30 repeated legacy surface colors must use the two exact semantic tokens');

  const v692Css30StatusAndHeadingTokens =
    semanticTokensCss.includes('--tt-theme-legacy-status-copy: #d9cfca;') &&
    semanticTokensCss.includes('--tt-theme-legacy-section-heading-copy: #e9dfda;') &&
    !responsiveSurfaceCss.toLowerCase().includes('#d9cfca') &&
    !responsiveSurfaceCss.toLowerCase().includes('#e9dfda') &&
    responsiveSurfaceCss.split('var(--tt-theme-legacy-status-copy)').length - 1 === 2 &&
    responsiveSurfaceCss.split('var(--tt-theme-legacy-section-heading-copy)').length - 1 === 2;
  if (v692Css30StatusAndHeadingTokens) pass('V692 CSS30 status copy and section-heading copy use two exact semantic tokens with resolved colors unchanged');
  else fail('V692 CSS30 repeated status and heading colors must use the two exact semantic tokens');

  const v693OasisRecommendationCopyToken =
    semanticTokensCss.includes('--tt-theme-legacy-oasis-recommendation-copy: #f0ede7;') &&
    !responsiveSurfaceCss.toLowerCase().includes('#f0ede7') &&
    responsiveSurfaceCss.split('var(--tt-theme-legacy-oasis-recommendation-copy)').length - 1 === 2;
  if (v693OasisRecommendationCopyToken) pass('V693 Oasis recommendation name and plan values share one exact component-role copy token');
  else fail('V693 Oasis recommendation foreground copy must use the exact shared semantic token');

  const v694OasisRecommendationLabelCopyToken =
    semanticTokensCss.includes('--tt-theme-legacy-oasis-recommendation-label-copy: #aaa69e;') &&
    !responsiveSurfaceCss.toLowerCase().includes('#aaa69e') &&
    responsiveSurfaceCss.includes('var(--tt-theme-legacy-oasis-recommendation-label-copy)') &&
    !responsiveSurfaceCss.includes('--v393-muted:#aaa69e;');
  if (v694OasisRecommendationLabelCopyToken) pass('V694 Oasis recommendation labels use the exact centralized legacy muted-copy token with computed color preserved');
  else fail('V694 Oasis recommendation label copy must use the exact shared semantic token and remove the unused legacy variable');

  const v665FeatureSemanticTokens = [
    '--tt-theme-oasis-metric-label: #a9c8da;',
    '--tt-theme-attack-timer-edge: #c58e5a;',
    '--tt-theme-memoir-meta: #9fc3d8;',
    '--tt-theme-feature-card-copy-muted: #e5c98d;',
    '--tt-theme-feature-card-arrow-edge: #e5c47c;',
    '--tt-theme-feature-card-copy: #f3f7fb;',
    '--tt-theme-training-resource-enough: #a6e3b5;',
    '--tt-theme-getter-import-hint: #a9d9ec;',
    '--tt-theme-getter-import-edge: #65cce9;'
  ].every(token => semanticTokensCss.includes(token)) &&
    ['#a9c8da','#52c6e7','#9fc3d8','#e5c98d','#e5c47c','#f3f7fb','#a6e3b5','#a9d9ec','#65cce9'].every(color => !attackOverridesCss.toLowerCase().includes(color)) &&
    ['--tt-theme-oasis-metric-label','--tt-theme-attack-timer-edge','--tt-theme-memoir-meta','--tt-theme-feature-card-copy-muted','--tt-theme-feature-card-arrow-edge','--tt-theme-feature-card-copy','--tt-theme-training-resource-enough','--tt-theme-getter-import-hint','--tt-theme-getter-import-edge'].every(name => attackOverridesCss.split('var(' + name + ')').length - 1 === 2);
  if (v665FeatureSemanticTokens) pass('V665 repeated Oasis, timer, memoir, GetterTools, feature-card and training colors use nine role-specific semantic tokens');
  else fail('V665 repeated CSS40 feature colors must use nine exact role-specific semantic tokens');


  const oasisPunchShellGuard =
    attackOverridesCss.includes('Punch walnut surfaces with copper edges') &&
    attackOverridesCss.includes('border:1px solid var(--punch-v531-line-strong) !important;') &&
    attackOverridesCss.includes('background:linear-gradient(145deg,var(--tt-raw-color-3b2a20),var(--tt-theme-oasis-card-surface-deep)) !important;') &&
    !attackOverridesCss.includes('background:linear-gradient(145deg,#0a1d2e 0%,#071523 58%,#0b2032 100%) !important;') &&
    !attackOverridesCss.includes('border:1px solid rgba(63,151,191,.72) !important;');
  if (oasisPunchShellGuard) pass('V637 Oasis shell uses Punch walnut/copper surfaces and removes the legacy Cybernetic blue frame');
  else fail('V637 Oasis shell must not retain the legacy Cybernetic blue frame');

  const warmCanvasGuard = hasVersionedStylesheet(html, 'css/60-punch-theme-system.css') &&
    html.includes('50-theme-tokens.css?v=781-attack-card-palette-tokens') &&
    hasVersionedStylesheet(html, 'css/40-latest-feature-overrides.css') &&
    hasVersionedStylesheet(html, 'css/30-responsive-and-surface-overrides.css') &&
    html.includes('00-foundation.css?v=749-training-queue-ahk-bridge') &&
    foundationCss.includes('html body:not(.light-mode) .tool-page:not(#enemyPage):not(:where(#allianceOpsPage)),') &&
    !foundationCss.includes('html body:not(.light-mode) .tool-page,') &&
    responsiveSurfaceCss.includes('html body:not(.light-mode) .tool-page:not(#oasisPage):not(#enemyPage):not(#attackTimerPage):not(:where(#allianceOpsPage)),') &&
    !responsiveSurfaceCss.includes('html body:not(.light-mode) .tool-page,') &&
    warmCanvasCss.includes('/* V583 — warm Punch canvas guard beneath the translucent shell and Enemy Monitor cards. */') &&
    !responsiveSurfaceCss.includes('html body:not(.light-mode) #enemyPage,') &&
    !responsiveSurfaceCss.includes('html body:not(.light-mode) #enemyPage > .card,') &&
    warmCanvasCss.includes('background:linear-gradient(145deg,var(--tt-theme-page-panel-soft),var(--tt-theme-page-inset));') &&
    warmCanvasCss.includes('box-shadow:inset 0 1px 0 rgba(255,232,207,.055);');
  const operationsCompactPrivatePlan =
    operationsClient.includes("axeman:{label:'斧頭兵',speed:6,tribe:'germanic'}") &&
    operationsClient.includes("axeman:'Axemen'") &&
    operationsClient.includes("axeman:'AXEMAN TIME'") &&
    operationsClient.includes("catapults:'CATA TIME'") &&
    operationsClient.includes("SOURCE VILLAGE") &&
    operationsClient.includes("CATA TIME") &&
    !operationsClient.includes('WAVE #') &&
    !operationsClient.includes('DECOY / MISDIRECTION') &&
    !operationsClient.includes('REAL ATTACK · NOT A DECOY') &&
    !operationsClient.includes('YOUR SOURCE VILLAGE') &&
    html.includes('Personal Operation Plan') &&
    !html.includes('Your Personal Operation Plan') &&
    warmCanvasCss.includes('V639 — compact ally private plan cards') &&
    hasVersionedStylesheet(html, 'css/60-punch-theme-system.css') &&
    html.includes('js/29-alliance-operations.js?v=811-dynamic-personal-arrival-offset-copy');
  if (operationsCompactPrivatePlan) pass('V639 ally private plans use concise wave labels, source and unit time, larger target coordinates, no wave numbers, and Teuton Axemen');
  else fail('V639 ally private plan cards must stay compact and Germanic unit options must include Axemen');

  const operationsPlanTimeCoordinateTypography =
    operationsClient.includes('class="ops-plan-unit-label"') &&
    operationsClient.includes('class="ops-plan-unit-time"') &&
    warmCanvasCss.includes('V640 — keep the slowest-unit label and travel duration clear of the compact card grid') &&
    warmCanvasCss.includes('font-family:"SFMono-Regular",Consolas,"Liberation Mono",monospace;') &&
    warmCanvasCss.includes('font-variant-numeric:tabular-nums;') &&
    hasVersionedStylesheet(html, 'css/60-punch-theme-system.css') &&
    html.includes('js/29-alliance-operations.js?v=811-dynamic-personal-arrival-offset-copy');
  if (operationsPlanTimeCoordinateTypography) pass('V641 separates slowest-unit labels from travel times and uses clear monospaced target coordinates');
  else fail('V641 ally private plan must keep unit time on a separate line and use readable target-coordinate typography');

  const operationsParticipantIdentityHeader =
    html.includes('class="ops-participant-identity"') &&
    html.includes('id="opsParticipantServerMeta"') &&
    operationsClient.includes("$('opsParticipantTitle').textContent=member.display_name||'Participant'") &&
    operationsClient.includes("$('opsParticipantMeta').textContent=String(op.operation_name||'Alliance Operation')") &&
    warmCanvasCss.includes('V641 — participant identity comes first') &&
    warmCanvasCss.includes('.ops-participant-watermark') &&
    html.includes('ALLIANCE MEMBER') &&
    hasVersionedStylesheet(html, 'css/60-punch-theme-system.css') &&
    html.includes('js/29-alliance-operations.js?v=811-dynamic-personal-arrival-offset-copy');
  if (operationsParticipantIdentityHeader) pass('V641 member identity is the main portal heading, with operation/server context and a restrained NT watermark');
  else fail('V641 private portal must highlight the participant name and preserve the operation/server context');

  const operationsPunchIsolation =
    responsiveSurfaceCss.includes('[class*="panel"]:not(.oasis-inventory-panel):not(.train-building-level-panel):not(.enemy-import-panel):not(:where(#allianceOpsPage *))') &&
    responsiveSurfaceCss.includes('[class*="section"]:not(.enemy-overview-section):not(:where(#allianceOpsPage *))') &&
    responsiveSurfaceCss.includes('input:not(:where(#allianceOpsPage *))') &&
    responsiveSurfaceCss.includes('textarea:not(:where(#allianceOpsPage *))') &&
    responsiveSurfaceCss.includes('.tool-page:not(:where(#allianceOpsPage)) textarea');
  const operationsExclusionZeroSpecificity =
    !responsiveSurfaceCss.includes(':not(.ops-panel):not(:where(#allianceOpsPage *))') &&
    !responsiveSurfaceCss.includes(':not(.ops-village-card):not(:where(#allianceOpsPage *))') &&
    !responsiveSurfaceCss.includes(':not(#allianceOpsPage *)') &&
    !responsiveSurfaceCss.includes('.tool-page:not(#allianceOpsPage)') &&
    responsiveSurfaceCss.includes(':not(:where(#allianceOpsPage *))') &&
    responsiveSurfaceCss.includes('.tool-page:not(:where(#allianceOpsPage))');
  if (operationsExclusionZeroSpecificity) pass('V601 Alliance Operations exclusions use :where() and add zero specificity to global theme rules');
  else fail('V601 Alliance Operations exclusions must not increase global CSS selector specificity');

  const attackTimerRealWaveFrame = read('js/17-attack-timer.js');
  const realWaveFrameGuard =
    attackTimerRealWaveFrame.includes('attack-row-real-wave') &&
    attackTimerRealWaveFrame.includes('attack-row-fake-wave') &&
    attackTimerRealWaveFrame.includes('var(--tt-theme-attack-real-wave-accent-deep)') &&
    warmCanvasCss.includes('V736 — Attack Planner TRUE WAVES use the participant-page cyan/blue identity') &&
    warmCanvasCss.includes('#atkResultCard #atkResult .attack-table tbody tr.attack-row-real-wave') &&
    themeAndOasisCss.includes('tbody tr:not(.attack-row-real-wave):nth-child(odd)') &&
    themeAndOasisCss.includes('tbody tr:not(.attack-row-real-wave):nth-child(even)') &&
    responsiveSurfaceCss.includes('*:not(:where(#atkResultCard .attack-row-real-wave, #atkResultCard .attack-row-real-wave *))') &&
    attackOverridesCss.includes('html body #atkResult table.attack-table tbody tr:not(.attack-row-real-wave)') &&
    html.includes('10-theme-and-oasis.css?v=638-real-wave-cyan-frame') &&
    hasVersionedStylesheet(html, 'css/30-responsive-and-surface-overrides.css') &&
    hasVersionedStylesheet(html, 'css/40-latest-feature-overrides.css') &&
    hasVersionedStylesheet(html, 'css/60-punch-theme-system.css') &&
    html.includes('js/17-attack-timer.js?v=743-operation-nightfall-name');
  if (realWaveFrameGuard) pass('V736 true-wave badge identity remains cyan/blue; V782 overrides the complete row surface to Punch walnut');

  else fail('Attack Planner must retain the true-wave badge identity and refresh the owning JS/CSS assets');

  const attackPlannerBlueRealWave =
    semanticTokensCss.includes('--tt-theme-attack-real-wave-accent: rgb(35 174 255);') &&
    read('js/17-attack-timer.js').includes('background:linear-gradient(135deg,var(--tt-theme-attack-real-wave-accent-deep),var(--tt-theme-attack-real-wave-accent)) !important;') &&
    warmCanvasCss.includes('V782 — unify the full attack task row surfaces') &&
    warmCanvasCss.includes('outline:none !important;') &&
    warmCanvasCss.includes('background:linear-gradient(145deg,var(--tt-theme-page-panel-raised),var(--tt-theme-page-panel) 70%,var(--tt-theme-page-inset)) !important;');
  if (attackPlannerBlueRealWave) pass('Attack Planner true-wave badge retains cyan/blue while V782 normalizes the entire row to Punch walnut');
  else fail('Attack Planner must keep cyan/blue on the true-wave badge only and use the same Punch row surface for true and fake waves');
  const allyPersonalBlueRealWave =
    semanticTokensCss.includes('--tt-theme-real-wave-accent: rgb(82 211 255);') &&
    semanticTokensCss.includes('--tt-theme-real-wave-surface: rgb(12 35 51);') &&
    semanticTokensCss.includes('--tt-theme-real-wave-surface-raised: rgb(18 51 72);') &&
    semanticTokensCss.includes('--tt-theme-real-wave-border: rgba(82,211,255,.98);') &&
    semanticTokensCss.includes('--tt-theme-real-wave-glow: rgba(35,174,255,.34);') &&
    semanticTokensCss.includes('--tt-theme-real-wave-ink: rgb(4 22 31);') &&
    warmCanvasCss.includes('.ops-plan-task.is-real-wave .ops-plan-type-badge.is-real');
  if (allyPersonalBlueRealWave) pass('V737 ally personal REAL WAVE cards retain the original V631 cyan-blue palette');
  else fail('V737 ally personal REAL WAVE tokens must remain cyan-blue independently of the Attack Planner palette');


  if (operationsPunchIsolation) pass('V601 excludes all Alliance Operations descendants and controls from legacy forest-green surface rules');
  else fail('V601 Alliance Operations headings and form controls must be excluded from legacy forest-green overrides');
  const operationsReportTablePunch =
    responsiveSurfaceCss.includes('th:not(:where(#allianceOpsPage *))') &&
    foundationCss.includes('th:not(:where(#allianceOpsPage *))') &&
    foundationCss.includes('td:not(:where(#allianceOpsPage *))') &&
    themeAndOasisCss.includes('table:not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table):not(:where(#allianceOpsPage *)) tbody tr:not(.attack-row-real-wave):nth-child(odd)') &&
    responsiveSurfaceCss.includes('table:not(:where(#allianceOpsPage *))') &&
    warmCanvasCss.includes('html body #allianceOpsPage .ops-table thead th') &&
    warmCanvasCss.includes('html body #allianceOpsPage .ops-table tbody td') &&
    warmCanvasCss.includes('background:linear-gradient(145deg,var(--tt-theme-page-panel-raised),var(--tt-theme-page-panel))') &&
    warmCanvasCss.includes('background:linear-gradient(180deg,var(--tt-theme-brand-bg-soft),var(--tt-theme-bg))');
  if (operationsReportTablePunch) pass('V601 Alliance Operations report table rows and page gutters have dedicated Punch walnut surfaces');
  else fail('V601 must exclude the Alliance report table from legacy green rows and give it Punch surfaces');
  const attackTimerWarmShell = responsiveSurfaceCss.includes('html body:not(.light-mode) #attackTimerPage,') &&
    responsiveSurfaceCss.includes('html body:not(.light-mode) .tool-page:not(#oasisPage):not(#enemyPage):not(#attackTimerPage):not(:where(#allianceOpsPage)),') &&
    responsiveSurfaceCss.includes('background:transparent!important;color:var(--dw-text)!important;');
  if (attackTimerWarmShell) pass('V601 excludes the attack timer shell from the legacy navy shared-panel fill so Punch body canvas shows through card gaps');
  else fail('V601 must leave the attack timer page shell transparent and exclude it from the legacy navy shared-panel fill');

  const featureOverrideAuditSource = read('tools/css-audit/parse-css.mjs');
  const v590CascadeCleanup = attackOverridesCss.includes('width:min(1180px,calc(100% - 48px)) !important;') &&
    !attackOverridesCss.includes('width:min(1480px,calc(100% - 40px))') &&
    attackOverridesCss.includes('#atkResult .attack-row-send-actions{gap:5px}') &&
    !attackOverridesCss.includes('#atkResult .attack-row-send-actions{display:flex;gap:5px;margin-top:5px}') &&
    featureOverrideAuditSource.includes('featureOverrideAudit') &&
    featureOverrideAuditSource.includes('shadowedDeclarationCandidates');
  if (v590CascadeCleanup) pass('V590 removes only fully shadowed latest-feature declarations and reports selector/color/shadowing candidates');
  else fail('V590 must retain the latest 1180px desktop shell owner and report latest-feature CSS shadowing');
  const oasisHeadingRules = [...responsiveSurfaceCss.matchAll(/html body #oasisPage \.oasis-rec-heading\s*\{([^}]*)\}/g)];
  const oasisHeadingDedup = oasisHeadingRules.length >= 2 &&
    !/align-items\s*:\s*center/i.test(oasisHeadingRules[0][1]) &&
    oasisHeadingRules.slice(1).some(([, body]) => /align-items\s*:\s*center/i.test(body));
  if (oasisHeadingDedup) pass('V589 removes the redundant Oasis recommendation heading alignment while a later rule retains centering');
  else fail('V589 must remove only the earlier duplicate heading alignment and retain the later centered layout');
  const semanticTableTokens = [
    '--tt-theme-attack-country-panel-deep: #241a14;',
    '--tt-theme-enemy-table-base: #241a14;',
    '--tt-theme-enemy-table-row-odd: #35251b;',
    '--tt-theme-attack-row-odd-deep: #261b14;',
    '--tt-theme-attack-row-even-deep: #1d1510;'
  ].every(token => semanticTokensCss.includes(token)) &&
    !warmCanvasCss.includes('#241a14') &&
    !warmCanvasCss.includes('#261b14') &&
    !warmCanvasCss.includes('#1d1510') &&
    !attackOverridesCss.includes('#261b14') &&
    !attackOverridesCss.includes('#1d1510') &&
    attackOverridesCss.includes('var(--tt-theme-attack-row-odd-deep)') &&
    attackOverridesCss.includes('var(--tt-theme-attack-row-even-deep)') &&
    warmCanvasCss.includes('background:var(--tt-theme-enemy-table-base);') &&
    warmCanvasCss.includes('background: linear-gradient(145deg, #3a2a20, var(--tt-theme-attack-country-panel-deep)) !important;') &&
    warmCanvasCss.includes('background:var(--tt-theme-enemy-table-row-odd);');
  if (semanticTableTokens) pass('V588 attack and Enemy Monitor table surfaces use centralized semantic Punch tokens');
  else fail('V588 repeated attack and Enemy Monitor table colors must use their semantic theme tokens');
  if (warmCanvasGuard) pass('V583 prevents the legacy cool canvas from bleeding through the translucent Punch shell and Enemy Monitor card gaps');
  else fail('V583 must own warm Punch root/page canvases and remove the player-card outer shadow');

  const legacyRowTheme = read('css/10-theme-and-oasis.css');
  if (!html.includes('10-theme-and-oasis.css?v=638-real-wave-cyan-frame') ||
      !legacyRowTheme.includes('table:not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table):not(:where(#allianceOpsPage *)) tbody tr:not(.attack-row-real-wave):nth-child(odd)') ||
      !legacyRowTheme.includes('table:not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table):not(:where(#allianceOpsPage *)) tbody tr:not(.attack-row-real-wave):nth-child(even)') ||
      legacyRowTheme.includes('html body:not(.light-mode) tbody tr:nth-child(odd)') ||
      legacyRowTheme.includes('html body:not(.light-mode) tbody tr:nth-child(even)')) {
    fail('V568 legacy forest-green zebra rows must exclude the Punch training queue table and refresh the shared CSS cache');
  } else pass('V568 excludes the Punch training queue from legacy green row backgrounds and refreshes CSS cache');
  if (!html.includes('css/60-punch-theme-system.css?v=749-oasis-duplicate-log-clear-all') || !hasVersionedStylesheet(html, 'css/60-punch-theme-system.css') ||
      !html.includes('js/17-attack-timer.js?v=743-operation-nightfall-name')) fail('V610 attack timer parser and Punch theme cache-busters must match');
  if (!html.includes('50-theme-tokens.css?v=781-attack-card-palette-tokens') ||
      !hasVersionedStylesheet(html, 'css/60-punch-theme-system.css')) fail('Punch token and theme CSS cache-busters must match their current versions');
  const trainingQueuePunchCss = read('css/60-punch-theme-system.css');
  const cssBeforeV603Delete = trainingQueuePunchCss.split('/* V603 — explicit destructive action for deleting a complete alliance operation. */')[0];
  if (!trainingQueuePunchCss.includes('html body #npcPage .train-queue-optimizer-table tbody tr:nth-child(odd) > td') ||
      !trainingQueuePunchCss.includes('html body #npcPage .train-queue-optimizer-table tbody tr:nth-child(even) > td') ||
      !trainingQueuePunchCss.includes('background-color:var(--tt-theme-page-panel-raised)') ||
      !trainingQueuePunchCss.includes('background-color:var(--tt-theme-page-panel);') ||
      cssBeforeV603Delete.slice(cssBeforeV603Delete.indexOf('/* V568 — the queue table has one explicit Punch surface owner.')).includes('!important')) {
    fail('V568 must give the training queue opaque, page-scoped Punch odd/even cell fills without !important');
  } else pass('V568 training queue uses one direct, opaque Punch row-style owner without !important');
  if (!html.includes('js/17-attack-timer.js?v=743-operation-nightfall-name')) fail('Attack timer script cache-buster must match V610 shared parser exposure');
  const attackTimer = read('js/17-attack-timer.js');
  const personalAttackSendEntry = attackTimer.includes("params.set('gid','16')") &&
    attackTimer.includes("params.set('tt','2')") &&
    attackTimer.includes("params.set('c','3')") &&
    attackTimer.includes("params.set('eventType','3')") &&
    attackTimer.includes("params.set('x',String(row.coord.x))") &&
    attackTimer.includes("params.set('y',String(row.coord.y))") &&
    attackTimer.includes("params.set('troop[t1]',String(club))") &&
    attackTimer.includes("params.set('troop[t8]',String(catapult))") &&
    !attackTimer.includes("params.set('id','39')");
  const attackTaskDelete = attackTimer.includes('class="secondary attack-delete-row-btn"') &&
    attackTimer.includes("data-attack-delete-id=\"'+r.id+'\"") &&
    attackTimer.includes("allRows=allRows.filter(row=>row.id!==rowId)") &&
    attackTimer.includes("invalidateAttackWaveAllocation('已刪除單筆任務");
  const manualTargetAutoPaste = attackTimer.includes("manualTargetPaste.addEventListener('paste'") &&
    attackTimer.includes('setTimeout(()=>') &&
    attackTimer.includes('if(String(manualTargetPaste.value||\'\').trim())calculate();') &&
    attackTimer.includes('function clearManualTargetPaste()') &&
    (attackTimer.match(/clearManualTargetPaste\(\);/g)||[]).length >= 2;
  const attackDeleteStyle = read('css/60-punch-theme-system.css').includes('#atkResult .attack-delete-row-btn') &&
    !cssBeforeV603Delete.slice(cssBeforeV603Delete.indexOf('/* V567 — compact row-level removal control')).includes('!important');
  if (personalAttackSendEntry) pass('V636 personal attack planner explicitly selects normal attack with c=3/eventType=3 while retaining calculated troops and target coordinates');
  else fail('V636 personal attack planner must set gid=16&tt=2, c=3/eventType=3 and retain calculated Clubmen/Catapult quantities');
  if (attackTaskDelete && manualTargetAutoPaste && attackDeleteStyle) pass('V567 attack tasks support per-row delete, successful paste auto-parse/clear and keep failure drafts; delete styling uses Punch tokens without !important');
  else fail('V567 must provide per-row task deletion, paste-triggered calculation with clear-on-success only, and scoped Punch delete styling without new !important');
  if (!hasVersionedStylesheet(html, 'css/40-latest-feature-overrides.css')) {
    fail('Responsive attack table CSS cache-buster must match V561');
  } else pass('Responsive attack table CSS cache-buster matches V561');
  const enemyMonitorResponsiveCss = read('css/30-responsive-and-surface-overrides.css');
  const enemyMonitorPunchCacheBuster = hasVersionedStylesheet(html, 'css/30-responsive-and-surface-overrides.css');
  const enemyStatusPunchRule = enemyMonitorResponsiveCss.match(/html body:not\(\.light-mode\) #enemyPage #enemyStatus\s*\{([^}]+)\}/);
  const enemyAlertPunchRule = read('css/60-punch-theme-system.css').match(/html body:not\(\.light-mode\) #enemyPage \.enemy-alert\.blue\s*\{([^}]+)\}/);
  const enemyStatusUsesPunch = enemyStatusPunchRule?.[1].includes('var(--tt-theme-page-panel-soft)') &&
    enemyStatusPunchRule[1].includes('var(--tt-theme-page-text)');
  const enemyAlertUsesPunch = enemyAlertPunchRule?.[1].includes('var(--tt-theme-page-panel-soft)') &&
    enemyAlertPunchRule[1].includes('var(--tt-theme-page-line)');
  if (enemyMonitorPunchCacheBuster && enemyStatusUsesPunch && enemyAlertUsesPunch) pass('Enemy population monitor status and blue alert surfaces use Punch tokens with a refreshed CSS cache-buster');
  else fail('Enemy population monitor status strips and blue alerts must use Punch warm surfaces');
  const legacyEnemyMiniStyles = [
    read('css/00-foundation.css'),
    read('css/10-theme-and-oasis.css'),
    enemyMonitorResponsiveCss
  ].join('\n');
    const enemySecondaryRulesExcluded =
    enemyMonitorResponsiveCss.includes('body:not(.light-mode) button.secondary:not(.enemy-mini),') &&
    enemyMonitorResponsiveCss.includes('body:not(.light-mode) button[class*="secondary"]:not(.enemy-mini),');
const foundationButtonCss = read('css/00-foundation.css');
  const foundationGraphiteExcludesEnemyMini = foundationButtonCss.includes('button:not(.tool-tab):not(.enemy-mini):not(#oasisCalcTop):not(.oasis-rec-send)');
  const enemyActionPunchCss = read('css/60-punch-theme-system.css');
  const enemyActionPunchCache = html.includes('00-foundation.css?v=749-training-queue-ahk-bridge') &&
    html.includes('10-theme-and-oasis.css?v=638-real-wave-cyan-frame') &&
    hasVersionedStylesheet(html, 'css/30-responsive-and-surface-overrides.css') &&
    hasVersionedStylesheet(html, 'css/60-punch-theme-system.css');
  const legacyEnemyMiniSelectors = legacyEnemyMiniStyles.split(/\\r?\n/).filter(line =>
    line.includes('.enemy-mini') && !line.includes(':not(.enemy-mini)') &&
    (line.includes('body:not(.light-mode)') || line.includes(':is('))
  );
  const enemyActionsWarm = foundationGraphiteExcludesEnemyMini && legacyEnemyMiniSelectors.length === 0 &&
    enemyActionPunchCss.includes('html body:not(.light-mode) #enemyPage button.enemy-mini') &&
    enemyActionPunchCss.includes('var(--tt-theme-ui-button-secondary)') &&
    enemyActionPunchCss.includes('var(--tt-theme-page-line-strong)') &&
    enemyActionPunchCache;
  if (enemyActionsWarm) pass('V580 Enemy Monitor history/delete/remove actions use one warm walnut/bronze Punch owner; legacy cool button fills are removed');
  else fail('V580 Enemy Monitor mini actions must exclude legacy cool styles and use the dedicated Punch walnut/bronze rule');

  if (!html.includes('js/12-enemy-population-monitor.js?v=774-enemy-monitor-summary-alert-jumps') ||
      !html.includes('js/11-toolkit-core.js?v=591-germanic-scout-unit-data"></script>')) {
    fail('Training unit selector script reference must be a well-formed V565 script tag');
  } else pass('Training unit selector script reference is well formed');
  const responsiveCss = read('css/40-latest-feature-overrides.css');
  const punchThemeCss = read('css/60-punch-theme-system.css');
  const mobileRowsWarm = responsiveCss.includes('background:linear-gradient(145deg,var(--tt-raw-color-3a291f) 0%,var(--tt-theme-attack-row-odd-deep) 100%) !important;') &&
    responsiveCss.includes('background:linear-gradient(145deg,var(--tt-raw-color-2c2018) 0%,var(--tt-theme-attack-row-even-deep) 100%) !important;') &&
    !responsiveCss.includes('background:linear-gradient(145deg,#122c42 0%,var(--tt-raw-color-0b1d2e) 100%) !important;');
  const mobileCellsWarm = responsiveCss.includes('background:rgba(27,19,14,.56) !important;') &&
    !responsiveCss.includes('background:rgba(6,19,31,.48) !important;');
  const finalPunchGuard = punchThemeCss.includes('tbody tr:not(.attack-row-real-wave):nth-child(even)') &&
    punchThemeCss.includes('V638 — Personal attack-plan REAL WAVE rows use a distinct warm crimson/champagne frame') &&
    punchThemeCss.includes('background:linear-gradient(145deg,var(--tt-raw-color-2c2018) 0%,var(--tt-theme-attack-row-even-deep) 100%);');
  if (mobileRowsWarm && mobileCellsWarm && finalPunchGuard) pass('Mobile attack task cards use Punch walnut rows/cells with a final high-specificity guard');
  else fail('Mobile attack task row/cell backgrounds must use Punch walnut tones rather than legacy navy blue');
  if (!html.includes('js/27-training-village-import.js?v=570-unified-smart-paste') ||
      !html.includes('js/28-training-queue-optimizer.js?v=751-one-click-five-line-training')) {
    fail('Training importer and queue optimizer script cache-busters must match the unified importer and optimizer UI revisions');
  } else pass('Unified training importer and queue optimizer UI cache-busters match their current revisions');

  const trainingAhkBridge =
    html.includes('js/30-training-fill-actions.js?v=763-one-click-five-line-training-no-confirmation') &&
    html.includes('js/28-training-queue-optimizer.js?v=751-one-click-five-line-training') &&
    read('js/30-training-fill-actions.js').includes("const SERVER_HOST = 'ts21.x2.asia.travian.com'") &&
    read('js/30-training-fill-actions.js').includes("const DEFAULT_VILLAGE_IDS = { lumentum: '23401', sivers: '23786' }") &&
    read('js/30-training-fill-actions.js').includes('saved[villageKey] = did;') &&
    !read('js/30-training-fill-actions.js').includes("normaliseVillage(village) !== 'lumentum'") &&
    read('js/30-training-fill-actions.js').includes("'TTTRAIN'") &&
    read('js/30-training-fill-actions.js').includes('navigator.clipboard.writeText(command)') &&
    read('js/30-training-fill-actions.js').includes('自動填入並送出訓練，成功後自動關閉') &&
    read('js/28-training-queue-optimizer.js').includes('data-tt-training-fill') &&
    read('js/28-training-queue-optimizer.js').includes('const canFill = hasVillageName &&') &&
    read('js/28-training-queue-optimizer.js').includes("TRAVIAN_BUILDING_IDS") &&
    read('js/28-training-queue-optimizer.js').includes("club1: 't1'") &&
    read('js/28-training-queue-optimizer.js').includes('data-tt-training-batch') &&
    read('js/28-training-queue-optimizer.js').includes('encodeURIComponent(JSON.stringify(batchJobs))') &&
    read('js/30-training-fill-actions.js').includes('TTTRAINBATCH') &&
    read('js/30-training-fill-actions.js').includes('AHK V4.7') &&
    !read('js/30-training-fill-actions.js').includes('window.confirm') &&
    read('js/30-training-fill-actions.js').includes('new Set()') &&
    read('js/30-training-fill-actions.js').includes("field === 't5'");
  if (trainingAhkBridge) pass('V763 supports per-village AHK quick-fill plus single-click sequential batches across up to five training lines without a second browser confirmation');
  else fail('V763 training bridge must support per-village IDs, valid building mappings and one-click sequential multi-line batches without a browser confirm');

  const trainingImporter = read('js/27-training-village-import.js');
  const hasSingleSmartPaste = (html.match(/id="trainVillagePaste"/g) || []).length === 1 &&
    !html.includes('id="trainResourceOverviewPaste"') &&
    !html.slice(html.indexOf('id="trainVillageImport"'), html.indexOf('id="trainingUnitSelector"')).includes('<button');
  const detectsBothPageTypes = trainingImporter.includes('parseTrainingResourceOverview(raw)') &&
    trainingImporter.includes('parseSnapshot(raw)') &&
    trainingImporter.includes('function runUniversalImport()');
  const clearsOnlyOnSuccess = trainingImporter.includes("input.value = '';\n  }") &&
    trainingImporter.includes('貼上文字已保留');
  const mergesCurrentVillageStocks = trainingImporter.includes('mergeActiveVillageStockIntoOverview');
  if (hasSingleSmartPaste && detectsBothPageTypes && clearsOnlyOnSuccess && mergesCurrentVillageStocks) {
    pass('V570 uses one auto-detecting paste box for resource/training pages, merges parsed village data, clears success only and preserves failures');
  } else fail('V570 unified smart paste must keep one no-button input, detect both page types, merge data and clear only successful imports');
  const retiredOasisCalibrationPanel =
    html.includes('class="oasis-data-basis-details"') ||
    html.includes('實戰校準資料') ||
    html.includes('662 份有效戰報');
  const oasisInventoryPos = html.indexOf('id="oasisTroopInventory"');
  const oasisTopFlowPos = html.indexOf('class="oasis-topflow"');
  const oasisPastePos = html.indexOf('id="oasisPaste"', oasisInventoryPos);
  if (!retiredOasisCalibrationPanel && oasisTopFlowPos >= 0 &&
      oasisInventoryPos > oasisTopFlowPos && oasisPastePos > oasisInventoryPos) {
    pass('V802 removes the retired Oasis battle-calibration panel while keeping troop inventory above the paste input');
  } else fail('V802 must not display retired Oasis battle-calibration data; the troop inventory must remain above the Oasis paste input');
  if (!html.includes('js/11-toolkit-core.js?v=591-germanic-scout-unit-data') ||
      !html.includes('js/13-training-calculator.js?v=591-germanic-scout')) {
    fail('Unified training core cache-buster must match V571; calculator remains on V569');
  } else pass('V601 training core and calculator cache-busters match the current release');
  const versionBadgeSync = /<span class="brand-version" id="brandVersion">V\d+<\/span>/.test(html) &&
    /<meta name="tt-build-version" content="\d+"\/>/.test(html) &&
    html.includes('id="build-version-badge-sync"') &&
    html.includes('const buildVersionMeta = document.querySelector') &&
    html.includes('badge.textContent = `V${version}`;');
  if (versionBadgeSync) pass('Homepage edition badge derives its displayed version from tt-build-version metadata');
  else fail('Homepage edition badge must derive its displayed version from tt-build-version metadata');
  const playerDossierParser = read('js/21-player-profile.js');
  const playerDossierIdentity = html.includes('js/21-player-profile.js?v=579-player-dossier-personal-profile-name') &&
    playerDossierParser.includes('const personalIndex=lines.findIndex') &&
    playerDossierParser.includes('i>overviewIndex && i<detailIndex') &&
    playerDossierParser.includes('lines.slice(personalIndex+1,detailIndex)') &&
    !playerDossierParser.includes('const nameCandidate=overviewIndex>0?lines[overviewIndex-1]:');
  if (playerDossierIdentity) pass('V579 Player Dossier reads the account name under 個人資料, ahead of navigation links before 概要');
  else fail('V579 Player Dossier must anchor account name to the 個人資料 section, not the last navigation link');
  const ntAllianceProfileIdentity = !html.includes('class="pp-alliance-banner"') &&
    !read('css/60-punch-theme-system.css').includes('V643 — use the uploaded NT emblem unchanged');
  if (ntAllianceProfileIdentity) pass('V650 Player Dossier restored to its pre-alliance-banner layout');
  else fail('V650 Player Dossier must not include the NT alliance banner');
  const ntOriginalEmblemManifest = JSON.parse(read('assets/images/MANIFEST.json')).images.find(image => image.filename === 'nt-untouchable-emblem.webp');
  const ntWatermarkManifest = JSON.parse(read('assets/images/MANIFEST.json')).images.find(image => image.filename === 'nt-untouchable-watermark-v656.webp');
  const ntPortalEmblem =
    html.includes('src="./assets/images/nt-untouchable-watermark-v656.webp?v=656"') &&
    read('css/60-punch-theme-system.css').includes('V656 — single source of truth for the NT emblem watermark') &&
    (read('css/60-punch-theme-system.css').match(/\.ops-participant-emblem\s*\{/g) || []).length === 2 &&
    read('css/60-punch-theme-system.css').includes('opacity:.18;') &&
    read('css/60-punch-theme-system.css').includes('width:120px;') &&
    read('css/60-punch-theme-system.css').includes('width:96px;') &&
    read('css/60-punch-theme-system.css').includes('filter:none!important;') &&
    read('css/60-punch-theme-system.css').includes('mix-blend-mode:normal!important;') &&
    exists('assets/images/nt-untouchable-watermark-v656.webp') &&
    !exists('assets/images/nt-untouchable-watermark.webp') &&
    !exists('assets/images/nt-untouchable-clean-panel.webp') &&
    !exists('assets/images/nt-untouchable-member-panel.svg') &&
    ntWatermarkManifest?.bytes === 6200 &&
    ntWatermarkManifest?.sha256 === '3d6386ef0b36828cba2ffdd6b88f1a3d5e8e50175ded0329dfedf6ef73b72a02' &&
    ntOriginalEmblemManifest?.bytes === 4552 &&
    ntOriginalEmblemManifest?.sha256 === '6ab9eb45e778450cec73fcd9503b72ded9d497209079de4f3f6f2aa3b1a03a62';
  if (ntPortalEmblem) pass('V656 alliance portal uses one clean transparent NT emblem watermark rule and the cache-busted production asset');
  else fail('V656 alliance portal must keep one clean watermark rule, the cache-busted transparent asset, and the untouched original emblem');
const playerProfilePunchPalette =
    read('css/30-responsive-and-surface-overrides.css').includes('V650 — Player profile: clean Punch walnut panels') &&
    !read('css/30-responsive-and-surface-overrides.css').includes('blue-metal palette') &&
    !read('css/30-responsive-and-surface-overrides.css').includes('html body:not(.light-mode) .pp-section-head,') &&
    !read('css/30-responsive-and-surface-overrides.css').includes(',.pp-section-head,.obd-db-head)') &&
    !read('css/30-responsive-and-surface-overrides.css').includes('html body:not(.light-mode) .pp-section-head small{color:var(--cy-muted)!important}') &&
    read('css/40-latest-feature-overrides.css').includes('border-left:3px solid var(--tt-theme-punch-orange) !important;') &&
    html.includes('30-responsive-and-surface-overrides.css?v=749-training-queue-ahk-bridge') &&
    html.includes('40-latest-feature-overrides.css?v=774-enemy-monitor-summary-alert-links') &&
    hasVersionedStylesheet(html, 'css/60-punch-theme-system.css');
  if (playerProfilePunchPalette) pass('V650 Player Dossier surfaces, borders and headings use Punch walnut/bronze rather than inherited cyan-blue accents');
  else fail('V650 Player Dossier must not retain legacy cyan-blue surface or heading accents');
  const exactRenameGuard = read('js/12-enemy-population-monitor.js').includes('function reconcileExactPlayerRename(rows,profile)') &&
    read('js/12-enemy-population-monitor.js').includes('if(group.items.length!==rows.length)return false;') &&
    read('js/12-enemy-population-monitor.js').includes('if(candidates.length!==1)return');
  if (exactRenameGuard) pass('V578 only repairs an old player label when one existing group exactly matches the complete village-name/coordinate set');
  else fail('V578 player-name repair must require one exact, unique full village-set match');
  if (!errors.some((e) => e.includes('version.json') || e.includes('index.html'))) pass('Version metadata, page title and brand badge agree (V601)');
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
  checkCssFileRegistry();
  const responsiveSurfaceAst = postcss.parse(read('css/30-responsive-and-surface-overrides.css'));
  const v789OldToolTabSelectors = [
    'body:not(.light-mode) .tool-tabs > button.tool-tab',
    'body:not(.light-mode) .tool-tabs > .tool-tab',
  ];
  const v789CanonicalToolTabSelectors = [
    'body:not(.light-mode) .tool-tabs > button.tool-tab',
    'body:not(.light-mode) .tool-tabs > .tool-tab',
    'body:not(.light-mode) .tool-tabs > button.tool-tab:first-child',
    'body:not(.light-mode) .tool-tabs > .tool-tab:first-child',
  ];
  const countResponsiveRuleDeclarations = (expectedSelectors, property, value) => {
    let count = 0;
    responsiveSurfaceAst.walkRules((rule) => {
      const actualSelectors = rule.selector.split(',').map((selector) => selector.trim());
      const exactSelectorSet = actualSelectors.length === expectedSelectors.length &&
        expectedSelectors.every((selector) => actualSelectors.includes(selector));
      if (!exactSelectorSet) return;
      for (const node of rule.nodes || []) {
        if (node.type === 'decl' && node.prop === property && node.value.trim() === value && node.important) count += 1;
      }
    });
    return count;
  };
  const v789OldDuplicateOwnerCount = countResponsiveRuleDeclarations(
    v789OldToolTabSelectors, 'text-shadow', '0 1px 2px rgba(0,0,0,.45)'
  );
  const v789CanonicalOwnerCount = countResponsiveRuleDeclarations(
    v789CanonicalToolTabSelectors, 'text-shadow', '0 1px 2px rgba(0,0,0,.45)'
  );
  const v789ToolTabShadowCleanupIsSafe = v789OldDuplicateOwnerCount === 0 && v789CanonicalOwnerCount === 1;
  if (v789ToolTabShadowCleanupIsSafe) pass('V789 removes the redundant CSS30 tool-tab text-shadow and retains one shared canonical important owner');
  else fail(`V789 tool-tab text-shadow must have no old duplicate and exactly one canonical owner (old: ${v789OldDuplicateOwnerCount}; canonical: ${v789CanonicalOwnerCount})`);
  const emptyResponsiveRules = [];
  responsiveSurfaceAst.walkRules((rule) => {
    if (!rule.nodes || rule.nodes.length === 0) emptyResponsiveRules.push(rule.source?.start?.line ?? '?');
  });
  if (emptyResponsiveRules.length) fail(`CSS30 contains empty rule blocks at lines: ${emptyResponsiveRules.join(', ')}`);
  else pass('CSS30 contains no empty rule blocks; all retained rules have declarations or nested rules');
  const responsiveRootRules = [];
  const responsiveRootVariableNames = new Set();
  const duplicateResponsiveRootVariables = [];
  responsiveSurfaceAst.walkRules((rule) => {
    if (rule.selector.trim() !== ':root') return;
    responsiveRootRules.push(rule);
    rule.walkDecls((decl) => {
      if (!decl.prop.startsWith('--')) return;
      if (responsiveRootVariableNames.has(decl.prop)) duplicateResponsiveRootVariables.push(decl.prop);
      responsiveRootVariableNames.add(decl.prop);
    });
  });
  if (responsiveRootRules.length === 1 && duplicateResponsiveRootVariables.length === 0) pass('V696 CSS30 retains one global :root rule with unique custom-property names');
  else fail(`V696 CSS30 must keep one global :root rule with unique custom-property names (roots: ${responsiveRootRules.length}; duplicates: ${duplicateResponsiveRootVariables.join(', ') || 'none'})`);
  const responsiveFocusCleanupSource = read('css/30-responsive-and-surface-overrides.css');
  const v697ShadowedFocusDeclarationsRemoved =
    !responsiveFocusCleanupSource.includes('border-color:rgba(198,163,107,.72)!important') &&
    !responsiveFocusCleanupSource.includes('outline:2px solid rgba(198,163,107,.13)!important') &&
    responsiveFocusCleanupSource.includes('var(--tt-theme-control-focus-outline)');
  if (v697ShadowedFocusDeclarationsRemoved) pass('V697 removes the two shadowed CSS30 focus declarations while retaining the later shared Punch focus token');
  else fail('V697 must remove only the superseded focus border/outline declarations and keep the final Punch focus token');
  const v698MobileCloudBarShadowCleanup =
    !responsiveFocusCleanupSource.includes('    gap:8px;\n    margin:10px 0 13px !important;\n    padding:12px;') &&
    responsiveFocusCleanupSource.includes('#v288-cloud-bar{gap:6px !important;padding:8px !important}');
  if (v698MobileCloudBarShadowCleanup) pass('V698 removes the two shadowed mobile Cloud Bar declarations and keeps later important values');
  else fail('V698 must remove only the overridden mobile Cloud Bar gap/padding declarations');
  const punchThemeSource = read('css/60-punch-theme-system.css');
  const v700LegacySecondaryButtonRulesRemoved =
    !responsiveFocusCleanupSource.includes('.npc-history-clear{background:linear-gradient(180deg,#34483a,#24372b)!important;border:1px solid #71836a!important;color:var(--tt-raw-color-eee9dc)!important}') &&
    !responsiveFocusCleanupSource.includes('.obd-btn-secondary,.obd-save-btn,.obd-import-label{background:linear-gradient(180deg,#34483a,#24372b)!important;color:var(--tt-raw-color-eee9dc)!important;border:1px solid #71836a!important}') &&
    punchThemeSource.includes('html body:not(.light-mode) #npcPage > #npcHistory .npc-history-clear') &&
    punchThemeSource.includes('background: linear-gradient(180deg,var(--tt-theme-ui-button-secondary),var(--tt-theme-ui-button-secondary-deep)) !important;') &&
    punchThemeSource.includes('background: linear-gradient(180deg, var(--tt-raw-color-604735), var(--tt-raw-color-38291f)) !important;');
  if (v700LegacySecondaryButtonRulesRemoved) pass('V700 removes the six superseded green NPC History and Oasis DB button declarations while later Punch overrides remain');
  else fail('V700 must remove only the overridden legacy NPC History and Oasis DB secondary-button rules and preserve later Punch overrides');
  const metadataAccentDefinitionCount = read('css/50-theme-tokens.css').split('--tt-theme-metadata-accent: #cda66d;').length - 1;
  const metadataAccentReferenceCount = responsiveFocusCleanupSource.split('var(--tt-theme-metadata-accent)').length - 1;
  const oldMetadataAccentLiteralCount = (responsiveFocusCleanupSource.match(/#cda66d/gi) || []).length;
  const v701MetadataAccentIsCentralized = metadataAccentDefinitionCount === 1 && metadataAccentReferenceCount === 2 && oldMetadataAccentLiteralCount === 0;
  if (v701MetadataAccentIsCentralized) pass('V701 centralizes the exact shared metadata accent color in one Punch token with two CSS30 references');
  else fail(`V701 metadata accent token must be defined once and referenced twice (definitions: ${metadataAccentDefinitionCount}; references: ${metadataAccentReferenceCount}; old literals: ${oldMetadataAccentLiteralCount})`);
  const v702SupersededCountryZoneColorRemoved =
    !responsiveFocusCleanupSource.includes('html body:not(.light-mode) #attackTimerPage .attack-country-group-zone{color:#e2ce98!important}') &&
    punchThemeSource.includes('html body:not(.light-mode) #attackTimerPage .attack-country-group-zone,') &&
    punchThemeSource.includes('html body:not(.light-mode) #attackTimerPage :is(.attack-time-zone, .attack-country-sub, .attack-hint, .attack-country-group-zone, .attack-country-group-names, .getter-timezone-hint, .getter-isolation-note, .attack-formula)') &&
    punchThemeSource.includes('color: var(--punch-muted) !important;');
  if (v702SupersededCountryZoneColorRemoved) pass('V702 removes the superseded CSS30 country-zone color while preserving the later Punch muted-copy owner');
  else fail('V702 must remove only the overridden CSS30 country-zone color and preserve the final Punch muted-copy rules');
  const themeTokensAst = postcss.parse(read('css/50-theme-tokens.css'));
  const trainingFillCss = read('css/40-latest-feature-overrides.css');
  const mutedTokenDeclarations = [];
  themeTokensAst.walkRules((rule) => {
    if (rule.selector.trim() !== ':root') return;
    rule.walkDecls('--tt-theme-muted', (decl) => mutedTokenDeclarations.push(decl.value.trim()));
  });
  const trainingFillMutedOwners = [
    /\.train-fill-village-copy span,\s*\.train-fill-status\s*\{\s*color:\s*var\(--tt-theme-muted\);/s,
    /\.train-fill-village-config label\s*\{[^}]*color:\s*var\(--tt-theme-muted\);/s,
    /\.train-queue-fill-unavailable\s*\{\s*color:\s*var\(--tt-theme-muted\);/s,
  ];
  const trainingFillMutedCentralized = mutedTokenDeclarations.length === 1 &&
    mutedTokenDeclarations[0] === '#c7b4a3' &&
    trainingFillMutedOwners.every((pattern) => pattern.test(trainingFillCss)) &&
    !/var\(--tt-theme-muted,\s*#aaa\)/i.test(trainingFillCss);
  if (trainingFillMutedCentralized) pass('V784 training queue muted copy uses the shared Punch muted token without scattered #aaa fallbacks');
  else fail(`V784 training queue muted copy must use the shared Punch muted token in all three selectors (token definitions: ${mutedTokenDeclarations.length}; values: ${mutedTokenDeclarations.join(', ') || 'none'})`);
  const punchThemeAst = postcss.parse(punchThemeSource, { from: 'css/60-punch-theme-system.css' });
  const rulesForSelector = (selector) => {
    const matches = [];
    punchThemeAst.walkRules((rule) => {
      if (rule.selector.trim() === selector) matches.push(rule);
    });
    return matches;
  };
  const enemyPlayerJumpRules = rulesForSelector('html body:not(.light-mode) #enemyPage .enemy-player-jump:not(.enemy-alert-count-jump):not(.enemy-alert-open)');
  const enemyPlayerJumpDeclarations = (enemyPlayerJumpRules[0]?.nodes || []).filter((node) => node.type === 'decl');
  const enemyPlayerJumpFinalValues = new Map(enemyPlayerJumpDeclarations.map((decl) => [decl.prop, { value: decl.value.trim(), important: decl.important }]));
  const enemyPlayerJumpOwnershipIsClean = enemyPlayerJumpRules.length === 1 &&
    enemyPlayerJumpDeclarations.length === 4 &&
    enemyPlayerJumpFinalValues.get('color')?.value === 'var(--punch-gold)' && enemyPlayerJumpFinalValues.get('color')?.important === true &&
    enemyPlayerJumpFinalValues.get('background')?.value === 'transparent' && enemyPlayerJumpFinalValues.get('background')?.important === true &&
    enemyPlayerJumpFinalValues.get('border')?.value === '0' && enemyPlayerJumpFinalValues.get('border')?.important === true &&
    enemyPlayerJumpFinalValues.get('box-shadow')?.value === 'none' && enemyPlayerJumpFinalValues.get('box-shadow')?.important === true;
  if (enemyPlayerJumpOwnershipIsClean) pass('V785 removes the fully shadowed Enemy Monitor jump-link rule and retains the single final Punch-gold owner');
  else fail(`V785 Enemy Monitor jump-link styles must have one final Punch rule with the four expected declarations (rules: ${enemyPlayerJumpRules.length}; declarations: ${enemyPlayerJumpDeclarations.length})`);
  const globalPunchBodyRules = rulesForSelector('html body:not(.light-mode)');
  const firstGlobalBodyProperties = new Set((globalPunchBodyRules[0]?.nodes || []).filter((node) => node.type === 'decl').map((decl) => decl.prop));
  const finalGlobalBodyDeclarations = (globalPunchBodyRules[1]?.nodes || []).filter((node) => node.type === 'decl');
  const finalGlobalBodyValues = new Map(finalGlobalBodyDeclarations.map((decl) => [decl.prop, { value: decl.value.trim(), important: decl.important }]));
  const globalPunchBodyOwnershipIsClean = globalPunchBodyRules.length === 2 &&
    !firstGlobalBodyProperties.has('color') && !firstGlobalBodyProperties.has('background-color') &&
    finalGlobalBodyValues.get('color')?.value === 'var(--tt-theme-text)' && finalGlobalBodyValues.get('color')?.important === true &&
    finalGlobalBodyValues.get('background-color')?.value === 'var(--tt-theme-bg-deep)' && finalGlobalBodyValues.get('background-color')?.important === true;
  if (globalPunchBodyOwnershipIsClean) pass('V785 leaves global color and canvas fills to the later important Punch owner; the early background-image composition remains');
  else fail(`V785 global Punch body cascade must keep only the final important color/canvas owner (matching rules: ${globalPunchBodyRules.length})`);
  const opsOperationListRules = rulesForSelector('html body #allianceOpsPage .ops-operation-list');
  const opsOperationListDeclarations = (opsOperationListRules[0]?.nodes || []).filter((node) => node.type === 'decl');
  const opsOperationListValues = new Map(opsOperationListDeclarations.map((decl) => [decl.prop, decl.value.trim()]));
  const opsOperationListOwnershipIsClean = opsOperationListRules.length === 1 && opsOperationListDeclarations.length === 2 &&
    opsOperationListValues.get('display') === 'grid' && opsOperationListValues.get('gap') === '8px';
  if (opsOperationListOwnershipIsClean) pass('V785 Alliance Operations operation-list grid has one canonical rule with unchanged layout values');
  else fail(`V785 Alliance Operations operation-list must have one canonical grid rule (rules: ${opsOperationListRules.length}; declarations: ${opsOperationListDeclarations.length})`);
  const rulesWithinMedia = (selector, mediaParams) => {
    const matches = [];
    const normalizedMediaParams = mediaParams.replace(/\s+/g, '');
    punchThemeAst.walkRules((rule) => {
      if (rule.selector.trim() !== selector) return;
      let parent = rule.parent;
      let mediaMatch = false;
      while (parent && parent.type !== 'root') {
        if (parent.type === 'atrule' && parent.name === 'media' && parent.params.replace(/\s+/g, '') === normalizedMediaParams) mediaMatch = true;
        parent = parent.parent;
      }
      if (mediaMatch) matches.push(rule);
    });
    return matches;
  };
  const mobileOpsMetricsRules = rulesWithinMedia('html body #allianceOpsPage .ops-metrics', '(max-width:700px)');
  const mobileOpsMetricsDeclarations = (mobileOpsMetricsRules[0]?.nodes || []).filter((node) => node.type === 'decl');
  const mobileOpsMetricsIsCanonical = mobileOpsMetricsRules.length === 1 && mobileOpsMetricsDeclarations.length === 1 &&
    mobileOpsMetricsDeclarations[0].prop === 'grid-template-columns' && mobileOpsMetricsDeclarations[0].value.trim() === 'repeat(2,minmax(0,1fr))';
  if (mobileOpsMetricsIsCanonical) pass('V786 Alliance Operations mobile metrics keeps one canonical two-column declaration');
  else fail(`V786 Alliance Operations mobile metrics duplicate declaration must have one final owner (rules: ${mobileOpsMetricsRules.length}; declarations: ${mobileOpsMetricsDeclarations.length})`);
  const opsAssignmentControlsSelector = 'html body #allianceOpsPage .ops-plan-assignment .ops-assignment-controls';
  const opsAssignmentControlsRules = rulesForSelector(opsAssignmentControlsSelector).filter((rule) => {
    let parent = rule.parent;
    while (parent && parent.type !== 'root') {
      if (parent.type === 'atrule' && parent.name === 'media') return false;
      parent = parent.parent;
    }
    return true;
  });
  const opsAssignmentControlsDeclarations = (opsAssignmentControlsRules[0]?.nodes || []).filter((node) => node.type === 'decl');
  const opsAssignmentControlsIsCanonical = opsAssignmentControlsRules.length === 1 && opsAssignmentControlsDeclarations.length === 1 &&
    opsAssignmentControlsDeclarations[0].prop === 'grid-template-columns' && opsAssignmentControlsDeclarations[0].value.trim() === 'repeat(2,minmax(0,1fr))';
  if (opsAssignmentControlsIsCanonical) pass('V786 Alliance Operations assignment controls keeps one canonical desktop two-column declaration');
  else fail(`V786 Alliance Operations assignment-controls desktop owner must be one canonical two-column rule (rules: ${opsAssignmentControlsRules.length}; declarations: ${opsAssignmentControlsDeclarations.length})`);
  const mobileOpsAssignmentRules = rulesWithinMedia(opsAssignmentControlsSelector, '(max-width:700px)');
  const mobileOpsAssignmentDeclarations = (mobileOpsAssignmentRules[0]?.nodes || []).filter((node) => node.type === 'decl');
  const mobileOpsAssignmentIsPreserved = mobileOpsAssignmentRules.length === 1 && mobileOpsAssignmentDeclarations.length === 1 &&
    mobileOpsAssignmentDeclarations[0].prop === 'grid-template-columns' && mobileOpsAssignmentDeclarations[0].value.trim() === '1fr';
  if (mobileOpsAssignmentIsPreserved) pass('V786 Alliance Operations single-column mobile assignment controls remain intact');
  else fail(`V786 Alliance Operations mobile single-column assignment override must remain intact (rules: ${mobileOpsAssignmentRules.length}; declarations: ${mobileOpsAssignmentDeclarations.length})`);
  const privateCoordinateSelector = 'html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-target-coordinate';
  const mobilePrivateCoordinateRules = rulesWithinMedia(privateCoordinateSelector, '(max-width:700px)');
  const mobilePrivateCoordinateRuleDeclarations = mobilePrivateCoordinateRules.map((rule) => (rule.nodes || []).filter((node) => node.type === 'decl'));
  const mobilePrivateCoordinateIsCanonical = mobilePrivateCoordinateRules.length === 2 &&
    mobilePrivateCoordinateRuleDeclarations[0]?.length === 1 && mobilePrivateCoordinateRuleDeclarations[0][0].prop === 'font-size' && mobilePrivateCoordinateRuleDeclarations[0][0].value.trim() === '13px' &&
    mobilePrivateCoordinateRuleDeclarations[1]?.length === 1 && mobilePrivateCoordinateRuleDeclarations[1][0].prop === 'font-size' && mobilePrivateCoordinateRuleDeclarations[1][0].value.trim() === '16px';
  if (mobilePrivateCoordinateIsCanonical) pass('V786 ally private-plan mobile coordinate preserves the earlier 13px layer and one final 16px override');
  else fail(`V786 ally private-plan mobile coordinate must preserve its ordered 13px-to-16px cascade (rules: ${mobilePrivateCoordinateRules.length}; declarations: ${mobilePrivateCoordinateRuleDeclarations.map((nodes) => nodes.length).join(',') || 'none'})`);
  const ruleAtRuleContext = (rule) => {
    const atRules = [];
    for (let parent = rule.parent; parent; parent = parent.parent) {
      if (parent.type === 'atrule') atRules.unshift({ name: parent.name, params: parent.params });
    }
    return atRules;
  };
  const matchingPunchDeclarations = (selector, atRules, property, value) => {
    let count = 0;
    punchThemeAst.walkRules((rule) => {
      if (rule.selector.trim() !== selector || JSON.stringify(ruleAtRuleContext(rule)) !== JSON.stringify(atRules)) return;
      for (const node of rule.nodes || []) {
        if (node.type === 'decl' && node.prop === property && node.value.trim() === value) count += 1;
      }
    });
    return count;
  };
  const v787ShadowCleanupGroups = [
    { selector: '.punch-memorial-card', atRules: [], removed: [['display','flex'],['min-height','174px'],['padding','22px 24px'],['border-radius','17px'],['background','linear-gradient(120deg,var(--tt-theme-memorial-bg),var(--tt-theme-memorial-bg-soft) 62%,var(--tt-theme-brand-bg-soft))']], final: [['display','block'],['min-height','0'],['padding','0'],['border-radius','16px'],['background','var(--tt-theme-memorial-bg)']] },
    { selector: '.punch-memorial-art', atRules: [], removed: [['position','absolute'],['width','70%'],['height','100%'],['object-fit','cover'],['object-position','70% 48%'],['opacity','.94']], final: [['position','static'],['width','100%'],['height','auto'],['object-fit','contain'],['object-position','center'],['opacity','1']] },
    { selector: '.punch-memorial-card', atRules: [{ name:'media', params:'(max-width:600px)' }], removed: [['border-radius','14px']], final: [['border-radius','12px']] },
    { selector: 'html body #allianceOpsPage .ops-arrival-tune', atRules: [], removed: [['gap','6px'],['margin-top','4px'],['padding','8px'],['border-radius','9px']], final: [['gap','3px'],['margin-top','2px'],['padding','5px 6px'],['border-radius','8px']] },
    { selector: 'html body #allianceOpsPage .ops-arrival-tune-head', atRules: [], removed: [['gap','8px'],['font-size','9px']], final: [['gap','6px'],['font-size','11px']] },
    { selector: 'html body #allianceOpsPage .ops-arrival-tune-head b', atRules: [], removed: [['font-size','11px']], final: [['font-size','14px']] },
    { selector: 'html body #allianceOpsPage .ops-arrival-tune-actions', atRules: [], removed: [['gap','4px']], final: [['gap','3px']] },
    { selector: 'html body #allianceOpsPage .ops-arrival-tune-actions button', atRules: [], removed: [['padding','5px 3px'],['font-size','9px'],['line-height','1.25']], final: [['padding','4px 3px'],['font-size','11.5px'],['line-height','1.1']] },
    { selector: 'html body #allianceOpsPage .ops-arrival-tune > small', atRules: [], removed: [['font-size','8px'],['line-height','1.35']], final: [['font-size','9.2px'],['line-height','1.2']] },
    { selector: 'html body #allianceOpsPage .ops-participant-access > .ops-arrival-tune', atRules: [], removed: [['gap','2px'],['padding','4px 6px'],['grid-template-columns','minmax(0,1fr) minmax(0,1.5fr)'],['align-items','center'],['gap','8px'],['padding','5px 6px']], final: [['grid-template-columns','minmax(0,1fr)'],['align-items','stretch'],['gap','5px'],['padding','6px 8px']] },
    { selector: 'html body #allianceOpsPage .ops-participant-access > .ops-arrival-tune .ops-arrival-tune-actions button', atRules: [], removed: [['height','28px'],['min-height','28px'],['max-height','28px']], final: [['height','30px'],['min-height','30px'],['max-height','30px']] },
    { selector: 'html body #allianceOpsPage .ops-participant-access > .ops-arrival-tune .ops-arrival-tune-actions', atRules: [], removed: [['gap','4px']], final: [['gap','5px']] },
  ];
  const v787RemovedShadowCount = v787ShadowCleanupGroups.reduce((total, group) => total + group.removed.reduce((count, [property, value]) => count + matchingPunchDeclarations(group.selector, group.atRules, property, value), 0), 0);
  const v787FinalOwnerCount = v787ShadowCleanupGroups.reduce((total, group) => total + group.final.reduce((count, [property, value]) => count + matchingPunchDeclarations(group.selector, group.atRules, property, value), 0), 0);
  const v787CascadeCleanupIsSafe = v787RemovedShadowCount === 0 && v787FinalOwnerCount === 33;
  if (v787CascadeCleanupIsSafe) pass('V787 removes 35 shadowed memorial-banner and arrival-offset declarations while retaining every final Punch owner');
  else fail(`V787 cascade cleanup must remove all stale declarations and preserve 33 final owner values (stale remaining: ${v787RemovedShadowCount}; final values found: ${v787FinalOwnerCount})`);
  const v788OpsMetricsOwnerChecks = [
    ['html body #allianceOpsPage .ops-metrics', 'display', 'grid'],
    ['html body #allianceOpsPage .ops-metrics', 'grid-template-columns', 'repeat(5,minmax(0,1fr))'],
    ['html body #allianceOpsPage .ops-metrics', 'gap', '8px'],
    ['html body #allianceOpsPage .ops-metric', 'border', '1px solid var(--tt-theme-page-line)'],
    ['html body #allianceOpsPage .ops-metric', 'background', 'var(--tt-theme-page-inset)'],
    ['html body #allianceOpsPage .ops-metric small', 'color', 'var(--tt-theme-page-muted)'],
    ['html body #allianceOpsPage .ops-metric small', 'font-size', '10px'],
    ['html body #allianceOpsPage .ops-metric b', 'font-variant-numeric', 'tabular-nums'],
    ['html body #allianceOpsPage .ops-plan-times', 'display', 'grid'],
    ['html body #allianceOpsPage .ops-plan-times', 'grid-template-columns', 'repeat(2,minmax(0,1fr))'],
    ['html body #allianceOpsPage .ops-plan-times', 'gap', '8px'],
  ];
  const v788OpsMetricsOwnerCounts = v788OpsMetricsOwnerChecks.map(
    ([selector, property, value]) => matchingPunchDeclarations(selector, [], property, value)
  );
  const v788OpsMetricsOwnersAreCanonical =
    v788OpsMetricsOwnerCounts.length === 11 && v788OpsMetricsOwnerCounts.every((count) => count === 1);
  if (v788OpsMetricsOwnersAreCanonical) pass('V788 Alliance Operations metric cards and plan-time grids retain exactly one canonical owner for each of the 11 shared declarations');
  else fail(`V788 Alliance Operations duplicate cleanup must retain exactly one owner for each of the 11 declarations (counts: ${v788OpsMetricsOwnerCounts.join(',')})`);
  const themeTokenRootProperties = new Set();
  themeTokensAst.walkRules((rule) => {
    if (rule.selector.trim() !== ':root') return;
    rule.walkDecls((decl) => themeTokenRootProperties.add(decl.prop));
  });
  const css30OnlyRootProperties = [...responsiveRootVariableNames].sort();
  const expectedCss30OnlyRootProperties = ['--dw-cream', '--dw-panel', '--dw-panel-soft', '--elf-panel-hi'];
  const css30RootOverlapsThemeTokens = css30OnlyRootProperties.filter((property) => themeTokenRootProperties.has(property));
  const css30HasColorScheme = responsiveRootRules.some((rule) => (rule.nodes || []).some((node) => node.type === 'decl' && node.prop === 'color-scheme'));
  const htmlForStylesheetOrder = read('index.html');
  const css30LinkPosition = htmlForStylesheetOrder.indexOf('./css/30-responsive-and-surface-overrides.css');
  const css50LinkPosition = htmlForStylesheetOrder.indexOf('./css/50-theme-tokens.css');
  const css50LoadsAfterCss30 = css30LinkPosition >= 0 && css50LinkPosition > css30LinkPosition;
  const v699RootOwnershipIsClean = css30OnlyRootProperties.length === 4 &&
    expectedCss30OnlyRootProperties.every((property) => css30OnlyRootProperties.includes(property)) &&
    css30RootOverlapsThemeTokens.length === 0 && !css30HasColorScheme && css50LoadsAfterCss30;
  if (v699RootOwnershipIsClean) pass('V699 CSS30 keeps only four CSS30-only compatibility properties; all shared legacy palette aliases and color-scheme are owned by later CSS50 root tokens');
  else fail(`V699 CSS30 must keep only the four unique compatibility properties and leave shared aliases to later CSS50 (root props: ${css30OnlyRootProperties.join(', ')}; overlaps: ${css30RootOverlapsThemeTokens.join(', ') || 'none'}; color-scheme: ${css30HasColorScheme}; CSS50 after CSS30: ${css50LoadsAfterCss30})`);
  const cssFiles = cssAuditFiles;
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
    const hexCount = (source.match(/#[0-9a-f]{3,8}\b/gi) || []).length;
    if (file === 'css/50-theme-tokens.css') centralTokenHexCount += hexCount;
    else scatteredHexCount += hexCount;
  }
  for (const file of cssAuditFiles) {
    try {
      const ast = postcss.parse(read(file), { from: file });
      importantCount += countImportantDeclarations(ast);
    } catch (error) {
      fail(`CSS parse error while counting !important in ${file}: ${error.message}`);
    }
  }
  if (!errors.some((e) => e.startsWith('CSS '))) pass(`CSS delimiter/structure checks passed (${cssFiles.length} files)`);
  info.push(`CSS files: ${cssFiles.length}; !important declarations: ${importantCount}; scattered HEX literals: ${scatteredHexCount}; central token HEX values: ${centralTokenHexCount}`);

  const debtBudget = JSON.parse(read('tools/qa/theme-debt-budget.json'));
  if (importantCount > debtBudget.maxV687.importantDeclarations) {
    fail(`!important debt budget exceeded: ${importantCount} > ${debtBudget.maxV687.importantDeclarations}`);
  } else {
    pass(`!important debt within V687 budget (${importantCount}/${debtBudget.maxV687.importantDeclarations}; reduced from ${debtBudget.baselineV537.importantDeclarations})`);
  }
  if (scatteredHexCount > debtBudget.maxV687.scatteredHexColorLiterals) {
    fail(`Scattered color literal budget exceeded: ${scatteredHexCount} > ${debtBudget.maxV687.scatteredHexColorLiterals}`);
  } else {
    pass(`Scattered color literals within V687 budget (${scatteredHexCount}/${debtBudget.maxV687.scatteredHexColorLiterals}; recurring colors moved to central tokens)`);
  }

  const tokenSource = read('css/50-theme-tokens.css');
  const responsiveSurfaceSource = read('css/30-responsive-and-surface-overrides.css');
  const controlFrameTokenDefinitions = [...tokenSource.matchAll(/^\s*--tt-theme-legacy-control-frame-edge\s*:\s*#555b62\s*;/gim)];
  const controlFrameTokenReferences = [...responsiveSurfaceSource.matchAll(/var\(\s*--tt-theme-legacy-control-frame-edge\s*\)/g)];
  if (controlFrameTokenDefinitions.length === 1 && controlFrameTokenReferences.length === 2 &&
      !/#555b62\b/i.test(responsiveSurfaceSource)) {
    pass('V708 repeated CSS30 control-frame color is centralized in one semantic token with exactly two references');
  } else {
    fail(`V708 control-frame token must be defined once, referenced twice in CSS30, and replace both #555b62 literals (definitions=${controlFrameTokenDefinitions.length}, references=${controlFrameTokenReferences.length})`);
  }
  const v709SemanticColorTokens = [
    ['--tt-theme-legacy-report-panel-deep', '#142019'],
    ['--tt-theme-legacy-control-gradient-deep', '#172c41'],
    ['--tt-theme-legacy-control-edge-blue', '#527b96'],
  ];
  for (const [tokenName, expectedColor] of v709SemanticColorTokens) {
    const definitions = [...tokenSource.matchAll(new RegExp('^\\s*' + tokenName + '\\s*:\\s*' + expectedColor + '\\s*;', 'gim'))];
    const references = [...responsiveSurfaceSource.matchAll(new RegExp('var\\(\\s*' + tokenName + '\\s*\\)', 'g'))];
    if (definitions.length === 1 && references.length === 2 &&
        !new RegExp(expectedColor + '\\b', 'i').test(responsiveSurfaceSource)) {
      pass(`V709 ${tokenName} is defined once and referenced twice in CSS30`);
    } else {
      fail(`V709 ${tokenName} must be defined once, referenced twice, and replace both ${expectedColor} literals (definitions=${definitions.length}, references=${references.length})`);
    }
  }
  const v710SemanticColorTokens = [
    ['--tt-theme-legacy-card-surface-deep', '#292724'],
    ['--tt-theme-legacy-page-canvas-deep', '#101010'],
    ['--tt-theme-legacy-table-divider-blue', '#31536b'],
  ];
  for (const [tokenName, expectedColor] of v710SemanticColorTokens) {
    const definitions = [...tokenSource.matchAll(new RegExp('^\\s*' + tokenName + '\\s*:\\s*' + expectedColor + '\\s*;', 'gim'))];
    const references = [...responsiveSurfaceSource.matchAll(new RegExp('var\\(\\s*' + tokenName + '\\s*\\)', 'g'))];
    if (definitions.length === 1 && references.length === 2 &&
        !new RegExp(expectedColor + '\\b', 'i').test(responsiveSurfaceSource)) {
      pass('V710 ' + tokenName + ' is defined once and referenced twice in CSS30');
    } else {
      fail('V710 ' + tokenName + ' must be defined once, referenced twice, and replace both ' + expectedColor + ' literals (definitions=' + definitions.length + ', references=' + references.length + ')');
    }
  }
  const v711SemanticColorTokens = [
    ['--tt-theme-legacy-editorial-card-surface-deep', '#203329'],
    ['--tt-theme-legacy-interaction-highlight-edge', '#d0b778'],
    ['--tt-theme-legacy-warm-foreground-copy', '#f0e8e4'],
  ];
  for (const [tokenName, expectedColor] of v711SemanticColorTokens) {
    const definitions = [...tokenSource.matchAll(new RegExp('^\\s*' + tokenName + '\\s*:\\s*' + expectedColor + '\\s*;', 'gim'))];
    const references = [...responsiveSurfaceSource.matchAll(new RegExp('var\\(\\s*' + tokenName + '\\s*\\)', 'g'))];
    if (definitions.length === 1 && references.length === 2 &&
        !new RegExp(expectedColor + '\\b', 'i').test(responsiveSurfaceSource)) {
      pass('V711 ' + tokenName + ' is defined once and referenced twice in CSS30');
    } else {
      fail('V711 ' + tokenName + ' must be defined once, referenced twice, and replace both ' + expectedColor + ' literals (definitions=' + definitions.length + ', references=' + references.length + ')');
    }
  }
  const v712SemanticColorTokens = [
    ['--tt-theme-legacy-crimson-control-gradient-start', '#8f4144'],
    ['--tt-theme-legacy-warm-control-frame-edge', '#694247'],
    ['--tt-theme-legacy-burgundy-interaction-edge', '#a65359'],
  ];
  for (const [tokenName, expectedColor] of v712SemanticColorTokens) {
    const definitions = [...tokenSource.matchAll(new RegExp('^\\s*' + tokenName + '\\s*:\\s*' + expectedColor + '\\s*;', 'gim'))];
    const references = [...responsiveSurfaceSource.matchAll(new RegExp('var\\(\\s*' + tokenName + '\\s*\\)', 'g'))];
    if (definitions.length === 1 && references.length === 2 &&
        !new RegExp(expectedColor + '\\b', 'i').test(responsiveSurfaceSource)) {
      pass('V712 ' + tokenName + ' is defined once and referenced twice in CSS30');
    } else {
      fail('V712 ' + tokenName + ' must be defined once, referenced twice, and replace both ' + expectedColor + ' literals (definitions=' + definitions.length + ', references=' + references.length + ')');
    }
  }
  const v713SecondaryPanelTokenDefinitions = [...tokenSource.matchAll(/^\s*--tt-theme-legacy-secondary-panel-gradient-start\s*:\s*#222124\s*;/gim)];
  const v713SecondaryPanelTokenReferences = [...responsiveSurfaceSource.matchAll(/var\(\s*--tt-theme-legacy-secondary-panel-gradient-start\s*\)/g)];
  if (v713SecondaryPanelTokenDefinitions.length === 1 && v713SecondaryPanelTokenReferences.length === 2 &&
      !/#222124\b/i.test(responsiveSurfaceSource)) {
    pass('V713 secondary panel surface color is defined once and referenced twice in CSS30');
  } else {
    fail('V713 secondary panel surface token must be defined once, referenced twice, and replace both #222124 literals (definitions=' + v713SecondaryPanelTokenDefinitions.length + ', references=' + v713SecondaryPanelTokenReferences.length + ')');
  }
  const v714ControlEdgeDefinitions = [...tokenSource.matchAll(/^\s*--tt-theme-legacy-muted-burgundy-control-edge\s*:\s*#75464a\s*;/gim)];
  const v714ControlEdgeReferences = [...responsiveSurfaceSource.matchAll(/var\(\s*--tt-theme-legacy-muted-burgundy-control-edge\s*\)/g)];
  if (v714ControlEdgeDefinitions.length === 1 && v714ControlEdgeReferences.length === 2 &&
      !/#75464a\b/i.test(responsiveSurfaceSource)) {
    pass('V714 muted burgundy control edge is defined once and referenced twice in CSS30');
  } else {
    fail('V714 muted burgundy control-edge token must be defined once, referenced twice, and replace both #75464a literals (definitions=' + v714ControlEdgeDefinitions.length + ', references=' + v714ControlEdgeReferences.length + ')');
  }
  const v715SemanticColorTokens = [
    ['--tt-theme-legacy-strong-burgundy-edge', '#94565a'],
    ['--tt-theme-legacy-deep-panel-gradient-ink', '#17191b'],
  ];
  for (const [tokenName, expectedColor] of v715SemanticColorTokens) {
    const definitions = [...tokenSource.matchAll(new RegExp('^\\s*' + tokenName + '\\s*:\\s*' + expectedColor + '\\s*;', 'gim'))];
    const references = [...responsiveSurfaceSource.matchAll(new RegExp('var\\(\\s*' + tokenName + '\\s*\\)', 'g'))];
    if (definitions.length === 1 && references.length === 2 &&
        !new RegExp(expectedColor + '\\b', 'i').test(responsiveSurfaceSource)) {
      pass('V715 ' + tokenName + ' is defined once and referenced twice in CSS30');
    } else {
      fail('V715 ' + tokenName + ' must be defined once, referenced twice, and replace both ' + expectedColor + ' literals (definitions=' + definitions.length + ', references=' + references.length + ')');
    }
  }
  const v722BurgundyControlGradientDefinitions = [...tokenSource.matchAll(/^\s*--tt-theme-legacy-burgundy-control-gradient-start\s*:\s*#493033\s*;/gim)];
  const v722BurgundyControlGradientReferences = [...responsiveSurfaceSource.matchAll(/var\(\s*--tt-theme-legacy-burgundy-control-gradient-start\s*\)/g)];
  if (v722BurgundyControlGradientDefinitions.length === 1 && v722BurgundyControlGradientReferences.length === 2 &&
      !/#493033\b/i.test(responsiveSurfaceSource)) {
    pass('V722 shared burgundy control-gradient start is defined once and referenced twice in CSS30');
  } else {
    fail('V722 burgundy control-gradient token must be defined once, referenced twice, and replace both #493033 literals (definitions=' + v722BurgundyControlGradientDefinitions.length + ', references=' + v722BurgundyControlGradientReferences.length + ')');
  }
  const rawTokenDefinitions = [...tokenSource.matchAll(/(--tt-raw-color-[a-f0-9]+)\s*:/g)].map((m) => m[1].replace(/[?#].*$/, ''));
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
  const cssFiles = cssAuditFiles;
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
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)].map((m) => m[1].split(/[?#]/, 1)[0]);
  const requiredOrder = [
    './js/11-toolkit-core.js', './js/11b-oasis-engine.js', './js/11c-oasis-dispatch.js',
    './js/11d-oasis-ui.js', './js/11e-oasis-troop-inventory.js', './js/12-enemy-population-monitor.js', './js/17-attack-timer.js', './js/26-travian-village-paste-parser.js', './js/27-training-village-import.js', './js/28-training-queue-optimizer.js'
  ];
  const positions = requiredOrder.map((src) => srcs.indexOf(src));
  if (positions.some((p) => p < 0) || positions.some((p, i) => i > 0 && p <= positions[i - 1])) {
    fail(`Critical JavaScript load order is incorrect: ${requiredOrder.join(' → ')}`);
  } else pass('Critical JavaScript module load order preserved');

  const engine = read('js/11b-oasis-engine.js');
  const dispatch = read('js/11c-oasis-dispatch.js');
  const inventory = read('js/11e-oasis-troop-inventory.js');
  const oasisUi = read('js/11d-oasis-ui.js');
  const enemy = read('js/12-enemy-population-monitor.js');
  const cloud = read('js/10-cloud-sync.js');
  const commandCenter = read('js/20-command-center.js');
  const invariants = [
    [engine.includes('40*Math.max(0,clubswingers)') && engine.includes('150*Math.max(0,teutonicKnights)'), 'Oasis mixed-unit weight coefficients (40 / 150)'],
    [engine.includes('options.requireZeroTKDeaths===true') && engine.includes('e.knightDeaths===0') && engine.includes('requireZeroDeaths:true') && !engine.includes('TK_LOW_REWARD_CAP') && !engine.includes('maxTK'), 'Low-hero-reward TK zero-death safety retained without a troop-count cap'],
    [dispatch.includes('OASIS_DISPATCH_BLOCK_MS = 3.5 * 60 * 60 * 1000') && dispatch.includes('最近 3 小時 30 分鐘內已開啟過派兵頁') && dispatch.includes('3 小時 30 分鐘紀錄'), 'Oasis duplicate-dispatch reminder window (3.5 hours)'],
    [dispatch.includes('attempt.reason==="insufficient"') && dispatch.includes('selectedPlan=candidate') && dispatch.includes('window.refreshOasisDispatchAvailability=refreshOasisDispatchAvailability'), 'Oasis dispatch auto-selects a complete available fallback plan'],
    [dispatch.includes('button.disabled=false') && dispatch.includes('⚠️ 點擊查看不足原因') && dispatch.includes('oasisNoSafePlanNotice') && dispatch.includes('return {ok:false,reason:"NO_SAFE_PLAN"') && dispatch.indexOf('if(allCandidatesShortOnTroops){') < dispatch.indexOf('alert(reservation.message)'), 'Oasis insufficient-troop outcomes return before any blocking alert and use a compact inline notice'],
    [dispatch.includes('function isOasisPatrolReadActive()') && dispatch.includes('window.__ttOasisPatrolActive===true') && dispatch.includes('function showOasisPatrolInlineResult(code,message)') && dispatch.includes('showOasisPatrolInlineResult("DUPLICATE_DISPATCH",message)') && dispatch.includes('showOasisPatrolInlineResult("DISPATCH_THROTTLED",message)') && dispatch.includes('showOasisPatrolInlineResult("VILLAGE_ID_MISSING",message)') && dispatch.includes('showOasisPatrolInlineResult("POPUP_BLOCKED"') && read('tests/preview/oasis-auto-dispatch.spec.mjs').includes('bypasses the 3.5-hour duplicate-dispatch confirmation and skips safely') && read('tests/preview/oasis-auto-dispatch.spec.mjs').includes('short-interval duplicate-click guard inline without a native alert'), 'F6 patrol uses inline non-blocking results for modal dispatch guards while preserving manual dialogs'],
    [dispatch.includes('window.prepareOasisAutoDispatchTab=function()') && dispatch.includes('preopenedTab.location.href=url') && dispatch.includes('closePreparedTab()'), 'Oasis automatic dispatch reuses a gesture-authorized tab and closes it on blocked paths'],
    [oasisUi.includes('oasisPasteHasCompleteDispatchData(raw)') && oasisUi.includes('runOasisCalculation({autoDispatchTab,autoDispatchRequested,scrollToInventory:true})') && oasisUi.includes('openTravianSendPage(recommended,candidates,autoDispatchTab,{silentOnShortage:autoDispatchRequested})') &&
    dispatch.includes('allCandidatesShortOnTroops') &&
    dispatch.includes('ttAutoDispatchResult="NO_SAFE_PLAN"') &&
    dispatch.includes('oasisNoSafePlanNotice') &&
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes('option-free dispatch treat total troop shortage as a skipped oasis without a blocking alert') && oasisUi.includes('瀏覽器封鎖了自動分頁'), 'Complete oasis paste auto-dispatches after calculation while preserving the manual fallback'],
    [inventory.includes('reason: "insufficient"') && oasisUi.includes('dispatchPlanOrder') && oasisUi.includes('openTravianSendPage(p,dispatchPlanOrder)'), 'Oasis UI passes ranked complete candidates to the dispatch guard'],
    [oasisUi.includes('本次沒有符合完整安全條件的方案，無法安全派兵') && oasisUi.includes('無法提供安全派兵方案'), 'Oasis UI visibly explains when no safe troop plan can be generated'],
    [enemy.includes("const KEY='travianEnemyPopulationV99'") && enemy.includes('localStorage.setItem(KEY,serialized)'), 'Enemy village monitor storage key/save path'],
    [commandCenter.includes("const oasisRoster=safeArray('travianToolkitOasisCoordinateRosterV1');") && commandCenter.includes("set('ttMetricOasis',fmt(oasisRoster.length));") && !commandCenter.includes('travian_oasis_battle_database_v1') && html.includes('📍 綠洲目標') && html.includes('Toolkit 座標清單'), 'Home overview counts Toolkit oasis targets instead of retired battle reports'],
    [!html.includes('oasisDatabasePage') && !html.includes('v210-oasis-battle-database') && !exists('js/18-oasis-battle-database.js') && !exists('data/oasis-battle-reports-v287.js') && cloud.includes('LEGACY_BATTLE_DB_KEY') && cloud.includes("deleteIndexedDatabase('TravianOasisBattleDB')") && cloud.includes("deleteIndexedDatabase('TravianOasisBattleSafetyBackupDB')") && cloud.includes('cleanupLegacyOasisBattleCloudRows') && cloud.includes('scrubLegacyBattleFromCloudBackupDb') && !cloud.slice(cloud.indexOf('const SYNCABLE_KEYS'),cloud.indexOf('const isSyncableKey')).includes('travian_oasis_battle_database_v1'), 'V799 retires oasis battle report UI/assets/sync and cleans legacy local/cloud storage'],
    [cloud.includes('toolkit_sync_data') && cloud.includes('SYNCABLE_KEYS'), 'Supabase sync table and explicit sync allowlist']
  ];
  invariants.push([
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes('complete oasis paste automatically redirects the pre-opened tab') &&
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes('desktop paste asks the browser to keep Toolkit focused while opening the Travian tab') &&
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes('opens a distinct dispatch tab for each complete paste and keeps earlier send tabs open') &&
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes('incomplete follow-up paste closes only its own new placeholder and preserves earlier Travian tabs') &&
    read('tests/preview/oasis-auto-dispatch.spec.mjs').includes('incomplete oasis paste closes the placeholder tab and never dispatches'),
    'V685 browser regression tests cover separate send tabs per paste and desktop Toolkit focus handback'
  ]);
  invariants.push([
    oasisUi.includes('const attackPower=Number(p.e?.attack)||0;') &&
    oasisUi.includes('candidates.sort((a,b)=>b.s.total-a.s.total)') &&
    oasisUi.includes('oasisSelectedTribe()==="germanic"&&shouldPrioritizeTKForOasisBeasts(plan.beasts)') &&
    oasisUi.includes('if(tkPriorityApplies&&p2?.safe){') &&
    engine.includes('const TK_PRIORITY_OASIS_BEAST_KEYS=["spider","bat","rat","boar","snake"];') &&
    engine.includes('beasts.every(beast=>TK_PRIORITY_OASIS_BEAST_KEYS.includes(beast.k))'),
    'Only the five designated beast types prioritize safe pure TK plans for Germanic players'
  ]);
  for (const [ok, label] of invariants) if (!ok) fail(`Regression invariant missing: ${label}`); else pass(`Regression invariant: ${label}`);
}

function checkOasisLowHeroRewardTkPolicy() {
  const core = read('js/11-toolkit-core.js');
  const engine = read('js/11b-oasis-engine.js');
  const ui = read('js/11d-oasis-ui.js');
  const tribesMatch = core.match(/const TRIBES=(\{[\s\S]*?\n\});/);
  if (!tribesMatch) { fail('Could not extract canonical tribe unit data for the oasis TK policy test'); return; }

  const values = new Map([['#oasisTribe', 'germanic'], ['#beast-bat', '20']]);
  const context = {
    console,
    Math,
    Number,
    String,
    Object,
    Array,
    Set,
    Map,
    $: (selector) => ({ value: values.get(selector) ?? '0' }),
    fmt: (value) => String(Math.round(Number(value) || 0)),
    getOasisTravelInfo: () => null
  };

  try {
    vm.runInNewContext('TRIBES = ' + tribesMatch[1] + ';', context, { filename: 'Travian tribe data fixture' });
    vm.runInNewContext(engine, context, { filename: 'js/11b-oasis-engine.js' });

    const beasts = context.oasisReadBeastData();
    const knight = context.TRIBES.germanic.units.find((unit) => unit.k === 'knight1');
    const at250 = context.evaluateSingleOasisUnit(beasts, knight, 250);
    const at300 = context.evaluateSingleOasisUnit(beasts, knight, 300);
    const plan = context.findBestOasisPlan();
    const pureTk = plan?.allPlans?.[1];
    const mixed = plan?.allPlans?.[2];

    if (!plan?.tkRule?.lowHeroReward || plan.tkRule.heroRewardPerResource !== 800 || plan.tkRule.tkUnitCost !== 1525) {
      fail('20 bats should enter the low-hero-reward rule (800 reward per resource versus 1,525 TK cost)');
    } else pass('Oasis TK regression fixture activates the low-hero-reward condition');

    if (at250?.deathCount !== 1 || at300?.deathCount !== 0) {
      fail('Regression fixture should require more than 250 TK: 250 predicts one death, 300 predicts zero');
    } else pass('Oasis battle formula confirms zero TK deaths are first reached above 250 in the regression fixture');

    if (!pureTk || pureTk.n !== 300 || pureTk.e?.deathCount !== 0 || pureTk.e?.deathCost > pureTk.e?.maxLoss) {
      fail('Low-reward pure TK plan should select 300 units only after meeting zero-death and 1/4 loss-cost safety rules');
    } else pass('Pure TK plan can exceed 250 while preserving zero TK deaths and the original loss-cost ceiling');

    if (!mixed || !mixed.safe || mixed.e?.knightDeaths !== 0 || mixed.e?.deathCost > mixed.e?.maxLoss) {
      fail('Low-reward mixed plan must retain zero TK deaths and total troop-loss cost <= hero reward / 4');
    } else pass('Low-reward mixed plan retains zero TK deaths and the total 1/4 hero-reward loss ceiling');

    if (/TK_LOW_REWARD_CAP|maxTK/.test(engine) || /TK 250|TK ≤ 250|250 隻內/.test(ui)) {
      fail('Legacy 250-TK cap or UI wording remains in the oasis calculation files');
    } else pass('Legacy 250-TK cap and related UI wording are fully removed');
  } catch (error) {
    fail('Low-hero-reward oasis TK policy regression test failed: ' + error.message);
  }

  // A second low-reward fixture checks that removing the quantity cap does not bypass the old fallback gate.
  const highDefenseValues = new Map([['#oasisTribe', 'germanic'], ['#beast-elephant', '7']]);
  const fallbackContext = {
    console, Math, Number, String, Object, Array, Set, Map,
    $: (selector) => ({ value: highDefenseValues.get(selector) ?? '0' }),
    fmt: (value) => String(Math.round(Number(value) || 0)),
    getOasisTravelInfo: () => null
  };
  try {
    vm.runInNewContext('TRIBES = ' + tribesMatch[1] + ';', fallbackContext, { filename: 'Travian tribe data fixture (fallback)' });
    vm.runInNewContext(engine, fallbackContext, { filename: 'js/11b-oasis-engine.js (fallback)' });
    const fallback = fallbackContext.findBestOasisPlan();
    if (!fallback?.tkRule?.lowHeroReward || !fallback.tkRule.fallbackToClub ||
        fallback.allPlans?.[1] !== null || fallback.allPlans?.[2] !== null ||
        !fallback.allPlans?.[0]?.safe) {
      fail('When zero-death TK cannot pass the original safety rule, mixed TK must stay disabled and safe Clubmen fallback retained');
    } else pass('Low-reward fallback still disables TK/mixed recommendations when pure TK cannot pass zero-death safety');
  } catch (error) {
    fail('Low-hero-reward fallback regression test failed: ' + error.message);
  }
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
    ],
    [
      theme.includes('V541 — NPC village-page paste parser') &&
      theme.includes('#npcPage .npc-village-import') &&
      theme.includes('#npcPage #npcVillagePaste'),
      'NPC village paste panel has responsive warm-theme styling'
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
  if (!exists('assets/images/punchi-memorial-banner.webp')) fail('Punchi memorial banner image missing');
  else pass('Punchi memorial banner asset present');
  const memorialHtml = read('index.html');
  if (memorialHtml.includes('./assets/images/punchi-memorial-banner.webp') &&
      memorialHtml.includes('aria-label="Travian Toolkit 與 Punchi 紀念主視覺"') &&
      memorialHtml.includes('class="brand-memorial-art punch-memorial-art"') &&
      memorialHtml.includes('alt="Punchi — Always Remembered')) {
    pass('Homepage embeds the accessible PUNCHI memorial artwork directly in the brand masthead');
  } else fail('Homepage must embed the accessible PUNCHI memorial artwork directly in the brand masthead');
  const theme = read('css/60-punch-theme-system.css');
  if (theme.includes('html body #oasisPage #oasisTroopInventoryHistory') &&
      /#oasisTroopInventoryHistory\s*\{\s*display:\s*none\s*!important;\s*\}/.test(theme)) {
    pass('Oasis per-trip dispatch history is hidden while its underlying inventory state remains intact');
  } else fail('Oasis per-trip dispatch history should remain visually hidden without removing its state logic');
}



const oasisSourceDidGuard = read('js/11c-oasis-dispatch.js');
  if (oasisSourceDidGuard.includes('const ledgerVillageDid=String(troopSource.villageId||"").trim()') &&
      oasisSourceDidGuard.includes('ledgerVillageDid!==mappedSourceVillageDid')) {
    pass('F9 binds the send form to the F7-selected village ID and blocks a Toolkit ID-map mismatch');
  } else fail('F9 must use the F7-selected village ID and block a mismatched Toolkit village ID map');

function checkOasisTroopInventory() {
  const source = read('js/11e-oasis-troop-inventory.js');
  const html = read('index.html');
  if (html.includes('<details class="oasis-inventory-details" id="oasisTroopInventoryDetails" open>')) pass('Oasis manual troop entry and army paste area is expanded by default');
  else fail('Oasis manual troop entry and army paste area must remain expanded by default');
  const inventoryTheme = read('css/60-punch-theme-system.css');
  const warmInventoryFeedback =
    html.includes('>✓ 設定本輪兵力</button>') &&
    !html.includes('✅ 設定本輪兵力') &&
    inventoryTheme.includes('V805 — Keep Oasis troop-ledger feedback inside the warm Punch walnut/bronze palette') &&
    inventoryTheme.includes('#oasisTroopInventoryStatus.oasis-inventory-status') &&
    inventoryTheme.includes('background:transparent;') &&
    inventoryTheme.includes('border-left:2px solid var(--tt-theme-accent);') &&
    inventoryTheme.includes('#oasisTroopInventoryManualSyncBtn::first-letter');
  if (warmInventoryFeedback) pass('V805 Oasis inventory feedback uses neutral Punch styling instead of a green status strip or emoji');
  else fail('V805 Oasis inventory feedback must stay in the warm Punch palette with a plain text checkmark');
  const inventorySettingsStart = html.indexOf('<details class="oasis-inventory-details" id="oasisTroopInventoryDetails" open>');
  const armyImportStart = html.indexOf('class="oasis-inventory-army-import"', inventorySettingsStart);
  const armyPasteField = html.indexOf('id="oasisTroopInventoryPaste"', inventorySettingsStart);
  const manualDivider = html.indexOf('class="oasis-inventory-manual-divider"', inventorySettingsStart);
  const manualSection = html.indexOf('<div class="oasis-inventory-manual">', inventorySettingsStart);
  const manualClubField = html.indexOf('id="oasisTroopInventoryManualClub"', inventorySettingsStart);
  const armyPasteBeforeManual = inventorySettingsStart >= 0 &&
    armyImportStart > inventorySettingsStart &&
    armyPasteField > armyImportStart &&
    manualDivider > armyPasteField &&
    manualSection > manualDivider &&
    manualClubField > manualSection;
  if (armyPasteBeforeManual) pass('V747 places the primary army-page auto-sync above the manual troop fallback');
  else fail('V747 army-page paste and auto-sync must appear before the manual troop entry fields');
  const inventorySummaryStart = html.indexOf('<section class="oasis-inventory-panel" id="oasisTroopInventory"');
  const inventorySummaryEnd = html.indexOf('</section>', inventorySummaryStart);
  const oasisTopflowStart = html.indexOf('<div class="oasis-topflow">', inventorySummaryStart);
  const oasisTargetPaste = html.indexOf('id="oasisPaste"', inventorySummaryStart);
  const inventorySettings = html.indexOf('<details class="oasis-inventory-details" id="oasisTroopInventoryDetails" open>');
  const liveInventoryAboveOasisPaste =
    inventorySummaryStart > oasisTopflowStart &&
    inventorySummaryEnd > inventorySummaryStart &&
    inventorySummaryEnd < oasisTargetPaste &&
    inventorySettings > oasisTargetPaste &&
    html.includes('id="oasisTroopInventoryUndoBtn"') &&
    html.includes('id="oasisTroopInventoryClearDuplicateBtn"');
  if (liveInventoryAboveOasisPaste) pass('V717 live troop availability, trip count and undo action sit directly above the oasis paste field; setup remains below');
  else fail('V717 live troop availability must be placed above the oasis paste field while keeping setup controls below');

  const duplicateLogClearButton =
    html.includes('id="oasisTroopInventoryClearDuplicateBtn"') &&
    source.includes('clearDuplicates.addEventListener("click"') &&
    source.includes('window.clearOasisDispatchesSince(syncTimestamp)') &&
    html.includes('id="oasisTroopInventoryClearAllDuplicateBtn"') &&
    source.includes('clearAllDuplicates.addEventListener("click"') &&
    source.includes('window.clearAllOasisDispatches()') &&
    read('js/11c-oasis-dispatch.js').includes('function clearOasisDispatchesSince(syncTimestamp)') &&
    read('js/11c-oasis-dispatch.js').includes('function clearAllOasisDispatches()') &&
    read('css/60-punch-theme-system.css').includes('#oasisTroopInventoryClearDuplicateBtn') &&
    read('css/60-punch-theme-system.css').includes('#oasisTroopInventoryClearAllDuplicateBtn') &&
    !source.includes('clearCurrentRound');
  if (duplicateLogClearButton) pass('Oasis button clears only duplicate-coordinate records since the latest army sync; troop ledger remains untouched');
  else fail('Oasis duplicate cleanup must be scoped to records since the latest army sync and must not reset troop inventory');

  const dispatch = read('js/11c-oasis-dispatch.js');
  if (!dispatch.includes('__ttOasisLastDispatchAttemptAt') || !dispatch.includes('1200')) fail('Oasis dispatch should guard against rapid duplicate clicks');
  else pass('Oasis dispatch blocks rapid duplicate clicks');

  const dispatchStorage = new Map();
  let dispatchNow = 2_000_000_000_000;
  class DispatchDate extends Date { static now() { return dispatchNow; } }
  const dispatchContext = {
    Date: DispatchDate,
    localStorage: {
      getItem(key) { return dispatchStorage.has(key) ? dispatchStorage.get(key) : null; },
      setItem(key, value) { dispatchStorage.set(key, String(value)); }
    },
    console,
    window: null
  };
  dispatchContext.window = dispatchContext;
  try {
    vm.runInNewContext(dispatch, dispatchContext, { filename: 'js/11c-oasis-dispatch.js' });
    dispatchContext.saveOasisDispatch({ x: -65, y: 88 });
    dispatchNow += 3.5 * 60 * 60 * 1000 - 1;
    const stillRecent = dispatchContext.findRecentOasisDispatch({ x: -65, y: 88 });
    dispatchNow += 1;
    const expired = dispatchContext.findRecentOasisDispatch({ x: -65, y: 88 });
    if (!stillRecent || expired) fail('Oasis duplicate warning should remain active until 3.5 hours, then expire exactly at the 3.5-hour boundary');
    else pass('Oasis duplicate warning remains active for 3.5 hours and expires at the boundary');
    const latestArmySyncAt = dispatchNow + 10;
    dispatchContext.saveOasisDispatch({ x: -66, y: 88 });
    dispatchNow += 10;
    dispatchContext.saveOasisDispatch({ x: -67, y: 88 });
    dispatchNow += 10;
    dispatchContext.saveOasisDispatch({ x: -68, y: 88 });
    const beforeClearCount = dispatchContext.getOasisDispatchCountSince(latestArmySyncAt);
    const clearResult = dispatchContext.clearOasisDispatchesSince(latestArmySyncAt);
    const retainedDispatches = JSON.parse(dispatchStorage.get('travianOasisDispatchLogV1') || '[]');
    const olderRecordRetained = retainedDispatches.some(record => record.coord === '-66|88');
    const sameRoundRecordsRemoved = !retainedDispatches.some(record => record.coord === '-67|88' || record.coord === '-68|88');
    if (beforeClearCount !== 2 || !clearResult.ok || clearResult.removed !== 2 ||
        !olderRecordRetained || !sameRoundRecordsRemoved) {
      fail('Duplicate cleanup should remove only coordinate records at/after the latest army sync timestamp');
    } else pass('Duplicate cleanup removes current-round coordinate guards while retaining older pre-sync guards');

    const allCountBeforeClear = dispatchContext.getOasisDispatchCount();
    const clearAllResult = dispatchContext.clearAllOasisDispatches();
    const afterClearAll = JSON.parse(dispatchStorage.get('travianOasisDispatchLogV1') || '[]');
    if (allCountBeforeClear !== 1 || !clearAllResult.ok || clearAllResult.removed !== 1 ||
        afterClearAll.length !== 0 || dispatchContext.getOasisDispatchCount() !== 0) {
      fail('Clear-all duplicate cleanup should remove every remaining active coordinate guard');
    } else pass('Clear-all duplicate cleanup removes all remaining active coordinate guards');
  } catch (error) {
    fail(`Oasis 3.5-hour duplicate-window runtime check failed: ${error.message}`);
  }
  const parser = read('js/26-travian-village-paste-parser.js');
  const elements = new Map();
  const fakeDocument = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, {
        listeners: {}, value: '', textContent: '', innerHTML: '', hidden: false,
        className: '', disabled: false, open: false,
        addEventListener(name, fn) { this.listeners[name] = fn; },
        dispatchEvent() {}, scrollIntoView() { this.scrolledIntoView = true; }
      });
      return elements.get(id);
    },
    querySelector(selector) {
      if (selector !== '.oasis-topflow') return null;
      if (!elements.has('oasis-topflow')) elements.set('oasis-topflow', {
        scrolledIntoView: false,
        scrollOptions: null,
        scrollIntoView(options) { this.scrolledIntoView = true; this.scrollOptions = options; }
      });
      return elements.get('oasis-topflow');
    }
  };
  const storage = new Map();
  const fakeStorage = {
    getItem(key) { return storage.has(key) ? storage.get(key) : null; },
    setItem(key, value) { storage.set(key, String(value)); },
    removeItem(key) { storage.delete(key); }
  };
  let confirmCalls = 0;
  const context = {
    document: fakeDocument,
    localStorage: fakeStorage,
    navigator: {},
    Event: function(){},
    setTimeout: fn => fn(),
    requestAnimationFrame: fn => fn(),
    confirm: () => { confirmCalls += 1; return true; },
    alert: () => {},
    console,
    Date,
    Math,
    URLSearchParams
  };
  context.window = context;
  try {
    vm.runInNewContext(parser, context, { filename: 'js/26-travian-village-paste-parser.js' });
    vm.runInNewContext(source, context, { filename: 'js/11e-oasis-troop-inventory.js' });
    const sample = [
      'Privacy settings', '11', '2,087', '165', '320,000', '19,633', '4,538', '11,311',
      '560,000', '208,891', '3,064', '切換為代管的頭像', '英雄',
      '伺服器標準時間： 13:31:58 (UTC)', '來村部隊:', '22 援軍在 0:00:31 小時',
      '離村部隊:', '67 攻擊在 0:00:16 小時', '每小時的產量：',
      '木材: 5750', '磚塊: 5050', '鋼鐵: 5750', '穀物: -128979', '軍隊：',
      '英雄 1 英雄', '棍棒兵 4 棍棒兵', '矛兵 12480 矛兵', '偵察兵 803 偵察兵',
      '條頓騎士 83 條頓騎士', '破城槌 2275 破城槌', '禁衛兵 13957 禁衛兵',
      'HowardSN', 'CW Laser', '人口： 1136', '村莊群組', 'CW Laser', '(-58|82)'
    ].join('\n');


    const siversArmySample = [
      'Privacy settings', '!', '1,911', '700', '240,000', '42,435', '56,426', '49,517',
      '400,000', '164,792', '4,786', '切換為代管的頭像', '英雄',
      '伺服器標準時間： 10:52:59 (UTC)', '聯盟旗幟', 'Untouchable',
      '來村部隊:', '156 援軍在 0:05:07 小時', '每小時的產量：',
      '木材: 2100', '磚塊: 3500', '鋼鐵: 4200', '穀物: -153738', '軍隊：',
      '棍棒兵 2824 棍棒兵', '偵察兵 1500 偵察兵', '條頓騎士 202 條頓騎士',
      '弩 26 弩', '禁衛兵 20000 禁衛兵', '方陣兵 30000 方陣兵',
      'HowardSN', 'Sivers', '人口：: 1094', '忠誠度: 111%', '村莊',
      'Nvidia', '(-59|82)', 'Lumentum', '(-58|82)', 'Sivers', '(-59|83)'
    ].join('\n');
    const siversParsed = context.OasisTroopInventory.parseVillageArmy(siversArmySample);
    if (siversParsed.source.village !== 'Sivers' || siversParsed.source.coordinates !== '-59|83' ||
        siversParsed.initial.club1 !== 2824 || siversParsed.initial.knight1 !== 202) {
      fail('Smart army-page routing fixture should identify Sivers (-59|83), 2,824 Clubmen and 202 Teutonic Knights');
    } else pass('Smart army-page routing fixture recognizes Sivers source village and both tracked troop counts');

    const parsed = context.OasisTroopInventory.parseVillageArmy(sample);
    if (parsed.initial.club1 !== 4 || parsed.initial.knight1 !== 83) fail('Oasis inventory parser should read 4 Clubmen and 83 Teutonic Knights from the Travian sample');
    else pass('Oasis inventory parser reads the supplied Clubmen / Teutonic Knight counts');

    const noTrackedRows = sample.replace('棍棒兵 4 棍棒兵', '劍士 4 劍士').replace('條頓騎士 83 條頓騎士', '破城槌 83 破城槌');
    let missingTrackedRejected = false;
    try { context.OasisTroopInventory.parseVillageArmy(noTrackedRows); } catch (error) { missingTrackedRejected = String(error.message).includes('沒有辨識到棍棒兵或條頓騎士'); }
    if (!missingTrackedRejected) fail('Incomplete or irrelevant army list must not be synced as zero Clubmen / TK');
    else pass('Army sync rejects pasted lists with no verifiable Clubmen / TK rows');

    const synced = context.OasisTroopInventory.syncFromText(sample);
    if (!synced.ok || synced.source.village !== 'CW Laser') fail('Oasis inventory sync should bind the ledger to the source village');
    else pass('Oasis inventory sync records player, source village and coordinates');

    const tooMany = context.OasisTroopInventory.validatePlan({ mixed: true, clubswingers: 5, teutonicKnights: 84 }, 'germanic');
    if (tooMany.ok || tooMany.reason !== 'insufficient' || !String(tooMany.message).includes('超出')) fail('Oasis inventory should identify an insufficient complete plan without changing the calculation plan');
    else pass('Oasis inventory blocks over-limit plans at dispatch validation');

    const reservation = context.OasisTroopInventory.reservePlan({ mixed: true, clubswingers: 4, teutonicKnights: 30 }, { x: -10, y: 20 }, 'germanic');
    let snapshot = context.OasisTroopInventory.getSnapshot();
    if (!reservation.ok || snapshot.remaining.club1 !== 0 || snapshot.remaining.knight1 !== 53) fail('A valid mixed dispatch reservation should deduct each troop type from the remaining inventory');
    else pass('Successful dispatch reservation deducts the correct Clubmen and TK counts');

    context.OasisTroopInventory.markOpened(reservation.recordId);
    const blockedSecond = context.OasisTroopInventory.reservePlan({ u: { k: 'club1' }, n: 1 }, { x: -11, y: 20 }, 'germanic');
    snapshot = context.OasisTroopInventory.getSnapshot();
    if (blockedSecond.ok || snapshot.remaining.club1 !== 0 || snapshot.remaining.knight1 !== 53) fail('A second over-limit dispatch must be blocked and must not alter the ledger');
    else pass('Over-limit second dispatch is blocked without partial deduction');

    const undo = context.OasisTroopInventory.undoLast();
    snapshot = context.OasisTroopInventory.getSnapshot();
    if (!undo.ok || snapshot.remaining.club1 !== 4 || snapshot.remaining.knight1 !== 83) fail('Undo should restore the last opened dispatch counts');
    else pass('Undo restores the latest dispatch deduction when the game did not send it');

    const rollbackReservation = context.OasisTroopInventory.reservePlan({ u: { k: 'knight1' }, n: 10 }, { x: -12, y: 20 }, 'germanic');
    context.OasisTroopInventory.rollbackReservation(rollbackReservation.recordId);
    snapshot = context.OasisTroopInventory.getSnapshot();
    if (snapshot.remaining.club1 !== 4 || snapshot.remaining.knight1 !== 83) fail('A blocked popup rollback should restore the reservation');
    else pass('Popup-blocked dispatch rollback restores the reserved troops');

    const nextSample = sample.replace('棍棒兵 4 棍棒兵', '棍棒兵 6 棍棒兵').replace('條頓騎士 83 條頓騎士', '條頓騎士 90 條頓騎士');
    const beforeSilentResyncConfirmCalls = confirmCalls;
    const resync = context.OasisTroopInventory.syncFromText(nextSample);
    snapshot = context.OasisTroopInventory.getSnapshot();
    if (!resync.ok || snapshot.initial.club1 !== 6 || snapshot.initial.knight1 !== 90 ||
        snapshot.used.club1 !== 0 || snapshot.used.knight1 !== 0 || snapshot.archives.length < 1 ||
        confirmCalls !== beforeSilentResyncConfirmCalls) {
      fail('Travian army-page resync must reset and archive the previous session without opening a confirmation dialog');
    } else pass('Travian army-page resync silently resets the inventory baseline and archives the previous session');

    const manualEmpty = context.OasisTroopInventory.syncFromManual('', '9');
    const manualDecimal = context.OasisTroopInventory.syncFromManual('12.5', '9');
    const manualZero = context.OasisTroopInventory.syncFromManual('0', '0');
    if (manualEmpty.ok || manualDecimal.ok || manualZero.ok) fail('Manual inventory should reject missing, decimal, and all-zero inputs');
    else pass('Manual inventory rejects missing values, decimals, and two zero troop counts');

    const manual = context.OasisTroopInventory.syncFromManual('37,914', '9,280');
    snapshot = context.OasisTroopInventory.getSnapshot();
    if (!manual.ok || snapshot.initial.club1 !== 37914 || snapshot.initial.knight1 !== 9280 ||
        snapshot.remaining.club1 !== 37914 || snapshot.remaining.knight1 !== 9280 ||
        snapshot.source.mode !== 'manual' || snapshot.source.village !== undefined) {
      fail('Manual inventory should establish the two entered troop counts without a village identity');
    } else pass('Manual inventory creates a village-independent baseline with the exact troop counts');

    const manualReservation = context.OasisTroopInventory.reservePlan(
      { mixed: true, clubswingers: 100, teutonicKnights: 20 }, { x: -10, y: 20 }, 'germanic'
    );
    snapshot = context.OasisTroopInventory.getSnapshot();
    if (!manualReservation.ok || snapshot.remaining.club1 !== 37814 || snapshot.remaining.knight1 !== 9260) {
      fail('Manual inventory should use the normal dispatch deduction ledger');
    } else pass('Manual inventory uses the normal dispatch deduction ledger');

    context.OasisTroopInventory.markOpened(manualReservation.recordId);
    const manualUndo = context.OasisTroopInventory.undoLast();
    snapshot = context.OasisTroopInventory.getSnapshot();
    if (!manualUndo.ok || snapshot.remaining.club1 !== 37914 || snapshot.remaining.knight1 !== 9280) {
      fail('Manual inventory should restore the latest dispatch using the existing undo action');
    } else pass('Manual inventory supports the existing undo-last-dispatch action');

    const beforeManualResyncConfirmCalls = confirmCalls;
    const manualResync = context.OasisTroopInventory.syncFromManual('35000', '9000');
    snapshot = context.OasisTroopInventory.getSnapshot();
    if (!manualResync.ok || snapshot.initial.club1 !== 35000 || snapshot.initial.knight1 !== 9000 ||
        snapshot.used.club1 !== 0 || snapshot.used.knight1 !== 0 || snapshot.archives.length < 3 ||
        confirmCalls !== beforeManualResyncConfirmCalls + 1) {
      fail('Manual numeric resync should retain its separate confirmation, reset both troop counts and archive the prior session');
    } else pass('Manual numeric resync keeps its explicit confirmation, resets counts and archives the prior inventory session');

    const pasteField = fakeDocument.getElementById('oasisTroopInventoryPaste');
    pasteField.value = nextSample;
    if (typeof pasteField.listeners.paste !== 'function') {
      fail('Pasting an army page should automatically trigger parsing');
    } else {
      const beforePagePasteConfirmCalls = confirmCalls;
      pasteField.listeners.paste();
      snapshot = context.OasisTroopInventory.getSnapshot();
      if (pasteField.value !== '' || snapshot.initial.club1 !== 6 || snapshot.initial.knight1 !== 90 ||
          confirmCalls !== beforePagePasteConfirmCalls) {
        fail('Pasting a complete army page must synchronize troop counts without a confirmation dialog');
      } else pass('Pasting a complete army page automatically parses and synchronizes troop counts without a confirmation dialog');

      // Exercise the one-shot context written by the AHK F7 smart-read bridge.
      const beforeF7ConfirmCalls = confirmCalls;
      const f7ArmySample = nextSample.replace('棍棒兵 6 棍棒兵', '棍棒兵 8 棍棒兵').replace('條頓騎士 90 條頓騎士', '條頓騎士 92 條頓騎士');
      context.__ttArmySyncOptions = {
        skipConfirm: true,
        expectedSource: { village: 'CW Laser', coordinates: '-58|82', villageId: '23401' }
      };
      pasteField.value = f7ArmySample;
      pasteField.listeners.paste();
      snapshot = context.OasisTroopInventory.getSnapshot();
      if (pasteField.value !== '' || snapshot.initial.club1 !== 8 || snapshot.initial.knight1 !== 92 ||
          confirmCalls !== beforeF7ConfirmCalls || context.__ttArmySyncOptions !== null || snapshot.source.villageId !== '23401') {
        fail('AHK F7 army paste must sync the selected village without a second confirmation and consume its one-shot context');
      } else pass('AHK F7 army paste synchronizes the verified village without a duplicate confirmation');

      const beforeMismatchSession = snapshot.sessionId;
      context.__ttArmySyncOptions = {
        skipConfirm: true,
        expectedSource: { village: 'Sivers', coordinates: '-59|83' }
      };
      pasteField.value = f7ArmySample;
      pasteField.listeners.paste();
      snapshot = context.OasisTroopInventory.getSnapshot();
      if (snapshot.sessionId !== beforeMismatchSession || snapshot.initial.club1 !== 8 ||
          context.__ttArmySyncOptions !== null) {
        fail('AHK F7 army sync must reject a village mismatch without replacing the current ledger');
      } else pass('AHK F7 army sync rejects a mismatched selected village without changing the ledger');

      const oasisTopFlow = fakeDocument.querySelector('.oasis-topflow');
      if (!oasisTopFlow?.scrolledIntoView || oasisTopFlow.scrollOptions?.block !== 'start') fail('Successful army paste should scroll to the Oasis live troop summary and target paste section');
      else pass('Successful army paste scrolls to the Oasis live troop summary and target paste section');
    }

    const manualClubField = fakeDocument.getElementById('oasisTroopInventoryManualClub');
    const manualKnightField = fakeDocument.getElementById('oasisTroopInventoryManualKnight');
    const manualSyncButton = fakeDocument.getElementById('oasisTroopInventoryManualSyncBtn');
    const oasisTopFlow = fakeDocument.querySelector('.oasis-topflow');
    oasisTopFlow.scrolledIntoView = false;
    manualClubField.value = '120';
    manualKnightField.value = '30';
    if (typeof manualSyncButton.listeners.click === 'function') manualSyncButton.listeners.click();
    if (!oasisTopFlow.scrolledIntoView) fail('Successful manual troop setup should scroll to the Oasis live troop summary and target paste section');
    else pass('Setting the current troop inventory scrolls to the Oasis live troop summary and target paste section');
  } catch (error) {
    fail('Oasis troop inventory regression test failed: ' + error.message);
  }
}

function checkVillagePasteParser() {
  const html = read('index.html');
  const hasUnifiedTraining = html.includes('id="trainingUnitSelector"') &&
    html.includes('id="trainingPage"') && html.includes('id="tribe"') &&
    html.includes('id="units"') && html.includes('id="rememberNpcUnits"');
  const hasParserScript = html.includes('26-travian-village-paste-parser.js?v=661-iron-stock-timer-guard');
  const oldNpcUiRemoved = !html.includes('id="npcVillagePaste"') &&
    !html.includes('id="npcVillageClearBtn"') && !html.includes('id="npcGoalCard"') &&
    !html.includes('id="npcHistory"') && !html.includes('id="grain"') &&
    !html.includes('id="npcVillageParseStatus"');
  const oldModeSwitcherRemoved = !html.includes('25-resource-army-center-integration.js') &&
    !html.includes('resource-center-switch') &&
    !html.includes('NPC 資源最佳化') &&
    !html.includes('兵力訓練規劃');
  const retiredScript = read('js/25-resource-army-center-integration.js');
  const staleShellFallback = retiredScript.includes('V560-') &&
    retiredScript.includes('window.location.replace');

  const unitCore = read('js/11-toolkit-core.js');
  const cloudSource = read('js/10-cloud-sync.js');
  const optimizerSource = read('js/28-training-queue-optimizer.js');
  const legacySolverRemoved = !/function solve\(\)|NPC_HISTORY_KEY|saveNpcHistory/.test(unitCore);
  const unitSelectionIntegrated = unitCore.includes('function currentUnits()') &&
    unitCore.includes('function saveTrainingUnitMemory()') &&
    optimizerSource.includes('readSelectedTrainingCandidates');
  const unitFoldingIntegrated = unitCore.includes('npc-unit-primary-rows') &&
    unitCore.includes('npc-unit-other-details') &&
    unitCore.includes('npc-unit-other-rows') &&
    unitCore.includes('npc-unit-other-count') &&
    unitCore.includes('units.slice(0,6)') &&
    unitCore.includes('visibleKeys.has(row.dataset.k)?primaryBox:otherBox') &&
    unitCore.includes('primaryBox.querySelectorAll(".unitrow")');
  const obsoleteNpcSyncRemoved = !cloudSource.includes("'travian_inputs'") &&
    !cloudSource.includes("'travian_npc_history'") &&
    !cloudSource.includes('__travarianRestoreNpcHistory') &&
    !cloudSource.includes('__travianRestoreNpcHistory');
  if (hasUnifiedTraining && hasParserScript && oldNpcUiRemoved && oldModeSwitcherRemoved &&
      staleShellFallback && legacySolverRemoved && unitSelectionIntegrated && unitFoldingIntegrated && obsoleteNpcSyncRemoved) {
    pass('Unified training center displays checked troop units and folds unchecked variants while retaining planner data');
  } else fail('Unified troop training center must own unit selection/planning, fold unchecked variants, remove the NPC solver/cloud history, and keep the Oasis parser loaded');
  const source = read('js/26-travian-village-paste-parser.js');
  const elements = new Map();
  const fakeDocument = { getElementById(id) {
    if (!elements.has(id)) elements.set(id, { listeners: {}, addEventListener(name, fn) { this.listeners[name] = fn; }, value: '', dispatchEvent() { this.dispatchCount = (this.dispatchCount || 0) + 1; }, focus() {}, scrollIntoView(options) { this.scrollCount = (this.scrollCount || 0) + 1; this.scrollOptions = options; } });
    return elements.get(id);
  }};
  const context = { document: fakeDocument, window: {}, navigator: {}, Event: function(){}, setTimeout: fn => fn(), requestAnimationFrame: fn => fn(), console };
  context.window = context;
  try {
    vm.runInNewContext(source, context, { filename: 'js/26-travian-village-paste-parser.js' });
    const sample = `Privacy settings
3
2,131
14
240,000
4,500
3,422
13,223
245,000
129,974
4,794
切換為代管的頭像
英雄
伺服器標準時間： 3:34:20 (UTC)
建築物：
取消穀倉 等級 60:00:18 小時 完成時間於 03:34
來村部隊:
37 援軍在 0:00:15 小時
離村部隊:
50 攻擊在 0:04:14 小時
1 援軍在 0:02:43 小時
每小時的產量：
木材: 2100
磚塊: 4375
鋼鐵: 4200
穀物: -40590
軍隊：
棍棒兵 4087 棍棒兵
偵察兵 100 偵察兵
條頓騎士 1636 條頓騎士
弩炮 1 弩炮
HowardSN
Silicon Photonics
人口： 1083
忠誠度: 100%
村莊群組
Silicon Photonics
(-59|83)`;
    const parsed = context.__ttParseTravianVillageText(sample);
    if (parsed.production.wood !== 2100 || parsed.production.clay !== 4375 || parsed.production.iron !== 4200 || parsed.production.crop !== -40590) fail('Village parser should extract all four hourly production values');
    else pass('Village parser extracts four hourly production values');
    if (parsed.troops.length !== 4 || parsed.troops[0]?.count !== 4087 || parsed.troops[2]?.count !== 1636) fail('Village parser should extract the supplied army counts');
    else pass('Village parser extracts army counts from the supplied page text');
    if (parsed.player !== 'HowardSN' || parsed.village !== 'Silicon Photonics' || parsed.population !== 1083 || parsed.coordinates !== '-59|83') fail('Village parser should identify player, active village, population and coordinates');
    else pass('Village parser identifies player, village, population and coordinates');
    if (parsed.stocks.wood !== 4500 || parsed.stocks.clay !== 3422 || parsed.stocks.iron !== 13223 || parsed.stocks.crop !== 129974) fail('Village parser should map icon-only resource values to wood, clay, iron and crop stock');
    else pass('Village parser maps icon-only top-bar values while retaining crop for preview');
    if (parsed.topBar?.warehouseCapacity !== 240000 || parsed.topBar?.granaryCapacity !== 245000 || parsed.topBar?.cropBarExtra !== 4794) fail('Village parser should keep capacities and extra crop icon separate from stock');
    else pass('Village parser separates storage capacities and extra crop icon value from stock');
    const nineValueHeader = `Privacy settings
2,128
14
240,000
129,670
131,715
70,138
249,600
121,035
4,790
切換為代管的頭像
英雄
每小時的產量：
木材: 2100
磚塊: 4375
鋼鐵: 4200
穀物: -41033
軍隊：
棍棒兵 127 棍棒兵
HowardSN
Silicon
人口： 1087
村莊群組
Silicon
(-59|83)`;
    const nineValueParsed = context.__ttParseTravianVillageText(nineValueHeader);
    if (nineValueParsed.stocks.wood !== 129670 || nineValueParsed.stocks.clay !== 131715 || nineValueParsed.stocks.iron !== 70138 || nineValueParsed.stocks.crop !== 121035) fail('Nine-value Travian top-bar header should map resource icon values correctly');
    else pass('Village parser maps wood, clay, iron and crop from the normal 9-value top-bar header');
    if (nineValueParsed.topBar?.warehouseCapacity !== 240000 || nineValueParsed.topBar?.granaryCapacity !== 249600 || nineValueParsed.topBar?.cropBarExtra !== 4790) fail('Nine-value top-bar header should keep warehouse, granary and extra crop value separate');
    else pass('Nine-value top-bar parser keeps capacities and extra crop icon separate');
    const labelled = context.__ttParseTravianVillageText('木材: 42,514\n泥磚: 43,463\n鐵: 42,716\n穀物: 99,000\n每小時的產量：\n木材: 2100\n軍隊：\n棍棒兵 1 棍棒兵');
    if (labelled.stocks.wood !== 42514 || labelled.stocks.clay !== 43463 || labelled.stocks.iron !== 42716 || labelled.stocks.crop !== 99000) fail('Village parser should identify explicitly labelled current stocks');
    else pass('Village parser continues to prioritize explicitly labelled stocks');
    const buffedHeader = `Privacy settings
1
1,982
412
240,000
104,226
103,313
100,608
320,000
241,754
4,754
切換為代管的頭像
del+15%鋼鐵產量加成將在0:09:30結束
HowardSN
Sivers
人口： 1126
村莊群組
Sivers
(-59|83)`;
    const buffed = context.__ttParseTravianVillageText(buffedHeader);
    if (buffed.stocks.wood !== 104226 || buffed.stocks.clay !== 103313 ||
        buffed.stocks.iron !== 100608 || buffed.stocks.crop !== 241754) {
      fail('Resource bonus countdown must not override the four actual top-bar stocks');
    } else pass('Resource bonus countdown is ignored and all four top-bar stocks remain accurate');

    // Simulate a native paste: values are inserted first, then the paste event fires.
    const pasteInput = elements.get('npcVillagePaste');
    pasteInput.value = nineValueHeader;
    ['wood', 'clay', 'iron', 'grain'].forEach(id => fakeDocument.getElementById(id));
    elements.get('wood').value = '0';
    elements.get('clay').value = '0';
    elements.get('iron').value = '0';
    elements.get('grain').value = '777';
    if (typeof pasteInput.listeners.paste !== 'function') fail('Village paste input should register a native paste listener');
    else {
      pasteInput.listeners.paste();
      if (elements.get('wood').value !== '129670' || elements.get('clay').value !== '131715' || elements.get('iron').value !== '70138') fail('Native paste should automatically populate wood, clay and iron from the 9-value header');
      else pass('Native paste automatically fills wood, clay and iron from the 9-value header without a parse button');
      if (pasteInput.value === '') pass('Successful village paste automatically clears the textarea');
      else fail('Successful village paste should clear the textarea');
      if (elements.get('npcProductionSection').scrollCount === 1 && elements.get('npcProductionSection').scrollOptions?.behavior === 'smooth') pass('Successful village paste smoothly scrolls to production-line selection');
      else fail('Successful village paste should smoothly scroll to production-line selection');
      if (elements.get('grain').value !== '777') fail('Village crop stock must never overwrite the manually entered NPC grain value');
      else pass('NPC 米 remains unchanged and requires manual entry');
      if (elements.get('npcVillageParseStatus').textContent.includes('NPC 米請自行輸入')) pass('Paste status clearly tells the user to enter NPC 米 manually');
      else fail('Paste status should explicitly explain that NPC 米 is manual');
      if (elements.get('npcVillageParsePreview').innerHTML.includes('穀物 121,035')) pass('Village crop stock remains visible in the parse preview');
      else fail('Village crop stock from the 9-value header should remain visible in the parse preview');
    }
    if (parsed.incoming[0]?.count !== 37 || parsed.outgoing[0]?.count !== 50) fail('Village parser should extract incoming and outgoing troop movements');
    else pass('Village parser extracts incoming and outgoing troop movements');
    const invalidInput = elements.get('npcVillagePaste');
    invalidInput.value = '這不是完整的 Travian 村莊資料';
    invalidInput.listeners.paste();
    if (invalidInput.value) pass('Failed paste parsing preserves the pasted source text for inspection');
    else fail('Failed paste parsing must preserve pasted source text');
  } catch (error) { fail(`Village parser regression test failed: ${error.message}`); }
}

function checkTrainingVillageImport() {
  const source = read('js/27-training-village-import.js');
  const villageParser = read('js/26-travian-village-paste-parser.js');
  const elements = new Map();
  const fakeDocument = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, {
        id, listeners: {}, value: '', textContent: '', innerHTML: '', hidden: false,
        className: '', style: {}, dispatchCount: 0,
        addEventListener(name, fn) { this.listeners[name] = fn; },
        dispatchEvent() { this.dispatchCount += 1; },
        scrollIntoView(options) { this.scrollCount = (this.scrollCount || 0) + 1; this.scrollOptions = options; },
        focus() {}, blur() {}
      });
      return elements.get(id);
    }
  };
  const context = {
    document: fakeDocument,
    Event: function(){},
    setTimeout: fn => fn(),
    console,
    Date,
    Math,
    Intl
  };
  context.window = context;
  try {
    vm.runInNewContext(villageParser, context, { filename: 'js/26-travian-village-paste-parser.js' });
    vm.runInNewContext(source, context, { filename: 'js/27-training-village-import.js' });

    const sample = [
      'Privacy settings','1','2,057','667','240,000','182','16,783','27,177','320,000','163,420','4,772',
      '切換為代管的頭像','del+15%鋼鐵產量加成將在0:09:30結束','英雄','伺服器標準時間： 14:24:34 (UTC)','聯盟旗幟','Untouchable',
      '村莊總覽','概要','資源','文化點數','軍隊','您的軍隊','村莊內的軍隊','盔甲廠','醫院','訓練',
      '村莊',
      'Nvidia - - - - - -',
      'Lumentum 10:31:18 9:55:07 10:28:50 10:36:49 11:17:39 190:19:46',
      'Sivers 5:19:24 2:31:26 11:03:47 10:18:39 9:48:59 0:01:19',
      'SpaceX - - - - - -',
      'Anthropic - - • - - -','OpenAI - - • - - -','TSMC - - • - - -','Micron - - • - - -',
      'Axti - - - • - -','AMD - - • - - -','Broadcom - - • - - -','Marvell - - • - - -',
      'Intel - - • - - -','Microsoft - - • - - -','Amazon - - • - - -','Apple - - • - - -',
      'Eli Lilly - - • - - -','Meta - - • - - -','Coherent - - • - - -','Tesla - - • - - -','Google - - - - - -',
      'HowardSN','Sivers','人口：: 1108','忠誠度: 100%','村莊群組',
      'Nvidia','(-59|82)','Lumentum','(-58|82)','Sivers','(-59|83)'
    ].join('\n');

    const parsed = context.__ttParseTrainingVillageSnapshot(sample);
    const resourceSample = [
      '村莊 商人',
      'Nvidia 866 866 1,298 544,713 20/20',
      'Lumentum 2,949 7,013 1,007 313,074 20/20',
      'Sivers 569 5,745 6,598 200,215 20/20',
      'SpaceX 1,378 2,869 2,295 559,787 20/20',
      'OpenAI 372 563 451 3,812 6/10',
      'TSMC 180 931 44 3,445 7/10',
      'Micron 2 2 2 597 9/10',
      'AXTI 2,370 1,975 1,974 3,180 9/20',
      'AMD 3,914 1,957 3,131 406 19/20',
      'Broadcom 4,914 2,106 2,808 807 18/20',
      'Marvell 2,845 4,978 2,134 972 17/18',
      'Intel 3,143 3,143 1,964 961 18/20',
      'Microsoft 2,962 2,116 2,116 1,266 18/20',
      'Eli Lilly 191 192 191 11,135 14/20',
      'Meta 88 110 88 8,925 14/20',
      'Coherent 537 537 537 1,948 16/20',
      'Tesla 186 186 186 8,738 14/20',
      'Anthropic 1,091 1,455 2,037 7,167 14/20',
      'Google 2,717 2,038 2,716 910 9/20',
      'Apple 2,096 2,515 2,096 2,065 17/20',
      'Amazon 932 931 699 5,923 13/20',
      '總和 34,302 42,228 34,372 1,680,046 312/388'
    ].join('\n');
    const resourceOverview = context.__ttParseTrainingResourceOverview(resourceSample);
    const siversResource = resourceOverview.villages.find(row => row.village === 'Sivers');
    const pairedAxti = context.__ttMatchTrainingVillageResources(resourceOverview, parsed.queues, 'aXtI');
    if (resourceOverview.villages.length !== 21 || !siversResource ||
        siversResource.stocks.wood !== 569 || siversResource.stocks.clay !== 5745 ||
        siversResource.stocks.iron !== 6598 || siversResource.stocks.crop !== 200215) {
      fail('All-village resource overview should parse 21 villages and the four exact Sivers stocks');
    } else pass('All-village resource overview parses 21 villages and maps all four Sivers stocks');
    if (!pairedAxti || pairedAxti.resource.village !== 'AXTI' || pairedAxti.queue.village !== 'Axti' ||
        context.__ttMatchTrainingVillageResources(resourceOverview, parsed.queues, 'NotARealVillage') !== null) {
      fail('Resource and training rows should pair by case-insensitive exact village name and reject unmatched villages');
    } else pass('Resource stocks and training queues pair by normalized village name without fuzzy matching');

    if (parsed.villageData.stocks.wood !== 182 || parsed.villageData.stocks.clay !== 16783 ||
        parsed.villageData.stocks.iron !== 27177 || parsed.villageData.stocks.crop !== 163420) {
      fail('Training import should map active-village wood/clay/iron/crop values from the copied top bar');
    } else pass('Training importer maps all four active-village resource stocks');

    if (parsed.villageData.village !== 'Sivers' || parsed.villageData.player !== 'HowardSN' ||
        parsed.villageData.population !== 1108 || parsed.villageData.coordinates !== '-59|83') {
      fail('Training import should identify the active village and coordinates');
    } else pass('Training importer identifies the active village and coordinates');

    if (parsed.queues.length !== 21) fail('Training import should parse all 21 village rows; found ' + parsed.queues.length);
    else pass('Training importer parses all 21 village rows and six countdown columns');

    const sivers = parsed.activeQueue;
    if (!sivers || sivers.village !== 'Sivers' ||
        sivers.cells.join('|') !== '5:19:24|2:31:26|11:03:47|10:18:39|9:48:59|0:01:19') {
      fail('Training import should preserve the active Sivers six queue countdowns in source order');
    } else pass('Training importer highlights and preserves the active Sivers six countdowns');

    const longQueue = parsed.queues.find(row => row.village === 'Lumentum');
    if (!longQueue || longQueue.cells[5] !== '190:19:46') fail('Training import should preserve queue durations longer than 24 hours');
    else pass('Training importer preserves long training countdowns over 24 hours');

    const markerRow = parsed.queues.find(row => row.village === 'Anthropic');
    if (!markerRow || markerRow.cells[2] !== '•') fail('Training import should preserve the source bullet marker rather than infer a unit/building');
    else pass('Training importer preserves copied bullet markers without guessing their meaning');

    if (!parsed.serverTime || parsed.serverTime.time !== '14:24:34' || parsed.serverTime.zone !== 'UTC') {
      fail('Training import should retain the server time context');
    } else pass('Training importer retains the source server time');

    ['wood', 'clay', 'iron', 'grain'].forEach(id => fakeDocument.getElementById(id));
    const pasteInput = elements.get('trainVillagePaste');
    elements.get('wood').value = '777';
    elements.get('clay').value = '777';
    elements.get('iron').value = '777';
    elements.get('grain').value = '777';
    pasteInput.value = sample;
    if (typeof pasteInput.listeners.paste !== 'function') fail('Training paste input should register a native paste listener');
    else {
      pasteInput.listeners.paste();
      if (elements.get('trainStockWood').value !== '182' ||
          elements.get('trainStockClay').value !== '16783' ||
          elements.get('trainStockIron').value !== '27177' ||
          elements.get('trainStockCrop').value !== '163420') {
        fail('Pasting the training report should fill only the four training-stock inputs');
      } else pass('Pasting the report synchronizes all four training resource input fields');

      if (elements.get('wood').value !== '777' || elements.get('clay').value !== '777' ||
          elements.get('iron').value !== '777' || elements.get('grain').value !== '777') {
        fail('Training import must not write into NPC resource or manual grain fields');
      } else pass('Training import does not touch NPC resource fields or manual NPC 米');

      const previewHtml = elements.get('trainVillageImportPreview').innerHTML;
      if (!['大兵營','大馬場','兵營','馬場','工廠','醫院'].every(name => previewHtml.includes(name))) fail('Village training overview should display the six building names in icon order');
      else pass('Village training overview labels all six building icons in the confirmed order');

      if (!elements.get('trainVillageImportPreview').innerHTML.includes('查看全部 21 個村莊') ||
          !elements.get('trainVillageImportPreview').innerHTML.includes('Sivers')) {
        fail('Training import preview should expose the parsed village table and active village');
      } else pass('Training importer renders all village queues and the matched active village');

      if (pasteInput.value === '') pass('Successful training paste automatically clears the source textarea');
      else fail('Successful training paste should clear the source textarea after parsing');
      if (elements.get('trainVillageImportStatus').textContent.includes('貼上文字已自動清空')) pass('Training import status confirms automatic source clearing');
      else fail('Training import status should confirm automatic source clearing');

      const optimizerTarget = elements.get('trainQueueOptimizer');
      if (previewHtml.includes('id="trainQueueOptimizer"') &&
          optimizerTarget?.scrollCount === 1 &&
          optimizerTarget.scrollOptions?.behavior === 'smooth' &&
          optimizerTarget.scrollOptions?.block === 'start') {
        pass('Successful training paste smoothly scrolls to the final production-line troop quantity recommendations');
      } else fail('Successful training paste should scroll to the production-line troop quantity recommendations after rendering');

      pasteInput.value = 'invalid training page';
      pasteInput.listeners.paste();
      if (pasteInput.value === 'invalid training page') pass('Failed training paste preserves source text for inspection');
      else fail('Failed training paste should preserve the original text');

      // V570: paste the resource overview into the same textarea used for the training page.
      const resourcePaste = pasteInput;
      resourcePaste.value = resourceSample;
      if (typeof resourcePaste.listeners.paste !== 'function') {
        fail('Unified training paste textarea should register one native auto-detection listener');
      } else {
        resourcePaste.listeners.paste();
        const picker = elements.get('trainDataVillagePicker');
        const villageSelect = elements.get('trainDataVillageSelect');
        if (resourcePaste.value === '' && elements.get('trainVillageImportStatus').textContent.includes('21 個村莊')) {
          pass('Pasting the all-village resource overview into the same textarea parses all 21 rows and clears it');
        } else fail('Successful resource overview paste in the shared textarea should parse all village rows and clear the source text');
        if (!picker.hidden && villageSelect.innerHTML.includes('Sivers') && villageSelect.innerHTML.includes('Axti')) {
          pass('Single-paste village selector lists only villages present in both parsed data sources');
        } else fail('Single-paste village selector should list exact-name matches from resources and training queues');
        villageSelect.value = 'Sivers';
        if (typeof villageSelect.listeners.change === 'function') villageSelect.listeners.change();
        const selectedSnapshot = context.__ttLastTrainingVillageSnapshot;
        if (!selectedSnapshot || selectedSnapshot.villageData.village !== 'Sivers' ||
            selectedSnapshot.activeQueue?.village !== 'Sivers' ||
            selectedSnapshot.villageData.stocks.wood !== 569 ||
            selectedSnapshot.villageData.stocks.clay !== 5745 ||
            selectedSnapshot.villageData.stocks.iron !== 6598 ||
            selectedSnapshot.villageData.stocks.crop !== 200215 ||
            elements.get('trainStockWood').value !== '569' ||
            elements.get('trainStockClay').value !== '5745' ||
            elements.get('trainStockIron').value !== '6598' ||
            elements.get('trainStockCrop').value !== '200215') {
          fail('Selecting Sivers should apply Sivers resources and Sivers training queue together');
        } else pass('Selecting Sivers applies its four resource values and matching six-column training queue from the single paste area');
      }
    }
  } catch (error) {
    fail('Training village import regression test failed: ' + error.message);
  }
}


function checkTrainingImportPunchUx() {
  const html = read('index.html');
  const importer = read('js/27-training-village-import.js');
  const trainingCalc = read('js/13-training-calculator.js');
  const optimizer = read('js/28-training-queue-optimizer.js');
  const core = read('js/11-toolkit-core.js');
  const oasisUi = read('js/11d-oasis-ui.js');
  const theme = read('css/60-punch-theme-system.css');
  const themeBeforeV603Delete = theme.split('/* V603 — explicit destructive action for deleting a complete alliance operation. */')[0];
  const globalCss = read('css/30-responsive-and-surface-overrides.css');

  const sixGermanicDefaults = core.includes('germanic:["club1","knight1","ram","catapult","club2","knight2"]');
  const legacyDefaultMigration = core.includes('previousDefaults=["club1","knight1","ram","club2","knight2"]') &&
    core.includes('keys.push("catapult")') && core.includes('TRAINING_UNIT_GERMANIC_MIGRATION_KEY');
  if (sixGermanicDefaults && legacyDefaultMigration) pass('Germanic common training defaults include both ram and catapult, with one-time migration from the former five-unit setup');
  else fail('Germanic common training defaults must include six units (including ram and catapult) and migrate the former five-unit default');

  const sixUnitsAlwaysVisible = core.includes('常用兵種（固定顯示 ') &&
    core.includes('units.slice(0,6)') &&
    core.includes('npc-unit-primary-rows') &&
    core.includes('其他可勾選兵種');
  if (sixUnitsAlwaysVisible) pass('Exactly six highest-priority troop choices remain visible regardless of checkbox state; remaining units stay in a collapsed disclosure');
  else fail('The troop picker must keep six selectable unit rows visible and fold every additional unit variant');


  const compactSquareTroopPicker =
    html.includes('troopPicker=783-compact-square-checkbox') &&
    read('css/60-punch-theme-system.css').includes('V783 — compact square troop selection') &&
    read('css/60-punch-theme-system.css').includes('width:20px;') &&
    read('css/60-punch-theme-system.css').includes('height:20px;') &&
    read('css/60-punch-theme-system.css').includes('appearance:none;') &&
    read('css/60-punch-theme-system.css').includes('transform:rotate(-45deg) scale(1);') &&
    read('css/60-punch-theme-system.css').includes('grid-template-columns:32px minmax(0,1fr) 100px;') &&
    read('css/60-punch-theme-system.css').includes('grid-template-columns:30px minmax(0,1fr) 86px;') &&
    read('tests/preview/site-open.spec.mjs').includes('V783 troop picker uses a compact square checkbox without an amber row rail');
  if (compactSquareTroopPicker) pass('V783 troop picker uses an independent compact square checkbox and removes the full-height amber selection rail');
  else fail('V783 troop picker must use a compact square checkbox while keeping the selected row surface calm and consistent');

  if (html.includes('id="trainVillageImportBtn"') || html.includes('id="trainVillageClearBtn"')) fail('Training village paste panel should not show manual parse or clear buttons');
  else pass('Training village paste panel has no redundant manual parse/clear buttons');

  if (importer.includes("input.addEventListener('paste', () => setTimeout(() => {") &&
      importer.includes('runUniversalImport();') &&
      importer.includes("input.value = '';") &&
      importer.includes('貼上文字已自動清空') &&
      importer.includes('parseTrainingResourceOverview(raw)') &&
      importer.includes('parseSnapshot(raw)') &&
      importer.includes('matchTrainingVillageResources') &&
      importer.includes('applySelectedVillage(villageSelector.value)') &&
      importer.includes("target.scrollIntoView({ behavior: 'smooth', block: 'start' })") &&
      importer.includes('scrollToTrainingRecommendations();')) pass('V570 single smart-paste input auto-detects resource and training pages, merges parsed data, pairs exact village names and scrolls to final recommendations');
  else fail('V570 training importer must use one auto-detecting paste input, parse both page types, pair exact village names and scroll to the result');

  const smartPasteBeforeUnitSchedule =
    html.indexOf('id="trainVillageImport"') < html.indexOf('id="trainVillagePaste"') &&
    html.indexOf('id="trainVillagePaste"') < html.indexOf('id="trainingUnitSelector"') &&
    html.indexOf('id="trainingUnitSelector"') < html.indexOf('id="trainStockPanel"');
  const mobileStockPanel = html.includes('手機版手動輸入資源') &&
    html.includes('桌機版自動採用貼上資料解析結果') &&
    !html.includes('trainResourceOverviewPaste') &&
    (html.match(/id="trainVillagePaste"/g) || []).length === 1 &&
    smartPasteBeforeUnitSchedule &&
    theme.includes(`html body #trainingPage #trainStockPanel {\n  display:none;\n}`) &&
    theme.includes('@media (max-width:680px)') &&
    theme.includes(`html body #trainingPage #trainStockPanel {\n    display:block;\n  }`);
  if (mobileStockPanel) pass('V718 smart paste appears above the training unit schedule; manual stock overrides remain mobile-only below it');
  else fail('V718 smart paste must appear above the training unit schedule while mobile-only manual stock overrides remain available below');

  const importPreviewDiagnosticsHidden = [
    'train-village-import-preview-content > .train-village-import-meta',
    'train-village-import-preview-content > .train-village-import-stock-grid',
    'train-village-import-preview-content > .train-village-import-queue-head',
    'train-village-import-preview-content > .train-village-import-queue-grid',
    'train-village-import-preview-content > .train-village-import-all',
    'train-village-import-preview-content > .train-village-import-footnote'
  ].every(selector => theme.includes('html body:not(.light-mode) #trainingPage .' + selector)) &&
    theme.includes('display:none;') &&
    !theme.slice(theme.lastIndexOf('V592 — hide raw village/resource/queue diagnostics')).includes('train-queue-optimizer') &&
    !theme.slice(theme.lastIndexOf('V592 — hide raw village/resource/queue diagnostics')).includes('train-village-data-picker');
  if (importPreviewDiagnosticsHidden) pass('V592 hides village identity, stock tiles and raw queue diagnostics while preserving village selection and the actionable queue planner');
  else fail('V592 must hide only import preview diagnostics; village selection and queue planner must remain available');

  const manualStockPriority = trainingCalc.includes("el.dataset.ttManualOverride='true'") &&
    importer.includes("field.dataset.ttManualOverride = 'false'") &&
    optimizer.includes("stockFields[key]?.dataset?.ttManualOverride === 'true'");
  if (manualStockPriority) pass('Manually edited training stock overrides parsed stock; parser updates clear the override flag');
  else fail('Training stock source priority must recognize manual mobile edits and reset on parser sync');

  const manualStockCalculate = html.includes('id="trainStockCalculate"') &&
    html.includes('id="trainStockCalculateStatus"') &&
    trainingCalc.includes("$('trainStockCalculate')?.addEventListener('click'") &&
    trainingCalc.includes('window.__ttUpdateTrainingQueuePlanner(snapshot)') &&
    trainingCalc.includes("raw===''||!Number.isSafeInteger(value)||value<0") &&
    trainingCalc.includes("localStorage.removeItem(TRAIN_STOCK_KEY)") &&
    theme.includes('.train-stock-calculate-wrap') &&
    theme.includes('.train-stock-calculate-status');
  if (manualStockCalculate) pass('Mobile resource submit validates all four values, runs the existing queue optimizer and clears stock only after a troop plan is produced');
  else fail('Mobile manual stock calculate button must validate, calculate with the existing optimizer and safely clear successful submissions');

  const queuePunchStyle = theme.includes('html body #npcPage .train-queue-optimizer-table tbody tr:nth-child(odd) > td') &&
    theme.includes('background:linear-gradient(145deg,var(--tt-theme-page-panel-raised),var(--tt-theme-page-panel))') &&
    theme.includes('background-color:var(--tt-theme-page-panel-raised)') &&
    theme.includes('html body #npcPage .train-queue-optimizer-table tbody tr:nth-child(even) > td') &&
    theme.includes('background:linear-gradient(145deg,var(--tt-theme-page-panel),var(--tt-theme-page-inset))') &&
    theme.includes('background-color:var(--tt-theme-page-panel)') &&
    theme.includes('html body #npcPage .train-queue-optimizer-table tbody tr:hover > td') &&
    theme.includes('background-color:var(--tt-theme-page-selected)');
  const legacyGreenTableCss = read('css/10-theme-and-oasis.css');
  const legacyCellSurfaceCss = read('css/30-responsive-and-surface-overrides.css');
  const legacyCellFillsExcluded = legacyCellSurfaceCss.includes('.tool-page table:not(:where(#allianceOpsPage *)):not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table) td') &&
    legacyCellSurfaceCss.includes('table:not(:where(#allianceOpsPage *)):not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table) td{background:var(--tt-raw-color-22211f)!important') &&
    legacyCellSurfaceCss.includes('table:not(:where(#allianceOpsPage *)):not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table) tr:nth-child(even) td') &&
    legacyCellSurfaceCss.includes('table:not(:where(#allianceOpsPage *)):not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table) tr:hover td');
  const enemyTablesExcludedFromLegacyRows =
    legacyGreenTableCss.includes('table:not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table):not(:where(#allianceOpsPage *)) tbody tr:not(.attack-row-real-wave):nth-child(odd)') &&
    legacyGreenTableCss.includes('table:not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table):not(:where(#allianceOpsPage *)) tbody tr:not(.attack-row-real-wave):nth-child(even)') &&
    legacyCellSurfaceCss.includes('table:not(:where(#allianceOpsPage *)):not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table) tr:nth-child(even) td{background:rgba(77,112,80,.10)!important');
  if (legacyCellFillsExcluded && enemyTablesExcludedFromLegacyRows && queuePunchStyle) {
    pass('Legacy green zebra rows and !important cell fills exclude training queue and enemy tables; dedicated Punch styles own both tables');
  } else fail('Training queue and enemy village/history tables must be excluded from legacy green rows and cell fills, with dedicated Punch style owners');

  const buildingLevelSettingsUi = html.includes('id="trainBuildingLevelPanel"') &&
    !/id="trainLevel_(?:greatBarracks|greatStable|barracks|stable|workshop)"[^>]*disabled/.test(html) &&
    ['greatBarracks','greatStable','barracks','stable','workshop'].every(id => html.includes('id="trainLevel_' + id + '"')) &&
    html.includes('id="trainWorldSpeed"') &&
    html.indexOf('id="trainVillagePaste"') < html.indexOf('id="trainBuildingLevelPanel"') &&
    importer.includes("panelData.village = village") &&
    importer.includes("panelData.ttHydratedKey = ''") &&
    !importer.includes('select.disabled = !village') &&
    optimizer.includes('travian_training_building_levels_v1') &&
    optimizer.includes('travian_training_building_levels_last_used_v1') &&
    optimizer.includes('readLastUsedBuildingLevels()') &&
    optimizer.includes('localStorage.setItem(LAST_USED_BUILDING_LEVELS_STORAGE_KEY') &&
    optimizer.includes("panel.dataset.ttHydratedKey = '__last-used__'") &&
    optimizer.includes('all[villageKey] = villageSettings') &&
    core.includes('x2／20級基準秒') &&
    theme.includes('.train-building-level-panel') &&
    theme.includes('var(--tt-theme-surface-raised)') &&
    !themeBeforeV603Delete.slice(themeBeforeV603Delete.indexOf('/* V563 — simplified troop picker')).includes('!important');
  const simplifiedTroopPicker = core.includes('type="hidden" value="${unit.w}"') &&
    core.includes('type="hidden" value="${unit.c}"') &&
    core.includes('type="hidden" value="${unit.i}"') &&
    core.includes('<details class="npc-unit-other-details"${previouslyExpanded ? " open" : ""}>') &&
    !core.includes('<details class="npc-unit-other-details" open>') &&
    !core.includes('details.open=true') &&
    core.includes('previouslyExpanded=box.querySelector(".npc-unit-other-details")?.open===true') &&
    theme.includes('grid-template-columns:38px minmax(0,1fr) 100px') &&
    theme.includes('.unitrow input[type="hidden"]');
  if (buildingLevelSettingsUi && simplifiedTroopPicker) pass('V565 keeps level controls visible, displays a full-width troop checklist with the unselected list collapsed by default, preserves manual expansion across re-renders, and keeps internal costs');
  else fail('V565 must keep level controls visible, keep unselected troops collapsed by default, preserve manual expansion, hide visible resource inputs without removing internal values, and retain Punch styling without !important debt');

  const trainingWarmSurfaces = html.includes('50-theme-tokens.css?v=781-attack-card-palette-tokens') &&
    hasVersionedStylesheet(html, 'css/30-responsive-and-surface-overrides.css') &&
    globalCss.includes('[class*="panel"]:not(.oasis-inventory-panel):not(.train-building-level-panel)') &&
    theme.includes('html body #trainBuildingLevelPanel.train-building-level-panel') &&
    theme.includes('background:linear-gradient(145deg,var(--tt-theme-page-panel-raised),var(--tt-theme-page-panel))') &&
    theme.includes('#npcPage #trainingUnitSelector .unitrow:has(.check:checked)') &&
    theme.includes('background:linear-gradient(105deg,var(--tt-theme-page-selected),var(--tt-theme-page-panel-raised))') &&
    !themeBeforeV603Delete.slice(themeBeforeV603Delete.indexOf('/* V565 — the building-level panel')).includes('!important');
  if (trainingWarmSurfaces) pass('V565 excludes the building-level panel from the legacy forest-green wildcard and applies the warm Punch surface directly by ID; selected troop rows remain warm');
  else fail('The legacy forest-green wildcard must exclude the building-level panel; its direct ID style and selected troop rows must use warm Punch tokens');

  const oasisCalcButtonRemoved = !html.includes('id="oasisCalcTop"') &&
    !html.includes('class="oasis-top-actions"') &&
    !oasisUi.includes('oasisCalcTop') &&
    oasisUi.includes('function runOasisCalculation(options={})') &&
    oasisUi.includes('setTimeout(()=>runOasisCalculation({scrollToInventory:true}),180)') &&
    oasisUi.includes('runOasisCalculation({autoDispatchTab,autoDispatchRequested,scrollToInventory:true})');
  if (oasisCalcButtonRemoved) pass('Redundant Oasis calculate button is removed and paste/import paths call automatic calculation directly');
  else fail('Oasis calculate button must be removed while automatic paste/import calculation remains available');

  const optimizerInfoHidden =
    !optimizer.includes('train-queue-optimizer-resource') &&
    !optimizer.includes('train-queue-optimizer-message') &&
    !optimizer.includes('train-queue-optimizer-footnote') &&
    optimizer.includes('train-queue-optimizer-table-wrap') &&
    optimizer.includes('train-queue-optimizer-summary');
  if (optimizerInfoHidden) pass('Training queue optimizer hides resource totals and explanatory notes while retaining its timeline and production-line table');
  else fail('Training queue optimizer should hide lower resource/footnote information without hiding the result table');

  const responsiveFeatureCss = read('css/40-latest-feature-overrides.css');
  const obsoleteTrainingActionsRemoved =
    !html.includes('trainQueueRecalcBtn') &&
    !html.includes('trainQueueApplyBtn') &&
    !optimizer.includes('trainQueueRecalcBtn') &&
    !optimizer.includes('trainQueueApplyBtn') &&
    !optimizer.includes('重新讀取 NPC 勾選並計算') &&
    !optimizer.includes('將建議帶入訓練計算器') &&
    !optimizer.includes('__travianImportTrainingPlan') &&
    !trainingCalc.includes('__travianImportTrainingPlan') &&
    !trainingCalc.includes('npc-import-note') &&
    !theme.includes('.train-queue-optimizer-actions') &&
    !theme.includes('.train-queue-optimizer-apply') &&
    !theme.includes('.train-queue-optimizer-no-apply') &&
    !theme.includes('.npc-import-note') &&
    !responsiveFeatureCss.includes('.npc-import-note');
  if (obsoleteTrainingActionsRemoved) pass('V569 removes both redundant queue buttons, their handlers, the standalone import bridge and dedicated styles');
  else fail('V569 must remove both queue action buttons and their exclusive import bridge/styles');

  const queueAutoRefreshPreserved =
    core.includes('row.querySelector(".check").addEventListener("change",()=>{') &&
    core.includes('$("#npcSelectAll")?.addEventListener("click"') &&
    core.includes('$("#npcClearAll")?.addEventListener("click"') &&
    core.includes('refreshTrainingQueuePlan();') &&
    optimizer.includes("if (event.target.closest('#trainBuildingLevelPanel select'))") &&
    optimizer.includes('window.__ttUpdateTrainingQueuePlanner(lastSnapshot);');
  if (queueAutoRefreshPreserved) pass('Unit checkbox, select-all, clear-all and building-level changes still refresh the five-lane plan automatically');
  else fail('Automatic five-lane refresh must remain wired to troop selection and building-level changes');

  const standaloneTrainingCalculatorPreserved =
    trainingCalc.includes("addBtn.addEventListener('click',()=>addRow())") &&
    trainingCalc.includes("calcBtn.addEventListener('click',calculate)") &&
    trainingCalc.includes("$('trainStockCalculate')?.addEventListener('click'");
  if (standaloneTrainingCalculatorPreserved) pass('Standalone troop training calculator and mobile manual-resource calculation remain available');
  else fail('Standalone training calculator and mobile manual-resource calculation must remain available');
}

function checkEnemyPlayerProfileParser() {
  const source = read('js/12-enemy-population-monitor.js');
  const numericVillageLabelParser =
    source.includes("else{pendingName=line;pendingRole='';pendingPopulation=null;}") &&
    source.includes('if(pendingName && /^(?:[（(]') &&
    source.includes('const inlineRole=before.match(/[（(]') &&
    source.includes('const roleMatch=line.match(/[（(]');
  if (numericVillageLabelParser) pass('V588 parses numeric-only village labels and extracts main-village role annotations');
  else fail('V588 must support numeric-only village names and standalone main-village annotations');
  const elements = new Map();
  const fakeDocument = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, {
        id, value: '', innerHTML: '', textContent: '', style: { display: 'none' },
        dataset: {}, listeners: {}, addEventListener(name, fn) { this.listeners[name] = fn; },
        querySelectorAll() { return []; }, querySelector() { return null; }
      });
      return elements.get(id);
    }
  };
  const context = {
    document: fakeDocument, localStorage: { getItem: () => null, setItem() {} },
    console, JSON, Date, Math, Number, String, Array, Set, Map, Intl,
    confirm: () => false
  };
  context.window = context;
  context.setTimeout = () => 0;
  try {
    vm.runInNewContext(source, context, { filename: 'js/12-enemy-population-monitor.js' });
    const parse = context.__ttParseEnemyPlayerProfile;
    if (typeof parse !== 'function') {
      fail('Enemy monitor should expose the player-profile parser for regression tests');
      return;
    }
    const sample = [
      'BETONS','詳細資料：','種族： 日耳曼人','公會： WarZ','村莊： 18',
      '遊戲天數： 78','排名與等級','人口 64 12202 人口',
      '攻擊者 39 69224 點數','防禦者 176 8154 點數','英雄等級 107 288973 經驗',
      '村莊名字： 綠州 坐標',
      '01. BETONS','1128 (26|21)',
      '03. GalPo100','878 (12|24)',
      '02. Fufobija','(主村)','836 (11|24)',
      'Edited By NT','812 (−51|51)',
      '11. PAKALIKAI','695 (9|24)',
      '05. kyoku','668 (13|24)',
      '04. Pajausk','650 (13|25)',
      '08. Hunger','650 (11|25)',
      '07. Jarek','637 (11|23)',
      '10. Taduzas','635 (10|24)',
      '12. Chiepa','627 (9|25)',
      '09. Spakains','626 (10|25)',
      '14. Moet&Chandon','612 (8|23)',
      '16 PASTOGRAM','580 (7|21)',
      '13. lietuva.ltu','579 (8|24)',
      '06. RED','564 (20|17)',
      '15. mantelio','391 (8|21)',
      'Teemu Pukki','(大教頭的自創秘典) 317 (62|61)'
    ].join('\n');
    const result = parse(sample);
    const rows = result?.villages || [];
    const profile = result?.profile || {};
    const correctRows =
      rows.length === 18 &&
      rows[0].village === 'BETONS' && rows[0].coords === '26|21' && rows[0].population === 1128 &&
      rows[2].village === 'Fufobija' && rows[2].role === '主村' &&
      rows[3].village === 'Edited By NT' && rows[3].coords === '-51|51' &&
      rows[13].village === 'PASTOGRAM' &&
      rows[17].village === 'Teemu Pukki' && rows[17].role === '大教頭的自創秘典' && rows[17].population === 317;
    const correctProfile =
      profile.player === 'BETONS' && profile.tribe === '日耳曼人' &&
      profile.alliance === 'WarZ' && profile.villageCount === 18 &&
      profile.totalPopulation === 12202 && profile.populationRank === 64 &&
      profile.attackerRank === 39 && profile.attackerPoints === 69224 &&
      profile.defenderRank === 176 && profile.defenderPoints === 8154 &&
      profile.heroLevel === 107 && profile.heroExperience === 288973;
    const betonsKeys=rows.map(row=>context.__ttEnemyVillageKey(row.player,row.village,row.coords,row.playerId,row.villageId));
    const duplicateBetonsKeys=betonsKeys.filter((key,index)=>betonsKeys.indexOf(key)!==index);
    if(betonsKeys.length!==18||new Set(betonsKeys).size!==18){
      fail('V612 BETONS profile must retain 18 unique coordinate keys; duplicate keys: '+duplicateBetonsKeys.join(', '));
    }else pass('V612 BETONS profile maps all 18 rows to unique coordinate keys');
    const correctAudit =
      profile.parsedPopulation === 11885 && profile.populationDifference === 317 &&
      profile.parsedVillageCount === 18 && profile.villageCountMismatch === false;
    if (!correctRows || !correctProfile || !correctAudit) {
      fail('BETONS player-profile paste must parse 18 villages, player/rank/hero metadata and the 317-population reconciliation difference');
    } else pass('Player-profile import parses BETONS player metadata, 18 villages, main-village role, Unicode minus coordinates and the 317 population difference');
    const identitySample = [
      'Privacy settings','ท ลมฟ้าอากาศ','TROOP','TK Heaven','Giiselle','Artos',
      '概要','個人資料','HowardSN','詳細資料：',
      '種族： 日耳曼人','公會： NT','村莊： 22','遊戲天數： 78',
      '人口 55 12607 人口','攻擊者 3 427748 點數',
      '防禦者 307 920 點數','英雄等級 161 655676 經驗',
      '村莊名字： 綠州 坐標',
      'Lumentum','(老廚子的食譜 VII)','1136 (−58|82)',
      'Sivers','1099 (−59|83)'
    ].join('\n');
    const identityResult = parse(identitySample);
    const identityProfile = identityResult?.profile || {};
    const identityRows = identityResult?.villages || [];
    if (identityProfile.player !== 'HowardSN' || identityRows.length !== 2 ||
        identityRows[0].village !== 'Lumentum' || identityRows[0].role !== '老廚子的食譜 VII' ||
        identityRows[1].village !== 'Sivers' || identityProfile.alliance !== 'NT') {
      fail('New Travian profile format must take HowardSN from the 個人資料 section, not a preceding Thai navigation link');
    } else pass('New profile layout anchors HowardSN under 個人資料 and ignores preceding Thai/navigation links');
    const singleLinkIdentity=parse([
      'Privacy settings','連結列表','Samart','詳細資料：',
      '種族： 日耳曼人','公會： War','村莊： 1','遊戲天數： 78',
      '人口： 1 788 人口','村莊名字： 綠州 坐標',
      'Samart','788 (32|28)','村莊群組'
    ].join('\n'));
    if(singleLinkIdentity?.profile?.player!=='Samart'||singleLinkIdentity.villages.length!==1){
      fail('Legacy profile with one unambiguous link-list identity must remain supported');
    }else pass('Legacy profile keeps the single unambiguous Samart identity while ambiguous multi-link profiles fail closed');
    const copiedWarzProfile = [
      'Privacy settings','5','1,912','124','80,000','1,633','3,404','2,723','1,200,000','393,713','2,496',
      '切換為代管的頭像','英雄','伺服器標準時間： 14:54:11 (UTC)','聯盟旗幟','Untouchable',
      '連結列表','MAP','CP','TROOP','TK Heaven','Hero','上肥','左上肥','basem肥','左肥','NT WW','WAR WW',
      'BETONS 1','BETONS cap','BETONS 3','Samart','อายเฮียหนู','Giiselle','hello_welcOme','sunrise',
      'Achilles','TeddyKnight','Paulaner','Magnum Opus','Krit','otk','Smackdown','Boreas','lupin',
      'Riskman21','Taduzas','Minny','ฟหกด่าสว','LXG','beerlover','Leeladet','Artos','ที ลมฟ้าอากาศ',
      'BETONS','詳細資料：','種族： 日耳曼人','公會： WarZ','村莊： 19','遊戲天數： 86','排名與等級',
      '人口 71 12478 人口','攻擊者 28 104756 點數','防禦者 47 62232 點數','英雄等級 127 408132 經驗',
      '村莊名字： 綠州 坐標',
      '01. BETONS','1128 (26|21)',
      '02. Fufobija','(主村)','891 (11|24)',
      'Edited By NT','839 (−51|51)',
      '11. PAKALIKAI','731 (9|24)',
      '05. kyoku','705 (13|24)',
      '04. Pajausk','693 (13|25)',
      '08. Hunger','689 (11|25)',
      '06. RED','(天神的異像) 687 (20|17)',
      '10. Taduzas','677 (10|24)',
      '07. Jarek','676 (11|23)',
      '12. Chiepa','666 (9|25)',
      '09. Spakains','663 (10|24)',
      '14. Moet&Chandon','652 (8|23)',
      '16 PASTOGRAM','636 (7|21)',
      '13. lietuva.ltu','617 (8|24)',
      '03 GalPo100','603 (12|24)',
      '15. mantelio','453 (8|21)',
      '17. Aurimas','359 (9|18)',
      '18. NT russian style','113 (8|18)',
      '村莊群組','HowardSN','SpaceX','人口： 864'
    ];
    const unanchoredCopy=parse(copiedWarzProfile.join('\n'));
    const unanchoredRows=unanchoredCopy?.villages||[];
    const unanchoredProfile=unanchoredCopy?.profile||{};
    if(unanchoredProfile.player!=='BETONS' ||
       unanchoredProfile.playerNamePending ||
       unanchoredProfile.playerNameConfirmed!==true ||
       unanchoredRows.length!==19 ||
       unanchoredRows.reduce((sum,row)=>sum+row.population,0)!==12478 ||
       unanchoredRows.some(row=>row.player!=='BETONS')){
      fail('V761 must read BETONS from the standalone account line immediately before 詳細資料 and import all 19 villages under that identity');
    }else pass('V761 identifies BETONS from the standalone account line before 詳細資料; all 19 villages and 12,478 population reconcile');
    const unrelatedAccountCopy=parse([
      'Privacy settings','連結列表','MAP','CP','FirstCity 1','FirstCity cap','Artos','ที ลมฟ้าอากาศ',
      'Player_Zeta','詳細資料：','種族： 高盧人','公會： NT','村莊： 2','遊戲天數： 80',
      '人口 1 1100 人口','村莊名字： 綠州 坐標',
      '01. FirstCity','600 (1|1)','02. SecondTown','500 (2|2)','村莊群組'
    ].join('\n'));
    if(unrelatedAccountCopy?.profile?.player!=='Player_Zeta' ||
       unrelatedAccountCopy?.villages?.length!==2 ||
       unrelatedAccountCopy.villages.some(row=>row.player!=='Player_Zeta') ||
       unrelatedAccountCopy.villages[0]?.village!=='FirstCity'){
      fail('V761 must use an arbitrary account line even when the first village has matching shortcut labels');
    }else pass('V761 keeps arbitrary account Player_Zeta distinct from FirstCity and its matching custom shortcuts');
    const anchoredCopy=parse(['玩家名稱：WarZTarget',...copiedWarzProfile].join('\n'));
    const anchoredRows=anchoredCopy?.villages||[];
    const anchoredProfile=anchoredCopy?.profile||{};
    if(anchoredProfile.player!=='WarZTarget'||anchoredProfile.alliance!=='WarZ'||
       anchoredProfile.villageCount!==19||anchoredRows.length!==19||
       anchoredRows.reduce((sum,row)=>sum+row.population,0)!==12478||
       anchoredProfile.totalPopulation!==12478||
       anchoredRows[1]?.village!=='Fufobija'||anchoredRows[1]?.role!=='主村'||
       anchoredRows[2]?.village!=='Edited By NT'||anchoredRows[2]?.coords!=='-51|51'){
      fail('V754 copied WarZ player profile must parse the explicit player name, 19 villages, 12,478 population and key coordinates correctly');
    }else pass('V754 reproduces the copied WarZ profile: explicit identity, 19 villages and 12,478 population reconcile exactly');
    const duplicateNameProfile=[
      'PlayerWithDuplicateVillageNames','詳細資料：','種族： 高盧人','公會： War',
      '村莊： 23','遊戲天數： 79','人口 36 15525 人口','攻擊者 202 70 點數',
      '防禦者 12 165367 點數','英雄等級 89 204674 經驗','村莊名字： 綠州 坐標'
    ];
    const actualVillages=[
      ['02. ⭐hello_welcOme',991,'-5|123','主村'],
      ['03. hello_welcOme',940,'-4|123',''],
      ['04. hello_welcOme',912,'-3|120',''],
      ['05. hello_welcOme',893,'-4|124',''],
      ['06. hello_welcOme',892,'-9|121',''],
      ['02. ⭐hello_welcOme',888,'32|19',''],
      ['07. hello_welcOme',882,'-3|123',''],
      ['08. hello_welcOme',844,'1|127',''],
      ['09. hello_welcOme',818,'2|127',''],
      ['10. hello_welcOme',741,'-4|122',''],
      ['11. hello_welcOme',731,'-2|123',''],
      ['12. hello_welcOme',709,'0|126',''],
      ['13. hello_welcOme',707,'5|127',''],
      ['14. hello_welcOme',690,'6|126',''],
      ['15. hello_welcOme',645,'-1|129',''],
      ['16. hello_welcOme',615,'4|126',''],
      ['17. hello_welcOme',543,'-2|129',''],
      ['18. hello_welcOme',499,'3|129',''],
      ['19. hello_welcOme',464,'-1|125',''],
      ['20. hello_welcOme',420,'-1|124',''],
      ['New village',350,'48|53',''],
      ['New village',204,'46|52',''],
      ['New village',147,'44|51','']
    ];
    for(const [name,population,coordinates,role] of actualVillages){
      duplicateNameProfile.push(name);
      if(role)duplicateNameProfile.push('('+role+')');
      duplicateNameProfile.push(population+' ('+coordinates+')');
    }
    duplicateNameProfile.push('村莊群組');
    const duplicateResult=parse(duplicateNameProfile.join('\n'));
    const duplicateRows=duplicateResult?.villages||[];
    const makeVillageKey=context.__ttEnemyVillageKey;
    const migrateVillageKeys=context.__ttNormalizeEnemyVillageKeys;
    const duplicateKeys=duplicateRows.map(row=>makeVillageKey(row.player,row.village,row.coords,row.playerId,row.villageId));
    const repeatedHello=duplicateRows.filter(row=>row.village==='hello_welcOme');
    if(duplicateRows.length!==23||repeatedHello.length!==18||
       new Set(duplicateKeys).size!==23||
       duplicateResult.profile.parsedPopulation!==15525||
       duplicateResult.profile.parsedVillageCount!==23){
      fail('Player-profile import duplicate-name regression failed: rows='+duplicateRows.length+', plain hello rows='+repeatedHello.length+', unique coordinate keys='+new Set(duplicateKeys).size);
    }else pass('V612 regression: all 23 player villages import independently even when 19 share the same village name');
    const migratedLegacy=migrateVillageKeys([
      {key:'legacy||hello',player:'PlayerWithDuplicateVillageNames',village:'hello_welcOme',coords:'−5|123',history:[{ts:10,pop:991}]},
      {key:'legacy||renamed',player:'PlayerWithDuplicateVillageNames',village:'older label',coords:'-5|123',history:[{ts:20,pop:995}]}
    ]);
    if(migratedLegacy.length!==1||migratedLegacy[0].key!==duplicateKeys[0]||
       migratedLegacy[0].history.length!==2){
      fail('Legacy enemy monitor migration failed: records='+migratedLegacy.length+', key='+String(migratedLegacy[0]?.key)+', expected='+String(duplicateKeys[0])+', history='+String(migratedLegacy[0]?.history?.length));
    }else pass('V612 migration normalizes legacy coordinate keys and preserves merged village history');

  } catch (error) {
    fail('Enemy player-profile parser regression test failed: ' + error.message);
  }
}

function checkEnemyVillageParser() {
  const source = read('js/12-enemy-population-monitor.js');
  const elements = new Map();
  const fakeDocument = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, {
        id, value: '', innerHTML: '', textContent: '', style: { display: 'none' },
        dataset: {}, listeners: {},
        addEventListener(name, fn) { this.listeners[name] = fn; },
        querySelectorAll() { return []; },
        querySelector() { return null; }
      });
      return elements.get(id);
    }
  };
  const context = {
    document: fakeDocument,
    localStorage: { getItem: () => null, setItem() {} },
    console, JSON, Date, Math, Number, String, Array, Set, Map, Intl,
    confirm: () => false,
  };
  context.window = context;
  context.setTimeout = () => 0;
  try {
    vm.runInNewContext(source, context, { filename: 'js/12-enemy-population-monitor.js' });
    const parse = context.__ttParseEnemyVillagePaste;
    if (typeof parse !== 'function') {
      fail('Enemy monitor parser should expose its parsing function for regression checks');
      return;
    }
    const pasted = [
      '# Privacy settings',
      '持有人: 霧港測試者',
      '人口: 1,024',
      '種族: 日耳曼人',
      '# 0 (主村) | -141|109',
      '持有人: 霧港測試者',
      '人口: 1,186',
      '種族: 日耳曼人',
      '# Privacy settings',
      '持有人: 另一名測試玩家',
      '人口: 1,192',
    ].join('\n');
    const rows = parse(pasted);
    if (rows.length !== 1 || rows[0].village !== '0' ||
        rows[0].coords !== '-141|109' || rows[0].role !== '主村') {
      fail('Enemy monitor import must ignore Privacy settings headings and parse village names/coordinates from the copied "name | x|y" format');
    } else pass('Enemy monitor ignores Privacy settings UI headings and parses village name, role and coordinates from copied rows');
  } catch (error) {
    fail('Enemy village parser regression test failed: ' + error.message);
  }
}

function checkAttackTargetParser() {
  const source = read('js/17-attack-timer.js');
  const coordStart = source.indexOf('  function coordFrom(s){');
  const coordEnd = source.indexOf('\n\n  function distance(', coordStart);
  const parserStart = source.indexOf('  function parseTargets(raw){');
  const parserEnd = source.indexOf('\n\n  // Shared with Alliance Operations', parserStart);
  if (coordStart < 0 || coordEnd < 0 || parserStart < 0 || parserEnd < 0) {
    fail('Attack target parser source must expose extractable coordFrom and parseTargets functions for regression tests');
    return;
  }
  try {
    const context = {};
    const parserSource = source.slice(coordStart, coordEnd) + '\n' +
      source.slice(parserStart, parserEnd) + '\nthis.__parseTargets = parseTargets;';
    vm.runInNewContext(parserSource, context, { filename: 'attack target parser regression fixture' });
    const parse = context.__parseTargets;
    const firstPage = [
      'Privacy settings',
      '02. Fufobija (主村) \u202d(\u202d11\u202c|\u202d24\u202c)\u202c',
      '中心地圖', '顯示村莊報告', '派遣部隊', '派遣商人',
      '資源分配：', '1 1 1 15',
      '種族： 日耳曼人', '公會： WarZ', '持有人： BETONS', '人口： 885',
      '距離 93.09 資源田',
      '報告', '附近的情勢',
      '攻擊者戰敗了昨天, 17:14',
      '攻擊者獲得勝利，但有損失26/12/21, 14:41601/399000',
      '偵查成功26/12/21, 14:22',
      '地圖', '村莊群組', 'Nvidia', '(\u221259|82)', 'Lumentum', '(-58|82)'
    ].join('\n');
    const secondPage = [
      '03. Alpha Point (主村) (-8|22)',
      '種族： 高盧人', '持有人： Alice', '公會： NT', '人口： 1,234',
      '距離 14.25 資源田', '報告', '村莊群組', 'Something', '(1|2)'
    ].join('\n');
    const unnamedVillagePage = [
      '02 (主村) \u202d(\u202d105\u202c|\u202d0\u202c)\u202c',
      '中心地圖', '顯示村莊報告', '派遣部隊', '派遣商人',
      '種族： 日耳曼人', '公會： War', '持有人： Magnum Opus',
      '人口： 1128', '距離 183.81 資源田',
      '報告', '附近的情勢', '攻擊者戰敗了26/12/19, 20:36',
      'Privacy settings', '村莊群組', 'Nvidia', '(-59|82)'
    ].join('\n');
    const namedUnnumberedVillagePage = [
      'InwZa007 (主村) \u202d(\u202d4\u202c|\u202d3\u202c)\u202c',
      '中心地圖', '顯示村莊報告', '派遣部隊', '派遣商人',
      '種族： 高盧人', '公會： War', '持有人： Smackdown',
      '人口： 996', '距離 100.42 資源田',
      '報告', '附近的情勢', '攻擊者戰敗了26/12/22, 21:00',
      'Privacy settings', '村莊群組', 'Nvidia', '(-59|82)'
    ].join('\n');
    const numberOnlyVillagePage = [
      '05 \u202d(\u202d20\u202c|\u202d−\u202d11\u202c\u202c)\u202c',
      '中心地圖', '顯示村莊報告', '派遣部隊', '派遣商人',
      '種族： 日耳曼人', '公會： War', '持有人： Samart',
      '人口： 1042', '距離 122.02 資源田',
      '報告', '附近的情勢', '偵查成功但被發現了2 日前, 21:40',
      '攻擊者戰敗了26/12/22, 21:00', 'Privacy settings',
      '村莊群組', 'Nvidia', '(-59|82)'
    ].join('\n');
    const unmarkedNamedVillagePage = [
      'Privacy settings', 'See \u202d(\u202d83\u202c|\u202d15\u202c)\u202c',
      '中心地圖', '顯示村莊報告', '派遣部隊', '派遣商人',
      '種族： 高盧人', '公會： War', '持有人： Riskman21',
      '人口： 1033', '距離 157.44 資源田',
      '報告', '附近的情勢', '攻擊者戰敗了昨天, 19:46',
      '偵查成功但被發現了26/12/19, 19:07',
      'Privacy settings', '村莊群組', 'Nvidia', '(-59|82)'
    ].join('\n');
    const rows = parse(firstPage + '\n' + secondPage + '\n' + unnamedVillagePage + '\n' + namedUnnumberedVillagePage + '\n' + numberOnlyVillagePage + '\n' + unmarkedNamedVillagePage);
    const legacy = parse('玩家： Alice\n村莊： Test\n人口： 800\n座標：(10|20)');
    const malformedFullPage = parse([
      'Privacy settings', '中心地圖', '顯示村莊報告',
      '攻擊者獲得勝利26/12/21, 14:41',
      '偵查成功26/12/21, 14:22',
      '村莊群組', 'Nvidia', '(-59|82)'
    ].join('\n'));
    const fullPageOK = rows.length === 6 &&
      rows[0].name === 'Fufobija' && rows[0].player === 'BETONS' &&
      rows[0].alliance === 'WarZ' && rows[0].tribe === '日耳曼人' &&
      rows[0].population === '885' && rows[0].resourceDistance === '93.09' &&
      rows[0].coord.x === 11 && rows[0].coord.y === 24 &&
      rows[1].name === 'Alpha Point' && rows[1].player === 'Alice' &&
      rows[1].alliance === 'NT' && rows[1].population === '1234' &&
      rows[1].coord.x === -8 && rows[1].coord.y === 22 &&
      rows[2].name === '02 (主村)' && rows[2].player === 'Magnum Opus' &&
      rows[2].alliance === 'War' && rows[2].tribe === '日耳曼人' &&
      rows[2].population === '1128' && rows[2].resourceDistance === '183.81' &&
      rows[2].coord.x === 105 && rows[2].coord.y === 0 &&
      rows[3].name === 'InwZa007' && rows[3].player === 'Smackdown' &&
      rows[3].alliance === 'War' && rows[3].tribe === '高盧人' &&
      rows[3].population === '996' && rows[3].resourceDistance === '100.42' &&
      rows[3].coord.x === 4 && rows[3].coord.y === 3 &&
      rows[4].name === '05' && rows[4].player === 'Samart' &&
      rows[4].alliance === 'War' && rows[4].tribe === '日耳曼人' &&
      rows[4].population === '1042' && rows[4].resourceDistance === '122.02' &&
      rows[4].coord.x === 20 && rows[4].coord.y === -11 &&
      rows[5].name === 'See' && rows[5].player === 'Riskman21' &&
      rows[5].alliance === 'War' && rows[5].tribe === '高盧人' &&
      rows[5].population === '1033' && rows[5].resourceDistance === '157.44' &&
      rows[5].coord.x === 83 && rows[5].coord.y === 15;
    const noSidebarCoordinates = !rows.some(row =>
      ['-59|82', '-58|82', '1|2', '26|12'].includes(row.coord.x + '|' + row.coord.y)
    );
    const legacyOK = legacy.length === 1 && legacy[0].name === 'Test' &&
      legacy[0].player === 'Alice' && legacy[0].population === '800' &&
      legacy[0].coord.x === 10 && legacy[0].coord.y === 20;
    const failClosedOK = malformedFullPage.length === 0;
    const compactTargetDisplay = source.includes("'<div class=\"attack-village-name\">'+esc(r.name)+'</div>'") &&
      !source.includes('attack-target-meta') &&
      source.includes("targetAlliance:String(row.alliance||'')") &&
      source.includes("targetPopulation:row.population??''");
    if (fullPageOK && noSidebarCoordinates && legacyOK && failClosedOK && compactTargetDisplay) {
      pass('V734 full Travian village-page import captures title/owner/alliance/tribe/population/resource distance, ignores report/sidebar coordinates, supports numbered main-village titles with no custom name, unnumbered named main-village titles, number-only village titles, and unmarked names in a bounded page header, preserves legacy paste formats, fails closed on malformed full-page blocks, and displays only target village names in the attack list');
    } else {
      fail('V734 full Travian village-page import must map metadata to the correct village, ignore dates and village-group coordinates, parse multiple pages including `02 (主村) (105|0)`, `InwZa007 (主村) (4|3)`, `05 (20|-11)`, and `See (83|15)`, preserve legacy formats, fail closed rather than treating copied dates as coordinates, and keep the attack target cell name-only');
    }
  } catch (error) {
    fail('Attack target parser regression test failed: ' + error.message);
  }
}

function checkEnemyMonitorPlayerCentricUi() {
  const html = read('index.html');
  const theme = read('css/60-punch-theme-system.css');
  const source = read('js/12-enemy-population-monitor.js');
  const ok =
    html.includes('id="enemySearch"') &&
    html.includes('id="enemyOverview"') &&
    html.includes('id="enemyList"') &&
    !html.includes('id="enemyWatchlist"') &&
    source.includes('function playerGroups()') &&
    source.includes('profile.totalPopulation') &&
    source.includes('enemy-profile-warning') &&
    source.includes('data-delete-player') &&
    theme.includes('V574 — player-profile-first enemy monitor');
  if (ok) pass('V574 enemy monitor is player-centric with searchable player cards, profile statistics, reconciliation warnings and nested village rows');
  else fail('V574 enemy monitor must use player profile cards, searchable village ledgers and profile reconciliation warnings');
  const enemyWarmSurfaces = theme.includes('color:var(--tt-theme-text);') && hasVersionedStylesheet(html, 'css/60-punch-theme-system.css') &&
    theme.includes('V576 — hard-own enemy monitor tables and surfaces in Punch walnut') &&
    theme.includes('background:linear-gradient(145deg,var(--tt-theme-page-panel-raised) 0%,var(--tt-theme-page-panel) 78%);') &&
    theme.includes('background:linear-gradient(145deg,#2d2119 0%,#211811 100%);') &&
    theme.includes('background:var(--tt-theme-enemy-table-row-odd);') &&
    theme.includes('background:var(--tt-theme-enemy-table-base);') &&
    html.includes('js/12-enemy-population-monitor.js?v=774-enemy-monitor-summary-alert-jumps');
  if (enemyWarmSurfaces) pass('V576 enemy monitor player cards, metric tiles and village tables own explicit Punch walnut backgrounds');
  else fail('V576 enemy monitor surfaces must use explicit Punch walnut backgrounds and refreshed cache keys');
  const enemyGreenRuleExcluded =
    read('css/30-responsive-and-surface-overrides.css').includes('[class*="card"]:not(.enemy-player-card)') &&
    read('css/30-responsive-and-surface-overrides.css').includes(':not(.enemy-import-panel)') &&
    read('css/10-theme-and-oasis.css').includes('table:not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table):not(:where(#allianceOpsPage *)) tbody tr:not(.attack-row-real-wave):nth-child(odd)') &&
    read('css/30-responsive-and-surface-overrides.css').includes('table:not(:where(#allianceOpsPage *)):not(.train-queue-optimizer-table):not(.enemy-village-table):not(.enemy-table) tr:nth-child(even) td{background:rgba(77,112,80,.10)!important') &&
    theme.includes('tr.enemy-village-row:nth-child(4n+1)') &&
    theme.includes('tr.enemy-village-row:nth-child(4n+3)') &&
    html.includes('10-theme-and-oasis.css?v=638-real-wave-cyan-frame') &&
    hasVersionedStylesheet(html, 'css/30-responsive-and-surface-overrides.css');
  if (enemyGreenRuleExcluded) pass('V576 excludes enemy village/history tables from legacy green zebra rules and assigns alternating Punch walnut rows');
  else fail('V576 must exclude both enemy tables from legacy green zebra rules and apply separate walnut odd/even village rows');
  const enemyVillageDisclosure = source.includes('class="enemy-village-details"') &&
    source.includes('capitalPopulation') &&
    source.includes('isCapital=/主村/') &&
    source.includes('is-likely-off') &&
    source.includes('可能兵村') &&
    theme.includes('.enemy-village-details > summary') &&
    theme.includes('.enemy-village-row.is-capital > td') &&
    theme.includes('.enemy-village-row.is-likely-off > td');
  if (enemyVillageDisclosure) pass('V583 enemy village details default to a compact disclosure; capital and higher-population likely troop villages are highlighted');
  else fail('V583 enemy village disclosure and capital/likely troop-village role highlights must remain available');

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

    const teutonicScout = unitCore.match(/\{k:"teutonicScout"[^}]*\}/)?.[0] || '';
    const scoutBaseSeconds = Number(teutonicScout.match(/t:([\d.]+)/)?.[1]);
    const scoutLevelOneX2 = timeAtSettings(scoutBaseSeconds, 1, 2);
    const directTrainingCalculator = read('js/13-training-calculator.js');
    if (!/n:"偵察兵",w:160,c:100,i:50,g:50/.test(teutonicScout) ||
        !/a:0,type:"inf",carry:0,defI:10,defC:5,upkeep:1,queueEligible:false/.test(teutonicScout) ||
        !unitCore.includes('filter(unit=>unit.queueEligible!==false)') ||
        !directTrainingCalculator.includes('return unitsFor(tribe).map')) {
      fail('Germanic Scout must appear in the all-unit resource calculator but stay out of the unsupported five-building queue selector');
    } else if (Math.abs(scoutLevelOneX2 - 560) > 1e-8) {
      fail('Germanic Scout level-20 baseline must convert back to 09:20 at x2 / level 1');
    } else pass('Germanic Scout appears in the troop-cost dropdown, keeps its official profile and stays out of the five-building queue selector');

    if (classify({ key: 'teutonicScout', type: 'inf' }) !== 'infantry' ||
        classify({ key: 'scout', type: 'cav' }) !== 'cavalry' ||
        classify({ key: 'scout2' }) !== 'greatCavalry') {
      fail('Germanic Scout must retain infantry type; Paladin and Great Paladin must classify as cavalry');
    } else pass('Germanic Scout retains infantry type but stays Academy-only; Paladin and Great Paladin classify as cavalry');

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

console.log('\nTravian Toolkit — V754 Quality Assurance\n' + '='.repeat(48));
checkRequiredFiles();
if (exists('version.json') && exists('index.html')) checkVersion();
checkJavaScript();
checkCss();
checkHtmlIdsAndReferences();
checkCssAssetsAndThemeTokens();
checkScriptOrderAndRegressionInvariants();

checkThemeAndVersionHooks();
checkVisualRegressionHooks();
checkVillagePasteParser();
checkEnemyVillageParser();
checkAttackTargetParser();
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
