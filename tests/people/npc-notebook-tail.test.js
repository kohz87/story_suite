import test from 'node:test';
import assert from 'node:assert/strict';
import { readySuite, OREN, PAID, RITE } from './helpers/ready-suite.js';
import { person, withBram, BRAM, SECRET, CLUES } from './helpers/notebook-suite.js';
import { redactSentOf } from '../../core/sent/sent.js';

// NPC State follows the Director's secrets notebook (Let people tell their secrets on), the real one: its not-yet-told lines come from director.notebook.lines,
// a made-up secret (nb_) only under the keep-back sentence, told made-up secrets are known to the player (with meters or none) and in the dossier, and the
// event watch never lists one. The secrets are made up as the notebook call stores them (director.notebook.made on the newest reply) and marked told as the
// reader does (director.notebook.mark). Off, nothing changes at all.
const WREN = 'npc_wren';
const FINN = 'npc_finn';
// (made up for a test: a pack's secret is never quoted)
const WREN_SAYS = 'She broke the lighthouse lamp the night the ferry sank.';
const FINN_SAYS = 'He still writes to the wife he told everyone had died.';
const KEEP = 'Lines marked (not yet told) are a person\'s real past: never contradict them or invent another. Keep them back in this reply.';
const REVEAL = `~ reveal Oren | opened: ${RITE} | quote: "The story goes on"`;
// Oren and Sister Temiwa with pack secrets; Bram and Wren here and Finn away, none with a secret of their own or meters.
const cast = ({ bram = {}, wren = {} } = {}) => ({ ...withBram(bram), [WREN]: person(WREN, 'Wren', wren), [FINN]: person(FINN, 'Finn', { present: false }) });

const sid = s => s.host.store.carrierSid(s.host.store.headIndex());
const make = (s, who, text, clues = []) => s.host.sdk.command('director.notebook.made', { sid: sid(s), person: who, text, clues }, { background: true });
const keyOf = (s, who) => Object.entries(s.host.head().domains.notebook?.made ?? {}).find(([, row]) => row.person === who)?.[0];
const mark = (s, who) => s.host.sdk.command('director.notebook.mark', { key: keyOf(s, who), person: who, s: 'told' });
// After a reply: Bram's made-up secret not told yet, Wren's and Finn's told.
async function story(s, who = [BRAM, WREN, FINN]) {
    const says = { [BRAM]: SECRET, [WREN]: WREN_SAYS, [FINN]: FINN_SAYS };
    for (const id of who) assert.equal((await make(s, id, says[id], id === BRAM ? CLUES : [])).ok, true, id);
    for (const id of who.filter(each => each !== BRAM)) assert.equal((await mark(s, id)).ok, true, id);
}
const watch = (s, after) => s.adapter.eventWatch(Object.values(s.delta.records), after ? { after: true } : undefined).map(item => item.note);
const castOpened = (s, name) => (s.host.sdk.query('npc.cast', {}) ?? []).find(row => row.name === name)?.opened.map(note => [note.id, note.title, note.text, note.body ?? '']);
const spy = calls => ([name, part]) => (name !== 'notebook' ? [name, part]
    : [name, { ...part, queries: { ...part.queries, 'director.notebook.lines': (...args) => { calls.push('lines'); return part.queries['director.notebook.lines'](...args); } } }]);

