// The pulse gives way (modules/world/pulse/effects-parts/word.js): to the Director's request for this very reply, and to a word of someone you know. Only a
// step that carries `word: 1` does; every other roll is byte for byte the one it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../../../../core/commands/rng.js';
import { pulseCommand, resultsOf } from '../../../../modules/world/pulse/effects.js';
import { isWord } from '../../../../modules/world/pulse/effects-parts/word.js';
import { pulseHook } from '../../../../modules/world/pulse/effects-parts/part.js';
import { pulseView } from '../../../../modules/director/screens/director-parts/pulse.js';
import { WORLD, withScene } from '../../time/tracker/initiative.helpers.js';
import { makeState, runCommand, story } from '../../time/tracker/helpers/fake-ctx.js';

const AT = 8;
const NEW = { at: AT, pulse: 2, age: 1, reach: 3, unseen: 1 };
const scene = () => withScene(story(WORLD, makeState()), { present: ['Elula', 'Bram'] });
const asked = (state, now = {}) => ({ ...state, domains: { ...state.domains, ready: { rows: {}, news: {}, signs: {}, now: [{ at: AT, sid: null, turn: 3, clock: 0, row: 'rd_00000001', ...now }] } } });
const run = (state, payload, { seed = 5, sources, ...host } = {}) => runCommand(state, (ctx, given) => pulseCommand({ ...ctx, rng: rng(seed) }, given, sources), { ...NEW, ...payload }, host);
const word = { kind: 'PERSON_NEWS', line: 'Ann, now here, has been busy.' };
const source = calls => () => ({ ...word, mark: () => { calls.push('told'); } });
const newest = out => resultsOf(out.state.domains.director).at(-1);
const withPulse = (state, results) => ({ ...state, domains: { ...state.domains, director: { ...state.domains.director, pulse: [{ results }] } } });

test('request: Pulse skips and changes nothing', () => {
    const base = scene();
    for (let seed = 1; seed <= 40; seed += 1) {
        const calls = [];
        const out = run(asked(base), { word: 1 }, { seed, sources: [source(calls)], call: type => { calls.push(type); return {}; } });
        assert.deepEqual([out.ok, out.result.summary, out.result.narrate, newest(out).skipped, calls], [true, '', false, 'asked', []]);
        assert.deepEqual({ ...out.state.domains.director, pulse: null }, { ...base.domains.director, pulse: null });
    }
    assert.equal(pulseView(run(asked(base), { word: 1 }).state).now.text, 'gave way to the story');
});

test('only a request for this very reply: not a leftover one, not a reply asked for nothing', () => {
    for (const now of [{ at: AT - 2 }, { sid: 'sw_old' }, { row: null }]) assert.notEqual(newest(run(asked(scene(), now), { word: 1 })).skipped, 'asked', JSON.stringify(now));
});

test('no word flag: rolls byte-identical, request or not; with it and nothing to say, the same roll too', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
        const was = run(scene(), {}, { seed });
        for (const [state, payload] of [[asked(scene()), {}], [scene(), { word: 1 }]]) {
            const now = run(state, payload, { seed });
            assert.deepEqual([now.result, now.state.domains.director], [was.result, was.state.domains.director], `seed ${seed}`);
        }
    }
});

test('a word stands in the roll\'s place: its line told whole, kept as a kind alone; never two within four replies', () => {
    const calls = [];
    const long = { ...word, line: `Ann ${'walks on '.repeat(34)}` };
    const out = run(scene(), { word: 1 }, { sources: [() => null, () => ({ ...long, mark: () => calls.push('told') })] });
    assert.equal(out.ok, true, out.message);
    assert.equal(calls.length, 1);
    assert.ok(out.result.summary.startsWith('World this reply: Ann walks on') && out.result.summary.length > 300);
    assert.equal(out.result.data.shown, 'World this reply: News of someone you know');
    assert.deepEqual(newest(out), { at: AT, clock: scene().domains.director.time.minutes, kind: 'PERSON_NEWS', text: '' });
    assert.deepEqual([pulseView(out.state).now.label, pulseView(out.state).now.text], ['News of someone you know', '']);
    const clock = scene().domains.director.time.minutes;
    const results = kinds => kinds.map((kind, i) => ({ at: i, clock, kind, text: '' }));
    for (const [kinds, told] of [[['PERSON_NEWS', 'CALM', 'CALM', 'CALM'], false], [['PERSON_NEWS', 'CALM', 'CALM', 'CALM', 'CALM'], true], [['SMALL_SIGN', 'CALM'], false], [['SMALL_SIGN', 'CALM', 'CALM'], true]]) {
        assert.equal(newest(run(withPulse(scene(), results(kinds)), { word: 1 }, { sources: [source([])] })).kind === 'PERSON_NEWS', told, kinds.join());
    }
});

