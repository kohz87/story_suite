import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { BANDS, bandTone } from '../../../ui/game/pulse/band-tone.js';
import { checkRows } from '../../../ui/select/game-checks.js';
import { checkNumbers } from '../../../ui/select/game-numbers.js';
import { selectGamePulse } from '../../../ui/select/game-pulse.js';
import { buildRecentPulses } from '../../../ui/game/pulse/recent-pulses.js';
import { activeEditWindow, assertInEditWindow, editWindowButton } from '../helpers/edit-window.js';
import { buildCheckNumbers } from '../../../ui/game/pulse/check-numbers.js';
import { buildRecentChecks } from '../../../ui/game/pulse/recent-checks.js';
import { buildPulsePage } from '../../../ui/game/pulse/pulse-page.js';
import { buildGame } from '../../../ui/fixtures/game.js';

test('each band has its colour tone; an unknown band keeps its words without one', () => {
  assert.deepEqual(['success', 'At a cost', 'failure', 'great'].map(b => bandTone(b).tone), ['good', 'cost', 'bad', 'great']);
  assert.deepEqual(bandTone('odd'), { tone: 'none', label: 'odd' });
  assert.equal(Object.keys(BANDS).length, 4);
});

test('checkRows turns recorded results into who, what and the working', () => {
  const rows = checkRows([{ who: 'Sai', skill: 'Climb', dc: 14, die: 17, mod: 2, total: 19, band: 'success' }, { who: 'Bernd', difficulty: 12, die: 6, total: 4, band: 'failure' }, null]);
  assert.deepEqual(rows[0], { who: 'Sai', what: 'Climb', working: 'vs 14 · 17 + 2', band: 'success', tone: 'good' });
  assert.deepEqual([rows[1].what, rows[1].working], ['plain check', 'vs 12 · 6 − 2']);
  assert.deepEqual(checkRows(null), []);
  const free = checkRows([{ who: 'You', skill: 'Archery', difficulty: 'apprentice', dc: 8, die: 0, mod: 0, total: 0, band: 'success', unrolled: 'Adept' }])[0];
  assert.equal(free.working, 'apprentice · no roll (Adept)', 'rule mark rankTasks: a pass without a roll shows no die');
});

// (rule mark rankTasks: the task levels took the place of the difficulty words, which older replies still read)
test('Check numbers: the checks module\'s settings in the mock\'s groups with their defaults, else the built-in task levels', () => {
  const none = checkNumbers(null, null);
  assert.equal(none.fromSettings, false);
  assert.equal(none.groups[0].rows.length, 0);
  assert.equal(none.groups[0].summary, 'novice 5 · apprentice 8 · adept 11 · expert 14 · master 17 · grandmaster 20 · legend 23');
  const have = checkNumbers({ dcEasy: 11, dcFair: 12, levelNovice: 6, levelApprentice: 8, rankNovice: 0, rankAdept: 2, weightNovice: 100 }, null);
  assert.equal(have.groups[0].summary, 'novice 6 · apprentice 8');
  assert.equal(have.groups[1].summary, 'Novice +0 · Adept +2');
  assert.equal(have.groups[2].summary, '100%');
  assert.deepEqual(have.groups[0].rows[0], { key: 'game.checks.levelNovice', type: 'num', label: 'novice', value: 6, default: 5 });
  assert.ok(have.groups.every(group => group.rows.every(row => !/dc/u.test(row.key))), 'no difficulty word row');
  const ranks = ['rankNovice', 'rankApprentice', 'rankAdept', 'rankExpert', 'rankMaster', 'rankGrandmaster', 'rankLegend'];
  const old = checkNumbers({ dcEasy: 10, ...Object.fromEntries(ranks.map((key, at) => [key, at])) }, null).groups.find(group => group.id === 'ranks');
  assert.deepEqual(old.rows.map(row => row.default), [2, 4, 6, 8, 10, 12, 14], 'Reset all to default gives Novice +2 … Legend +14');
});

