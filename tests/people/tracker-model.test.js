// The separate tracking model on the real host with NPC State: what it is asked, what it writes, a quick send, a failed call, and replay == live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assistSections } from '../../core/capture.js';
import { staticParts } from '../../core/prompt-parts/static.js';
import { bindTracker } from '../../core/tracker/switch.js';
import { ersveilLines } from './helpers/ersveil-lines.js';

const FEATURES = { 'story-block.chatter': true, 'story-block.choices': true };
const until = async (check, why) => { for (let i = 0; i < 200; i += 1) { if (check()) return; await new Promise(resolve => setTimeout(resolve, 10)); } assert.fail(why); };
const snap = s => JSON.stringify(s.people());
const quiet = t => t.mock.method(console, 'warn', () => {});
const staticText = s => staticParts(s.host.registry).map(part => part.text).join('\n');

async function rig(answer, core = { trackerOn: true }) {
    const calls = [];
    const s = await ersveilLines({ features: FEATURES, core, callModel: async (...args) => { calls.push(args); return typeof answer === 'function' ? answer(calls.length) : answer; } });
    bindTracker({ people: () => ({ rules: 'RULES for {{user}}', context: 'CONTEXT', dossiers: 'DOSSIERS' }) });
    return { s, calls, close: () => { bindTracker({ people: null }); s.close(); } };
}
const START = ['Rain at Bluewatch Village.', ['~ place Bluewatch Village', '+ present Torka']];
const stored = (s, at) => assistSections(s.host.ctx.chat[at].mes);

test('off (the default): the narrator is taught the people lines and no call is made', async t => {
    quiet(t);
    const { s, calls, close } = await rig('none', {});
    try {
        await s.say(...START);
        assert.match(staticText(s), /~ npc Name \| trust: up/);
        assert.match(staticText(s), /~ chatter Name:/);
        assert.equal(calls.length, 0);
    } finally { close(); }
});

test('on: the narrator is not taught them, the model is, and its lines land on the reply and replay the same', async t => {
    quiet(t);
    const { s, calls, close } = await rig('<Changes>\n~ npc Torka | trust: up | why: he shared his bread\n~ memory Torka | The mill bell rang at noon.\n~ chatter Torka: Not bad, this one.\n? choice Ask about the road\n+ coin 50 silver | from: Torka\n+ item Gold ring | qty: 1\n</Changes>');
    try {
        const text = staticText(s);
        for (const gone of [/~ npc Name \| trust: up/, /~ chatter Name:/, /\? choice /, /\+ milestone Name/]) assert.doesNotMatch(text, gone);
        assert.match(text, /\+ coin/, 'the money lines stay with the narrator');
        const at = await s.say(...START);
        await until(() => stored(s, at).now.length, 'the lines are stored on the reply');
        assert.equal(calls.length, 1);
        const asked = JSON.stringify(calls[0]);
        for (const word of ['RULES for', 'CONTEXT', 'DOSSIERS', 'Rain at Bluewatch', '~ chatter Name:', 'trust: up']) assert.ok(asked.includes(word), word);
        assert.doesNotMatch(asked, /\{\{user\}\}/);
        assert.deepEqual(stored(s, at).now.map(line => line.split(' ').slice(0, 2).join(' ')), ['~ npc', '~ memory', '~ chatter', '? choice'], 'no coin and no item');
        const torka = s.person('Torka');
        assert.ok(s.bonds()[torka.id].meters.trust > 0);
        assert.ok(torka.memories.includes('The mill bell rang at noon.'));
        const shown = () => [s.host.sdk.query('chatter.head'), s.host.sdk.query('choices.replies')];
        const seen = [[{ name: 'Torka', text: 'Not bad, this one.' }], [{ index: at, choices: ['Ask about the road'] }]];
        assert.deepEqual(shown(), seen, 'the reader sees the thought and the choice');
        const live = snap(s);
        s.host.store.rebuild();
        assert.deepEqual(shown(), seen, 'and after a reload');
        assert.equal(snap(s), live, 'rebuild');
        assert.equal((await s.host.sdk.reread(at)).ok, true);
        assert.equal(calls.length, 1, 'a Re-read uses the stored lines');
        assert.equal(s.bonds()[s.person('Torka').id].meters.trust, JSON.parse(live).bonds.npcs[torka.id].meters.trust);
    } finally { close(); }
});

test('two lines about one person are both kept; one the reply wrote itself is not written twice', async t => {
    quiet(t);
    const { s, close } = await rig('<Changes>\n~ npc Torka | goal: reach the mill\n~ npc Torka | status: tying her boots\n~ memory Torka | The mill bell rang.\n</Changes>');
    try {
        const at = await s.say(...START);
        await until(() => stored(s, at).now.length, 'stored');
        assert.equal(stored(s, at).now.length, 3);
        const next = await s.say('Torka laughs.', ['~ npc Torka | trust: up | why: a joke']);
        await until(() => stored(s, next).now.length, 'stored');
        assert.deepEqual(stored(s, next).now, ['~ memory Torka | The mill bell rang.']);
    } finally { close(); }
});

test('a quick send waits for the notes, so they are on their own reply', async t => {
    quiet(t);
    const { s, close } = await rig(n => new Promise(resolve => setTimeout(() => resolve(n === 1 ? '<Changes>\n+ npc Brakka | old trapper | grey braid\n</Changes>' : '<Changes></Changes>'), 1900)));
    try {
        const at = await s.say('A trapper named Brakka nods at you.', START[1]);
        await s.say('She walks off.');
        assert.deepEqual(stored(s, at).now, ['+ npc Brakka | old trapper | grey braid']);
        assert.deepEqual(stored(s, at).next, []);
        assert.ok(s.person('Brakka'));
    } finally { close(); }
});

test('a failed call leaves the reply, says so, and Re-read asks again', async t => {
    quiet(t);
    const { s, calls, close } = await rig(n => { if (n === 1) throw new Error('no route'); return '<Changes>\n~ npc Torka | trust: up | why: he waited\n? choice Wait\n</Changes>'; });
    try {
        const at = await s.say(...START);
        await until(() => s.host.turn.problems().some(item => /Re-read this reply/.test(item.message)), 'a Problem tells it');
        assert.deepEqual(stored(s, at).now, []);
        await s.host.sdk.reread(at);
        await until(() => stored(s, at).now.length, 'asked again');
        assert.equal(calls.length, 2);
    } finally { close(); }
});

test('choices left out are asked for once more, on their own; the notes stay as they were saved', async t => {
    quiet(t);
    const { s, calls, close } = await rig(n => (n === 1 ? '<Changes>\n~ npc Torka | goal: reach the mill\n~ chatter Torka: Hm.\n</Changes>' : '<Changes>\n~ npc Torka | goal: burn the mill\n? choice Ask about the road\n? choice Wait\n</Changes>'));
    try {
        const at = await s.say(...START);
        await until(() => stored(s, at).now.length === 4, 'the choices follow the notes');
        assert.deepEqual(stored(s, at).now, ['~ npc Torka | goal: reach the mill', '~ chatter Torka: Hm.', '? choice Ask about the road', '? choice Wait']);
        assert.equal(calls.length, 2);
        assert.doesNotMatch(JSON.stringify(calls[1]), /DOSSIERS|RULES for/);
        assert.deepEqual(s.host.sdk.query('choices.replies'), [{ index: at, choices: ['Ask about the road', 'Wait'] }]);
        const live = snap(s);
        s.host.store.rebuild();
        assert.equal(snap(s), live, 'rebuild');
    } finally { close(); }
});
