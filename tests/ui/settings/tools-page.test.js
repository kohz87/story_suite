import test from 'node:test';
import assert from 'node:assert/strict';
import { mountSettings } from './sections/mount.js';

const press = (el, label) => el.querySelectorAll('.btn2').find(b => b.textContent === label).click();
const tick = () => new Promise(r => setTimeout(r, 0));

function views(state) {
  const asked = [];
  const onView = (name, args) => { asked.push([name, args]); return state[name]?.(args) ?? null; };
  return { onView, asked };
}
const sentOf = used => ({ used, cap: 1500, total: used + 10, budget: [{ name: 'Notes this reply', used, cap: 1500, color: '#f0b84a' }], text: `sent ${used}`, tools: [{ label: 'Inspector', hint: 'h', button: 'Open' }, { label: 'Problems', hint: 'p', button: 'Show' }] });

test('the sent card is read live on every draw, not from the snapshot taken when Settings opened', () => {
  let used = 100;
  const { onView } = views({ sent: () => sentOf(used), problems: () => ({ items: [], rebuild: null }) });
  const { tool, page } = mountSettings({}, { onView });
  assert.ok(tool('sent').querySelector('pre.sent').textContent.includes('sent 100'));
  used = 250;
  assert.ok(tool('sent').querySelector('pre.sent').textContent.includes('sent 250'));
  assert.equal(tool('sent').querySelectorAll('.brow2').length, 1);
  assert.match(page('diagnostics').querySelector('[data-card="reply"]').textContent, /Prompt size260 tokens/, 'This reply reads it live too');
});

test('the budget rows are on Settings › Budgets, once, and not on the sent card', () => {
  const { onView } = views({ sent: () => sentOf(5), problems: () => ({ items: [], rebuild: null }) });
  const { tool, page, sec } = mountSettings({}, { onView });
  const keys = sec('budgets').rows.map(l => l.key);
  assert.equal(keys.length, 3);
  assert.equal(page('budgets').querySelectorAll('.srow').filter(r => keys.includes(r.dataset?.key)).length, keys.length);
  assert.equal(tool('sent').querySelectorAll('.srow').filter(r => keys.includes(r.dataset?.key)).length, 0);
});

test('a blocked branch sits under Needs you: Start asks first, a choice goes to the host, a refusal is shown', async () => {
  const rebuild = { module: 'npc', name: 'NPC State', title: 'Dossiers can’t be restored here', body: 'paused', choices: [{ read: 'last-40', label: 'Last 40' }, { read: 'all', label: 'Whole chat' }] };
  const sent = [];
  const { onView } = views({ sent: () => sentOf(1), problems: () => ({ items: [{ module: 'm', code: 'C', message: 'oops', reply: 3 }], rebuild }) });
  const { page } = mountSettings({}, { onView, onAction: (k, v) => { sent.push([k, v]); return k === 'tools.rebuild' ? { ok: false, message: 'busy' } : undefined; } });
  const el = page('diagnostics');
  assert.ok(el.textContent.includes('Needs you (2)'));
  assert.ok(el.querySelector('[data-card="needs"]').textContent.includes('oops'));
  assert.ok(el.querySelector('[data-card="needs"]').textContent.includes('reply 4'));
  assert.equal(el.querySelectorAll('[data-problem="rebuild"]').length, 1);
  assert.equal(el.querySelectorAll('.cfm').length, 0);
  press(el, 'Start from the chat');
  assert.equal(sent.length, 0, 'nothing starts before the choice');
  const ask = page('diagnostics');
  assert.equal(ask.querySelectorAll('.cfm').length, 1);
  press(ask.querySelector('.cfm'), 'Whole chat');
  assert.deepEqual(sent, [['tools.rebuild', { module: 'npc', read: 'all' }]]);
  await tick(); await tick();
  assert.ok(page('diagnostics').textContent.includes('busy'));
});

test('with nothing wrong, Needs you says so', () => {
  const { onView } = views({ sent: () => sentOf(1), problems: () => ({ items: [], rebuild: null }) });
  const el = mountSettings({}, { onView }).page('diagnostics');
  assert.ok(el.textContent.includes('Needs you (0)') && el.textContent.includes('Nothing needs you right now.'));
});

test('Copy report (Settings › Help) asks the host and says when copying was not allowed', async () => {
  const sent = [];
  const { onView } = views({ sent: () => sentOf(1), problems: () => ({ items: [], rebuild: null }) });
  const { page } = mountSettings({}, { onView, onAction: (k) => { sent.push(k); return { ok: true, text: 'REPORT' }; } });
  press(page('help'), 'Copy report');
  await tick(); await tick();
  assert.deepEqual(sent, ['tools.report']);
  assert.match(page('help').querySelector('[data-card="diagnostics"]').textContent, /Copied|did not allow/);
});

test('Receipts by reply opens the Inspector sheet, which reads again on each move to an older or newer reply', () => {
  const state = { replies: [{ index: 5, name: 'A', snippet: 'new', rev: 2, head: true }, { index: 2, name: 'A', snippet: 'old', rev: 1, head: false }] };
  const reply = i => ({ ok: true, name: 'A', rev: 1, head: i === 5, lines: [{ kind: 'change', path: `/at${i}`, before: '1', after: '2' }], more: 0, ops: 1, receipts: [], problems: [], state: '{}' });
  const asked = [];
  const { onView } = views({ sent: () => sentOf(1), problems: () => ({ items: [], rebuild: null }),
    inspector: args => { asked.push(args?.index ?? null); const index = state.replies.some(r => r.index === args?.index) ? args.index : state.replies[0].index; return { replies: state.replies, index, reply: reply(index) }; } });
  const { tool, ov } = mountSettings({}, { onView });
  tool('receipts');
  const sheet = ov.el.ownerDocument.querySelector('[data-sheet="inspector"]') ?? ov.el.ownerDocument.body.querySelector('.sh-ov');
  assert.ok(sheet.textContent.includes('/at5'));
  sheet.querySelector('[aria-label="Older reply"]').click();
  assert.ok(sheet.textContent.includes('/at2'));
  state.replies = [state.replies[0]];   // the older reply was swiped away or deleted
  sheet.querySelector('[aria-label="Newer reply"]').click();
  assert.ok(sheet.textContent.includes('/at5'));
  assert.deepEqual(asked, [null, 2, 5]);
});
