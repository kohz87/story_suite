// The pulse's beats of the people you know (modules/world/pulse/effects-parts/word.js): the kinds take turns, keep their spacing, a quiet moment follows a run
// of tension, and with the switch off every roll is byte for byte the one it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../../../../core/commands/rng.js';
import { pulseCommand, resultsOf } from '../../../../modules/world/pulse/effects.js';
import { WORD_KINDS, wordEntry } from '../../../../modules/world/pulse/effects-parts/word.js';
import { cutWord, worldLine } from '../../../../modules/world/pulse/effects-parts/lines.js';
import { pulseView } from '../../../../modules/director/screens/director-parts/pulse.js';
import { WORLD, withScene } from '../../time/tracker/initiative.helpers.js';
import { makeState, runCommand, story } from '../../time/tracker/helpers/fake-ctx.js';

const AT = 8;
const NEW = { at: AT, pulse: 2, age: 1, reach: 3, unseen: 1 };
const KINDS = ['PERSON_NEWS', 'SMALL_SIGN', 'CONSEQUENCE', 'RETURN', 'HEART'];
const scene = () => withScene(story(WORLD, makeState()), { present: ['Elula', 'Bram'] });
const run = (state, payload, { seed = 5, sources } = {}) => runCommand(state, (ctx, given) => pulseCommand({ ...ctx, rng: rng(seed) }, given, sources), { ...NEW, ...payload });
const newest = out => resultsOf(out.state.domains.director).at(-1);
const withPulse = (state, results) => ({ ...state, domains: { ...state.domains, director: { ...state.domains.director, pulse: [{ results }] } } });
const results = kinds => kinds.map((kind, i) => (kind.startsWith('SKIP:') ? { at: i, kind: 'SKIP', skipped: kind.slice(5), text: '' } : { at: i, kind, text: '' }));
// Sources that each have a word (`has`: the kinds that do), recording what was marked.
const sources = (has = KINDS, marked = []) => KINDS.map(kind => () => (has.includes(kind) ? { kind, line: `${kind} line.`, mark: () => marked.push(kind) } : null));
const pick = (kinds, has, payload = {}) => wordEntry(results(kinds), { payload }, sources(has))?.kind ?? null;

test('the kinds take turns: after one, the next that has a word, round to the one told', () => {
    const calm = Array(8).fill('CALM');
    assert.equal(pick(calm, KINDS), 'PERSON_NEWS', 'none told yet: news of someone first');
    for (const [i, kind] of KINDS.entries()) assert.equal(pick([kind, ...calm], KINDS), KINDS[(i + 1) % KINDS.length], kind);
    assert.equal(pick(['RETURN', ...calm], ['PERSON_NEWS', 'SMALL_SIGN', 'RETURN']), 'PERSON_NEWS', 'round past the kinds with nothing to tell');
    assert.equal(pick(['RETURN', ...calm], ['RETURN']), 'RETURN', 'only the one told has a word: it again');
    assert.equal(pick(['BREATHER', ...calm], KINDS), 'PERSON_NEWS', 'a quiet moment takes no turn');
});

test('spacing: four replies between words; two after a sign or a quiet moment, and then only news of someone', () => {
    for (const kind of ['PERSON_NEWS', 'CONSEQUENCE', 'RETURN', 'HEART']) {
        assert.equal(pick([kind, 'CALM', 'CALM', 'CALM'], KINDS), null, kind);
        assert.notEqual(pick([kind, 'CALM', 'CALM', 'CALM', 'CALM'], KINDS), null, kind);
    }
    for (const kind of ['SMALL_SIGN', 'BREATHER']) {
        assert.equal(pick([kind, 'CALM'], KINDS), null, kind);
        assert.equal(pick([kind, 'CALM', 'CALM'], KINDS), 'PERSON_NEWS', kind);
        assert.equal(pick([kind, 'CALM', 'CALM'], ['CONSEQUENCE', 'RETURN', 'HEART', 'SMALL_SIGN']), null, `${kind}: no other beat so soon`);
    }
    const marked = [];
    wordEntry(results(['CALM']), { payload: {} }, sources(KINDS, marked));
    assert.deepEqual(marked, ['PERSON_NEWS'], 'one a reply, and only the one told is marked');
});

test('beats eight replies apart: return, consequence and change of heart pass over each other within eight, news, clues and the quiet moment do not', () => {
    const beats = ['CONSEQUENCE', 'RETURN', 'HEART'];
    for (const kind of beats) {
        assert.equal(pick([kind, ...Array(7).fill('CALM')], beats), null, `${kind}: no beat within eight`);
        assert.notEqual(pick([kind, ...Array(8).fill('CALM')], beats), null, `${kind}: one after eight`);
        assert.equal(pick([kind, ...Array(4).fill('CALM')], KINDS), 'PERSON_NEWS', `${kind}: news of someone comes inside the eight`);
        assert.equal(pick([kind, ...Array(4).fill('CALM')], ['SMALL_SIGN', ...beats]), 'SMALL_SIGN', `${kind}: a clue or a sign too`);
        assert.equal(pick([kind, 'CALM', 'CALM', 'CALM', 'CALM', 'SKIP:fight'], beats, { lives: 1, beats: 1 }), 'BREATHER', `${kind}: the quiet moment keeps its four`);
    }
    assert.equal(pick(['RETURN', 'CALM', 'PERSON_NEWS', ...Array(5).fill('CALM')], beats), null, 'a word between them does not shorten the wait');
    assert.equal(pick(['BREATHER', ...Array(4).fill('CALM')], beats), 'CONSEQUENCE', 'a quiet moment is not counted in the eight');
    const late = ['CONSEQUENCE', ...Array(5).fill('CALM'), 'PERSON_NEWS', ...Array(4).fill('CALM')];
    assert.equal(pick(late, ['PERSON_NEWS', 'CONSEQUENCE', 'RETURN']), 'RETURN', 'after news between them, the beat after the last beat comes first');
});