test('Edit opens one group\'s fields in the edit window, and Reset all to default sends every editable row', () => {
  installFakeDom();
  const sent = [];
  const box = buildCheckNumbers(checkNumbers({ dcEasy: 11, levelNovice: 6, rankNovice: 1 }, null), { onReset: rows => sent.push(rows.map(r => r.key)) });
  assert.equal(activeEditWindow(), null);
  box.querySelector('[data-act="numbers-edit"]').click();
  assertInEditWindow(activeEditWindow().querySelector('.grow'));
  assert.equal(activeEditWindow().querySelector('.ew-title').textContent, 'Task levels');
  editWindowButton('cancel').click();
  assert.equal(activeEditWindow(), null);
  box.querySelector('[data-act="checks-reset"]').click();
  assert.deepEqual(sent, [['game.checks.levelNovice', 'game.checks.rankNovice']]);
  assert.equal(buildCheckNumbers(checkNumbers(null, null)).querySelector('[data-act="numbers-edit"][data-group="levels"]'), null);
});

test('a pulse is named only while the plan is shown; a skipped one always says why', () => {
  installFakeDom();
  const recent = [{ at: 9, roll: '9', kind: 'Mundane', text: 'A cart broke an axle', effect: 'Delay', skipped: false }, { skipped: true, text: 'resting' }];
  const hidden = buildRecentPulses(recent, { shown: false });
  assert.doesNotMatch(hidden.textContent, /cart broke/);
  assert.match(hidden.textContent, /resting.*quiet/);
  assert.match(buildRecentPulses(recent, { shown: true }).textContent, /A cart broke an axle · reply 9 · Delay.*happened/);
  assert.match(buildRecentPulses([]).textContent, /Nothing has moved yet/);
});

test('the Checks rows map the two switches to their features; the difficulty when none is written is the adept task level, under Check numbers', () => {
  const answers = { values: {}, features: [{ id: 'story-block.preroll', on: true }, { id: 'npc-state-delta.social', on: false }] };
  const rows = selectGamePulse(() => null, { answers }).checkRows;
  assert.deepEqual(rows.slice(0, 2).map(r => [r.key, r.value]), [['game.preroll', true], ['game.socialDossier', false]]);
  const own = selectGamePulse(() => null, { answers, checkValues: { dcEasy: 10, defaultDc: 13 } }).checkRows;
  assert.deepEqual(own.filter(r => /defaultDc/u.test(r.key)), [], 'the default difficulty only older replies read is not shown');
});

test('Recent checks colours each band, and says none have been rolled', () => {
  installFakeDom();
  assert.match(buildRecentChecks([]).textContent, /No checks rolled yet/);
  const row = buildRecentChecks(checkRows([{ who: 'Sai', skill: 'Climb', dc: 14, total: 19, band: 'great' }])).querySelector('.gcheck');
  assert.equal(row.dataset.band, 'great');
  assert.match(row.textContent, /Sai · Climb · vs 14/);
});

test('the Pulse page lays out its boxes and the wording line', () => {
  installFakeDom();
  const page = buildPulsePage(buildGame({ planShown: true }).pulse, { setSetting: () => {} });
  for (const card of ['world-pulse', 'recent-pulses', 'checks', 'check-numbers', 'recent-checks']) assert.ok(page.querySelector(`[data-card="${card}"]`), card);
  assert.match(page.textContent, /Prompts and card › Checks/);
});

test('the Strain and wounds line is worded as the mock writes it', async () => {
  const { checkNumbers } = await import('../../../ui/select/game-numbers.js');
  const strain = values => checkNumbers({ dcEasy: 10, ...values }, null).groups.find(g => g.id === 'strain').summary;
  assert.equal(strain({ strainSpentSteps: 2, strainBadWounds: 1 }), 'Spent: two steps harder · a bad result costs a wound step');
  assert.equal(strain({ strainSpentSteps: 1, strainBadWounds: 3 }), 'Spent: one step harder · a bad result costs three wound steps');
});
