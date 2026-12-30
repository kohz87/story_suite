// The tracking model records where places lie while it keeps the items (host setting `trackerItems`; rule mark `mapTells`; owner, 30 Dec), on the real host with the shipped pack: what the
// narrator and it are told, the scene's new place, a place only told of, what it may not change, a guessed spot told farther off than its town, and replay == live.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assistSections } from '../../core/capture.js';
import { staticParts } from '../../core/prompt-parts/static.js';
import { bindTracker } from '../../core/tracker/switch.js';
import { atlasTail } from '../../modules/atlas/atlas/note.js';
import { unmarked } from '../modules/skills/skills-pass-helpers.js';
import { ersveilLines } from './helpers/ersveil-lines.js';

const until = async (check, why) => { for (let i = 0; i < 200; i += 1) { if (check()) return; await new Promise(resolve => setTimeout(resolve, 10)); } assert.fail(why); };
const block = lines => `<Changes>\n${lines.join('\n')}\n</Changes>`;

async function rig(t, answers = [], core = {}) {
    t.mock.method(console, 'warn', () => {});
    const calls = [];
    const s = await ersveilLines({ core: { trackerOn: true, trackerItems: true, ...core }, callModel: async (...args) => { calls.push(String(args[0]?.prompt ?? args[0]?.quietPrompt ?? JSON.stringify(args))); return block(answers[calls.length - 1] ?? []); } });
    bindTracker({ people: () => ({ rules: 'RULES', context: 'CONTEXT', dossiers: 'DOSSIERS' }) });
    t.after(() => { bindTracker({ people: null }); s.close(); });
    const say = async (story, lines, asked = calls.length + 1) => { const at = await s.say(story, lines); await until(() => calls.length >= asked, 'asked'); await new Promise(resolve => setTimeout(resolve, 40)); return at; };
    return { s, calls, say };
}
const stored = (s, at) => assistSections(s.host.ctx.chat[at].mes).now;
const places = s => Object.values(s.host.head().domains.atlas.places);
const placed = (s, name) => places(s).find(place => place.name === name);
const picture = s => JSON.stringify([s.host.head().domains.atlas, s.host.head().domains.scene.place]);
async function same(s, at) {
    const live = picture(s);
    s.host.store.rebuild();
    assert.equal(picture(s), live, 'rebuild');
    assert.equal((await s.host.sdk.reread(at)).ok, true);
    assert.equal(picture(s), live, 'Re-read');
}
const refused = s => s.host.turn.problems().map(problem => problem.message).join('\n');

test('the narrator writes the place and its kind and says the rest in the story; without the switch it is taught as before', async t => {
    const text = s => staticParts(s.host.registry).map(part => part.text).join('\n');
    const { s } = await rig(t);
    assert.match(text(s), /~ place Name \| kind: settlement[^\n]*\(if new\) \| with: who came/);
    assert.doesNotMatch(text(s), /at: 12 km|\+ landmark/);
    const { s: other } = await rig(t, [], { trackerItems: false });
    assert.match(text(other), /~ place Name \| kind:[^\n]*at: 12 km north/);
});

test('the scene\'s new place gets its kind, what it is and where it lies from the tracking model, and goes on the map there with the next message; replay == live', async t => {
    const { s, calls, say } = await rig(t, [[], ['+ landmark Ash Camp | kind: camp | about: an old charcoal camp | at: 12 km north of Bluewatch Village'], []]);
    await say('The yard.', ['~ place Bluewatch Village']);
    const at = await say('They ride twelve kilometres north to Ash Camp.', ['~ place Ash Camp']);
    assert.match(calls[1], /Ash Camp, where the scene is now, is new to the map/);
    assert.match(calls[1], /Known places: [^\n]*Bluewatch Village/);
    assert.deepEqual(stored(s, at), ['~ place Ash Camp | kind: camp | about: an old charcoal camp | at: 12 km north of Bluewatch Village']);
    const { name, kind, about, at: lies } = s.host.head().domains.scene.place;
    assert.deepEqual([name, kind, about, lies], ['Ash Camp', 'camp', 'an old charcoal camp', '12 km north of Bluewatch Village']);
    await same(s, at);
    const next = await say('They make a fire.', []);
    const camp = placed(s, 'Ash Camp');
    assert.deepEqual([camp.kind, camp.told, camp.auto], ['camp', '9.6 km north of Bluewatch Village', undefined], '12 km as travelled, in a straight line');
    assert.doesNotMatch(calls[2], /Ash Camp, where the scene is now/);
    await same(s, next);
});

