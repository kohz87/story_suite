import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { budgetUseBar, budgetUseList } from '../../../ui/settings/budget-use.js';
import { budgetUse } from '../../../ui/select/budget-use.js';

const rows = budgetUse({
  sent: { used: 551, total: 1491, room: 4000 },
  reply: { changeLines: { read: 23, of: 23 } },
  people: { sending: true, estimatedTokens: 2100 },
  limits: { tailBudget: 1500, contextShare: 40, maxChangeLines: 150, peopleBlockBudget: 4000 },
});

test('one bar line: the name, a bar as wide as its share, and the used / limit text', () => {
  installFakeDom();
  const el = budgetUseBar(rows[0]);
  assert.equal(el.getAttribute('class'), 'brow2');
  assert.equal(el.dataset.budget, 'tailBudget');
  const [name, track, text] = el.childNodes;
  assert.equal(name.textContent, 'Notes per reply');
  assert.equal(track.querySelector('b').style.getPropertyValue('width'), `${(551 / 1500) * 100}%`);
  assert.equal(text.textContent, '551 tokens / 1,500 tokens');
});

test('a Settings label replaces the name; an unknown use is an empty bar with a dash', () => {
  installFakeDom();
  const el = budgetUseBar(budgetUse({ limits: { tailBudget: 1500 } })[0], 'Notes per reply (tokens)');
  assert.equal(el.childNodes[0].textContent, 'Notes per reply (tokens)');
  assert.equal(el.childNodes[1].querySelector('b').style.getPropertyValue('width'), '0%');
  assert.equal(el.childNodes[2].textContent, '— / 1,500 tokens');
});

test('the list draws every budget in order inside one budget box', () => {
  installFakeDom();
  const box = budgetUseList(rows);
  assert.equal(box.getAttribute('class'), 'budget');
  assert.equal(box.dataset.card, 'budget-use');
  assert.deepEqual(box.childNodes.map(node => node.dataset.budget), ['tailBudget', 'contextShare', 'maxChangeLines', 'peopleBlockBudget']);
  assert.deepEqual(budgetUseList(null).childNodes, []);
});

test('the bar never grows past its track', () => {
  installFakeDom();
  const el = budgetUseBar({ key: 'maxChangeLines', pct: 250, color: '#c08aff', text: '300 lines / 150 lines' });
  assert.equal(el.childNodes[1].querySelector('b').style.getPropertyValue('width'), '100%');
});
