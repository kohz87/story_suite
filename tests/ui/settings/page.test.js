import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createPages } from '../../../ui/settings/page.js';
import { buildSettings } from '../../../ui/fixtures/settings.js';

const settings = buildSettings();
const build = (log = []) => {
  installFakeDom();
  let repaints = 0;
  const pages = createPages(settings, { onChange: (k, v) => log.push(['set', k, v]), onAction: (k, l) => log.push(['act', k, l]), go: () => {}, repaint: () => { repaints += 1; } });
  return { pages, repaints: () => repaints, section: id => settings.sections.find(s => s.id === id) };
};
const nodes = (list) => list.filter(Boolean);

test('What the suite tracks: scope switch, three presets, the four module cards and Reset', () => {
  const { pages, section } = build();
  const root = globalThis.document.createElement('div');
  for (const n of nodes(pages.page(section('start'), null))) root.appendChild(n);
  assert.equal(root.querySelectorAll('.pre').length, 3);
  assert.equal(root.querySelectorAll('.mod').length, 4);
  assert.equal(root.querySelector('.pre[aria-pressed="true"] b').textContent, 'Everything');
  assert.ok(root.querySelectorAll('.btn2').some(b => b.textContent === 'Reset to Standard'));
});

test('a module feature switch is reported with its path and shows Custom on the next build', () => {
  const log = [];
  const { pages, section, repaints } = build(log);
  const first = () => { const r = globalThis.document.createElement('div'); for (const n of nodes(pages.page(section('start'), null))) r.appendChild(n); return r; };
  first().querySelector('.msubs .sw').click();
  assert.equal(repaints(), 1);
  assert.deepEqual(log[0].slice(0, 2), ['set', 'modules.chat.people.stagesAndMilestones']);
  assert.ok(first().querySelector('.custom'));
});

test('Models: three connection cards; Test marks one as answered', () => {
  const { pages, section } = build();
  const draw = () => { const r = globalThis.document.createElement('div'); for (const n of nodes(pages.page(section('models'), null))) r.appendChild(n); return r; };
  assert.equal(draw().querySelectorAll('.cn').length, 3);
  draw().querySelector('.cn .tst2 button').click();
  assert.ok(draw().querySelector('.cn .tst2 small').textContent.startsWith('answered'));
});
