// The days before the world's start date in a prologue under the rule mark `prologueNews` (`newsOnly`): the pack's events and templates come and are told, and leave nothing
// behind; on the start date the world is the pack's start, plus what the story did and the events the pack dates before it.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { runDays } from '../../../../modules/world/daily/step.js';
import { drawWith, world } from './helpers.js';
import { open } from '../open/open-host.helpers.js';

const START = 100;
const JANUARY = 1;
const calendar = { months: [{ name: 'One', days: 400 }], leapYears: false, start: null };
const event = (id, extra = {}) => ({ id, kind: 'one-off', certainty: 'possible', chance: '50% per season', severity: 'minor', where: ['Oakhollow'], ends_when: 'instant', summary: `${id} happens`, ...extra });
const fair = event('fair', { kind: 'recurring', cooldown: '5 days', effects: { set: ['peace@Town: until cleared'], powers: { Crown: 5 }, scores: { Stability: 7 }, facts: [{ id: 'fair-held', text: 'A fair was held.' }] } });
const ids = journal => journal.map(entry => entry.by);

/** A run told only before `START` (`newsOnly: false`: as a chat from before the mark), from day 1; `hits` as in `drawWith`. */
function run(w, { newsOnly = true, hits = {}, table = {}, ...rest } = {}) {
    const self = { state: null, table, journal: [], warnings: [], log: [] };
    self.to = today => {
        const out = runDays({ state: self.state, table: self.table, world: w, today, seed: 'told', draw: drawWith({ hits }), holdUntil: START, newsOnly, ...rest });
        Object.assign(self, { state: out.daily, table: out.conditions });
        for (const key of ['journal', 'warnings', 'log']) self[key].push(...out.report[key]);
        return self;
    };
    return self.to(JANUARY);
}
const story = (name, ref, since, scope = 'place') => ({ [`${name}@${ref}`]: { name, scope, ref, since: since * 1440, fadesAt: null, why: 'told so', by: 'narrator', rev: 0 } });

test('an event and a template before the start are told, each time they come, and change no score, power, condition or fact', () => {
    const riot = { template: 'riot', scope: 'place', severity: 'minor', reach: 'local', where: { kinds: ['city'] }, sets: ['unrest@place: until cleared'], cooldown: '5 days', summary: 'A riot in {place}.' };
    const hits = { fair: [10, 20], 'template:riot': [12] };
    const w = world({ events: [fair], templates: [riot] });
    const now = run(w, { hits }).to(99);
    assert.deepEqual(now.journal.map(entry => [entry.by, entry.day, entry.fired === true]), [['fair', 10, true], ['fair', 10, false], ['template:riot', 12, false], ['fair', 20, true], ['fair', 20, false]]);
    assert.deepEqual([now.state.standings, now.state.facts, now.state.anchors, now.table], [{ 'power:Crown': 0, 'score:Stability': 0 }, {}, {}, {}]);
    // A chat from before the mark keeps what they did.
    const old = run(w, { hits, newsOnly: false }).to(99);
    assert.deepEqual(old.state.standings, { 'power:Crown': 10, 'score:Stability': 14 });
    assert.ok(old.table['peace@Town'] && old.table['unrest@Fenmouth'] && old.state.facts['fair-held']);
    assert.equal('newsOnly' in old.state, false);
});

test('a template that would end a condition the story set is not told before the start, and answers it from then on', () => {
    const peace = { template: 'peace-made', scope: 'place', severity: 'minor', reach: 'local', where: { kinds: ['city'] }, needs: ['unrest@place'], clears: ['unrest@place'], cooldown: '5 days', summary: 'Order returns to {place}.' };
    const w = world({ templates: [peace] });
    const table = { ...story('unrest', 'Fenmouth', 1) };
    const now = run(w, { hits: { 'template:peace-made': [10, 40, 101] }, table }).to(START);
    assert.deepEqual([ids(now.journal), Object.keys(now.table)], [[], ['unrest@Fenmouth']]);
    now.to(101);
    assert.deepEqual([ids(now.journal), Object.keys(now.table)], [['template:peace-made'], []]);
});

test('an event that hangs on the player\'s own holding counts when it comes before the start: not told as lapsed, and not again', () => {
    const charter = event('charter', { window: { after: 'fact:pc-holding-founded + 10 days', within: '30 days' }, effects: { scores: { Stability: 3 } } });
    const w = world({ events: [charter] });
    const now = run(w, { hits: { charter: [60, 102] }, marks: { anchors: { 'fact:pc-holding-founded': [45] } } }).to(START + 40);
    assert.deepEqual(now.journal.filter(entry => entry.fired).map(entry => [entry.by, entry.day]), [['charter', 60]]);
    assert.equal(now.journal.some(entry => /^Lapsed/.test(entry.text)), false);
    assert.equal(now.state.standings['score:Stability'], 0);
});

