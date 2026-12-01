// The Changes section's data (ui/select/change-areas.js): the applied lines by area in order, the Not used lines with their reasons, and the chips.
import test from 'node:test';
import assert from 'node:assert/strict';
import { changeAreasOf, notUsedOf, changeChipsOf } from '../../../ui/select/change-areas.js';

const LINES = [
  { glyph: 'road', line: '11:20 → 11:40 (+20 min)', detail: null, applied: true, assist: false, held: false },
  { glyph: 'coin', line: '−15 silver', detail: 'registration fee to the Guild', applied: true, assist: false, held: false },
  { glyph: 'item', line: '+3 F-rank tags', detail: 'Carried › Pouch', applied: true, assist: false, held: false },
  { glyph: 'people', line: 'Clover: trust +2', detail: 'the day’s allowance', applied: true, assist: true, held: true },
  { glyph: 'quest', line: 'New lead: the yard test', detail: null, applied: true, assist: false, held: false },
  { glyph: 'mystery', line: 'Something odd', detail: null, applied: true, assist: false, held: false },
  { glyph: 'warn', line: '“! weather drizzle”', detail: 'weather comes from the calendar', applied: false, assist: false, held: false },
];

test('the applied lines group by area in the fixed order; an unknown glyph goes to Other; empty areas are left out', () => {
  const areas = changeAreasOf(LINES).map(group => group.area);
  assert.deepEqual(areas, ['Time', 'Money', 'Bag', 'People', 'Journal', 'Other']);
  const people = changeAreasOf(LINES).find(group => group.area === 'People').lines[0];
  assert.equal(people.held, true);
  assert.equal(people.assist, true);
  assert.equal(people.detail, 'the day’s allowance');
});

test('a not-applied line is not in any area; it is a Not used line with its reason', () => {
  const areas = changeAreasOf(LINES).flatMap(group => group.lines.map(row => row.line));
  assert.ok(!areas.includes('“! weather drizzle”'));
  assert.deepEqual(notUsedOf(LINES), [{ line: '“! weather drizzle”', reason: 'weather comes from the calendar' }]);
  assert.deepEqual(notUsedOf([{ glyph: 'warn', line: 'x', applied: false }]), [{ line: 'x', reason: 'not applied' }]);
});

test('the chips: a minus is red, a held-back move neutral, the rest green; at most four', () => {
  const chips = changeChipsOf(LINES);
  assert.equal(chips.length, 4);
  assert.deepEqual(chips.map(chip => chip.tone), ['good', 'bad', 'good', 'plain']);
  assert.equal(chips[1].text, '−15 silver');
});

test('a quest line\'s chip is amber and points on', () => {
  assert.deepEqual(changeChipsOf([LINES[4]]), [{ tone: 'warn', text: 'New lead: the yard test ›' }]);
});

test('no lines gives empty lists; a line with no words is skipped; non-record rows are ignored', () => {
  assert.deepEqual(changeAreasOf([]), []);
  assert.deepEqual(notUsedOf(null), []);
  assert.deepEqual(changeChipsOf(undefined), []);
  assert.deepEqual(changeAreasOf([{ glyph: 'coin', line: '   ' }, 'nope', null]), []);
});

test('the time\'s line has no chip beside other changes (the card shows the time), and keeps one when it is the only change', () => {
  const time = { glyph: 'clock', line: '11:20 → 11:40', applied: true };
  assert.deepEqual(changeChipsOf([time, LINES[1]]).map(chip => chip.text), ['−15 silver']);
  assert.deepEqual(changeChipsOf([time]).map(chip => chip.text), ['11:20 → 11:40']);
});
