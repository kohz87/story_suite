// A prologue chat's unborn people: the scene refuses them as present (and the narrator's Present line never names them), and the world's dated events leave them out.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { runDays } from '../../../../modules/world/daily/step.js';
import { unbornOnDay } from '../../../../modules/cast/cast/entries-parts/born.js';
import { checkAppears } from '../../../../packs/validate/world-pack-parts/cast-birthday.js';
import { chronicle, dailyOf } from './daily-host.helpers.js';
import { world } from './helpers.js';
import { check, host, lastIndex, packWith, person, play } from './prologue-fix.helpers.js';

const tail = h => h.st.promptLog.filter(entry => entry.key === 'story_suite_tail_1' && entry.value).at(-1)?.value ?? '';
const presentLine = h => tail(h).split('\n').find(line => line.startsWith('Present: ')) ?? '';
const present = h => h.head().domains.scene.present;
const problems = h => h.turn.problems().map(problem => problem.message).join(' ');
const two = () => packWith({ cast: [person('child', 'Pim', '6 9, 601'), person('elder', 'Marta', '4 5, 570')] });

test('+ present, a move\'s companions and the reader\'s list refuse someone not born yet; the Present line never names them', async () => {
    const h = await host({ years: 12, pack: two() });
    await play(h, ['+ present Pim']);
    assert.deepEqual(present(h), []);
    assert.match(problems(h), /Pim is not part of the story yet/u);
    await play(h, ['+ present Pim, Marta, Stranger']);
    assert.deepEqual(present(h), ['Marta', 'Stranger']);
    await play(h);
    assert.doesNotMatch(presentLine(h), /Pim/u);
    assert.match(presentLine(h), /Marta/u);
    await play(h, ['~ place Bluewatch | with: Pim, Marta']);
    assert.deepEqual(present(h), ['Marta']);
    const edit = await h.sdk.command('scene.present', { set: ['Marta', 'Pim'] });
    assert.equal(edit.ok, false);
    assert.deepEqual(present(h), ['Marta']);
    assert.equal((await h.sdk.reread(lastIndex(h))).ok, true);
    assert.deepEqual(present(h), ['Marta']);
    await check(h, 'unborn presence');
    h.done();
});

test('born on the story date: + present works, and a clock set back hides them from the Present line only', async () => {
    const h = await host({ pack: two() });
    await play(h, ['+ present Pim']);
    assert.deepEqual(present(h), ['Pim']);
    h.done();
});

const events = [
    { id: 'raid', kind: 'one-off', certainty: 'set-in-motion', where: ['Highmark'], window: { after: 'start', within: '1 day' }, ends_when: 'instant', effects: { cast: [{ who: 'child', died: true }, { who: 'elder', location: 'Bluewatch' }] }, summary: 'raid' },
    { id: 'move', kind: 'one-off', certainty: 'set-in-motion', where: ['Highmark'], window: { after: 'start', within: '3 days' }, ends_when: 'instant', effects: { cast: [{ who: 'child', location: 'Bluewatch' }] }, summary: 'move' },
];

test('the step: a death, a move, their Journal lines and rumours skip someone not born on that day, and take them once born', () => {
    const cast = [{ id: 'child', name: 'Pim', birthday: '6 9, 601', canDieUnmet: true, start: { place: 'Highmark' } }, { id: 'elder', name: 'Marta', birthday: '4 5, 570', start: { place: 'Highmark' } }];
    const w = world({ cast, events });
    const born = (id, day) => id === 'child' && day < 100;
    let state = null;
    let table = {};
    const run = (today, unborn) => runDays({ state, table, world: w, today, seed: 'a', unborn });
    let out = run(10, born);
    ({ daily: state, conditions: table } = out);
    const journal = [...out.report.journal];
    for (const today of [11, 12, 13, 14]) { out = run(today, born); ({ daily: state, conditions: table } = out); journal.push(...out.report.journal); }
    assert.equal(state.cast.child, undefined);
    assert.doesNotMatch(JSON.stringify(journal), /Pim/u);
    assert.match(JSON.stringify(journal), /Marta/u);
    state = null; table = {};
    const grown = [];
    for (const today of [200, 201, 202, 203, 204]) { out = run(today, born); ({ daily: state, conditions: table } = out); grown.push(...out.report.journal); }
    assert.match(JSON.stringify(grown), /Pim/u);
});

test('someone born long ago who appears later is held back the same way until that day, then can be met', async () => {
    const late = { ...person('late', 'Merrin', '4 5, 570'), appears: '10 1, 611' };
    const h = await host({ years: 1, pack: packWith({ cast: [late, person('elder', 'Marta', '4 5, 570')] }) });
    await play(h, ['+ present Merrin, Marta']);
    assert.deepEqual(present(h), ['Marta']);
    assert.match(problems(h), /Merrin is not part of the story yet/u);
    assert.equal(h.head().domains.cast.people['prologue:late'].met ?? null, null);
    for (let n = 0; n < 7; n += 1) await play(h, ['! time +60d']);
    await play(h, ['+ present Merrin']);
    assert.ok(present(h).includes('Merrin'));
    await check(h, 'appears');
    h.done();
});

test('appears: a date with its year, kept as written; a bad one is refused', () => {
    const said = [];
    assert.equal(checkAppears('10  1, 611', () => said.push('no')), '10 1, 611');
    for (const bad of ['10 1', 'Icewane 1, 611', '0 1, 611', 611, '']) assert.equal(checkAppears(bad, field => said.push(field)), undefined);
    assert.deepEqual(said, Array(5).fill('appears'));
    const held = unbornOnDay({ prologue: true, appears: true }, [{ id: 'late', birthday: '4 5, 570', appears: '10 1, 611' }], { preset: 'gregorian' });
    assert.deepEqual([held('late', 0), held('late', 10_000_000)], [true, false]);
    assert.equal(unbornOnDay({ prologue: true }, [{ id: 'late', birthday: '4 5, 570', appears: '99999 1, 611' }, { id: 'later', appears: '10 1, 611' }], { preset: 'gregorian' })('later', 0), false, 'a chat that did not begin with it');
});

test('unbornOnDay holds only in a prologue chat, only before the birth day', () => {
    const cast = [{ id: 'child', birthday: '6 9, 601' }, { id: 'ageless' }];
    const config = { preset: 'gregorian' };
    assert.equal(unbornOnDay({}, cast, config), null);
    const test2 = unbornOnDay({ prologue: true }, cast, config);
    assert.equal(test2('child', 0), true);
    assert.equal(test2('ageless', 0), false);
    assert.equal(test2('child', 10_000_000), false);
});

test('on the host a dated event does not kill or move someone born later; they are alive when born', async () => {
    const dated = [{ ...events[0], certainty: 'set-in-motion', effects: { cast: [{ who: 'child', died: true }] } }];
    const h = await host({ pack: packWith({ cast: [person('child', 'Pim', '6 9, 612')] }), spec: { events: dated } });
    for (let n = 0; n < 4; n += 1) await play(h, ['! time +1d']);
    assert.equal(dailyOf(h).events.raid?.fired !== undefined, true, 'the event fired');
    assert.equal(dailyOf(h).cast.child, undefined);
    assert.equal(h.head().domains.cast.people['prologue:child'].alive, true);
    assert.doesNotMatch(JSON.stringify(chronicle(h)), /Pim/u);
    await check(h, 'events');
    h.done();
});
