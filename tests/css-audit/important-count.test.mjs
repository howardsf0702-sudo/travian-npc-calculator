import test from 'node:test';
import assert from 'node:assert/strict';
import postcss from 'postcss';
import { countImportantDeclarations } from '../../tools/css-audit/important-count.mjs';

const count = (source) => countImportantDeclarations(postcss.parse(source));

test('counts a normal !important declaration', () => {
  assert.equal(count('.button { color: gold !important; }'), 1);
});

test('does not count !important text in comments', () => {
  assert.equal(count('/* !important */ .button { color: gold; }'), 0);
});

test('counts multiple !important declarations', () => {
  assert.equal(count('.a { color: gold !important; border: 1px solid brown !important; } .b { opacity: .8 !important; }'), 3);
});

test('returns zero when CSS has no !important declarations', () => {
  assert.equal(count('.button { color: gold; }'), 0);
});
