// Moods move on their three axes (rule mark `moodMoves`; owner, 28 Dec: a new mood word reset them all), and the three together are one mood in words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOOD_STATES, moodReason, moodShown, moodState, moveMood } from '../../modules/people/meters/npc-mood.js';
import { dossiers } from './helpers/pacing-suite.js';
import { moodSuite, recordOf, tailOf } from './relationship-pacing.helpers.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';

const at = (v, a, d) => ({ v, a, d, day: 1, cause: '' });
const people = s => s.host.head().domains.people;
const same = (s, why) => { const live = JSON.stringify(people(s)); s.host.store.rebuild(); assert.equal(JSON.stringify(people(s)), live, why); };
const start = async (extra = {}) => { const s = await moodSuite({ lines: true, ...extra }); await s.setDay(2); return s; };
const axes = mood => [mood.v, mood.a, mood.d];

test('27 moods, each its own word; the furthest axis is the strength', () => {
    const words = MOOD_STATES.flat(2);
    assert.equal(words.length, 27);
    assert.equal(new Set(words).size, 27);
    assert.deepEqual([at(-1, 1, 1), at(-2, 2, 1), at(-3, 3, 3), at(-3, 3, -3), at(3, 3, 3), at(2, 0, 1), at(0, 0, 0)].map(mood => moodState(mood)),
        ['a little angry', 'angry', 'very angry', 'very shaken', 'very thrilled', 'pleased', 'neutral']);
});

test('a move steps the named axes by the size of the moment, on top of what is left, and never past 3', () => {
    const now = { ...at(-1, 1, 0), at: 1440, from: { v: -1, a: 1, d: 0 } };
    assert.deepEqual(axes(moveMood(now, 1440, { said: { v: -1, d: -1 }, tier: 'meaningful' })), [-3, 1, -2]);
    assert.deepEqual(axes(moveMood(now, 1440, { said: { v: 1 }, tier: 'ordinary' })), [0, 1, 0]);
    assert.deepEqual(axes(moveMood(now, 1440, { said: { a: 1 }, tier: 'extreme' })), [-1, 3, 0]);
    // A mood word only pulls toward its numbers.
    assert.deepEqual(axes(moveMood(now, 1440, { toward: { v: 3, a: 0, d: 0 }, tier: 'ordinary' })), [0, 0, 0]);
    // It fades from where it was moved to.
    const moved = moveMood(now, 1440, { said: { a: 1 }, tier: 'major' });
    assert.ok(moveMood(moved, 1440 + 24 * 60, { said: { v: 1 }, tier: 'ordinary' }).a < moved.a);
});

test('the reason is told in the story\'s words, whichever way it was stored', () => {
    assert.deepEqual(['now curt — she counts coins', 'now shaken — mood word not rated', 'trust dropped: Astra lied', 'trust dropped', 'you hid the letter', ''].map(cause => moodReason({ cause })),
        ['she counts coins', '', 'Astra lied', 'trust dropped', 'you hid the letter', '']);
    assert.equal(moodShown({ ...at(0, 0, 0), cause: 'now shaken — mood word not rated' }), 'shaken');
});

test('a line moves the axes it names, tells the reason, and writes the dossier\'s word; replay, Re-read and swipe agree', async () => {
    const s = await start();
    await s.say(['~ npc Oren | feeling: down | energy: up | control: down | impact: meaningful | why: you hid the letter']);
    assert.deepEqual(axes(recordOf(s).mood), [-2, 2, -2]);
    assert.equal(recordOf(s).mood.cause, 'you hid the letter');
    assert.equal(people(s).npcs.npc_oren.mood, 'shaken');
    assert.deepEqual([recordOf(s).meters.trust, recordOf(s).meters.affection], [dossiers().npc_oren.relationship.trust, dossiers().npc_oren.relationship.affection], 'a mood moves no feeling toward you');
    assert.ok(!JSON.stringify(people(s).npcs.npc_oren.memories ?? []).includes('hid the letter'), 'the reason of a mood is no memory');
    assert.ok(tailOf(s).lines.some(line => String(line).startsWith('Moods now: Oren: shaken (you hid the letter). ')));
    const first = JSON.stringify(people(s));
    const at = await s.say(['~ npc Oren | control: up | impact: major | why: the guards came']);
    assert.deepEqual(axes(recordOf(s).mood), [-2, 2, 1], 'the others stay where they were');
    assert.equal(people(s).npcs.npc_oren.mood, 'angry');
    same(s, 'rebuild');
    const live = JSON.stringify(recordOf(s));
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(JSON.stringify(recordOf(s)), live, 'Re-read');
    await s.swipe([]);
    assert.equal(JSON.stringify(people(s)), first, 'a swipe puts the bars back');
    same(s, 'swipe');
});

test('a mood word only pulls toward it; a word nobody knows and a bad direction are problems; an older reply resets as before', async () => {
    const s = await start();
    await s.say(['~ npc Oren | feeling: up | impact: major | why: the good sale']);
    await s.say(['~ npc Oren | mood: alarmed']);
    assert.deepEqual(axes(recordOf(s).mood), [2, 1, -1]);
    const before = JSON.stringify(recordOf(s).mood);
    const original = console.warn; console.warn = () => {};
    try { await s.say(['~ npc Oren | mood: zonked', '~ npc Oren | feeling: sideways']); } finally { console.warn = original; }
    assert.equal(JSON.stringify(recordOf(s).mood), before);
    const old = await start();
    unmarked(old.host, 'moodMoves');
    await old.say(['~ npc Oren | feeling: up | impact: major | why: the good sale', '~ npc Oren | mood: alarmed']);
    assert.deepEqual(axes(recordOf(old).mood), [-2, 3, -2]);
    same(old, 'an older reply');
});

test('trust and mood on one line: the axes it names are the mood, the trust drop adds nothing on top', async () => {
    const s = await start();
    await s.say(['~ npc Oren | trust: down | feeling: down | impact: meaningful | why: Astra lied']);
    assert.deepEqual(axes(recordOf(s).mood), [-2, 0, 0]);
    assert.ok(recordOf(s).meters.trust < dossiers().npc_oren.relationship.trust);
});

test('the moods line asks for its own room only, so it neither lets one more secret in nor pushes one out', async () => {
    const s = await start();
    const tail = room => s.host.registry.module('npc-state-delta').context.tail({ state: s.host.head(), chat: { length: s.host.ctx.chat.length } }, room);
    assert.equal(tail({ extra: 1000 }).extra, undefined, 'no mood, no room asked');
    await s.say(['~ npc Oren | feeling: down | impact: meaningful | why: you hid the letter']);
    const line = tail({ extra: 1000 }).lines.find(text => String(text).startsWith('Moods now: '));
    assert.equal(tail({ extra: 1000 }).extra, Math.ceil(line.length / 4) + 1);
    assert.equal(tail({ extra: 0 }).extra, undefined, 'none left: none asked');
});

test('an older reply stores the words from before; the prompt says today\'s', async () => {
    const s = await start();
    const restore = unmarked(s.host, 'moodWords');
    await s.say(['~ npc Oren | feeling: down | energy: up | control: down | impact: meaningful | why: you hid the letter']);
    restore();
    assert.equal(people(s).npcs.npc_oren.mood, 'frightened');
    assert.ok(tailOf(s).lines.some(line => String(line).startsWith('Moods now: Oren: shaken ')));
    same(s, 'rebuild');
});