test('off: with the notebook there every prompt, the state and the watch are byte for byte what they are without it, and its lines are never asked', async () => {
    const run = async withBook => {
        const calls = [];
        const s = await readySuite({ on: false, records: cast(), edit: withBook ? spy(calls) : entry => (entry[0] === 'notebook' ? null : entry) });
        await s.say(['~ npc Oren | trust: +1']);
        await s.swipe([REVEAL.replace('The story goes on', 'Another way')]);
        await s.say([]);
        await s.cont(' On.');
        const made = withBook ? (await make(s, BRAM, SECRET)).ok : false;
        const rows = s.host.sdk.query('npc.cast', {});
        // (each run draws its own record ids and world seed)
        const state = JSON.stringify(s.host.head()).replace(/\b(rc|sw|rd)_[a-z0-9]+/g, 'id').replace(/"worldSeed":"\w+"/, '');
        return { prompts: JSON.stringify(s.host.st.promptLog.map(entry => [entry.key, entry.value])), state, watch: JSON.stringify([watch(s), watch(s, true)]), cast: JSON.stringify(rows), lines: calls.length, made };
    };
    const [was, now] = [await run(false), await run(true)];
    assert.equal(now.lines, 0, 'nothing asks the notebook for its lines while the switch is off');
    assert.equal(now.made, false, 'and it keeps no made-up secret');
    // (compared one by one with no diff printed: the state holds the secrets' text)
    for (const key of ['prompts', 'state', 'watch', 'cast']) assert.ok(now[key] === was[key], `${key} differ`);
    assert.match(was.prompts, /may come out/);
});

test('on, with a request: the notebook\'s lines under the keep-back sentence, a made-up one among them; told made-up secrets are known, with meters or none; all hidden in What\'s sent', async () => {
    const asks = [];
    const s = await readySuite({ asks, records: cast() });
    await s.say([]);
    await story(s);
    asks.push({ person: 'npc_oren', note: RITE });
    await s.say([]);
    assert.deepEqual(s.host.sdk.query('director.ready.asked', {}), { person: 'npc_oren', note: RITE });
    const tail = s.tail();
    assert.ok(tail.includes(`${KEEP}\nOren (not yet told, paid): ${OREN[1].text}`), 'the asked one aside, Oren\'s next is listed by the id a ~ reveal takes');
    assert.ok(tail.includes(`Bram (not yet told, ${keyOf(s, BRAM)}): ${SECRET}`), 'someone here with no meters');
    assert.match(tail, /Sister Temiwa \(not yet told, veil\)/);
    assert.doesNotMatch(tail, /not yet told, rite\)/);
    assert.ok(tail.includes(`Wren, known to the player now; may come out: ${WREN_SAYS}`), 'told, here, with no meters');
    assert.doesNotMatch(tail, /writes to the wife/, 'someone not here is not told');
    assert.doesNotMatch(tail, /may come out, |story truly earns it/);
    const redact = redactSentOf(s.host.registry);
    const shown = redact('npc-state-delta', redact('story-director', Object.values(s.sent()).join('\n')));
    assert.doesNotMatch(shown, /brother's boat|steward paid|forged the last rite/);
    assert.ok(shown.includes('Bram: 1 hidden note'));
});

test('on: someone with no meters is here by the scene\'s list first, by their dossier\'s mark only with no list; the dead and the away never', async () => {
    const tailOf = async (bram, lines, wren = {}) => {
        const asks = [];
        const s = await readySuite({ asks, records: cast({ bram, wren }) });
        await s.say([]);
        await story(s, [BRAM, WREN]);
        await s.say(lines);
        asks.push({ person: 'npc_oren', note: RITE });
        await s.say([]);
        return s.tail();
    };
    const line = s => s.includes(`(not yet told, nb_`) && s.includes(`: ${SECRET}`);
    assert.ok(line(await tailOf({}, [])), 'no list: his mark decides');
    assert.ok(!line(await tailOf({}, ['+ present Oren'])), 'a stale mark: the scene lists Oren alone');
    assert.ok(line(await tailOf({ present: false }, ['+ present Oren', '+ present Bram'])), 'in the scene\'s list, his mark not set');
    assert.ok(!line(await tailOf({ present: false }, [])), 'away');
    assert.ok(!line(await tailOf({}, ['~ npc Bram | died | how: He drowned off the harbour wall.'])), 'dead, marked here');
    assert.ok(!line(await tailOf({ present: false }, ['+ present Bram', '~ npc Bram | died | how: He drowned off the harbour wall.'])), 'dead, in the scene\'s list');
    assert.doesNotMatch(await tailOf({}, [], { present: false }), /lighthouse lamp/, 'a told one of someone away');
});

