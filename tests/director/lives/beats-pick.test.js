// Whom the beats of background lives pick, through beatView over a made-up state: a change of heart only after that goal's news was told and naming only
// someone shown; the same deed held by two people comes back once; someone from before turns up only in {{user}}'s town; and a mark laid on a base saved
// without the beats (a sealed base, a savepoint from before them) still applies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, rebaseOps } from '../../../core/ops.js';
import { beatView } from '../../../modules/director/lives/beat-read.js';
import { byReader, comesBack } from '../../../modules/director/lives/consequence.js';
import { goalKey, livesDomain } from '../../../modules/director/lives/domain.js';
import { fromBefore } from '../../../modules/director/lives/from-before.js';
import { changeOfHeart } from '../../../modules/director/lives/heart.js';
import { normalizeName } from '../../../modules/people/core/core-text.js';
import { wordEntry } from '../../../modules/world/pulse/effects-parts/word.js';

const DAY = 1440;
const npc = (name, extra = {}) => ({ name, goal: '', memories: [], memoryStamps: {}, ...extra });
// One reply's tools over `npcs`, `lives`, the people list `rows` (id, name, present, location) and `ties` ([[a, b]]); `place` the scene's place.
function tools({ npcs, lives, rows, ties = [], place = 'Bluewatch', persona = 'Astra', day = 40, bonds = {} }) {
    const answers = {
        'people.list': rows.map(row => ({ present: false, aliases: [], ...row })), 'people.ties': ties.map(([aId, bId]) => ({ aId, bId })),
        'scene.place': { name: place }, 'director.away': [], 'packs.content': [],
    };
    const slices = { lives, people: { npcs, turn: 9, bonds: { npcs: bonds } } };
    return { ctx: { read: name => slices[name], draft: () => lives, ifThere: () => {} }, query: name => answers[name] ?? null, payload: { lives: 1, beats: 1, persona }, clock: day * DAY + 60 };
}
const slice = (seed, extra = {}) => ({ ...livesDomain.initial(), now: [{ day: 40, seed, marks: [[1, 1, 2]] }], ...extra });
const seeds = n => Array.from({ length: n }, (_, i) => `seed${i}`);

test('a change of heart: only once its news was told; it names only someone shown', () => {
    const goal = goalKey('buy back the mill');
    const rows = { lv_00000002: { person: 'npc_kest', day: 25, since: 20, goal, how: 'setback' } };
    const npcs = { npc_kest: npc('Kest', { goal: 'buy back the mill' }), npc_mara: npc('Mara', { leaveOut: true }), npc_astra: npc('Astra'), npc_oren: npc('Oren') };
    const people = [{ id: 'npc_kest', name: 'Kest' }, { id: 'npc_mara', name: 'Mara' }, { id: 'npc_astra', name: 'Astra' }, { id: 'npc_oren', name: 'Oren' }];
    const heart = (told, ties, seed) => changeOfHeart(beatView(tools({ npcs, lives: slice(seed, { rows, told }), rows: people, ties })), 'HEART', 330)?.line ?? null;
    assert.equal(heart({}, [], 's'), null, 'its news not told yet: a new goal would take it away');
    const told = { lv_00000002: 6 };
    const lines = seeds(40).map(seed => heart(told, [['npc_kest', 'npc_mara'], ['npc_astra', 'npc_kest']], seed));
    assert.ok(lines.every(line => /^Away from here, Kest has had a change of heart/.test(line) && !/because of/.test(line)), 'tied only to someone left out and to the reader\'s own character: never "because of"');
    const named = new Set(seeds(40).map(seed => /because of (\w+)/.exec(heart(told, [['npc_kest', 'npc_mara'], ['npc_kest', 'npc_oren'], ['npc_astra', 'npc_kest']], seed))?.[1]).filter(Boolean));
    assert.deepEqual([...named], ['Oren']);
});

