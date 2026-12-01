import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { BANDS, bandTone } from '../../../ui/game/pulse/band-tone.js';
import { checkRows } from '../../../ui/select/game-checks.js';
import { buildWorldPulse } from '../../../ui/game/pulse/world-pulse.js';
import { buildRecentPulses } from '../../../ui/game/pulse/recent-pulses.js';
import { buildChecksCard } from '../../../ui/game/pulse/checks-card.js';
import { DIFFICULTY_WORDS, buildCheckNumbers } from '../../../ui/game/pulse/check-numbers.js';
import { buildRecentChecks } from '../../../ui/game/pulse/recent-checks.js';
import { buildPulsePage } from '../../../ui/game/pulse/pulse-page.js';

test('each band has its colour tone; an unknown band keeps its words without one', () => {
  assert.equal(bandTone('success').tone, 'good');
  assert.equal(bandTone('At a cost').tone, 'cost');
  assert.equal(bandTone('failure').tone, 'bad');
  assert.equal(bandTone('great').tone, 'great');
  assert.deepEqual(bandTone('odd'), { tone: 'none', label: 'odd' });
  assert.equal(Object.keys(BANDS).length, 4);
});

test('checkRows turns recorded results into rows with a plain label and a band tone', () => {
  const rows = checkRows([
    { who: 'Sai', skill: 'Climb', difficulty: 14, die: 17, total: 19, band: 'success' },
    { who: 'Bernd', difficulty: 12, die: 3, total: 4, band: 'failure' },
    null,
  ]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { who: 'Sai', label: 'Climb', dc: 14, die: 17, total: 19, band: 'success', tone: 'good', reply: null });
  assert.equal(rows[1].label, 'plain check');
  assert.equal(rows[1].tone, 'bad');
  assert.deepEqual(checkRows(null), []);
});

test('the pulse hides a roll and its words until shown, and always shows a skipped pulse', () => {
  installFakeDom();
  const recent = [{ roll: 9, kind: 'Mundane', text: 'A cart broke an axle', effect: 'Delay', skipped: false }, { skipped: true, text: 'missed' }];
  const hidden = buildRecentPulses(recent, { shown: false });
  assert.doesNotMatch(hidden.textContent, /cart broke/);
  assert.match(hidden.textContent, /part of the plan/);
  assert.match(hidden.textContent, /skipped/);
  const shown = buildRecentPulses(recent, { shown: true });
  assert.match(shown.textContent, /A cart broke an axle · Delay/);
  assert.match(buildRecentPulses([]).textContent, /Nothing has moved yet/);
});

test('the world pulse card draws its setting rows and says the mode in words', () => {
  installFakeDom();
  const sent = [];
  const card = buildWorldPulse([{ key: 'director.showUnderReply', label: 'Show the roll under replies', type: 'sw', value: false }],
    { mode: 'quiet', quiet: false }, { setSetting: (k, v) => sent.push([k, v]) });
  assert.match(card.textContent, /The pulse is quiet/);
  assert.equal(card.querySelectorAll('.grow').length, 1);
});

test('Checks draws the rule rows given, and says so when there are none', () => {
  installFakeDom();
  assert.match(buildChecksCard([]).textContent, /No check settings are on/);
  assert.equal(buildChecksCard([{ key: 'director.defaultDc', label: 'Difficulty', type: 'num', value: 15 }]).querySelectorAll('.grow').length, 1);
});

test('Check numbers use the given rows, or the existing difficulty words when none are given', () => {
  installFakeDom();
  assert.equal(DIFFICULTY_WORDS.length, 5);
  const fallback = buildCheckNumbers(null, {});
  assert.equal(fallback.querySelectorAll('.grow').length, 5);
  let reset = 0;
  const given = buildCheckNumbers([{ key: 'checks.x', label: 'Only one', type: 'num', value: 1 }], { onReset: () => { reset += 1; } });
  assert.equal(given.querySelectorAll('.grow').length, 1);
  given.querySelector('[data-act="checks-reset"]').click();
  assert.equal(reset, 1);
});

test('Recent checks colours each band, and says none have been rolled', () => {
  installFakeDom();
  assert.match(buildRecentChecks([]).textContent, /No checks rolled yet/);
  const list = buildRecentChecks(checkRows([{ who: 'Sai', skill: 'Climb', difficulty: 14, total: 19, band: 'great' }]));
  const row = list.querySelector('.gcheck');
  assert.equal(row.dataset.band, 'great');
  assert.match(row.textContent, /vs 14/);
});

test('the Pulse page lays out both columns from its view-model', () => {
  installFakeDom();
  const page = buildPulsePage({ pulse: { mode: 'lively' }, pulseRows: [], recentPulses: [], checkRows: [], checkNumberRows: null, recentChecks: [] }, { setSetting: () => {} });
  assert.equal(page.dataset.page, 'pulse');
  assert.ok(page.querySelector('[data-card="world-pulse"]'));
  assert.ok(page.querySelector('[data-card="checks"]'));
  assert.ok(page.querySelector('[data-card="check-numbers"]'));
  assert.ok(page.querySelector('[data-card="recent-checks"]'));
});
