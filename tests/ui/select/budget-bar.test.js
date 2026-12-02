import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetBar } from '../../../ui/select/budget-bar.js';

const limits = { tailBudget: 2000, contextShare: 40, maxChangeLines: 12, peopleBlockBudget: 4000 };
const byKey = model => Object.fromEntries(model.items.map(item => [item.key, item]));
// The share is used / room of the prompt: room 4000 and total = used% × 40, so `share` is the used percentage.
const sentWith = ({ used = 800, share = 20, people = 400 } = {}) => ({ used, total: share * 40, room: 4000, people });
const replyWith = (read = 6, of = 12) => ({ changeLines: { read, of }, helpers: [] });

test('no reply yet: the bar says so and has no items', () => {
  assert.deepEqual(budgetBar({ sent: sentWith(), reply: null, limits }), { empty: 'No reply yet', items: [] });
  assert.deepEqual(budgetBar({ limits }), { empty: 'No reply yet', items: [] });
});

test('the four items in order: Notes, Context, Changes, People, with their short labels', () => {
  const model = budgetBar({ sent: sentWith(), reply: replyWith(), limits });
  assert.equal(model.empty, null);
  assert.deepEqual(model.items.map(item => item.label), ['Notes', 'Context', 'Changes', 'People']);
});

test('the figures are the compact ones from the spec: tokens as thousands, the share as a percentage, changes as a plain count', () => {
  const items = byKey(budgetBar({ sent: sentWith({ used: 1200, share: 18, people: 400 }), reply: replyWith(6, 12), limits: { ...limits, tailBudget: 2000 } }));
  assert.equal(items.tailBudget.text, '1.2k / 2k');
  assert.equal(items.contextShare.text, '18%');
  assert.equal(items.maxChangeLines.text, '12 / 12');
  assert.equal(items.peopleBlockBudget.text, '0.4k / 4k');
});

test('the Changes figure is the lines the reply held (its "of"), against the limit', () => {
  const items = byKey(budgetBar({ sent: sentWith(), reply: replyWith(6, 9), limits }));
  assert.equal(items.maxChangeLines.text, '9 / 12');
});

test('token figures: zero is "0", anything under 0.1k is 0.1k, a whole thousand has no decimal, 999 rounds to 1k', () => {
  const at = used => byKey(budgetBar({ sent: sentWith({ used }), reply: replyWith(), limits })).tailBudget.text;
  assert.equal(at(0), '0 / 2k');
  assert.equal(at(7), '0.1k / 2k');
  assert.equal(at(999), '1k / 2k');
  assert.equal(at(1000), '1k / 2k');
  assert.equal(at(1250), '1.3k / 2k');
});

test('levels: normal below 80% of the limit, amber from 80%, red over the limit, unknown when a figure is missing', () => {
  const level = used => byKey(budgetBar({ sent: sentWith({ used }), reply: replyWith(), limits })).tailBudget.level;
  assert.equal(level(1590), 'normal', '79.5%');
  assert.equal(level(1600), 'amber', '80%');
  assert.equal(level(2000), 'amber', '100% is still at the limit, not over');
  assert.equal(level(2001), 'red', 'over the limit');
  assert.equal(byKey(budgetBar({ reply: replyWith(), limits })).tailBudget.level, 'unknown');
});

test('the Changes level counts the lines of the reply: 10 of 12 is amber, 13 of 12 is red', () => {
  const level = of => byKey(budgetBar({ sent: sentWith(), reply: replyWith(0, of), limits })).maxChangeLines.level;
  assert.equal(level(10), 'amber');
  assert.equal(level(13), 'red');
});

test('the words for each level are plain and go in the item title', () => {
  const item = byKey(budgetBar({ sent: sentWith({ used: 2100 }), reply: replyWith(), limits })).tailBudget;
  assert.equal(item.words, 'over the limit');
  assert.equal(item.title, 'Notes: 2.1k / 2k (over the limit)');
});

test('the context item shows its used share only; its limit is in the title', () => {
  const item = byKey(budgetBar({ sent: sentWith({ share: 35 }), reply: replyWith(), limits })).contextShare;
  assert.equal(item.text, '35%');
  assert.equal(item.title, 'Context: 35% / 40% (close to the limit)');
  assert.equal(item.level, 'amber');
});

test('a missing figure is a dash and an empty bar, not a level', () => {
  const items = byKey(budgetBar({ reply: replyWith(), limits }));
  assert.equal(items.tailBudget.text, '— / 2k');
  assert.equal(items.tailBudget.pct, 0);
  assert.equal(items.contextShare.text, '—');
  assert.equal(items.contextShare.level, 'unknown');
});

test('a bar never runs past its end, though the text keeps the real figure', () => {
  const item = byKey(budgetBar({ sent: sentWith({ used: 5000 }), reply: replyWith(), limits })).tailBudget;
  assert.equal(item.pct, 100);
  assert.equal(item.text, '5k / 2k');
});