test('on, with no request: today\'s sentence with the pack lines only, a made-up secret never offered for a ~ reveal; the listed id is the one a ~ reveal opens', async () => {
    const s = await readySuite({ trust: { Oren: 12 }, records: cast() });
    await s.say([REVEAL]);
    await story(s, [BRAM]);
    await s.say([]);
    assert.equal(s.now().why, 'wait');
    const tail = s.tail();
    assert.match(tail, /Keep it back unless the story truly earns it/);
    assert.match(tail, /Oren \(not yet told, paid\)/);
    assert.doesNotMatch(tail, /nb_|brother's boat/);
    await s.say([`~ reveal Oren | opened: paid | quote: "The story goes on"`]);
    assert.deepEqual(s.told(), [RITE, PAID], 'its gate shut, the listed one is earned');
    // (set aside: the first is passed over, the tail and the ~ reveal both go on to the next)
    const aside = await readySuite({ trust: { Oren: 12 }, records: cast() });
    await aside.say([]);
    // (as the Secrets section sends it: the row's own target and key)
    const rite = aside.host.sdk.query('director.notebook.rows', {}).find(row => row.key === RITE);
    assert.equal((await aside.host.sdk.command('npc.open', { name: rite.target, close: [rite.key] })).ok, true);
    await aside.say([]);
    assert.match(aside.tail(), /Oren \(not yet told, paid\)/);
    await aside.say([`~ reveal Oren | opened: paid | quote: "The story goes on"`]);
    assert.deepEqual(aside.told(), [PAID]);
    assert.equal((await aside.host.sdk.command('npc.open', { name: rite.target, open: [rite.key] })).ok, true, 'Mark revealed');
    assert.deepEqual(aside.told(), [PAID, RITE]);
});

test('the dossier lists a told made-up secret as an opened note with its text, someone here with no meters too; a live one and the pack rows add nothing; off, nothing', async () => {
    const s = await readySuite({ records: cast() });
    await s.say([]);
    await story(s);
    await s.say([]);
    assert.deepEqual(castOpened(s, 'Wren'), [[keyOf(s, WREN), 'A hidden note', 'Opened · with the story', WREN_SAYS]]);
    assert.deepEqual(castOpened(s, 'Bram'), []);
    assert.deepEqual(castOpened(s, 'Oren').filter(row => row[0].startsWith('nb_')), []);
    s.set('ready.on', false);
    assert.deepEqual(castOpened(s, 'Wren'), [], 'off: nothing');
});

test('a request for a made-up secret (the Director\'s own): no not-yet-told line of it, on a Continue too; the event watch lists nothing, before the reply or after it; What\'s sent hides it', async () => {
    const s = await readySuite({ records: cast() });
    await s.say([]);
    await story(s, [BRAM]);
    assert.deepEqual(watch(s), []);
    await s.say([]);
    assert.deepEqual(s.host.sdk.query('director.ready.asked', {}), { person: BRAM, note: keyOf(s, BRAM) });
    const sent = Object.values(s.sent()).join('\n');
    assert.ok(sent.includes(`Bram lets one true thing slip: ${SECRET}`) && sent.includes(`~ told ${keyOf(s, BRAM)} |`), 'the request tells it');
    assert.doesNotMatch(sent, /Bram \(not yet told/, 'the asked one has no line of its own');
    assert.deepEqual(watch(s, true), []);
    const redact = redactSentOf(s.host.registry);
    assert.doesNotMatch(redact('npc-state-delta', redact('story-director', sent)), /brother's boat/);
    await s.cont(' On.');
    const again = Object.values(s.sent()).join('\n');
    assert.ok(again.includes(`Bram lets one true thing slip: ${SECRET}`), 'a Continue asks again');
    assert.doesNotMatch(again, /Bram \(not yet told/);
});