test('the same deed held by two people (a memory of one, a sighting of another) comes back once', () => {
    const deed = 'Astra broke the lock of the mill';
    const npcs = {
        npc_kest: npc('Kest', { memories: [deed], memoryStamps: { [normalizeName(deed)]: { m: 5, v: [{ meter: 'trust', amount: -2 }] } } }),
        npc_oren: npc('Oren'),
    };
    const bonds = { npc_oren: { knows: JSON.stringify([{ about: 'Astra', fact: deed, how: 'saw', day: 36, r: 'rp_1' }]) } };
    const lives = slice('s', { now: [{ day: 40, seed: 's', marks: [[1, 1, 2], [3, 36, 4]] }] });
    const rows = [{ id: 'npc_kest', name: 'Kest', present: true }, { id: 'npc_oren', name: 'Oren', present: true }];
    const first = comesBack(beatView(tools({ npcs, lives, rows, bonds })), 'CONSEQUENCE', 330);
    assert.match(first.line, /has not forgotten what happened 4 days ago: "Astra broke the lock of the mill"/);
    first.mark();
    assert.equal(Object.keys(lives.beats).length, 1);
    assert.equal(comesBack(beatView(tools({ npcs, lives, rows, bonds })), 'CONSEQUENCE', 330), null, 'the other one holding it does not bring it back again');
});

test('something you did: only what the reader\'s character did; a person\'s own confession or deed, or someone else\'s, never comes back', () => {
    // (Kest's memories each moved trust by 2, four days ago; Oren saw each fact, about Astra, four days ago)
    const pick = (memory, fact) => {
        const npcs = { npc_kest: npc('Kest', { memories: memory ? [memory] : [], memoryStamps: memory ? { [normalizeName(memory)]: { m: 5, v: [{ meter: 'trust', amount: 2 }] } } : {} }), npc_oren: npc('Oren'), npc_bran: npc('Old Brannock') };
        const bonds = fact ? { npc_oren: { knows: JSON.stringify([{ about: 'Astra', fact, how: 'saw', day: 36, r: 'rp_1' }]) } } : {};
        const lives = slice('s', { now: [{ day: 40, seed: 's', marks: [[1, 1, 2], [3, 36, 4]] }] });
        const rows = [{ id: 'npc_kest', name: 'Kest', present: true }, { id: 'npc_oren', name: 'Oren', present: true }, { id: 'npc_bran', name: 'Old Brannock', present: false }];
        return /"([^"]+)"/.exec(comesBack(beatView(tools({ npcs, lives, rows, bonds })), 'CONSEQUENCE', 330)?.line ?? '')?.[1] ?? null;
    };
    for (const own of ['He told Astra he cannot see after dark', 'Told Astra about the sealed letter', 'Kest let Astra know his hearing is failing']) assert.equal(pick(own), null, own);
    assert.equal(byReader('Corin waded in at the ford', 'Sir Corin Vale'), true, 'a word of the persona\'s name, not a title');
    assert.equal(byReader('Sir Kest waded in', 'Sir Corin'), false);
    for (const did of ['Astra pulled Kest from the river', 'At the ford, Astra waded in for him', '{{user}} paid his debt', 'You broke the lock of the mill', 'Astra\'s lie cost him the mill']) assert.equal(pick(did), did, did);
    assert.equal(pick(null, 'broke the lock of the mill'), 'broke the lock of the mill', 'a sighting is said of its about, the reader\'s character');
    for (const other of ['Kest sold the mill to a stranger', 'Brannock took her on', 'Brannock\'s boy hid the key']) assert.equal(pick(null, other), null, other);
    // (what another told or confided: another person of the cast named, or a told, confided, confessed, admitted or secret word; the one who holds it may be named)
    for (const told of ['Astra kept Oren\'s secret about the boat', 'Astra paid what Brannock owed the miller', 'Astra kept quiet about what she was told', 'Astra confided her fear of the dark to him', 'Astra admitted the debt was hers']) assert.equal(pick(told), null, told);
    for (const did of ['Astra pulled Kest from the river', 'Astra kept the old mill standing']) assert.equal(pick(did), did, `${did}: the holder, or a title ("Old Brannock") alone`);
    // (the trial's memories, with the reader's character Astra and the holder Kest: the deed comes back, the confidences do not)
    const deed = 'Astra felt out a sprung cue on Madam\'s hoof that Kest had looked straight at and missed.';
    assert.equal(pick(deed), deed.slice(0, -1), 'the line drops its full stop');
    for (const told of ['Astra asked about her pay during the watch and she told him her secret plan for Brannock\'s wagons.', 'Astra sat with him in the night, and he confided that he wants Oren to have his two back wagons.', 'Astra pulled his weight on the drovers\' trail, and Brannock told him where the wagons would be for two nights.']) assert.equal(pick(told), null, told);
    assert.equal(pick(null, 'he hid the key from everyone'), 'he hid the key from everyone', 'a pronoun of a fact about the reader is the reader');
});

