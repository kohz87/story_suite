// What the Problems card, the Inspector's problems and the "Not used" lines print goes through the call log's hider, when it is shown; the stored problems stay as they are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setCallRedactor } from '../../../core/diagnostics-parts/call-log.js';
import { selectProblems, selectInspector } from '../../../ui/select/tools.js';
import { replyLines } from '../../../ui/select/chat.js';
import { notUsedOf } from '../../../ui/select/change-areas.js';

const NOTE = 'she is the duke\'s lost daughter';
const hide = text => text.replaceAll(NOTE, '(hidden note)');

test.afterEach(() => setCallRedactor(null));

test('the Problems card items and the Inspector\'s problems are hidden when shown; the stored list is not changed', () => {
  setCallRedactor(hide);
  const stored = [{ module: 'people', code: 'NOT_USED', message: `"quote: ${NOTE}" was not used: no quote found in this reply.`, index: 2 }];
  assert.equal(selectProblems({ problems: stored }).items[0].message, '"quote: (hidden note)" was not used: no quote found in this reply.');
  assert.ok(stored[0].message.includes(NOTE));
  const handle = { replies: [{ index: 2 }], reply: () => ({ ok: true, name: 'n', rev: 1, head: true, diff: { entries: [], more: 0 }, receipts: [], ops: [], problems: [{ code: 'X', message: `"${NOTE}": not used` }], state: {} }) };
  assert.deepEqual(selectInspector(handle).reply.problems, [{ code: 'X', message: '"(hidden note)": not used' }]);
});

test('the "Not used" lines of a reply, refused or applied false, are hidden', () => {
  setCallRedactor(hide);
  const lines = replyLines({ 'reply.changes': { lines: [{ glyph: 'warn', line: `reveal: ${NOTE}`, detail: `no quote: ${NOTE}`, applied: false }], refused: [{ line: `reveal: ${NOTE}`, reason: `quote ${NOTE}` }] } });
  assert.deepEqual(notUsedOf(lines).map(row => [row.line, row.reason]), [['reveal: (hidden note)', 'no quote: (hidden note)'], ['reveal: (hidden note)', 'quote (hidden note)']]);
});

test('a hider that fails shows "(not shown)", never the text', () => {
  setCallRedactor(() => { throw new Error('no'); });
  assert.equal(selectProblems({ problems: [{ code: 'X', message: NOTE }] }).items[0].message, '(not shown)');
});
