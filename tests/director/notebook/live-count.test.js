// How many people's secrets are live at once (setting `ready.live`, owner 21 Dec: 3 to 5, three by default; anything else is held to it): secretsOf counts
// them, the world pulse's step stores the count it chose a clue among (`live`, sent only when not three), and a clue is chosen by the stored count.
import test from 'node:test';
import assert from 'node:assert/strict';
import { secretsOf } from '../../../modules/director/notebook/read.js';
import { clueWord } from '../../../modules/director/notebook/clues.js';
import { madeId } from '../../../modules/director/notebook/domain.js';
import { part } from '../../../modules/world/pulse/effects-parts/part.js';

const NAMES = ['Ada', 'Bram', 'Cole', 'Dace', 'Eda', 'Finn'];
const ids = NAMES.map(name => `npc_${name.toLowerCase()}`);
const text = id => `The secret that ${id} keeps from everyone.`;
// Everyone here with a made-up secret, Ada seen most; each one's clue 1 shown at turn 9 but Finn's (not yet due again: clue 2 waits six replies).
const state = (count = 6) => {
    const npcs = Object.fromEntries(ids.slice(0, count).map((id, i) => [id, { id, name: NAMES[i], present: true, seenCount: 20 - i }]));
    const made = Object.fromEntries(ids.slice(0, count).map((id, i) => [madeId(id, text(id)), { person: id, text: text(id), clues: [`${NAMES[i]} keeps rubbing an old scar.`], turn: 1 }]));
    const clues = Object.fromEntries(Object.keys(made).filter(key => made[key].person !== 'npc_finn').map(key => [`${key}#1`, 9]));
    return { domains: { people: { order: Object.keys(npcs), npcs, bonds: {} }, notebook: { made, edits: {}, marks: {}, clues, seen: {} }, ready: { rows: {}, now: [{ at: 4, turn: 10 }], news: {}, signs: {} } } };
};
const query = () => [];
const liveOf = (live, count) => secretsOf(state(count), query, { clues: false, ...(live === undefined ? {} : { live }) }).filter(row => row.live).length;

test('three live by default; 3, 4 or 5 as set; anything else held to 3..5', () => {
    assert.deepEqual([undefined, 3, 4, 5].map(live => liveOf(live)), [3, 3, 4, 5]);
    assert.deepEqual([2, 0, -1, 6, 99, 4.5, '4', null, NaN].map(live => liveOf(live)), [3, 3, 3, 5, 5, 3, 3, 3, 3]);
    assert.equal(liveOf(5, 4), 4, 'never more than there are');
    assert.deepEqual(secretsOf(state(), query, { clues: false, live: 5 }).filter(row => row.live).map(row => row.name), NAMES.slice(0, 5), 'the best first');
});

test('the pulse step carries the count only with clues and only when it is not three; out of range is held', () => {
    const view = settings => ({ state: { domains: { director: {} } }, chat: { length: 5 }, settings: () => settings });
    const payload = settings => part.hooks.beforeGenerate(view(settings), {}).commands[0].payload;
    assert.equal(Object.hasOwn(payload({ secrets: true }), 'live'), false, 'three by default: the bytes as before');
    assert.equal(Object.hasOwn(payload({ secrets: true, live: 3 }), 'live'), false);
    assert.deepEqual([4, 5, 9, 1].map(live => payload({ secrets: true, live }).live), [4, 5, 5, undefined]);
    assert.equal(Object.hasOwn(payload({ secrets: false, news: true, live: 5 }), 'live'), false, 'no clues, no count');
    assert.equal(payload({ secrets: true, live: 4 }).clues, 1);
});

test('a clue is chosen among the live secrets the step stored: Eda, fifth, only with live 5 while the four before her wait', () => {
    const five = state(5);
    const draft = {};
    const ctx = { read: name => five.domains[name], draft: name => (draft[name] ??= structuredClone(five.domains[name])) };
    const word = live => clueWord({ ctx, query, payload: { clues: 1, talk: 1, ...(live ? { live } : {}) }, at: 4, kind: 'CLUE' });
    // (Ada..Dace's clue 1 was shown, clue 2 not due; Eda, fifth, has had no clue)
    five.domains.notebook.clues = Object.fromEntries(Object.entries(five.domains.notebook.clues).filter(([key]) => five.domains.notebook.made[key.split('#')[0]].person !== 'npc_eda'));
    assert.equal(word(), null, 'three live: Eda is not, so no clue');
    assert.equal(word(4), null);
    const shown = word(5);
    assert.equal(shown.kind, 'CLUE');
    assert.equal(five.domains.notebook.made[shown.of.split('#')[0]].person, 'npc_eda');
    assert.equal(shown.of.endsWith('#1'), true);
});