test('someone from before turns up only when their home or last known place is in {{user}}\'s town; else word comes that they ask after {{user}}', () => {
    const asked = /^Word comes that Kest, whom \{\{user\}\} last saw 39 days ago, has been asking after/;
    const forms = (place, record = {}, location = null) => new Set(seeds(30).map(seed => {
        const npcs = { npc_kest: npc('Kest', { lastSeenTurn: 1, ...record }) };
        const line = fromBefore(beatView(tools({ npcs, lives: slice(seed), rows: [{ id: 'npc_kest', name: 'Kest', location }], place })), 'RETURN').line;
        return asked.test(line) ? 'asks' : /^Kest, whom .+ turns up in passing where \{\{user\}\} is/.test(line) ? 'here' : line;
    }));
    assert.deepEqual([...forms('Bluewatch', {}, 'Bluewatch / The mill')].sort(), ['asks', 'here'], 'last known in the town: either');
    assert.deepEqual([...forms('Bluewatch', { homeBase: 'Bluewatch' }, 'Rivermouth')].sort(), ['asks', 'here'], 'at home in the town: either');
    assert.deepEqual([...forms('Bluewatch', { homeBase: 'Rivermouth' }, 'Rivermouth / The quay')], ['asks'], 'elsewhere: only word of them');
    assert.deepEqual([...forms('Bluewatch')], ['asks'], 'no place known: only word of them');
});

test('a mark laid on a base saved without the beats (a sealed base, a savepoint from before them) still applies on replay', () => {
    const base = { domains: { lives: { rows: {}, told: {}, now: null } } };
    const mark = [{ op: 'add', path: '/domains/lives/beats/h_0000000a', value: 7 }];
    assert.throws(() => apply(base, mark), undefined, 'as written, it has nowhere to go');
    const scratch = name => (name === 'lives' ? livesDomain.scratch : []);
    const { ops } = rebaseOps(base, mark, { scratch, replayed: true });
    const after = apply(base, ops);
    assert.deepEqual(after.domains.lives.beats, { h_0000000a: 7 });
    assert.deepEqual(livesDomain.validate(after.domains.lives), []);
});

test('beats more than eight replies apart by their own marks, past the few results the pulse keeps; news of someone is not held', () => {
    const KINDS = ['PERSON_NEWS', 'SMALL_SIGN', 'CONSEQUENCE', 'RETURN', 'HEART'];
    const sources = has => KINDS.map(kind => () => (has.includes(kind) ? { kind, line: `${kind} line.`, mark: () => {} } : null));
    const calm = Array.from({ length: 6 }, (_, at) => ({ at, kind: 'CALM', text: '' }));
    // (NPC State's count is 9 before this reply: it is reply 10)
    const pick = (beats, has = ['RETURN']) => wordEntry(calm, tools({ npcs: {}, lives: slice('s', { beats }), rows: [] }), sources(has))?.kind ?? null;
    assert.equal(pick({ c_00000001: 2 }), null, 'a beat told at reply 2: eight replies back');
    assert.equal(pick({ c_00000001: 1 }), 'RETURN', 'told at reply 1: nine back');
    assert.equal(pick({ c_00000001: 2 }, ['PERSON_NEWS', 'RETURN']), 'PERSON_NEWS');
    assert.equal(pick({}), 'RETURN');
});
