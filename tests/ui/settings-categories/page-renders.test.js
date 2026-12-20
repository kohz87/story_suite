import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { selectDiagnostics } from '../../../ui/select/diagnostics.js';
import { selectPackRows } from '../../../ui/select/packs-rows.js';
import { selectCustomData } from '../../../ui/select/custom-data.js';
import { renderDiagnosticsPage } from '../../../ui/settings/diagnostics-page.js';
import { renderPackList } from '../../../ui/settings/packs-list.js';
import { renderTrackerCard } from '../../../ui/settings/trackers-list.js';

const diagnostics = () => selectDiagnostics({
  problems: { items: [{ module: 'time', code: 'CLOCK', message: 'Check the date', reply: 68 }], rebuild: null },
  sent: { total: 8940 },
  reply: { changeLines: { read: 23, of: 23 }, helpers: ['NPC State refresh'] },
});

test('diagnostics: three cards, the numbers, and each tool opens its view', () => {
  installFakeDom();
  const opened = [];
  const nodes = renderDiagnosticsPage(diagnostics(), { act: key => opened.push(key) });
  const text = nodes.map(n => n.textContent).join(' | ');
  assert.ok(text.includes('Needs you (1)'));
  assert.ok(text.includes('Check the date'));
  assert.ok(text.includes('8,940 tokens'));
  assert.ok(text.includes('23 of 23'));
  assert.ok(text.includes('NPC State refresh'));
  const tools = nodes[1].querySelector('[data-card="tools"]');
  const buttons = tools.querySelectorAll('button');
  assert.equal(buttons.length, 5);
  buttons[4].click();
  assert.deepEqual(opened, ['chatdata']);
});

test('diagnostics: the Director\'s line stands only while its switch is on, in counts', () => {
  installFakeDom();
  const page = (secrets, more = {}) => renderDiagnosticsPage(selectDiagnostics({ director: { secrets, ...more } }), {}).map(n => n.textContent).join(' ');
  assert.doesNotMatch(page(null), /Director/);
  assert.ok(page({ met: 3, ready: 0, asked: 0, told: 0, held: 0, missed: 0 }).includes('Director: on. 3 people with secrets met, 0 ready. Asked 0, told 0, held 0, missed 0.'));
  assert.ok(page({ met: 1, ready: 1, asked: 4, told: 1, held: 1, missed: 2 }).includes('Director: on. 1 person with secrets met, 1 ready. Asked 4, told 1, held 1, missed 2.'));
  assert.ok(page({ met: 1, ready: 1, asked: 4, told: 1, held: 1, missed: 2, signs: 3 }).includes('missed 2. Signs shown 3.'));
  assert.doesNotMatch(page({ met: 1 }), /Signs|World news|Background/);
  assert.ok(page(null, { news: { waiting: 2, asked: 0, told: 0, held: 0, missed: 0, dropped: 0 } }).includes('World news: on. 2 waiting. Asked 0, told 0, held 0, missed 0, dropped 0.'));
  assert.ok(page(null, { lives: { moved: 0, told: 0 } }).includes('Background lives: on. 0 people moved on, 0 told.'));
  assert.ok(page(null, { lives: { moved: 1, told: 1 } }).includes('1 person moved on, 1 told.'));
});

test('diagnostics: an empty list says nothing needs you', () => {
  installFakeDom();
  const view = selectDiagnostics({});
  const text = renderDiagnosticsPage(view, {}).map(n => n.textContent).join(' ');
  assert.ok(text.includes('Nothing needs you right now.'));
  assert.ok(text.includes('Needs you (0)'));
  assert.ok(text.includes('—'));
});

test('packs: one box per pack; opened, it asks before it removes', () => {
  installFakeDom();
  const [row] = selectPackRows([{ id: 'arsveil', name: 'Arsveil', version: '0.1.4', kind: 'world', bytes: 2048 }]);
  const sent = [];
  const opened = new Set();
  let asking = '';
  const draw = () => {
    const root = globalThis.document.createElement('div');
    const nodes = renderPackList({ packs: [{ ...row, detail: '3 places', inUse: true, use: 'pick' }], status: { text: 'Installed.', errors: [] } },
      { act: (key, value) => sent.push([key, value]), opened, toggleOpen: id => { opened.add(id); }, asking, setAsking: id => { asking = id; }, change: (key, on) => sent.push([key, on]) });
    for (const node of nodes) root.appendChild(node);
    return root;
  };
  const closed = draw();
  assert.ok(closed.textContent.includes('Arsveil 0.1.4'));
  assert.ok(closed.textContent.includes('world · in use in this chat · 3 places · 2 KB'));
  assert.ok(closed.textContent.includes('up to date'));
  assert.ok(closed.textContent.includes('Installed.'));
  assert.equal(closed.querySelector('.dng'), null, 'actions show only when the box is opened');
  closed.querySelector('.pkhead').click();
  draw().querySelector('[data-use="arsveil"]').click();
  assert.deepEqual(sent, [['packs.on.arsveil', false]]);
  draw().querySelector('.dng').click();
  assert.equal(asking, 'arsveil', 'the question opens first');
  assert.equal(sent.length, 1);
  draw().querySelector('.cfm .dng').click();
  assert.deepEqual(sent.at(-1), ['packs.remove', 'arsveil']);
  assert.equal(asking, '');
});

test('custom data: switch, Migrate, Edit and + New tracker, and + New is off at the cap', () => {
  installFakeDom();
  const sent = [];
  const act = (key, value) => sent.push([key, value]);
  const card = renderTrackerCard(selectCustomData([
    { id: 'mood', name: 'Mood', on: true, source: 'own' },
    { id: 'ledger', name: 'Ledger', on: true, source: 'pack', packUpdated: true },
    { id: 'rep', name: 'Reputation', on: false, source: 'pack' },
  ], 28), { act });
  card.querySelector('[data-migrate="ledger"]').click();
  card.querySelector('[data-edit="mood"]').click();
  card.querySelector('[data-tracker="rep"] .sw').click();
  card.querySelector('.pknew').click();
  assert.deepEqual(sent, [['trackers.migrate', 'ledger'], ['trackers.open', { edit: 'mood' }], ['trackers.toggle', { id: 'rep', on: true }], ['trackers.new', undefined]]);
  const full = renderTrackerCard(selectCustomData([{ id: 'a', name: 'A', source: 'own', on: true }], 1), { act });
  assert.equal(full.querySelector('.pknew').hasAttribute('disabled'), true);
});
