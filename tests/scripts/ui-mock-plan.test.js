import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIEWS, SIZES, THEMES } from '../../scripts/ui-mock/views.mjs';
import { pairName, planPairs, parseArgs } from '../../scripts/ui-mock/plan.mjs';

const MOCK_FILES = ['toppanel.html', 'tabs-mock.html', 'dossier-portrait.html', 'admin.html'];

test('views: ids are unique, every mock file is one of the four mocks, and no You or Bag tab is listed', () => {
  const ids = VIEWS.map(v => v.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const v of VIEWS) {
    assert.ok(MOCK_FILES.includes(v.mock.file), v.id);
    assert.ok(v.mock.heading.length > 0, v.id);
    assert.doesNotMatch(v.id, /^tab-(you|bag)/);
    assert.ok(!v.built.steps.includes('You') && !v.built.steps.includes('Bag'), v.id);
  }
});

test('views: the settings categories are the mock list without Text RPG (retired) and Help (no page); Prompts and card is its own view', () => {
  const categories = VIEWS.filter(v => v.id.startsWith('game-settings-') && v.id !== 'game-settings-prompts').map(v => v.mock.heading);
  assert.equal(categories.length, 10);
  assert.ok(!categories.some(h => /Text RPG/.test(h)));
});

test('pairName: view, size, theme and side make the file name', () => {
  assert.equal(pairName({ id: 'card-phone' }, { name: '390' }, 'dark', 'mock'), 'card-phone-390-dark-mock.png');
  assert.equal(pairName({ id: 'dossier' }, { name: '1280' }, 'light', 'built'), 'dossier-1280-light-built.png');
});

test('planPairs: every view at every size and theme, one mock and one built shot each', () => {
  const pairs = planPairs();
  assert.equal(pairs.length, VIEWS.length * SIZES.length * THEMES.length);
  assert.equal(new Set(pairs.map(p => p.mockName)).size, pairs.length);
  assert.equal(new Set(pairs.map(p => p.builtName)).size, pairs.length);
});

test('planPairs: --only keeps the chosen views and refuses an unknown id', () => {
  const pairs = planPairs({ only: ['dossier'], sizes: [SIZES[0]], themes: ['dark'] });
  assert.deepEqual(pairs.map(p => p.view.id), ['dossier']);
  assert.throws(() => planPairs({ only: ['nope'] }), /unknown view id: nope/);
});

test('parseArgs: url, mocks and out are needed; sizes and themes default to all', () => {
  assert.match(parseArgs([]).error, /usage/);
  const o = parseArgs(['--url', 'http://127.0.0.1:8001', '--mocks', '/m', '--out', '/o']);
  assert.equal(o.error, undefined);
  assert.deepEqual(o.sizes, SIZES);
  assert.deepEqual(o.themes, THEMES);
  assert.deepEqual(o.only, []);
  assert.equal(o.playwright, 'playwright');
});

test('parseArgs: reads the lists and refuses bad sizes, themes and options', () => {
  const o = parseArgs(['--url', 'u', '--mocks', 'm', '--out', 'o', '--only', 'dossier, game-home', '--sizes', '1280', '--themes', 'light']);
  assert.deepEqual(o.only, ['dossier', 'game-home']);
  assert.deepEqual(o.sizes.map(s => s.name), ['1280']);
  assert.deepEqual(o.themes, ['light']);
  assert.match(parseArgs(['--url', 'u', '--mocks', 'm', '--out', 'o', '--sizes', '800']).error, /--sizes/);
  assert.match(parseArgs(['--url', 'u', '--mocks', 'm', '--out', 'o', '--themes', 'sepia']).error, /--themes/);
  assert.match(parseArgs(['--url', 'u', '--mocks', 'm', '--out', 'o', '--bogus', '1']).error, /Unknown or empty option --bogus/);
});