test('a place told of goes on the map without a visit; one not told where, and one the map knows, change nothing', async t => {
    const { s, say } = await rig(t, [[], ['+ landmark Fern Mill | kind: mill | at: 5 km east of Bluewatch Village', '+ landmark Lost Keep | kind: ruin', '+ landmark Bluewatch Village | kind: ruin | at: 90 km east of Auvoth']]);
    await say('The yard.', ['~ place Bluewatch Village']);
    const at = await say('A carter speaks of Fern Mill, five kilometres east, and of a Lost Keep.', []);
    assert.deepEqual([placed(s, 'Fern Mill').kind, placed(s, 'Fern Mill').told], ['mill', '4 km east of Bluewatch Village']);
    assert.equal(placed(s, 'Lost Keep'), undefined);
    assert.notEqual(placed(s, 'Bluewatch Village').kind, 'ruin');
    assert.match(refused(s), /does not say where it lies[\s\S]*is on the map already/);
    assert.equal(s.host.head().domains.scene.place.name, 'Bluewatch Village', 'nobody moved');
    await same(s, at);
});

test('while the scene\'s place is only guessed the narrator is asked to say in the story where it lies, never for a line; once told, no more; without the switch it is asked for the line', async t => {
    const tail = s => atlasTail({ state: s.host.head(), query: (name, args) => s.host.sdk.query(name, args), settings: () => ({}), feature: () => true, chat: {} }).optional.join('\n');
    const { s, calls, say } = await rig(t, [[], [], [], ['+ landmark Bluewatch Frontier Road | at: 24 km west of Bluewatch Village']]);
    await say('The yard.', ['~ place Bluewatch Village']);
    assert.doesNotMatch(tail(s), /only guesses/, 'a known place');
    await say('Onto the road.', ['~ place Bluewatch Frontier Road | kind: road']);
    await say('Along it.', []);
    assert.match(tail(s), /only guesses where Bluewatch Frontier Road lies\. If the story has not said it, let this reply say in passing[^\n]* from Bluewatch Village/);
    assert.doesNotMatch(tail(s), /\+ landmark/);
    await say('A milestone reads twenty-four kilometres to the village, back east.', []);
    assert.match(calls[3], /The map only guesses where Bluewatch Frontier Road/);
    assert.doesNotMatch(tail(s), /only guesses/);
    const { s: other } = await rig(t, [], { trackerItems: false });
    await other.say('The yard.', ['~ place Bluewatch Village']);
    await other.say('Onto the road.', ['~ place Bluewatch Frontier Road | kind: road']);
    await other.say('Along it.', []);
    assert.match(tail(other), /write \+ landmark Bluewatch Frontier Road once/);
});

test('a guessed spot told farther off than its town reaches gets a point of its own, from either model; a reply from before the rule leaves it', async t => {
    const LINE = '+ landmark Bluewatch Frontier Road | kind: road | at: 24 km west of Bluewatch Village';
    const road = async (late, old = false) => {
        const { s, say } = await rig(t, [[], [], [], late ? [LINE] : []]);
        await say('The yard.', ['~ place Bluewatch Village']);
        await say('Onto the road.', ['~ place Bluewatch Frontier Road | kind: road']);
        await say('Along it.', []);
        assert.equal(placed(s, 'Bluewatch Frontier Road').auto, true, 'only guessed');
        if (old) unmarked(s.host, 'mapTells');
        const at = await say('It lies well to the west.', late ? [] : [LINE]);
        if (!old) await same(s, at);
        const { parent, told, auto } = placed(s, 'Bluewatch Frontier Road');
        return [Boolean(parent), told ?? '', auto === true];
    };
    assert.deepEqual(await road(false), [false, '24 km west of Bluewatch Village', false]);
    const [inside, told, guessed] = await road(true);
    assert.deepEqual([inside, guessed], [false, false]);
    assert.match(told, /km west of Bluewatch Village/);
    assert.equal((await road(false, true))[0], true);
});
