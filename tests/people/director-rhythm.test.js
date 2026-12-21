// One long made-up story with everything on: 120 replies over some thirty story days, eight people who come and go, world events now and then, and a narrator
// who answers most requests, holds some back and forgets some. It prints the rhythm (how often each thing came) and what it cost to store, and holds both to
// what was planned.
import test from 'node:test';
import assert from 'node:assert/strict';
import { folk, livesSuite, person } from './helpers/lives-suite.js';
import { castFrom, castSuite } from './helpers/signs-suite.js';
import { steady } from './helpers/steady-random.js';
import { isWord } from '../../modules/world/pulse/effects-parts/word.js';

const REPLIES = 120;
// [name, goal, trust, secrets]: five with pack secrets (gates at 10 and 25), three without.
const PEOPLE = [['Oren', 'copy the old rite', 12, 2], ['Kest', 'buy back the mill', 12, 2], ['Temiwa', 'find her sister', 5, 2], ['Dace', 'win the river race', 12, 2], ['Ilse', 'cure the fever', 0, 2],
    ['Bram', 'sell the boat', 0, 0], ['Marta', 'bury her brother', 0, 0], ['Joss', 'learn to read', 0, 0]];
const secretsOf = (name, count) => Array.from({ length: count }, (_, n) => ({ id: `${name.toLowerCase()}-${n}`, gate: `meter trust >= ${n ? 25 : 10}`, text: `${name} hid the ${['ledger', 'lantern'][n]} of the ${name} house.` }));
// Who is there, a few replies each: pairs and threes that leave and come back.
const SCENES = [['Oren', 'Kest'], ['Temiwa', 'Bram'], ['Oren', 'Dace', 'Marta'], ['Kest', 'Ilse'], ['Joss', 'Temiwa'], ['Dace', 'Bram'], ['Oren', 'Ilse'], ['Kest', 'Marta', 'Temiwa']];
const NEWS = ['mill', 'granary', 'tower', 'chapel', 'ferry', 'orchard', 'smithy', 'archive', 'barracks', 'causeway', 'lighthouse', 'stockade'];
const ANSWERS = ['tell', 'tell', 'hold', 'tell', 'forget', 'hold', 'tell'];
const BEATS = ['CONSEQUENCE', 'RETURN', 'HEART', 'BREATHER'];

function story(s) {
    const asks = [];
    const tails = [];
    // What the narrator writes to the request it was sent: the line and the words it needs. (The test host writes the reply and the prompt in one go, so the
    // request is the one the Director would send: a swipe of the same reply is asked the same.)
    const answer = () => {
        const secret = /Then write: ~ reveal (.+?) \| opened: (\w+) \|/.exec(s.tail());
        const news = /Then write: ~ news (\w+) \|/.exec(s.tail());
        if (!secret && !news) return null;
        const how = ANSWERS[asks.length % ANSWERS.length];
        asks.push([secret ? 'secret' : 'news', how]);
        if (how === 'forget') return { text: 'The talk is of the weather.', line: null };
        if (how === 'hold') return { text: 'Steel rings out.', line: `~ held ${secret ? secret[1] : 'news'} | why: danger` };
        if (secret) return { text: 'A quiet word about the old house.', line: `~ reveal ${secret[1]} | opened: ${secret[2]} | quote: "A quiet word about the old house"` };
        const name = s.host.head().domains.chronicle.events[news[1]].summary.replace(/\.$/, '');
        return { text: `"${name}," someone says.`, line: `~ news ${news[1]} | quote: "${name}"` };
    };
    return { asks, tails, answer };
}

