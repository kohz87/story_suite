// The three folding sections under a reply (ui/chat/fold-section.js, fold-rolls.js, fold-changes.js, fold-next.js): folded shows the summary only,
// open shows the body, a tap reports the new state, and an empty section is not drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/dom.js';
import { foldSection } from '../../../ui/chat/fold-section.js';
import { rollsSection } from '../../../ui/chat/fold-rolls.js';
import { changesSection } from '../../../ui/chat/fold-changes.js';
import { nextSection } from '../../../ui/chat/fold-next.js';
import { rollsOf } from '../../../ui/select/rolls.js';

const ROLLS = rollsOf([
  { who: 'Rav', skill: 'Persuade', difficulty: 10, die: 12, parts: [{ label: 'Charm', amount: 2 }], total: 14, band: 'success' },
  { who: 'Bernd', skill: 'Archery', difficulty: 12, die: 3, parts: [], total: 5, band: 'failure' },
]);
const LINES = [
  { glyph: 'coin', line: '−15 silver', detail: 'registration fee', applied: true, assist: false, held: false },
  { glyph: 'quest', line: 'New lead: the yard test', detail: null, applied: true, assist: true, held: false },
  { glyph: 'warn', line: '“! weather drizzle”', detail: 'weather comes from the calendar', applied: false, assist: false, held: false },
];

test('a folded section shows its title and its summary, and no body', () => {
  installFakeDom();
  const el = foldSection({ id: 'changes', title: 'Changes', summary: [], open: false, body: [] });
  assert.equal(el.dataset.section, 'changes');
  assert.ok(el.classList.contains('shut'));
  assert.equal(el.querySelector('.rfold-h').getAttribute('aria-expanded'), 'false');
  assert.equal(el.querySelector('.rfold-t').textContent, 'Changes');
  assert.equal(el.querySelector('.rfold-b'), null, 'the body is not drawn while folded');
});

test('a tap reports the new state: open when folded, shut when open', () => {
  installFakeDom();
  const seen = [];
  const el = foldSection({ id: 'rolls', title: 'Rolls', open: false, onToggle: (id, open) => seen.push([id, open]), body: 'x' });
  el.querySelector('.rfold-h').click();
  const open = foldSection({ id: 'rolls', title: 'Rolls', open: true, onToggle: (id, state) => seen.push([id, state]), body: 'x' });
  open.querySelector('.rfold-h').click();
  assert.deepEqual(seen, [['rolls', true], ['rolls', false]]);
});

test('an open section shows its body', () => {
  installFakeDom();
  const el = foldSection({ id: 'next', title: 'What next', open: true, body: 'the body' });
  assert.ok(el.classList.contains('open'));
  assert.equal(el.querySelector('.rfold-b').textContent, 'the body');
});

test('Rolls: no rolls draws nothing; folded, one chip per roll with its colour; open, each roll’s working', () => {
  installFakeDom();
  assert.equal(rollsSection({ rolls: [], open: false }), null);
  const folded = rollsSection({ rolls: ROLLS, open: false });
  const chips = folded.querySelectorAll('.chip');
  assert.deepEqual(chips.map(chip => chip.textContent), ['Persuade 14 · success', 'Archery 5 · failure']);
  assert.ok(chips[0].classList.contains('good'));
  assert.ok(chips[1].classList.contains('bad'));
  assert.equal(folded.querySelector('.roll'), null);
  const open = rollsSection({ rolls: ROLLS, open: true });
  const rolls = open.querySelectorAll('.roll');
  assert.equal(rolls.length, 2);
  assert.equal(rolls[0].querySelector('.roll-w').textContent, 'd20 12 + 2 Charm = 14 → success');
  assert.equal(rolls[1].querySelector('.roll-r').textContent, 'failure');
});

test('Rolls: a roll the story never reached reads "not reached" after its result, as the practice aside does, and shows no practice', () => {
  installFakeDom();
  const rows = rollsOf([{ who: 'Wren', skill: 'Stormcall', difficulty: 'hard (16)', die: 9, parts: [], total: 9, band: 'failure', note: 'not reached' }]);
  const roll = rollsSection({ rolls: rows, open: true }).querySelector('.roll');
  assert.equal(roll.querySelector('.roll-n').textContent, 'not reached');
  assert.doesNotMatch(roll.textContent, /practice/u);
});

test('Changes: nothing applied and nothing unused draws nothing; folded, the chips; open, the areas, Not used and the two buttons', () => {
  installFakeDom();
  assert.equal(changesSection({ lines: [], open: false }), null);
  const folded = changesSection({ lines: LINES, open: false });
  assert.deepEqual(folded.querySelectorAll('.chip').map(chip => chip.textContent), ['−15 silver', 'New lead: the yard test ›']);
  assert.equal(folded.querySelector('.chr'), null);
  const calls = [];
  const open = changesSection({ lines: LINES, open: true, onEdit: () => calls.push('edit'), onReread: () => calls.push('reread') });
  assert.deepEqual(open.querySelectorAll('.chr').map(row => row.dataset.area), ['Money', 'Journal', 'Not used']);
  assert.match(open.querySelector('[data-area="Money"]').textContent, /−15 silver · registration fee/u);
  assert.match(open.querySelector('[data-area="Journal"]').textContent, /Assist/u);
  assert.match(open.querySelector('[data-area="Not used"]').textContent, /weather comes from the calendar/u);
  const buttons = open.querySelectorAll('.chacts button');
  assert.deepEqual(buttons.map(button => button.textContent), ['Edit', 'Re-read']);
  buttons[0].click();
  buttons[1].click();
  assert.deepEqual(calls, ['edit', 'reread']);
});

test('What next: no choices draws nothing; folded, the count; open, buttons that hand their words on', () => {
  installFakeDom();
  assert.equal(nextSection({ choices: ['  ', null], open: false }), null);
  const folded = nextSection({ choices: ['Ask Pella', 'Sell the pelts'], open: false });
  assert.equal(folded.querySelector('.rfold-n').textContent, '2 choices');
  assert.equal(folded.querySelector('.chs'), null);
  const picked = [];
  const open = nextSection({ choices: ['Ask Pella', 'Sell the pelts'], open: true, onChoice: text => picked.push(text) });
  const buttons = open.querySelectorAll('.cho');
  assert.deepEqual(buttons.map(button => button.textContent), ['Ask Pella', 'Sell the pelts']);
  buttons[1].click();
  assert.deepEqual(picked, ['Sell the pelts']);
  assert.equal(nextSection({ choices: ['One'], open: false }).querySelector('.rfold-n').textContent, '1 choice');
});

test('Changes whose lines were all left unused still says so folded', () => {
  installFakeDom();
  const folded = changesSection({ lines: [LINES[2]], open: false });
  assert.deepEqual(folded.querySelectorAll('.chip').map(chip => chip.textContent), ['1 not used']);
});
