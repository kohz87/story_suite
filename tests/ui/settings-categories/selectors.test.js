import test from 'node:test';
import assert from 'node:assert/strict';
import { selectDiagnostics, DIAGNOSTIC_TOOLS } from '../../../ui/select/diagnostics.js';
import { selectPackRows, sizeText } from '../../../ui/select/packs-rows.js';
import { selectCustomData } from '../../../ui/select/custom-data.js';

test('diagnostics: problems in plain words, the planned-again note left out, a rebuild counted', () => {
  const view = selectDiagnostics({
    problems: {
      items: [
        { module: 'time', code: 'CLOCK', message: 'The last reply’s time line was read as a clock time only; check the date', reply: 68 },
        { module: 'story', code: 'REPLANNED', message: 'Planned again', reply: 3 },
        { module: 'npc', code: 'BG', message: '', reply: null },
      ],
      rebuild: { module: 'people', title: 'Rebuild the cast', body: '' },
    },
    sent: { total: 8940 },
    reply: { changeLines: { read: 23, of: 23 }, helpers: ['NPC State refresh', ''] },
  });
  assert.equal(view.needs.count, 3);
  assert.equal(view.needs.items[0].reply, 68);
  assert.equal(view.needs.items[1].text, 'Something in this chat needs a look');
  assert.equal(view.needs.items[2].text, 'Rebuild the cast');
  assert.equal(view.reply.promptTokens, 8940);
  assert.deepEqual(view.reply.changeLines, { read: 23, of: 23 });
  assert.deepEqual(view.reply.helpers, ['NPC State refresh']);
  assert.deepEqual(view.tools.map(t => t.key), ['sent', 'receipts', 'worldlog', 'chatdata']);
});

test('diagnostics: nothing to show gives zeros and dashes, not errors', () => {
  const view = selectDiagnostics(undefined);
  assert.equal(view.needs.count, 0);
  assert.equal(view.reply.promptTokens, null);
  assert.equal(view.reply.changeLines, null);
  assert.deepEqual(view.reply.helpers, []);
  assert.equal(view.tools, DIAGNOSTIC_TOOLS);
});

test('packs: one row per pack with kind, size and up to date or update ready', () => {
  const rows = selectPackRows([
    { id: 'arsveil', name: 'Arsveil', version: '0.1.4', kind: 'world', enabled: true, bytes: 48 * 1024 },
    { id: 'fish', name: 'Fishing', version: '1.0.0', kind: 'game', enabled: false, update: { version: '1.0.1' } },
    { id: 'rep', name: 'Reputation', version: '2.0.0', addOn: true, kind: 'game', problem: 'Needs a newer host' },
    null,
  ]);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], { id: 'arsveil', name: 'Arsveil', version: '0.1.4', kind: 'world', size: '48 KB', status: 'up to date', on: true, problem: null, updateVersion: null });
  assert.equal(rows[1].kind, 'game rules');
  assert.equal(rows[1].status, 'update ready');
  assert.equal(rows[1].updateVersion, '1.0.1');
  assert.equal(rows[1].size, '—');
  assert.equal(rows[2].kind, 'add-on');
  assert.equal(rows[2].problem, 'Needs a newer host');
  assert.deepEqual(selectPackRows(undefined), []);
});

test('sizes read for a person', () => {
  assert.equal(sizeText(512), '512 B');
  assert.equal(sizeText(2 * 1024 * 1024 + 200000), '2.2 MB');
  assert.equal(sizeText(NaN), '—');
});

test('custom data: a tracker in use is locked, Migrate only for a pack that updated, Edit only for your own, the cap', () => {
  const view = selectCustomData([
    { id: 'mood', name: 'Mood', desc: 'the day’s mood', on: true, source: 'own' },
    { id: 'ledger', name: 'Ledger', on: true, source: 'pack', from: 'from Arsveil', packUpdated: true, migrateTo: '3' },
    { id: 'rep', name: 'Reputation', on: false, source: 'pack', packUpdated: true },
  ], 2);
  assert.equal(view.count, 2);
  assert.equal(view.cap, 2);
  assert.equal(view.canAdd, false);
  assert.deepEqual(view.rows.map(r => [r.id, r.locked, r.canEdit, r.canMigrate]), [['mood', true, true, false], ['ledger', true, false, true], ['rep', false, false, false]]);
  assert.equal(view.rows[0].from, 'your own');
  assert.equal(view.rows[1].migrateTo, '3');
  const empty = selectCustomData(undefined, 28);
  assert.equal(empty.canAdd, true);
  assert.deepEqual(empty.rows, []);
});