test('120 replies with everything on: the rhythm and the room it takes', { timeout: 120000 }, t => steady(async () => {
    const cast = PEOPLE.filter(([, , , count]) => count).map(([name, , , count]) => ({ id: name.toLowerCase(), name, secrets: secretsOf(name, count) }));
    const records = folk(PEOPLE.map(([name, goal, , count]) => person(name, goal, count ? { ...castFrom(name.toLowerCase()), secrets: secretsOf(name, count).map(({ id, gate, text }) => ({ packId: id, gate, text, title: id, from: 'pack' })) } : {})));
    const signs = Object.fromEntries(cast.flatMap(({ name, secrets }) => secrets.map(({ id }, n) => [id, `${name} ${n ? 'counts the steps under their breath' : 'keeps one pocket buttoned'}.`])));
    const s = await castSuite({ base: livesSuite, cast, signs, secrets: true, news: true, lives: true, records, trust: Object.fromEntries(PEOPLE.map(([name, , trust]) => [name, trust])) });
    const { asks, tails, answer } = story(s);
    const graph = { version: 1, edges: [['oren', 'kest'], ['dace', 'temiwa'], ['ilse', 'joss']].map(([a, b]) => ({ aId: `npc_${a}`, bId: `npc_${b}`, aToB: 'old friend', bToA: 'old friend' })), unresolved: [] };
    await s.write({ graph, count: 0 });
    const [day] = [Math.floor(s.minutes() / 1440)];
    for (let i = 0; i < REPLIES; i += 1) {
        const who = SCENES[Math.floor(i / 5) % SCENES.length];
        if (i % 10 === 4) await s.happen(`ev_story${String(i / 10 | 0).padStart(3, '0')}`, { name: `The ${NEWS[i / 10 | 0]} burns · June ${i}, 1200`, summary: `The ${NEWS[i / 10 | 0]} of Bluewatch burns to the ground.`, daysAgo: 1 });
        s.stand(who);
        const lines = [...(i % 4 === 3 ? ['~ time +1d'] : i % 4 === 1 ? ['~ time +3h'] : []), `~ npc ${who[0]} | trust: +1`];
        await s.tell('The story goes on.', lines);
        // (asked for something: the same reply again, as the narrator answers it)
        const own = answer();
        if (own) {
            await s.host.swipe(`${own.text}\n\n<Changes>\n${[...lines, ...(own.line ? [own.line] : [])].join('\n')}\n</Changes>`);
            await s.adapter.ticked();
        }
        tails.push(s.tail());
        await s.write();
    }
    assert.deepEqual(s.problems(), []);
    assert.ok(s.same(), 'a rebuild gives the same story');

    const kinds = s.host.store.receipts().map(item => item.receipt).filter(receipt => receipt.type === 'director.pulse').map(receipt => receipt.data.skipped ?? receipt.data.kind);
    const count = test => kinds.filter(test).length;
    const rows = s.rows();
    const outs = (is, out) => rows.filter(row => Boolean(row.event) === is && String(row.out).startsWith(out)).length;
    // The room on each reply: the steps' receipts, and what they and the pulse's words write in the two domains.
    const bytes = value => Buffer.byteLength(JSON.stringify(value));
    const sum = list => list.reduce((all, n) => all + n, 0);
    const mean = list => Math.round(sum(list) / Math.max(1, list.length));
    const replies = s.host.ctx.chat.slice(-2 * REPLIES).map(message => message.extra?.storySuite).filter(entry => entry?.receipts);
    const steps = (entry, test) => entry.receipts.filter(receipt => test.test(receipt.type)).map(bytes);
    const ops = (entry, domain) => entry.ops.filter(op => op.path.startsWith(`/domains/${domain}/`)).map(bytes);
    const asked = replies.map(entry => sum([...steps(entry, /^director\.ready\./), ...ops(entry, 'ready')]));
    const drawn = replies.map(entry => sum([...steps(entry, /^director\.lives\./), ...ops(entry, 'lives')]));
    const draw = drawn.filter((n, i) => steps(replies[i], /^director\.lives\./).length);
    const rowBytes = Math.max(...Object.entries(s.ready().rows).map(bytes));
    const line = /World this reply: ([^\n]*)/;
    const pulseLines = tails.map(tail => line.exec(tail)?.[0] ?? '').filter(text => /now here, has been|has had word|Show this in one sentence/.test(text));
    const rhythm = {
        replies: REPLIES, days: Math.floor(s.minutes() / 1440) - day,
        requests: { secret: asks.filter(([kind]) => kind === 'secret').length, news: asks.filter(([kind]) => kind === 'news').length },
        secrets: { told: outs(false, 'told'), held: outs(false, 'held:'), missed: outs(false, 'missed') }, news: { told: outs(true, 'told'), held: outs(true, 'held:'), missed: outs(true, 'missed'), dropped: Object.values(s.marks()).filter(mark => mark.s === 'dropped').length },
        signs: count(kind => kind === 'SMALL_SIGN' || kind === 'CLUE'), peoplesNews: count(kind => kind === 'PERSON_NEWS'), beats: Object.fromEntries(BEATS.map(kind => [kind, count(one => one === kind)])), draws: draw.length,
        pulseOwnEvents: count(kind => !isWord({ kind }) && !['CALM', 'asked', 'rest', 'jump', 'fight', 'quiet', 'clock'].includes(kind)), pulseCalm: count(kind => kind === 'CALM'), pulseRest: count(kind => ['rest', 'jump', 'clock'].includes(kind)), pulseGaveWay: count(kind => kind === 'asked'),
        storedBytes: { row: rowBytes, requestsPerReply: mean(asked), drawLargest: Math.max(...draw), drawMean: mean(draw), livesPerReply: mean(drawn), perReply: mean(asked) + mean(drawn), stateAtTheEnd: bytes([s.ready(), s.lv()]) },
    };
    t.diagnostic(JSON.stringify(rhythm, null, 1));

    for (const [name, n] of Object.entries({ told: rhythm.secrets.told, newsTold: rhythm.news.told, signs: rhythm.signs, peoplesNews: rhythm.peoplesNews, own: rhythm.pulseOwnEvents })) assert.ok(n > 0, name);
    assert.ok(asks.length <= REPLIES / 3 + 1, `${asks.length} requests`);
    assert.equal(rhythm.pulseGaveWay, asks.length, 'the pulse gave way to each and to nothing else');
    // (a draw spread over time adds three rows where it can: its largest was 1132 bytes before, 1244 since, with the mean no higher)
    assert.ok(rowBytes <= 120 && Math.max(...draw) <= 1300, `${rowBytes}, ${Math.max(...draw)} bytes`);
    assert.ok(Math.max(...pulseLines.map(text => Math.ceil(text.length / 4))) <= 88, 'the pulse\'s line keeps to its room');
    // Four replies between two words; news of someone may come three after a sign or a quiet moment, and a quiet moment after a run of tension.
    const words = kinds.flatMap((kind, i) => (isWord({ kind }) ? [[i, kind]] : []));
    for (let n = 1; n < words.length; n += 1) {
        const [[was, before], [now, kind]] = [words[n - 1], words[n]];
        assert.ok(now - was > 4 || (now - was > 2 && (kind === 'BREATHER' || (kind === 'PERSON_NEWS' && ['SMALL_SIGN', 'CLUE', 'BREATHER'].includes(before)))), `${before} then ${kind}, ${now - was} apart`);
    }
}));
