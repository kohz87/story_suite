// One long made-up story with background lives on: 160 replies over some two months, twelve people who come and go (some for weeks), deeds that move trust or
// affection, things seen, world news now and then (the narrator tells some, holds some back for danger and forgets some), and a narrator who writes a new
// goal when asked. It prints how often each word of the people you know came, what
// they store, and holds the spacing. Then what the beats cost to work out on a reply in a larger story.
import test from 'node:test';
import assert from 'node:assert/strict';
import { folk, livesSuite, person } from './helpers/lives-suite.js';
import { steady } from './helpers/steady-random.js';
import { setPersonaReader } from '../../modules/time/tracker/initiative.js';
import { beatView } from '../../modules/director/lives/beat-read.js';
import { comesBack } from '../../modules/director/lives/consequence.js';
import { fromBefore } from '../../modules/director/lives/from-before.js';
import { changeOfHeart } from '../../modules/director/lives/heart.js';
import { tenseBefore } from '../../modules/director/lives/breather.js';
import { isWord } from '../../modules/world/pulse/effects-parts/word.js';
import { normalizeName } from '../../modules/people/core/core-text.js';

const REPLIES = 160;
// Fifty more met at the start and never seen again, each with ten memories that moved them: what the beats read on every reply in a larger story.
const CROWD = Array.from({ length: 50 }, (_, n) => `Folk${String(n).padStart(2, '0')}`);
const remembered = name => {
    const memories = Array.from({ length: 10 }, (_, k) => `Astra and ${name} met at the fair number ${k}`);
    return { memories, memoryStamps: Object.fromEntries(memories.map((text, k) => [normalizeName(text), { m: 2 + k, v: [{ meter: 'trust', amount: 2 }] }])) };
};
const PEOPLE = [['Oren', 'copy the old rite'], ['Kest', 'buy back the mill'], ['Temiwa', 'find her sister'], ['Dace', 'win the river race'], ['Ilse', 'cure the fever'],
    ['Bram', 'sell the boat'], ['Marta', 'bury her brother'], ['Joss', 'learn to read'], ['Wren', 'map the marsh'], ['Hale', ''], ['Pell', 'keep the toll'], ['Sorrel', '']];
// Who is there, five replies each: some come round often, some once in a long while.
const SCENES = [['Oren', 'Kest'], ['Temiwa', 'Bram'], ['Oren', 'Dace'], ['Kest', 'Ilse'], ['Joss', 'Oren'], ['Marta', 'Bram'], ['Oren', 'Ilse'], ['Kest', 'Wren'], ['Hale', 'Temiwa'], ['Oren', 'Joss']];
const DEEDS = ['Astra paid the debt she owed', 'Astra broke her promise to come back', 'Astra took the purse from the table', 'Astra stood up for them at the gate'];
const PLACES = ['mill', 'granary', 'tower', 'chapel', 'ferry', 'orchard', 'smithy', 'archive', 'barracks', 'causeway', 'lighthouse', 'stockade', 'quay', 'bridge', 'gate', 'well'];
const ANSWERS = ['tell', 'hold', 'tell', 'forget', 'hold'];
// What the narrator writes to the news it was asked for (the same reply again: the test host writes the reply and the prompt in one go): told, held back for
// danger, or passed over.
function answer(s, asks) {
    const news = /Then write: ~ news (\w+) \|/.exec(s.tail());
    if (!news) return null;
    const how = ANSWERS[asks.length % ANSWERS.length];
    asks.push(how);
    if (how === 'forget') return { text: 'The talk is of the weather.', line: null };
    if (how === 'hold') return { text: 'Steel rings out in the alley.', line: '~ held news | why: danger' };
    const name = s.host.head().domains.chronicle.events[news[1]].summary.replace(/\.$/, '');
    return { text: `"${name}," someone says.`, line: `~ news ${news[1]} | quote: "${name}"` };
}
const kindsOf = s => s.host.store.receipts().map(item => item.receipt).filter(receipt => receipt.type === 'director.pulse').map(receipt => receipt.data.skipped ? `SKIP:${receipt.data.skipped}` : receipt.data.kind);
const WORDS = { PERSON_NEWS: 'peoplesNews', SMALL_SIGN: 'signs', CLUE: 'clues', CONSEQUENCE: 'somethingYouDid', RETURN: 'someoneFromBefore', HEART: 'changeOfHeart', BREATHER: 'quietMoment' };

