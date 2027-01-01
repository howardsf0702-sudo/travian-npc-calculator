import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { selectorSpecificity } from '@csstools/selector-specificity';
import { countImportantDeclarations } from './important-count.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const cssFiles = [
  'css/00-foundation.css',
  'css/10-theme-and-oasis.css',
  'css/20-feature-components.css',
  'css/30-responsive-and-surface-overrides.css',
  'css/40-latest-feature-overrides.css',
  'css/50-theme-tokens.css',
  'css/60-punch-theme-system.css',
];

const canonicalOwnerRequirements = [
  { file: 'css/60-punch-theme-system.css', selector: 'html body #allianceOpsPage .ops-participant-access', property: 'display', value: 'grid' },
  { file: 'css/60-punch-theme-system.css', selector: 'html body #allianceOpsPage .ops-participant-access > button', property: 'width', value: '100%' },
  { file: 'css/60-punch-theme-system.css', selector: 'html body #allianceOpsPage .ops-participant-access > button', property: 'min-width', value: '0' },
  { file: 'css/60-punch-theme-system.css', selector: 'html body #allianceOpsPage .ops-participant-access > .ops-arrival-tune', property: 'width', value: '100%' },
  { file: 'css/60-punch-theme-system.css', selector: 'html body #allianceOpsPage .ops-participant-access > .ops-arrival-tune', property: 'max-width', value: '228px' },
  { file: 'css/60-punch-theme-system.css', selector: ".punch-memorial-card", property: "margin", value: "0 0 16px" },
  { file: 'css/60-punch-theme-system.css', selector: ".punch-memorial-card", property: "overflow", value: "hidden" },
  { file: 'css/60-punch-theme-system.css', selector: ".punch-memorial-card", property: "border", value: "1px solid var(--tt-theme-border-strong)" },
  { file: 'css/60-punch-theme-system.css', selector: ".punch-memorial-card", property: "box-shadow", value: "0 10px 28px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,232,211,.07)" },
  { file: 'css/60-punch-theme-system.css', selector: ".punch-memorial-card", property: "margin-bottom", value: "13px", atRules: [{"name":"media","params":"(max-width:600px)"}] },
  { file: 'css/60-punch-theme-system.css', selector: "html body:not(.light-mode) #playerProfilePage .pp-history-values span", property: "color", value: "var(--tt-theme-brand-text)" },
  { file: 'css/60-punch-theme-system.css', selector: "html body:not(.light-mode) #oasisPage #oasisTroopInventoryPaste", property: "color", value: "var(--tt-theme-text)" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #oasisPage .oasis-inventory-manual", property: "padding", value: "12px" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #oasisPage .oasis-inventory-manual", property: "background", value: "linear-gradient(145deg,var(--tt-theme-surface),var(--tt-theme-inset))" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #trainBuildingLevelPanel.train-building-level-panel", property: "border-color", value: "var(--tt-theme-page-line-strong)" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #trainBuildingLevelPanel.train-building-level-panel", property: "background-color", value: "var(--tt-theme-page-panel)" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #trainBuildingLevelPanel.train-building-level-panel", property: "color", value: "var(--tt-theme-page-text)" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #trainBuildingLevelPanel.train-building-level-panel .train-building-level-field select", property: "border-color", value: "var(--tt-theme-page-line)" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #trainBuildingLevelPanel.train-building-level-panel .train-building-level-field select", property: "color", value: "var(--tt-theme-page-text)" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access", property: "gap", value: "6px" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access", property: "align-items", value: "start" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access > small", property: "color", value: "var(--tt-theme-page-muted)" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-card-topline", property: "display", value: "flex" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-target-block", property: "grid-template-columns", value: "minmax(0,1fr) auto" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-target-coordinate", property: "font-variant-numeric", value: "tabular-nums" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-countdown-row strong", property: "font-variant-numeric", value: "tabular-nums" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-type-badge b", property: "font-size", value: "14px" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-target-coordinate", property: "font-size", value: "13px" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-source-block b", property: "font-size", value: "12px" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-unit-block b", property: "font-size", value: "11px" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-countdown-row strong", property: "font-size", value: "17px" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-task-notes", property: "font-size", value: "10px" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-send-actions", property: "border", value: "1px solid var(--tt-theme-page-line)" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-send-actions", property: "border-radius", value: "8px" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-send-actions", property: "background", value: "color-mix(in srgb,var(--tt-theme-page-inset) 88%,transparent)" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-send-btn", property: "min-width", value: "0" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-send-btn", property: "border-radius", value: "7px" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-send-btn", property: "font-size", value: "11px" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-send-btn", property: "letter-spacing", value: "0" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-send-btn", property: "width", value: "100%", atRules: [{"name":"media","params":"(max-width:700px)"}] },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage :is(#opsParticipantPlan, #opsParticipantContent .ops-player-plan) .ops-plan-target-coordinate", property: "font-weight", value: "700" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage .ops-participant-identity-copy", property: "position", value: "relative" },
  { file: 'css/60-punch-theme-system.css', selector: "html.alliance-participant-portal body #allianceOpsPage .ops-participant-identity-copy", property: "z-index", value: "2" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-roster-player", property: "display", value: "grid" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-roster-player-actions", property: "display", value: "flex" },
  { file: 'css/60-punch-theme-system.css', selector: "html body:not(.light-mode) #atkResultCard #atkResult table.attack-table > tbody > tr.attack-row-real-wave", property: "outline-offset", value: "2px" },
  { file: 'css/60-punch-theme-system.css', selector: "html body:not(.light-mode) #atkResultCard #atkResult table.attack-table > tbody > tr.attack-row-real-wave > td", property: "background", value: "transparent" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-arrival-tune-actions button", property: "width", value: "100%" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-arrival-tune-actions button", property: "border-radius", value: "6px" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access", property: "grid-template-columns", value: "repeat(3,minmax(0,1fr))" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access", property: "width", value: "min(100%,228px)" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access", property: "max-width", value: "228px" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access", property: "min-width", value: "0" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access > button", property: "box-sizing", value: "border-box" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access > button", property: "height", value: "30px" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access > button", property: "min-height", value: "30px" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access > button", property: "max-height", value: "30px" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access > button", property: "margin", value: "0" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access > button", property: "border-radius", value: "7px" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-participant-access > .ops-arrival-tune", property: "box-sizing", value: "border-box" },
  { file: 'css/60-punch-theme-system.css', selector: "html body:not(.light-mode) #attackTimerPage #atkResult #atkWaveAllocationStatus", property: "font-size", value: "9px" },
  { file: 'css/20-feature-components.css', selector: ".memoir-card-head", property: "display", value: "flex" },
  { file: 'css/20-feature-components.css', selector: ".memoir-card-head", property: "justify-content", value: "space-between" },
  { file: 'css/20-feature-components.css', selector: ".memoir-card-head", property: "gap", value: "10px" },
  { file: 'css/20-feature-components.css', selector: ".memoir-result-wall", property: "color", value: "var(--tt-raw-color-ffd0d0)" },
  { file: 'css/20-feature-components.css', selector: ".memoir-result-wall", property: "background", value: "var(--tt-raw-color-482329)" },
  { file: 'css/20-feature-components.css', selector: ".memoir-result-unknown", property: "color", value: "#d4dce5" },
  { file: 'css/20-feature-components.css', selector: ".memoir-result-unknown", property: "background", value: "#293744" },
  { file: 'css/20-feature-components.css', selector: ".memoir-card-head", property: "align-items", value: "flex-start" },
  { file: 'css/20-feature-components.css', selector: ".memoir-defender-group-title", property: "color", value: "#c7dceb" },
  { file: 'css/20-feature-components.css', selector: ".memoir-result-wall", property: "border-color", value: "var(--tt-raw-color-c65b64)" },
  { file: 'css/20-feature-components.css', selector: ".memoir-result-unknown", property: "border-color", value: "#718395" },
  { file: 'css/50-theme-tokens.css', selector: ':root', property: "--elf-green", value: "var(--tt-theme-punch-moss)" },
  { file: 'css/50-theme-tokens.css', selector: ':root', property: "--me-emerald", value: "var(--tt-theme-punch-moss)" },
  { file: 'css/50-theme-tokens.css', selector: ':root', property: "--tt-gold", value: "var(--tt-theme-accent)" },
  { file: 'css/50-theme-tokens.css', selector: ':root', property: "--elf-silver", value: "var(--tt-theme-steel)" },
  { file: 'css/50-theme-tokens.css', selector: ':root', property: "--elf-gold-hi", value: "var(--tt-theme-accent-bright)" },
  { file: 'css/50-theme-tokens.css', selector: ':root', property: "--elven-green", value: "var(--tt-theme-punch-moss)" },
  { file: 'css/50-theme-tokens.css', selector: ':root', property: "--elf-emerald", value: "var(--tt-theme-punch-moss)" },
  { file: 'css/50-theme-tokens.css', selector: ':root', property: "--riv-emerald", value: "var(--tt-theme-punch-moss)" },
  { file: 'css/50-theme-tokens.css', selector: ':root', property: "--plan-accent-soft", value: "var(--tt-theme-punch-blossom-glow)" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-report-heading-actions", property: "display", value: "flex" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-report-heading-actions", property: "align-items", value: "center" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-report-heading-actions", property: "justify-content", value: "flex-end" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-report-heading-actions", property: "flex", value: "0 0 auto" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage #opsFrequentRoster #opsFrequentRosterAdd", property: "justify-self", value: "end" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage #opsFrequentRoster #opsFrequentRosterAdd", property: "flex", value: "0 0 auto" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-report-village-meta", property: "display", value: "flex" },
  { file: 'css/60-punch-theme-system.css', selector: "html body #allianceOpsPage .ops-report-village-meta", property: "flex-wrap", value: "wrap" },
];

const exactDuplicateRemovalRequirements = [
  { file: 'css/30-responsive-and-surface-overrides.css', selector: "html body #allianceOpsPage .ops-report-heading-actions", property: "display", value: "flex", important: false },
  { file: 'css/30-responsive-and-surface-overrides.css', selector: "html body #allianceOpsPage .ops-report-heading-actions", property: "align-items", value: "center", important: false },
  { file: 'css/30-responsive-and-surface-overrides.css', selector: "html body #allianceOpsPage .ops-report-heading-actions", property: "justify-content", value: "flex-end", important: false },
  { file: 'css/30-responsive-and-surface-overrides.css', selector: "html body #allianceOpsPage .ops-report-heading-actions", property: "flex", value: "0 0 auto", important: false },
  { file: 'css/30-responsive-and-surface-overrides.css', selector: "html body #allianceOpsPage #opsFrequentRoster #opsFrequentRosterAdd", property: "justify-self", value: "end", important: false },
  { file: 'css/30-responsive-and-surface-overrides.css', selector: "html body #allianceOpsPage #opsFrequentRoster #opsFrequentRosterAdd", property: "flex", value: "0 0 auto", important: false },
  { file: 'css/30-responsive-and-surface-overrides.css', selector: "html body #allianceOpsPage .ops-report-village-meta", property: "display", value: "flex", important: false },
  { file: 'css/30-responsive-and-surface-overrides.css', selector: "html body #allianceOpsPage .ops-report-village-meta", property: "flex-wrap", value: "wrap", important: false },
];

function atRuleContextFor(node) {
  const atRules = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule') atRules.unshift({ name: parent.name, params: parent.params });
  }
  return atRules;
}

function contextFor(node) {
  const atRules = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule') atRules.unshift({ name: parent.name, params: parent.params });
  }
  const layers = atRules.filter((rule) => rule.name.toLowerCase() === 'layer').map((rule) => rule.params || '(anonymous)');
  let rule = node.parent;
  while (rule && rule.type !== 'rule') rule = rule.parent;
  const selectors = [];
  if (rule) {
    try {
      for (const selectorNode of selectorParser().astSync(rule.selector).nodes) {
        const specificity = selectorSpecificity(selectorNode);
        selectors.push({
          selector: selectorNode.toString().trim(),
          specificity: { a: specificity.a, b: specificity.b, c: specificity.c },
        });
      }
    } catch (error) {
      selectors.push({ selector: rule.selector, specificity: null, parseError: error.message });
    }
  }
  return { atRules, layers, selectors, selector: rule?.selector ?? null };
}

export async function parseProjectCss() {
  const declarations = [];
  const files = [];
  const syntaxErrors = [];
  const responsiveSelectorOccurrences = new Map();
  const responsiveHexOccurrences = new Map();
  const responsiveExactDeclarationOccurrences = new Map();
  const responsiveDeclarationContexts = new Map();
  let responsiveDeclarationOrder = 0;
  const featureSelectorOccurrences = new Map();
  const featureHexOccurrences = new Map();
  const featureExactDeclarationOccurrences = new Map();
  const featureDeclarationContexts = new Map();
  let featureDeclarationOrder = 0;
  let sourceOrder = 0;
  let importantCount = 0;
  for (const [fileOrder, relativeFile] of cssFiles.entries()) {
    const absolute = path.join(root, relativeFile);
    const source = await readFile(absolute, 'utf8');
    let ast;
    try {
      ast = postcss.parse(source, { from: absolute });
    } catch (error) {
      syntaxErrors.push({ file: relativeFile, line: error.line, column: error.column, message: error.reason });
      continue;
    }
    importantCount += countImportantDeclarations(ast);
    if (relativeFile === 'css/40-latest-feature-overrides.css') {
      ast.walkRules((rule) => {
        const selector = rule.selector.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').trim();
        const atRules = atRuleContextFor(rule);
        const key = JSON.stringify([selector, atRules]);
        if (!featureSelectorOccurrences.has(key)) featureSelectorOccurrences.set(key, []);
        featureSelectorOccurrences.get(key).push({
          file: relativeFile,
          line: rule.source?.start?.line ?? null,
          selector,
          atRules,
          properties: [...new Set((rule.nodes || []).filter((node) => node.type === 'decl').map((node) => node.prop))],
        });
      });
      ast.walkDecls((decl) => {
        const context = contextFor(decl);
        const key = JSON.stringify([context.selector, context.atRules, context.layers]);
        const occurrence = {
          file: relativeFile,
          line: decl.source?.start?.line ?? null,
          selector: context.selector,
          property: decl.prop,
          value: decl.value,
          important: decl.important,
          atRules: context.atRules,
          layers: context.layers,
          sourceOrder: featureDeclarationOrder++,
        };
        if (!featureDeclarationContexts.has(key)) featureDeclarationContexts.set(key, []);
        featureDeclarationContexts.get(key).push(occurrence);
        const exactKey = JSON.stringify([context.selector, decl.prop, decl.value, decl.important, context.atRules, context.layers]);
        if (!featureExactDeclarationOccurrences.has(exactKey)) featureExactDeclarationOccurrences.set(exactKey, []);
        featureExactDeclarationOccurrences.get(exactKey).push(occurrence);
        for (const match of decl.value.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
          const color = match[0].toLowerCase();
          if (!featureHexOccurrences.has(color)) featureHexOccurrences.set(color, []);
          featureHexOccurrences.get(color).push({
            file: relativeFile,
            line: decl.source?.start?.line ?? null,
            selector: context.selector,
            property: decl.prop,
          });
        }
      });
    }
    if (relativeFile === 'css/30-responsive-and-surface-overrides.css') {
      ast.walkRules((rule) => {
        const selector = rule.selector.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').trim();
        const atRules = atRuleContextFor(rule);
        const key = JSON.stringify([selector, atRules]);
        if (!responsiveSelectorOccurrences.has(key)) responsiveSelectorOccurrences.set(key, []);
        responsiveSelectorOccurrences.get(key).push({
          file: relativeFile,
          line: rule.source?.start?.line ?? null,
          selector,
          atRules,
          properties: [...new Set((rule.nodes || []).filter((node) => node.type === 'decl').map((node) => node.prop))],
        });
      });
      ast.walkDecls((decl) => {
        const context = contextFor(decl);
        const key = JSON.stringify([context.selector, context.atRules, context.layers]);
        const occurrence = {
          file: relativeFile,
          line: decl.source?.start?.line ?? null,
          selector: context.selector,
          property: decl.prop,
          value: decl.value,
          important: decl.important,
          atRules: context.atRules,
          layers: context.layers,
          sourceOrder: responsiveDeclarationOrder++,
        };
        if (!responsiveDeclarationContexts.has(key)) responsiveDeclarationContexts.set(key, []);
        responsiveDeclarationContexts.get(key).push(occurrence);
        const exactKey = JSON.stringify([context.selector, decl.prop, decl.value, decl.important, context.atRules, context.layers]);
        if (!responsiveExactDeclarationOccurrences.has(exactKey)) responsiveExactDeclarationOccurrences.set(exactKey, []);
        responsiveExactDeclarationOccurrences.get(exactKey).push(occurrence);
        for (const match of decl.value.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
          const color = match[0].toLowerCase();
          if (!responsiveHexOccurrences.has(color)) responsiveHexOccurrences.set(color, []);
          responsiveHexOccurrences.get(color).push({
            file: relativeFile,
            line: decl.source?.start?.line ?? null,
            selector: context.selector,
            property: decl.prop,
          });
        }
      });
    }
    let fileDeclarationCount = 0;
    ast.walkDecls((decl) => {
      sourceOrder += 1;
      fileDeclarationCount += 1;
      const context = contextFor(decl);
      declarations.push({
        file: relativeFile,
        line: decl.source?.start?.line ?? null,
        column: decl.source?.start?.column ?? null,
        fileOrder,
        sourceOrder,
        selector: context.selector,
        selectors: context.selectors,
        property: decl.prop,
        value: decl.value,
        important: decl.important,
        atRules: context.atRules,
        layers: context.layers,
      });
    });
    files.push({ file: relativeFile, declarations: fileDeclarationCount });
  }
  const canonicalOwnerAudit = canonicalOwnerRequirements.map((owner) => ({
    ...owner,
    count: declarations.filter((declaration) =>
      declaration.file === owner.file &&
      String(declaration.selector || '').replace(/\\s+/g, ' ').trim() === owner.selector &&
      declaration.property === owner.property &&
      String(declaration.value || '').trim() === owner.value &&
      !declaration.important &&
      declaration.atRules.length === (owner.atRules || []).length &&
      declaration.atRules.every((rule, index) =>
        rule.name === owner.atRules?.[index]?.name && rule.params === owner.atRules?.[index]?.params
      ) &&
      declaration.layers.length === 0
    ).length,
  }));
  const exactDuplicateRemovalAudit = exactDuplicateRemovalRequirements.map((requirement) => ({
    ...requirement,
    count: declarations.filter((declaration) =>
      declaration.file === requirement.file &&
      String(declaration.selector || '').replace(/\s+/g, ' ').trim() === requirement.selector &&
      declaration.property === requirement.property &&
      String(declaration.value || '').trim() === requirement.value &&
      declaration.important === requirement.important &&
      declaration.atRules.length === 0 &&
      declaration.layers.length === 0
    ).length,
  }));
  const duplicateMap = new Map();
  for (const decl of declarations) {
    const key = JSON.stringify([decl.selector, decl.property, decl.value, decl.important, decl.atRules, decl.layers]);
    if (!duplicateMap.has(key)) duplicateMap.set(key, []);
    duplicateMap.get(key).push({ file: decl.file, line: decl.line, sourceOrder: decl.sourceOrder });
  }
  const duplicateGroups = [...duplicateMap.entries()]
    .filter(([, occurrences]) => occurrences.length > 1)
    .map(([fingerprint, occurrences]) => ({ fingerprint: JSON.parse(fingerprint), occurrences }));
  const responsiveSelectorRepeatGroups = [...responsiveSelectorOccurrences.entries()]
    .filter(([, occurrences]) => occurrences.length > 1)
    .map(([fingerprint, occurrences]) => ({ fingerprint: JSON.parse(fingerprint), occurrences }));
  const responsiveRepeatedHexColorGroups = [...responsiveHexOccurrences.entries()]
    .filter(([, occurrences]) => occurrences.length > 1)
    .map(([color, occurrences]) => ({ color, count: occurrences.length, occurrences }))
    .sort((a, b) => b.count - a.count || a.color.localeCompare(b.color));
  const responsiveExactDuplicateDeclarationGroups = [...responsiveExactDeclarationOccurrences.entries()]
    .filter(([, occurrences]) => occurrences.length > 1)
    .map(([fingerprint, occurrences]) => ({ fingerprint: JSON.parse(fingerprint), occurrences }));
  const responsiveShadowedDeclarationCandidates = [];
  for (const [contextKey, occurrences] of responsiveDeclarationContexts.entries()) {
    const ordered = [...occurrences].sort((a, b) => a.sourceOrder - b.sourceOrder);
    for (let index = 0; index < ordered.length; index += 1) {
      const earlier = ordered[index];
      const later = ordered.slice(index + 1).find((candidate) =>
        candidate.property === earlier.property && (candidate.important || !earlier.important));
      if (later) {
        responsiveShadowedDeclarationCandidates.push({
          selector: earlier.selector,
          atRules: earlier.atRules,
          property: earlier.property,
          earlier: { file: earlier.file, line: earlier.line, value: earlier.value, important: earlier.important },
          later: { file: later.file, line: later.line, value: later.value, important: later.important },
          sameValue: earlier.value === later.value,
        });
      }
    }
  }
  const featureSelectorRepeatGroups = [...featureSelectorOccurrences.entries()]
    .filter(([, occurrences]) => occurrences.length > 1)
    .map(([fingerprint, occurrences]) => ({ fingerprint: JSON.parse(fingerprint), occurrences }));
  const featureExactDuplicateDeclarationGroups = [...featureExactDeclarationOccurrences.entries()]
    .filter(([, occurrences]) => occurrences.length > 1)
    .map(([fingerprint, occurrences]) => ({ fingerprint: JSON.parse(fingerprint), occurrences }));
  const featureRepeatedHexColorGroups = [...featureHexOccurrences.entries()]
    .filter(([, occurrences]) => occurrences.length > 1)
    .map(([color, occurrences]) => ({ color, count: occurrences.length, occurrences }))
    .sort((a, b) => b.count - a.count || a.color.localeCompare(b.color));
  const featureShadowedDeclarationCandidates = [];
  for (const [contextKey, occurrences] of featureDeclarationContexts.entries()) {
    const ordered = [...occurrences].sort((a, b) => a.sourceOrder - b.sourceOrder);
    for (let index = 0; index < ordered.length; index += 1) {
      const earlier = ordered[index];
      const later = ordered.slice(index + 1).find((candidate) =>
        candidate.property === earlier.property && (candidate.important || !earlier.important));
      if (later) {
        featureShadowedDeclarationCandidates.push({
          selector: earlier.selector,
          atRules: earlier.atRules,
          property: earlier.property,
          earlier: { file: earlier.file, line: earlier.line, value: earlier.value, important: earlier.important },
          later: { file: later.file, line: later.line, value: later.value, important: later.important },
          sameValue: earlier.value === later.value,
        });
      }
    }
  }
  return {
    files,
    responsiveSurfaceAudit: {
      selectorRepeatGroups: responsiveSelectorRepeatGroups,
      exactDuplicateDeclarationGroups: responsiveExactDuplicateDeclarationGroups,
      repeatedHexColorGroups: responsiveRepeatedHexColorGroups,
      shadowedDeclarationCandidates: responsiveShadowedDeclarationCandidates,
    },
    featureOverrideAudit: {
      selectorRepeatGroups: featureSelectorRepeatGroups,
      exactDuplicateDeclarationGroups: featureExactDuplicateDeclarationGroups,
      repeatedHexColorGroups: featureRepeatedHexColorGroups,
      shadowedDeclarationCandidates: featureShadowedDeclarationCandidates,
    },
    declarationCount: declarations.length,
    importantCount,
    duplicateGroups,
    canonicalOwnerAudit,
    exactDuplicateRemovalAudit,
    syntaxErrors,
    declarations,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await parseProjectCss();
  if (process.argv.includes('--json')) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    console.log(`Parsed ${report.files.length}/${cssFiles.length} CSS files`);
    console.log(`Declarations: ${report.declarationCount}; !important: ${report.importantCount}`);
    console.log(`Exact duplicate declaration groups (report only): ${report.duplicateGroups.length}`);
    console.log(`CSS 30 repeated selector groups (same selector + at-rule context): ${report.responsiveSurfaceAudit.selectorRepeatGroups.length}`);
    console.log(`CSS 30 repeated HEX color values (report only): ${report.responsiveSurfaceAudit.repeatedHexColorGroups.length}`);
    for (const group of report.responsiveSurfaceAudit.repeatedHexColorGroups) {
      const locations = group.occurrences.map((occurrence) => {
        const selector = occurrence.selector.replace(/\\s+/g, ' ').slice(0, 140);
        return `L${occurrence.line} ${occurrence.property} [${selector}]`;
      }).join(' | ');
      console.log(`CSS 30 repeated HEX detail: ${group.color} x${group.count} | ${locations}`);
    }
    console.log(`CSS 30 exact duplicate declaration groups: ${report.responsiveSurfaceAudit.exactDuplicateDeclarationGroups.length}`);
    console.log(`CSS 30 shadowed declaration candidates (same selector/context, winning importance): ${report.responsiveSurfaceAudit.shadowedDeclarationCandidates.length}`);
    for (const candidate of report.responsiveSurfaceAudit.shadowedDeclarationCandidates) {
      console.log(`CSS 30 shadowed candidate detail: ${candidate.property} | ${candidate.selector} | line ${candidate.earlier.line}: ${candidate.earlier.value}${candidate.earlier.important ? ' !important' : ''} -> line ${candidate.later.line}: ${candidate.later.value}${candidate.later.important ? ' !important' : ''} | atRules=${JSON.stringify(candidate.atRules)} | sameValue=${candidate.sameValue}`);
    }
    console.log(`CSS 40 repeated selector groups (same selector + at-rule context): ${report.featureOverrideAudit.selectorRepeatGroups.length}`);
    console.log(`CSS 40 repeated HEX color values (report only): ${report.featureOverrideAudit.repeatedHexColorGroups.length}`);
    console.log(`CSS 40 exact duplicate declaration groups: ${report.featureOverrideAudit.exactDuplicateDeclarationGroups.length}`);
    console.log(`CSS 40 shadowed declaration candidates (same selector/context, winning importance): ${report.featureOverrideAudit.shadowedDeclarationCandidates.length}`);
    const canonicalOwnersPassing = report.canonicalOwnerAudit.filter((owner) => owner.count === 1).length;
    console.log(`CSS canonical declaration owners: ${canonicalOwnersPassing}/${report.canonicalOwnerAudit.length}`);
    for (const owner of report.canonicalOwnerAudit) {
      if (owner.count !== 1) {
        console.error(`CSS canonical owner mismatch: ${owner.selector} ${owner.property}:${owner.value}; expected 1, found ${owner.count}`);
        process.exitCode = 1;
      }
    }
    const duplicateRemovalsPassing = report.exactDuplicateRemovalAudit.filter((item) => item.count === 0).length;
    console.log(`CSS exact-duplicate removal assertions: ${duplicateRemovalsPassing}/${report.exactDuplicateRemovalAudit.length}`);
    for (const item of report.exactDuplicateRemovalAudit) {
      if (item.count !== 0) {
        console.error(`CSS duplicate-removal mismatch: ${item.selector} ${item.property}:${item.value}; expected 0 in ${item.file}, found ${item.count}`);
        process.exitCode = 1;
      }
    }
    if (report.syntaxErrors.length) {
      console.error(JSON.stringify(report.syntaxErrors, null, 2));
      process.exitCode = 1;
    }
  }
}