test('nobody is moved or killed before the start', () => {
    const cast = [{ id: 'mira', name: 'Mira', kind: 'figure', canDieUnmet: true, start: { place: 'Town' } }, { id: 'oren', name: 'Oren', kind: 'figure', start: { place: 'Town' } }];
    const flood = event('flood', { effects: { set: ['fallen@Town: until cleared'], cast: [{ who: 'mira', died: true }, { who: 'oren', location: 'Fenmouth', from: 'anywhere', until: 'permanent' }] } });
    const now = run(world({ events: [flood], cast }), { hits: { flood: [10] } }).to(START);
    assert.ok(ids(now.journal).includes('flood'));
    assert.deepEqual(now.state.cast, {});
    const out = runDays({ world: world({ events: [flood], cast }), today: 1, seed: 'told', draw: () => 0, holdUntil: START, newsOnly: true }).report;
    assert.deepEqual([out.moves, out.deaths, out.released], [[], [], []]);
});

test('on the start date the step stands as in a chat that starts there, and goes on the same: a happening of the years before can come, with its effects', () => {
    const siege = event('siege', { severity: 'major', ends_when: { for: '50 days' }, effects: { set: ['unrest@Oakhollow'], on_end: { powers: { Crown: -9 } } } });
    const later = event('later', { kind: 'chain-stage', requires: ['stage:siege'] });
    const w = world({ events: [fair, siege, later], startWorld: { set: ['grain-dear@Valegard: 30 days'], facts: ['begun'] } });
    const hits = { fair: [98, 101], siege: [80, 102], later: [90, 103] };
    const early = run(w, { hits }).to(99);
    assert.equal(early.state.events.siege.state, 'active');
    assert.equal(early.state.events.later?.fired, undefined, 'a stage that waits on another event does not come before the start');
    early.to(START);
    const { prologue, newsOnly, ...state } = early.state;
    const there = runDays({ world: w, today: START, seed: 'told', draw: drawWith({ hits }) });
    assert.deepEqual([prologue, newsOnly], [START, true]);
    assert.deepEqual([state, early.table], [there.daily, there.conditions]);
    assert.deepEqual(early.journal.filter(entry => entry.by === 'siege').map(entry => [entry.day, entry.text]), [[80, 'siege happens'], [START, 'Ended: siege happens']], 'one under way is told as ended, so its news does not stay open');
    early.to(105);
    const on = runDays({ state: there.daily, table: there.conditions, world: w, today: 105, seed: 'told', draw: drawWith({ hits }) });
    assert.deepEqual([{ ...early.state, prologue: undefined, newsOnly: undefined }, early.table], [{ ...on.daily, prologue: undefined, newsOnly: undefined }, on.conditions]);
    assert.deepEqual([early.state.events.siege.fired, early.state.events.later.fired, early.state.standings['power:Crown']], [102, 103, 5]);
});

test('an event the pack dates before the start has happened: its facts stay, nothing else of it does, the stage that follows it counts too, and neither comes again', () => {
    const dated = { calendar };
    const edict = event('edict', { requires: ['date:0-1-21'], effects: { powers: { Crown: 4 }, set: ['peace@Town: until cleared'], facts: [{ id: 'edict-read', text: 'The edict was read.' }] } });
    const answer = event('answer', { kind: 'chain-stage', requires: ['stage:edict'], effects: { scores: { Stability: 3 }, facts: [{ id: 'edict-answered', text: 'It was answered.' }] } });
    const plain = event('plain', { effects: { facts: [{ id: 'plain-fact', text: 'No date.' }] } });
    const days = Array.from({ length: 200 }, (_, n) => n + 1);
    const now = run(world({ events: [edict, answer, plain] }), { ...dated, hits: { edict: days, answer: days, plain: [30, 110] } }).to(99);
    const first = now.state.events.edict.fired;
    assert.ok(first > 1 && first < START, String(first));
    now.to(120);
    assert.deepEqual(Object.entries(now.state.facts).map(([id, fact]) => [id, fact.day]), [['edict-read', first], ['edict-answered', first + 1], ['plain-fact', 110]]);
    assert.ok(now.state.anchors['fact:edict-read'] && now.state.anchors['fired:edict']);
    assert.deepEqual([now.state.standings, now.table], [{ 'power:Crown': 0, 'score:Stability': 0 }, {}]);
    assert.deepEqual(now.journal.filter(entry => entry.fired).map(entry => [entry.by, entry.day]), [['edict', first], ['answer', first + 1], ['plain', 30], ['plain', 110]]);
});