test('160 replies with background lives on: how often each word came and the room it takes', { timeout: 180000 }, t => steady(async () => {
    const s = await livesSuite({ records: folk(PEOPLE.map(([name, goal]) => person(name, goal))), news: true, settings: { 'tracker.maxJump': 60 } });
    const asks = [];
    setPersonaReader(() => 'Astra');
    t.after(() => setPersonaReader(null));
    const graph = { version: 1, edges: [['oren', 'kest'], ['dace', 'temiwa'], ['ilse', 'joss'], ['wren', 'hale'], ['marta', 'bram']].map(([a, b]) => ({ aId: `npc_${a}`, bId: `npc_${b}`, aToB: 'old friend', bToA: 'old friend' })), unresolved: [] };
    await s.write({ graph, count: 0 });
    const day = Math.floor(s.minutes() / 1440);
    let heart = null;
    for (let i = 0; i < REPLIES; i += 1) {
        // (Pell and Sorrel are met at the start and seen again only once in a long while)
        const who = [...SCENES[Math.floor(i / 5) % SCENES.length], ...(i % 80 < 3 ? ['Pell'] : []), ...(i % 120 < 3 ? ['Sorrel'] : [])];
        if (i % 10 === 4) await s.happen(`ev_story${String(i / 10 | 0).padStart(3, '0')}`, { name: `The ${PLACES[i / 10 | 0]} burns · June ${i}, 1200`, summary: `The ${PLACES[i / 10 | 0]} of Bluewatch burns to the ground.`, daysAgo: 1 });
        const lines = [...(i % 6 === 5 ? [`~ time +${i % 18 === 5 ? 3 : 1}d`] : []), `~ npc ${who[0]} | trust: up | why: a kind word`];
        if (i % 7 === 2) lines.push(`~ npc ${who[1]} | ${i % 14 === 2 ? 'trust: down' : 'affection: up'} | impact: meaningful | why: ${DEEDS[(i / 7 | 0) % DEEDS.length]} ${i}`);
        if (i % 11 === 6) lines.push(`~ know ${who[0]} | about: Astra | fact: Astra drew a knife in the market ${i} | how: saw`);
        if (heart) { lines.push(`~ npc ${heart} | goal: start again somewhere new`); heart = null; }
        s.stand(who);
        await s.tell('The story goes on.', lines);
        const own = answer(s, asks);
        if (own) {
            await s.host.swipe(`${own.text}\n\n<Changes>\n${[...lines, ...(own.line ? [own.line] : [])].join('\n')}\n</Changes>`);
            await s.adapter.ticked();
        }
        await s.write();
        heart = /(?:Away from here, )?(\w+) has had a change of heart/.exec(/World this reply: [^\n]*/.exec(s.tail())?.[0] ?? '')?.[1] ?? null;
    }
    assert.deepEqual(s.problems(), []);
    assert.ok(s.same(), 'a rebuild gives the same story');

    const kinds = kindsOf(s);
    const count = kind => kinds.filter(one => one === kind).length;
    const bytes = value => Buffer.byteLength(JSON.stringify(value ?? null));
    const lives = s.lv();
    // What each reply writes in the lives domain (the draws and the marks of what was told), as stored with the replies.
    const replies = s.host.ctx.chat.map(message => message.extra?.storySuite).filter(entry => entry?.ops);
    const livesOps = replies.map(entry => entry.ops.filter(op => op.path.startsWith('/domains/lives/')).reduce((sum, op) => sum + bytes(op), 0));
    const rhythm = {
        replies: REPLIES, days: Math.floor(s.minutes() / 1440) - day, newsAsked: asks.length, newsHeldForDanger: asks.filter(how => how === 'hold').length,
        ...Object.fromEntries(Object.entries(WORDS).map(([kind, name]) => [name, count(kind)])),
        pulseOwnEvents: kinds.filter(kind => !kind.startsWith('SKIP:') && !isWord({ kind }) && kind !== 'CALM').length, pulseCalm: count('CALM'), pulseSkipped: kinds.filter(kind => kind.startsWith('SKIP:')).length,
        stored: { livesPerReply: Math.round(livesOps.reduce((sum, n) => sum + n, 0) / Math.max(1, livesOps.length)), livesAtTheEnd: bytes(lives), beats: bytes(lives.beats), marks: bytes(lives.now) },
    };
    t.diagnostic(JSON.stringify(rhythm, null, 1));

    // (a change of heart only once that person's news was told, before a draw takes the row away: rare, none in this story; someone from before is due here
    // only within eight replies of something you did, so none comes either; director-beats.test.js has both)
    for (const name of Object.values(WORDS).filter(name => !['signs', 'clues', 'changeOfHeart', 'someoneFromBefore'].includes(name))) assert.ok(rhythm[name] > 0, name);
    assert.ok(bytes(lives.beats) <= 24 * 20 + 2, 'the marks keep to their room');
    // Spacing: never two words within two replies; within four only news of someone after a sign or a quiet moment.
    const at = kinds.flatMap((kind, i) => (isWord({ kind }) ? [[i, kind]] : []));
    for (let n = 1; n < at.length; n += 1) {
        const [[was, before], [now, kind]] = [at[n - 1], at[n]];
        assert.ok(now - was > 2, `${before} then ${kind} ${now - was} apart`);
        if (now - was <= 4) assert.ok(kind === 'PERSON_NEWS' && ['SMALL_SIGN', 'CLUE', 'BREATHER'].includes(before), `${before} then ${kind} ${now - was} apart`);
    }
    // The beats of background lives (not the quiet moment) more than eight replies apart.
    const beats = at.filter(([, kind]) => ['CONSEQUENCE', 'RETURN', 'HEART'].includes(kind));
    for (let n = 1; n < beats.length; n += 1) assert.ok(beats[n][0] - beats[n - 1][0] > 8, `${beats[n - 1][1]} then ${beats[n][1]} ${beats[n][0] - beats[n - 1][0]} apart`);
}));

