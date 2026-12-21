// The beats of background lives, the parts alone: days read from the draws' marks, the approved lines, the run of tension a quiet moment ends, and the marks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { agoByReply, agoByTurn } from '../../../modules/director/lives/ages.js';
import { consequenceLine, heartLine, returnLine } from '../../../modules/director/lives/beats-lines.js';
import { beatKey, beatStands, dropBeats, markBeat } from '../../../modules/director/lives/beats-marks.js';
import { breatherLine, tenseBefore } from '../../../modules/director/lives/breather.js';
import { LIMITS, goalKey, livesDomain, readLives } from '../../../modules/director/lives/domain.js';
import { isWord } from '../../../modules/world/pulse/effects-parts/word.js';

// Reply 1 (chat place 2) began day 1, reply 10 (place 20) day 30, reply 20 (place 40) day 49; the first mark is from before the chat places were kept.
const marks = [[1, 1], [10, 30, 20], [20, 49, 40]];

test('days ago by NPC State\'s count or by the chat place; before the first mark that can tell, only a least number', () => {
    assert.deepEqual([agoByTurn(20, marks, 50), agoByTurn(12, marks, 50), agoByTurn(1, marks, 50)], [{ days: 1, exact: true }, { days: 20, exact: true }, { days: 49, exact: true }]);
    assert.deepEqual(agoByTurn(1, marks.slice(1), 50), { days: 20, exact: false }, 'not Infinity: the days since the first mark');
    assert.deepEqual([agoByReply(41, marks, 50), agoByReply(25, marks, 50), agoByReply(3, marks, 50)], [{ days: 1, exact: true }, { days: 20, exact: true }, { days: 20, exact: false }]);
    assert.deepEqual([agoByReply(3, [[1, 1]], 50), agoByTurn(null, marks, 50), agoByTurn(3, [], 50)], [{ days: 0, exact: false }, { days: 0, exact: false }, { days: 0, exact: false }]);
});

test('the approved words of each beat', () => {
    assert.equal(consequenceLine({ name: 'Kest', words: 'You took the ledger from the mill.', days: 3, warmth: -2 }, 330), 'Kest has not forgotten what happened 3 days ago: "You took the ledger from the mill". It shows in one thing they say or do toward {{user}}, cooler for it; nobody explains it at length, and the scene goes on.');
    assert.equal(consequenceLine({ name: 'Kest', teller: 'Oren', words: 'You pulled Kest from the river', days: 12, warmth: 3 }, 330), 'Oren has heard from Kest what happened 12 days ago: "You pulled Kest from the river". It shows in one thing they say or do toward {{user}}, warmer for it; Kest does not appear, and nobody explains it at length.');
    assert.match(consequenceLine({ name: 'Oren', words: 'You broke the lock', days: 2, warmth: 0 }, 330), /toward \{\{user\}\}; nobody/);
    assert.equal(returnLine({ name: 'Kest', days: 23, exact: true, asks: false }), 'Kest, whom {{user}} last saw 23 days ago, turns up in passing where {{user}} is: a greeting, a word or a nod, then they go about their business unless {{user}} keeps them. Nobody explains it at length.');
    assert.equal(returnLine({ name: 'Kest', days: 20, exact: false, asks: true }), 'Word comes that Kest, whom {{user}} last saw 20 or more days ago, has been asking after {{user}}. One line tells it; Kest does not appear.');
    assert.equal(heartLine({ name: 'Kest', goal: 'Buy back the mill.', why: 'tie', other: 'Oren', present: true }, 330), 'Kest has had a change of heart: their goal, "Buy back the mill", no longer holds them, because of Oren. Show it in passing, in one thing they say or do; nobody explains it at length. Then write their new goal as a change line.');
    assert.equal(heartLine({ name: 'Kest', goal: 'buy back the mill', why: 'lived', present: false }, 330), 'Away from here, Kest has had a change of heart: their goal, "buy back the mill", no longer holds them, after the setback they met. Kest does not appear; only write their new goal as a change line.');
    assert.match(heartLine({ name: 'Kest', goal: 'x', why: 'wants', present: false }, 330), /, from wants of their own\. /);
    assert.equal(breatherLine(), 'A quiet moment, if the scene allows it: nothing need press for now. The scene may rest with one small calm thing of the place, a sound, a smell, the light or the weather; nothing new needs to begin.');
});

test('every line keeps to the pulse\'s room, whatever the words and names', () => {
    const words = `the "bell" that ${'rang on and on '.repeat(30)}`;
    const name = 'Sister Temiwa of the Long Stair at Highma';
    for (const line of [consequenceLine({ name, teller: name, words, days: 30, warmth: 1 }, 330), consequenceLine({ name, words, days: 30, warmth: -1 }, 330), heartLine({ name, goal: words, why: 'tie', other: name, present: true }, 330), heartLine({ name, goal: words, why: 'lived', present: false }, 330), returnLine({ name, days: 999, exact: false, asks: false })]) {
        assert.ok(line.length <= 330, `${line.length}: ${line}`);
    }
});