test('an event the pack dates before the start that is still under way on it goes on, and its end leaves only its facts too', () => {
    const vigil = event('vigil', { requires: ['date:0-1-21'], ends_when: { for: '50 days' }, effects: { on_end: { powers: { Crown: -9 }, facts: [{ id: 'vigil-over', text: 'The vigil ended.' }] } } });
    const now = run(world({ events: [vigil] }), { calendar, hits: { vigil: [80] } }).to(START);
    assert.equal(now.state.events.vigil.state, 'active');
    now.to(140);
    assert.deepEqual([now.state.events.vigil.ended, now.state.facts['vigil-over'].day, now.state.standings['power:Crown']], [130, 130, 0]);
});

test('an event that waits for the start is not told before it', () => {
    const waiting = [event('asks', { requires: ['start'] }), event('opens', { chance: '50% over the window', window: { after: 'start', within: '60 days' } })];
    const now = run(world({ events: waiting }), { calendar, hits: { asks: [10, 110], opens: [10, 110] } }).to(START - 1);
    assert.deepEqual(now.journal, []);
    assert.deepEqual(now.to(140).journal.filter(entry => entry.fired).map(entry => [entry.by, entry.day]).sort(), [['asks', 110], ['opens', 110]]);
});

test('what the story sets stays, and a happening before the start does not clear it; a condition the pack starts with stands as the pack writes it', () => {
    const calm = event('calm', { effects: { clear: ['unrest@Oakhollow', 'peace@Town'] } });
    const w = world({ events: [calm], startWorld: { set: ['unrest@Oakhollow: 10 days'], facts: [] } });
    const marks = { anchors: { 'learned:mira/oath': [5] } };
    const now = run(w, { hits: { calm: [10] }, marks, table: { ...story('unrest', 'Oakhollow', 1), ...story('peace', 'Town', 1) } }).to(99);
    assert.deepEqual(Object.keys(now.table).sort(), ['peace@Town', 'unrest@Oakhollow']);
    now.to(START);
    assert.deepEqual([now.table['unrest@Oakhollow'].since, now.table['unrest@Oakhollow'].fadesAt, now.table['unrest@Oakhollow'].by], [START * 1440, (START + 10) * 1440, 'code']);
    assert.equal(now.table['peace@Town'].by, 'narrator');
    assert.deepEqual(now.state.anchors['learned:mira/oath'], [5]);
});

test('an open template before the start is told in its own words, waits for no answer and is not applied; from the start on it waits as before', () => {
    const w = world({ templates: [open('feud', { chance: '50% per season', where: { kinds: ['city'] }, per: 'region per 10 days', cooldown: '10 days' })] });
    const hits = { 'template:feud': [10, 20, 30, 40, 50, 60, START + 1] };
    const now = run(w, { hits }).to(99);
    assert.deepEqual(now.journal.map(entry => [entry.day, entry.text]), [10, 20, 30, 40, 50, 60].map(day => [day, 'A feud near Fenmouth.']), 'all of one long step, with no limit of four');
    assert.deepEqual([now.state.pending, now.table, now.warnings], [undefined, {}, []]);
    now.to(START);
    assert.equal(now.state.slots, undefined);
    now.to(START + 1);
    assert.equal(now.state.pending.length, 1);
});

test('one step over the start date gives what many steps give, also in a world with no start state and in a first step that lands past it', () => {
    const hits = { fair: [10, 40, 70, 99, 104, 120] };
    for (const startWorld of [undefined, { set: ['unrest@Oakhollow: 10 days'], facts: ['begun'] }]) {
        const w = world({ events: [fair, event('opening', { certainty: 'set-in-motion', window: { after: 'start', within: '1 day' }, effects: { scores: { Stability: 1 } } })], ...(startWorld ? { startWorld } : {}) });
        const one = run(w, { hits }).to(130);
        const many = run(w, { hits });
        for (let day = 2; day <= 130; day += 1) many.to(day);
        assert.deepEqual([one.state, one.table, one.journal], [many.state, many.table, many.journal]);
        assert.deepEqual([one.state.start, one.state.events.opening.fired, one.state.standings['score:Stability']], [START, START, 15]);
        const past = runDays({ world: w, today: 130, seed: 'told', draw: drawWith({ hits }), holdUntil: START, newsOnly: true });
        assert.deepEqual([past.daily, past.conditions], [one.state, one.table]);
    }
});