test('news of someone and signs take turns: after the one, the other is looked for first', () => {
    const clock = scene().domains.director.time.minutes;
    const results = kind => [kind, 'CALM', 'CALM', 'CALM', 'CALM'].map((name, i) => ({ at: i, clock, kind: name, text: '' }));
    const both = [source([]), () => ({ kind: 'SMALL_SIGN', line: 'Ann hums.', mark: () => {} })];
    for (const [last, next] of [['PERSON_NEWS', 'SMALL_SIGN'], ['SMALL_SIGN', 'PERSON_NEWS'], ['CALM', 'PERSON_NEWS']]) assert.equal(newest(run(withPulse(scene(), results(last)), { word: 1 }, { sources: both })).kind, next, last);
    const soon = ['SMALL_SIGN', 'CALM', 'CALM'].map((name, i) => ({ at: i, clock, kind: name, text: '' }));
    assert.equal(isWord(newest(run(withPulse(scene(), soon), { word: 1 }, { sources: [() => null, both[1]] }))), false, 'two after a sign only news of someone may come, no second sign');
    assert.equal(newest(run(withPulse(scene(), results('PERSON_NEWS')), { word: 1 }, { sources: [source([]), () => null] })).kind, 'PERSON_NEWS', 'no sign to show: the news again');
});

test('fight, rest, jump, quiet: no word', () => {
    const base = scene();
    const clock = base.domains.director.time.minutes;
    const before = [{ at: 1, clock: clock - 10, kind: 'CALM', text: '' }];
    const foes = { dataModules: { active: { f: { hash: 'h' } }, pins: { h: { definition: { role: 'foes' } } }, instances: { f: { chat: { fields: { foe1: 'Cutpurses', count1: 2, hurt1: 3 } } } } } };
    const rested = { dataModules: { instances: { x: { chat: { fields: { 'rested-at': clock - 5 } } } } } };
    const also = (state, domains) => ({ ...state, domains: { ...state.domains, ...domains } });
    const states = {
        fight: also(withPulse(base, before), foes), rest: also(withPulse(base, before), rested), jump: withPulse(base, [{ ...before[0], clock: clock - 400 }]),
        quiet: also(base, { director: { ...base.domains.director, pulseQuiet: [{ on: true }] } }),
    };
    for (const [why, state] of Object.entries(states)) {
        const calls = [];
        const out = run(state, { word: 1 }, { sources: [source(calls)] });
        assert.deepEqual([newest(out).skipped, out.result.summary, calls], [why, '', []], why);
    }
});

test('the before-reply step carries the flag only while a switch of the Director\'s is on', () => {
    const view = settings => ({ state: scene(), chat: { length: 4 }, feature: () => true, settings: () => ({ mode: 'lively', ...settings }) });
    const payload = settings => pulseHook(view(settings), { type: 'normal' }).commands[0].payload;
    assert.equal('word' in payload({}), false);
    assert.equal('word' in payload({ secrets: false, news: false, lives: false }), false);
    // (a new reply's step asks for a clue; `signs: 1` is an older reply's, whose step re-reads as it was)
    for (const on of [{ secrets: true }, { news: true }]) assert.deepEqual([payload(on).word, 'lives' in payload(on), payload(on).clues, 'signs' in payload(on)], [1, false, on.secrets ? 1 : undefined, false]);
    assert.deepEqual([payload({ lives: true }).word, payload({ lives: true }).lives, payload({ lives: true }).beats], [1, 1, 1]);
});
