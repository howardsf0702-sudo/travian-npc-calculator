#!/usr/bin/env node
/**
 * Travian Toolkit CSS technical-debt audit.
 * Uses PostCSS so counts are based on parsed CSS, not fragile brace/regex guesses.
 * Run: pnpm run css:debt
 * Gate exact duplicate declarations within one rule: pnpm run css:debt -- --check
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { selectorSpecificity } from '@csstools/selector-specificity';
import { cssFiles } from './parse-css.mjs';
import { countImportantDeclarations } from './important-count.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const checkMode = process.argv.includes('--check');
const files = [];
const duplicateRuleCandidates = [];
const exactDeclarationGroups = new Map();
const selectorGroups = new Map();
const selectorPropertyGroups = new Map();
const importantProperties = new Map();
const variableDefinitions = new Map();
const variableReferences = new Map();
let totalRules = 0;
let totalDeclarations = 0;
let totalImportant = 0;
let totalHexScattered = 0;
let totalHexTokens = 0;
let totalMedia = 0;
let maxSpecificity = { a: 0, b: 0, c: 0, selector: null, file: null, line: null };

// Per-file ceilings keep the V570 responsive/surface layer from regrowing
// priority and scattered-color debt measured after the safe cleanup pass.
const fileDebtBudgets = {
  'css/30-responsive-and-surface-overrides.css': {
    important: 2380,
    hexLiterals: 1113,
    baseline: 'V570 responsive/surface cleanup'
  },
  'css/40-latest-feature-overrides.css': {
    important: 1266,
    hexLiterals: 421,
    baseline: 'V570 latest-feature override cleanup'
  },
  'css/00-foundation.css': {
    important: 901,
    hexLiterals: 515,
    baseline: 'V570 foundation exact-shadow cleanup'
  },
  'css/10-theme-and-oasis.css': {
    important: 362,
    hexLiterals: 186,
    baseline: 'V570 theme/oasis proven cascade cleanup'
  }
};

function increment(map, key, amount = 1) {
  map.set(key, (map.get(key) || 0) + amount);
}
function atRuleContext(node) {
  const parts = [];
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.type === 'atrule') parts.unshift('@' + parent.name + (parent.params ? ' ' + parent.params : ''));
  }
  return parts.join(' > ');
}
function safeSelectorSpecificity(selector) {
  try {
    const parsed = selectorParser().astSync(selector);
    let best = { a: 0, b: 0, c: 0 };
    for (const node of parsed.nodes) {
      const value = selectorSpecificity(node);
      if (value.a > best.a ||
          (value.a === best.a && value.b > best.b) ||
          (value.a === best.a && value.b === best.b && value.c > best.c)) {
        best = { a: value.a, b: value.b, c: value.c };
      }
    }
    return best;
  } catch {
    return null;
  }
}
function specificityGreater(a, b) {
  return a.a > b.a || (a.a === b.a && a.b > b.b) ||
    (a.a === b.a && a.b === b.b && a.c > b.c);
}

for (const relative of cssFiles) {
  const source = fs.readFileSync(path.join(root, relative), 'utf8');
  let ast;
  try {
    ast = postcss.parse(source, { from: relative });
  } catch (error) {
    throw new Error('CSS parse failed in ' + relative + ': ' + error.message);
  }

  const important = countImportantDeclarations(ast);
  const hex = [...source.matchAll(/#[0-9a-f]{3,8}\b/gi)].length;
  const rawRefs = [...source.matchAll(/var\(\s*(--tt-raw-color-[a-f0-9]+)\s*(?:,|\))/g)].map(match => match[1]);
  const customDefs = [...source.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)].map(match => match[1]);
  const customRefs = [...source.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)].map(match => match[1]);

  for (const name of customDefs) increment(variableDefinitions, name);
  for (const name of customRefs) increment(variableReferences, name);

  let fileRules = 0;
  let fileDeclarations = 0;
  let fileMedia = 0;
  ast.walkAtRules('media', () => { totalMedia += 1; fileMedia += 1; });
  ast.walkDecls(() => { totalDeclarations += 1; fileDeclarations += 1; });
  ast.walkRules(rule => {
    totalRules += 1;
    fileRules += 1;
    const selector = rule.selector.trim();
    const context = atRuleContext(rule);
    const selectorKey = JSON.stringify([selector, context]);
    if (!selectorGroups.has(selectorKey)) selectorGroups.set(selectorKey, []);
    selectorGroups.get(selectorKey).push({ file: relative, line: rule.source?.start?.line ?? null });

    const specificity = safeSelectorSpecificity(selector);
    if (specificity && (!maxSpecificity.selector || specificityGreater(specificity, maxSpecificity))) {
      maxSpecificity = {
        ...specificity, selector, file: relative,
        line: rule.source?.start?.line ?? null
      };
    }

    // Only direct declarations in this rule are considered. The same property
    // can be repeated for intentional fallback values in another rule/context.
    const latestByProperty = new Map();
    for (const node of (rule.nodes || [])) {
      if (node.type !== 'decl') continue;
      const property = node.prop.startsWith('--') ? node.prop : node.prop.toLowerCase();
      increment(importantProperties, property, node.important ? 1 : 0);
      const previous = latestByProperty.get(property);
      if (previous && previous.value === node.value && previous.important === node.important) {
        duplicateRuleCandidates.push({
          file: relative,
          selector,
          line: node.source?.start?.line ?? null,
          duplicateOfLine: previous.line,
          property,
          value: node.value,
          important: node.important
        });
      }
      latestByProperty.set(property, {
        value: node.value,
        important: node.important,
        line: node.source?.start?.line ?? null
      });

      const propKey = JSON.stringify([selector, context, property]);
      if (!selectorPropertyGroups.has(propKey)) selectorPropertyGroups.set(propKey, new Set());
      selectorPropertyGroups.get(propKey).add(node.value);

      const exactKey = JSON.stringify([selector, property, node.value, node.important, context]);
      if (!exactDeclarationGroups.has(exactKey)) exactDeclarationGroups.set(exactKey, []);
      exactDeclarationGroups.get(exactKey).push({ file: relative, line: node.source?.start?.line ?? null });
    }
  });

  totalImportant += important;
  if (relative === 'css/50-theme-tokens.css') totalHexTokens += hex;
  else totalHexScattered += hex;
  const debtBudget = fileDebtBudgets[relative] || null;
  files.push({
    file: relative,
    lines: source.split('\n').length,
    bytes: Buffer.byteLength(source, 'utf8'),
    rules: fileRules,
    declarations: fileDeclarations,
    important,
    hexLiterals: hex,
    rawColorTokenReferences: rawRefs.length,
    mediaQueries: fileMedia,
    debtBudget
  });
}

const rawDefs = [...variableDefinitions.keys()].filter(name => /^--tt-raw-color-[a-f0-9]+$/.test(name));
const rawRefsCount = cssFiles
  .filter(file => file !== 'css/50-theme-tokens.css')
  .reduce((sum, file) => {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    return sum + [...source.matchAll(/var\(\s*(--tt-raw-color-[a-f0-9]+)\s*(?:,|\))/g)].length;
  }, 0);
const rawUnused = rawDefs.filter(name => !variableReferences.has(name));
const rawUndefined = [...variableReferences.keys()]
  .filter(name => /^--tt-raw-color-[a-f0-9]+$/.test(name) && !variableDefinitions.has(name));
const duplicateSelectorGroups = [...selectorGroups.entries()].filter(([, occurrences]) => occurrences.length > 1);
const exactGroups = [...exactDeclarationGroups.entries()].filter(([, occurrences]) => occurrences.length > 1);
const cascadeDuplicateCount = exactGroups.reduce((sum, [, occurrences]) => sum + occurrences.length - 1, 0);
const conflictingSelectorProperties = [...selectorPropertyGroups.entries()]
  .filter(([, values]) => values.size > 1);
const fileTotals = files.reduce((sum, file) => ({
  lines: sum.lines + file.lines,
  bytes: sum.bytes + file.bytes,
  rules: sum.rules + file.rules,
  declarations: sum.declarations + file.declarations
}), { lines: 0, bytes: 0, rules: 0, declarations: 0 });

const fileDebtBudgetViolations = files.filter(file => file.debtBudget && (
  file.important > file.debtBudget.important ||
  file.hexLiterals > file.debtBudget.hexLiterals
));

const report = {
  basis: 'V569 main baseline; run from repository root',
  files,
  fileDebtBudgets: files.filter(file => file.debtBudget).map(file => ({
    file: file.file,
    baseline: file.debtBudget.baseline,
    important: file.important,
    maxImportant: file.debtBudget.important,
    hexLiterals: file.hexLiterals,
    maxHexLiterals: file.debtBudget.hexLiterals,
    withinBudget: file.important <= file.debtBudget.important &&
      file.hexLiterals <= file.debtBudget.hexLiterals
  })),
  totals: {
    files: files.length,
    ...fileTotals,
    important: totalImportant,
    scatteredHexLiterals: totalHexScattered,
    centralTokenHexLiterals: totalHexTokens,
    mediaQueries: totalMedia,
    rawColorTokenDefinitions: rawDefs.length,
    rawColorTokenReferences: rawRefsCount,
    unusedRawColorTokens: rawUnused.length,
    undefinedRawColorTokens: rawUndefined.length
  },
  selectorDebt: {
    repeatedSelectorAndContextGroups: duplicateSelectorGroups.length,
    exactDuplicateDeclarationGroups: exactGroups.length,
    exactDuplicateDeclarationsBeyondLastOccurrence: cascadeDuplicateCount,
    selectorPropertyGroupsWithMultipleValues: conflictingSelectorProperties.length,
    safeSameRuleDuplicateDeclarations: duplicateRuleCandidates.length,
    highestSpecificity: maxSpecificity
  },
  safeSameRuleDuplicateDeclarations: duplicateRuleCandidates,
  topRepeatedSelectors: duplicateSelectorGroups
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 25)
    .map(([key, occurrences]) => ({ selector: JSON.parse(key)[0], context: JSON.parse(key)[1], occurrences })),
  topImportantProperties: [...importantProperties.entries()]
    .map(([property, count]) => ({ property, important: count }))
    .sort((a, b) => b.important - a.important)
    .slice(0, 20)
};

if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
} else {
  console.log('Travian Toolkit CSS Technical Debt Audit');
  console.log('Files: ' + report.totals.files + ' | Lines: ' + report.totals.lines +
    ' | Rules: ' + report.totals.rules + ' | Declarations: ' + report.totals.declarations);
  console.log('!important: ' + report.totals.important +
    ' | Scattered HEX: ' + report.totals.scatteredHexLiterals +
    ' | Token HEX: ' + report.totals.centralTokenHexLiterals);
  console.log('Raw color aliases: ' + report.totals.rawColorTokenDefinitions +
    ' | references: ' + report.totals.rawColorTokenReferences +
    ' | unused: ' + report.totals.unusedRawColorTokens +
    ' | undefined: ' + report.totals.undefinedRawColorTokens);
  console.log('Repeated selector/context groups: ' + report.selectorDebt.repeatedSelectorAndContextGroups +
    ' | exact duplicate declaration groups: ' + report.selectorDebt.exactDuplicateDeclarationGroups);
  console.log('Selector/property groups with multiple values: ' +
    report.selectorDebt.selectorPropertyGroupsWithMultipleValues);
  console.log('Exact duplicate declarations removable by keeping the last identical selector/context declaration: ' +
    report.selectorDebt.exactDuplicateDeclarationsBeyondLastOccurrence);
  console.log('Safe same-rule exact duplicates: ' + duplicateRuleCandidates.length);
  for (const file of files) {
    console.log('  ' + file.file + ': ' + file.important + ' important, ' +
      file.hexLiterals + ' HEX, ' + file.declarations + ' declarations');
    if (file.debtBudget) {
      console.log('    V570 no-regression budget: !important <= ' +
        file.debtBudget.important + ', HEX <= ' + file.debtBudget.hexLiterals);
    }
  }
}
if (checkMode && (duplicateRuleCandidates.length || exactGroups.length)) {
  console.error('CSS exact duplicate declaration gate failed: ' +
    duplicateRuleCandidates.length + ' same-rule repeats and ' +
    exactGroups.length + ' exact selector/context duplicate groups remain.');
  process.exitCode = 1;
}
if (checkMode && fileDebtBudgetViolations.length) {
  console.error('CSS file debt budget failed: ' + fileDebtBudgetViolations.map(file =>
    file.file + ' (!important ' + file.important + '/' + file.debtBudget.important +
    ', HEX ' + file.hexLiterals + '/' + file.debtBudget.hexLiterals + ')'
  ).join('; '));
  process.exitCode = 1;
}
if (rawUnused.length || rawUndefined.length) {
  console.error('Raw color token registry issue: ' + rawUnused.length + ' unused, ' +
    rawUndefined.length + ' undefined.');
  process.exitCode = 1;
}
