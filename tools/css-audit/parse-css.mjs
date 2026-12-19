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
  return {
    files,
    responsiveSurfaceAudit: {
      selectorRepeatGroups: responsiveSelectorRepeatGroups,
      exactDuplicateDeclarationGroups: responsiveExactDuplicateDeclarationGroups,
      repeatedHexColorGroups: responsiveRepeatedHexColorGroups,
    },
    declarationCount: declarations.length,
    importantCount,
    duplicateGroups,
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
    console.log(`CSS 30 exact duplicate declaration groups: ${report.responsiveSurfaceAudit.exactDuplicateDeclarationGroups.length}`);
    if (report.syntaxErrors.length) {
      console.error(JSON.stringify(report.syntaxErrors, null, 2));
      process.exitCode = 1;
    }
  }
}