test('a quiet moment: right after a fight, before any other kind; never within four replies of a word; once for the run', () => {
    const lives = { lives: 1, beats: 1 };
    assert.equal(pick(['CALM', 'SKIP:fight'], KINDS, lives), 'BREATHER');
    assert.equal(pick(['PERSON_NEWS', 'CALM', 'CALM', 'SKIP:fight'], KINDS, lives), null, 'it keeps the four replies\' wait');
    assert.equal(pick(['PERSON_NEWS', 'CALM', 'CALM', 'CALM', 'SKIP:fight'], KINDS, lives), 'BREATHER', 'and comes once the wait is over');
    assert.equal(pick(['CALM', 'PERSON_NEWS', 'SKIP:fight'], KINDS, lives), null, 'a word two replies back');
    assert.equal(pick(['CALM', 'SKIP:fight'], KINDS), 'PERSON_NEWS', 'switch off: no quiet moment');
    assert.equal(pick(['CALM', 'SKIP:fight'], KINDS, { lives: 1 }), 'PERSON_NEWS', 'a reply from before the beats (lives: 1 alone): no quiet moment');
    assert.equal(pick(['SKIP:fight', 'BREATHER'], KINDS, lives), null, 'told once');
    assert.equal(pick(['PERSON_NEWS', 'SKIP:asked', 'SKIP:asked', 'SKIP:asked', 'SKIP:asked'], [], lives), 'BREATHER', 'five replies with a request or a word');
    assert.equal(pick(['SKIP:asked', 'SKIP:asked', 'PERSON_NEWS', 'SKIP:asked', 'SKIP:asked'], [], lives), null, 'a word within four replies: not yet');
});

test('a quiet moment through the pulse: its line told, kept as its kind alone, labelled in the history', () => {
    const before = results(['CALM', 'SKIP:fight']).map(entry => ({ ...entry, clock: scene().domains.director.time.minutes }));
    const out = run(withPulse(scene(), before), { word: 1, lives: 1, beats: 1 }, { sources: [] });
    assert.equal(out.ok, true, out.message);
    assert.match(out.result.summary, /^World this reply: A quiet moment, if the scene allows it: nothing need press for now\./);
    assert.equal(out.result.data.shown, 'World this reply: A quiet moment');
    assert.deepEqual([newest(out).kind, newest(out).text], ['BREATHER', '']);
    assert.deepEqual([pulseView(out.state).now.label, pulseView(out.state).now.text], ['A quiet moment', '']);
    assert.deepEqual(Object.values(WORD_KINDS).slice(1, 3), ['A small sign', 'A clue']);
    assert.deepEqual(Object.values(WORD_KINDS).slice(3), ['Something you did comes back', 'Someone from before', 'A change of heart', 'A quiet moment']);
});

test('a beat\'s line keeps {{user}} for the host to fill in; braces and other macros in its words are flattened; a cut never splits it', () => {
    const line = 'Word comes that Kest, whom {{user}} last saw 23 days ago, has been asking after {{user}}. {{char}} said {x}.';
    const told = [() => null, () => null, () => null, () => ({ kind: 'RETURN', line, mark: () => {} })];
    const out = run(scene(), { word: 1, lives: 1, beats: 1 }, { sources: told });
    assert.equal(out.result.summary, 'World this reply: Word comes that Kest, whom {{user}} last saw 23 days ago, has been asking after {{user}}. char said x .');
    assert.equal(cutWord('{{user}} {{user}} {{user}}', 20, { user: true }), '{{user}} {{user}}', 'the room the macro takes back is counted');
    assert.equal(cutWord('ab {{user}}', 5, { user: true }), 'ab', 'never half a macro');
    assert.equal(worldLine('after {{user}}.'), 'World this reply: after user .', 'a roll\'s own text stays plain');
});

test('switch off, or on with nothing to tell: every roll byte-identical to the two kinds alone', () => {
    const both = sources(['PERSON_NEWS', 'SMALL_SIGN']).slice(0, 2).map(() => () => null);
    for (let seed = 1; seed <= 40; seed += 1) {
        for (const payload of [{ word: 1 }, { word: 1, lives: 1 }, { word: 1, lives: 1, beats: 1 }, { word: 1, lives: 1, signs: 1 }]) {
            const was = run(scene(), payload, { seed, sources: both });
            const now = run(scene(), payload, { seed });
            assert.deepEqual([now.result, now.state.domains], [was.result, was.state.domains], `seed ${seed} ${JSON.stringify(payload)}`);
        }
    }
});