test('a run of tension: the last of a fight, a run of requests one of them held back for danger, or five replies each with a request or a word (a quiet moment not one of them)', () => {
    const r = (kind, skipped) => ({ at: 0, kind, ...(skipped ? { skipped } : {}), text: '' });
    const asked = r('SKIP', 'asked');
    const danger = { rows: { rd_1: { person: 'npc_a', note: 'n', day: 1, turn: 4, out: 'held:danger' }, rd_0: { person: 'npc_a', note: 'n', day: 1, turn: 3, out: 'missed' } } };
    const cases = [
        [[r('CALM'), r('SKIP', 'fight')], null, true], [[r('SKIP', 'fight'), r('CALM')], null, false], [[r('CALM'), asked], danger, true], [[r('CALM'), asked], null, false],
        [[asked, asked, r('PERSON_NEWS'), asked, asked], null, true], [[asked, asked, asked, asked], null, false], [[asked, r('BREATHER'), asked, asked, asked], null, false],
        [[r('CALM'), asked, asked, asked, asked, asked], { rows: { rd_1: { ...danger.rows.rd_0 } } }, true], [[], null, false],
        [[r('CALM'), asked, asked], { rows: { ...danger.rows, rd_2: { ...danger.rows.rd_0, turn: 5, out: 'told' } } }, true], [[r('CALM'), asked], { rows: { ...danger.rows, rd_2: { ...danger.rows.rd_0, turn: 5, out: 'told' } } }, false],
        [[r('CALM'), asked], { rows: { ...danger.rows, rd_2: { ...danger.rows.rd_0, turn: 5, out: 'told', own: true } } }, true],
    ];
    for (const [before, ready, tense] of cases) assert.equal(tenseBefore(before, isWord, ready), tense, JSON.stringify(before.map(e => e.skipped ?? e.kind)));
});

// A ctx over a lives draft: the paths marked `within` are kept.
const draftCtx = slice => { const within = []; return { within, ctx: { draft: () => slice, ifThere: (domain, path) => within.push(`${domain}${path}`) } }; };

test('marks: a hash of what it was about, ids alone; over the room the ones that no longer stand go first, then the oldest', () => {
    assert.match(beatKey('c', 'npc_kest', 4, 'you took the ledger'), /^c_[0-9a-f]{8}$/);
    assert.equal(beatKey('r', 'npc_kest', 4), beatKey('r', 'npc_kest', 4));
    const slice = { ...livesDomain.initial(), now: [{ day: 50, seed: 's', marks }] };
    const { ctx, within } = draftCtx(slice);
    for (let n = 0; n < LIMITS.beats + 2; n += 1) markBeat(ctx, beatKey('h', n), n);
    assert.equal(Object.keys(slice.beats).length, LIMITS.beats);
    assert.deepEqual(Object.values(slice.beats).sort((a, b) => a - b).slice(0, 2), [2, 3]);
    assert.equal(within.length, 2);
    assert.deepEqual(livesDomain.validate(slice), []);
    const gone = beatKey('h', 20);
    markBeat(ctx, beatKey('h', 'new'), 99, key => key !== gone);
    assert.equal(Object.hasOwn(slice.beats, gone), false, 'the one that no longer stands went, not the oldest');
    assert.equal(Object.hasOwn(slice.beats, beatKey('h', 2)), true);
});

test('at a draw: someone from before stands until seen again, a change of heart while the goal and its row hold, something you did thirty days', () => {
    const npcs = { npc_kest: { lastSeenTurn: 4, goal: 'buy back the mill' }, npc_oren: { lastSeenTurn: 30, goal: 'copy the rite' } };
    const rows = { lv_00000001: { person: 'npc_kest', day: 20, goal: goalKey('buy back the mill'), how: 'headway' }, lv_00000002: { person: 'npc_oren', day: 21, goal: goalKey('mend the roof'), how: 'setback' } };
    const kest = beatKey('r', 'npc_kest', 4), oren = beatKey('r', 'npc_oren', 12), heart = beatKey('h', 'npc_kest', goalKey('buy back the mill')), changed = beatKey('h', 'npc_oren', goalKey('mend the roof'));
    const beats = { [kest]: 1, [oren]: 13, [heart]: 14, [changed]: 15, c_00000001: 12, c_00000002: 21 };
    const slice = { rows, told: {}, now: [{ day: 50, seed: 's', marks }], beats: { ...beats } };
    const { ctx } = draftCtx(slice);
    const lives = readLives(slice);
    dropBeats(ctx, slice, lives, beatStands({ npcs, lives, day: 61 }));
    assert.deepEqual(Object.keys(slice.beats).sort(), [kest, heart, 'c_00000002'].sort(), 'Kest still away, his goal held; Oren seen since, his goal changed; counted 12 began day 30: 31 days old on day 61');
});

test('the domain takes the beats and the marks with a chat place, and a slice made before either', () => {
    assert.deepEqual(livesDomain.validate({ rows: {}, told: {}, now: [{ day: 3, seed: 's', marks: [[1, 1], [2, 3, 9]] }] }), []);
    assert.deepEqual(livesDomain.validate({ rows: {}, told: {}, now: null, beats: { x_00000000: 1, c_0000000z: 2, h_00000001: 'a' } }).length, 3);
    assert.equal(livesDomain.validate({ rows: {}, told: {}, now: [{ day: 3, seed: 's', marks: [[1, 1, 2, 3]] }] }).length, 1);
});

test('Diagnostics: the Background lives line adds the beats told, in counts, once any was', async () => {
    const { selectDiagnostics } = await import('../../../ui/select/diagnostics.js');
    const line = lives => selectDiagnostics({ director: { lives } }).director[0];
    assert.equal(line({ moved: 3, told: 1, did: 0, before: 0, heart: 0 }), 'Background lives: on. 3 people moved on, 1 told.');
    assert.equal(line({ moved: 3, told: 1, did: 2, before: 1, heart: 1 }), 'Background lives: on. 3 people moved on, 1 told. Also told: 2 of what you did, 1 from before, 1 change of heart.');
});
