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
  const tools = nodes[3];
  const buttons = tools.querySelectorAll('button');
  assert.equal(buttons.length, 4);
  buttons[3].click();
  assert.deepEqual(opened, ['chatdata']);
});

test('diagnostics: an empty list says nothing needs you', () => {
  installFakeDom();
  const view = selectDiagnostics({});
  const text = renderDiagnosticsPage(view, {}).map(n => n.textContent).join(' ');
  assert.ok(text.includes('Nothing needs you right now.'));
  assert.ok(text.includes('Needs you (0)'));
  assert.ok(text.includes('—'));
});

test('packs: a row per pack, a Remove question that asks before it removes, and Import', () => {
  installFakeDom();
  const view = { packs: selectPackRows([{ id: 'arsveil', name: 'Arsveil', version: '0.1.4', kind: 'world', bytes: 2048 }]), status: 'Installed.' };
  const removed = [];
  let asking = '';
  const draw = () => renderPackList(view, { act: (key, value) => removed.push([key, value]), asking, setAsking: id => { asking = id; } });
  const first = draw();
  const card = first[0];
  assert.ok(card.textContent.includes('Arsveil 0.1.4'));
  assert.ok(card.textContent.includes('World · 2 KB · up to date'));
  assert.ok(first.some(n => n.textContent === 'Installed.'));
  card.querySelector('.btn2.dng').click();
  assert.equal(asking, 'arsveil', 'the question opens first');
  assert.deepEqual(removed, []);
  const second = draw();
  const question = second[0].querySelector('.cfm');
  assert.ok(question);
  question.querySelector('.btn2.dng').click();
  assert.deepEqual(removed, [['packs.remove', 'arsveil']]);
  assert.equal(asking, '');
});

test('custom data: switch, Migrate, Edit and + New tracker, and no + New at the cap', () => {
  installFakeDom();
  const sent = [];
  const act = (key, value) => sent.push([key, value]);
  const card = renderTrackerCard(selectCustomData([
    { id: 'mood', name: 'Mood', on: true, source: 'own' },
    { id: 'ledger', name: 'Ledger', on: false, source: 'pack', packUpdated: true },
  ], 28), { act });
  assert.ok(card.textContent.includes('2 of 28'));
  card.querySelector('[data-migrate="ledger"]').click();
  card.querySelector('[data-edit="mood"]').click();
  card.querySelector('.btn2.pri').click();
  assert.deepEqual(sent, [['trackers.migrate', 'ledger'], ['trackers.open', { edit: 'mood' }], ['trackers.new', undefined]]);
  const full = renderTrackerCard(selectCustomData([{ id: 'a', name: 'A', source: 'own' }], 1), { act });
  assert.equal(full.querySelector('.btn2.pri'), null);
});
