import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetUse } from '../../../ui/select/budget-use.js';

const limits = { tailBudget: 1500, contextShare: 40, maxChangeLines: 150, peopleBlockBudget: 4000 };
const byKey = rows => Object.fromEntries(rows.map(row => [row.key, row]));

test('the four budgets come in the page’s order, each with its unit and its colour', () => {
  const rows = budgetUse({ limits });
  assert.deepEqual(rows.map(row => row.key), ['tailBudget', 'contextShare', 'maxChangeLines', 'peopleBlockBudget']);
  assert.deepEqual(rows.map(row => row.unit), ['', '%', '', '']);
  assert.ok(rows.every(row => /^#[0-9a-f]{6}$/.test(row.color)));
  assert.ok(rows[0].name.includes('(tokens)') && rows[3].name.includes('(tokens)'), 'the token budgets say so in their names');
});

test('with no chat and no reply nothing is used yet: a dash, an empty bar, the limit still shown', () => {
  const rows = byKey(budgetUse({ limits }));
  assert.equal(rows.tailBudget.used, null);
  assert.equal(rows.tailBudget.pct, 0);
  assert.equal(rows.tailBudget.text, '— / 1,500');
  assert.equal(rows.contextShare.text, '— / 40%');
  assert.equal(rows.maxChangeLines.text, '— / 150');
  assert.equal(rows.peopleBlockBudget.text, '— / 4,000');
});

test('the figures: notes and the share and the NPC State block from the next reply’s sent figures, change lines of the last reply', () => {
  const rows = byKey(budgetUse({
    sent: { used: 551, total: 1491, room: 4000, people: 2100 },
    reply: { changeLines: { read: 21, of: 23 } },
    limits,
  }));
  assert.equal(rows.tailBudget.used, 551);
  assert.equal(rows.tailBudget.text, '551 / 1,500');
  assert.equal(rows.tailBudget.pct, (551 / 1500) * 100);
  assert.equal(rows.contextShare.used, 37);
  assert.equal(rows.contextShare.text, '37% / 40%');
  assert.equal(rows.contextShare.pct, (37 / 40) * 100);
  assert.equal(rows.maxChangeLines.used, 23, 'the lines the reply held, not the ones read');
  assert.equal(rows.maxChangeLines.text, '23 / 150');
  assert.equal(rows.peopleBlockBudget.used, 2100);
  assert.equal(rows.peopleBlockBudget.text, '2,100 / 4,000');
});

test('a chat with no NPC State block counts 0 used for the people budget; no room means no share', () => {
  const rows = byKey(budgetUse({ sent: { used: 10, total: 900, room: null, people: 0 }, limits }));
  assert.equal(rows.peopleBlockBudget.used, 0);
  assert.equal(rows.peopleBlockBudget.text, '0 / 4,000');
  assert.equal(rows.contextShare.used, null);
  assert.equal(rows.contextShare.pct, 0);
});

test('a bar never runs past its end, though the figure keeps the real number', () => {
  const row = byKey(budgetUse({ sent: { used: 2000, total: 2000, room: 3000, people: 0 }, limits })).tailBudget;
  assert.equal(row.pct, 100);
  assert.equal(row.text, '2,000 / 1,500');
});

test('a limit that is missing or not a number reads as a dash and an empty bar', () => {
  const row = byKey(budgetUse({ sent: { used: 5, total: 5, room: 10, people: 0 }, limits: { tailBudget: 'x' } })).tailBudget;
  assert.equal(row.limit, null);
  assert.equal(row.pct, 0);
  assert.equal(row.text, '5 / —');
});