test('what the beats cost on a reply with 62 people, 50 of them with ten memories that moved them', { timeout: 60000 }, t => steady(async () => {
    const s = await livesSuite({ records: folk([...PEOPLE.map(([name, goal]) => person(name, goal)), ...CROWD.map(name => person(name, 'see the sea', remembered(name)))]) });
    setPersonaReader(() => 'Astra');
    t.after(() => setPersonaReader(null));
    await s.write({ graph: { version: 1, edges: CROWD.slice(1).map((name, n) => ({ aId: `npc_${CROWD[n].toLowerCase()}`, bId: `npc_${name.toLowerCase()}`, aToB: 'cousin', bToA: 'cousin' })), unresolved: [] }, count: 0 });
    await s.reply([], ['Oren', 'Kest', ...CROWD]);
    await s.pass(3, ['Oren', 'Kest']);
    for (let i = 0; i < 3; i += 1) await s.reply();
    // All of them worked out on the last state with nothing that stops them early, as the pulse does when no word was told for a while; people.list asked
    // again each time (the pulse asks it once for every source, news of someone's too): at most what they add to a reply.
    const state = s.host.head();
    const tools = { ctx: { read: name => state.domains[name], draft: () => ({}) }, query: (name, args) => s.host.sdk.query(name, args), payload: { word: 1, lives: 1, beats: 1, persona: 'Astra' }, clock: state.domains.director.time.minutes };
    const results = state.domains.director.pulse[0].results;
    const ROUNDS = 100;
    const started = performance.now();
    for (let n = 0; n < ROUNDS; n += 1) {
        const view = beatView(tools);
        comesBack(view, 'CONSEQUENCE', 330); fromBefore(view, 'RETURN'); changeOfHeart(view, 'HEART', 330); tenseBefore(results, isWord, state.domains.ready);
    }
    const ms = (performance.now() - started) / ROUNDS;
    t.diagnostic(`the beats worked out: ${ms.toFixed(3)} ms a reply`);
    assert.ok(ms < 5, `${ms} ms`);
}));
