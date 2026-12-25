// The shipped Arsveil-Type0 world's hidden lore as the narrator gets it: at most two open entries, each line cut to 600 characters with its heading and
// 1000 in all (lore-open.js). Every hidden entry arrives complete alone, and both of a pair in 52 of the 72 ordered pairs (the rest are two long
// entries); each long entry's first paragraph holds its truths and open questions and arrives whole behind any other. The public notes of 611
// (Crown Keep Closed, Late Summer 611) come after the rarer entries and are not lifted by the everyday Thinning or Auvoth; the Crown Keep, Elwin or
// the succession named puts Crown Keep Closed first (behind the Emperor's Chamber, the Keep's own secret), Fenwald or the northern tap the tap;
// and on a real host a chat that starts on 1 October 611 with the Northern Tap and the Shared Root open carries both leads in its prompt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { castPlans } from '../../modules/cast/cast/index.js';
import { openLoreLines } from '../../modules/world/chronicle/world-daily/lore-open.js';
import { buildCard } from '../../packs/card-build.js';
import { overrideWorld } from '../../modules/world/chronicle/world-daily/read-world.js';
import { createModule } from '../../modules/director/module.js';
import { createHost } from '../../testkit/index.js';
import { greetingOf, reply } from '../modules/time/start-line/start.helpers.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const WORLD = read('arsveil-type0');
const { content } = JSON.parse(WORLD);
const HIDDEN = content.lore.filter(entry => entry.hidden === true);
const byId = id => content.lore.find(entry => entry.id === id);
const lead = id => byId(id).text.split('\n')[0];
// A single-paragraph entry whose end is cut in second place: its first sentence still arrives.
const ONE_PARAGRAPH = new Set(['open-muster']);

// The real formatting function on a view whose ledger has opened `ids`, with the reader's message and the scene's place.
const linesOf = (ids, lastUser = '', place = '') => openLoreLines({
    feature: () => true,
    query: (name, args) => (name === 'chronicle.conditionNames' ? [] : name === 'packs.content' ? (args.kind === 'lore' ? content.lore : []) : null),
    state: { domains: { chronicle: { ledger: { anchors: Object.fromEntries(ids.map(id => [`opened:lore/${id}`, { day: 0 }])) } }, scene: { place: { name: place } } } },
    chat: { lastUser },
});
const lineOf = (lines, id) => lines.find(line => line.startsWith(`Lore (now open) — ${byId(id).title}: `));

const whole = (line, id) => line === `Lore (now open) — ${byId(id).title}: ${byId(id).text.replace(/\s+/g, ' ').trim()}`;

test('each hidden entry arrives complete alone; its first paragraph arrives whole second behind every other hidden entry; 52 of 72 pairs arrive complete', () => {
    let complete = 0;
    for (const { id } of HIDDEN) {
        const wanted = ONE_PARAGRAPH.has(id) ? lead(id).split(/(?<=\.)\s/)[0] : lead(id);
        const alone = linesOf([id]);
        assert.equal(alone.length, 1, id);
        assert.ok(alone[0].length <= 600 && whole(alone[0], id), `${id} alone`);
        for (const other of HIDDEN.filter(entry => entry.id !== id)) {
            // The reader names the other entry by a key that does not name this one, so the other goes first.
            const key = other.keys.find(text => !byId(id).keys.some(mine => text.toLowerCase().includes(mine.toLowerCase())));
            const both = linesOf([other.id, id], key);
            assert.equal(lineOf(both, other.id), both[0], `${other.id} first`);
            assert.ok(lineOf(both, id)?.includes(wanted), `${id} behind ${other.id}`);
            assert.ok(both.join('').length <= 1000);
            if (whole(both[0], other.id) && whole(both[1], id)) complete += 1;
        }
    }
    assert.equal(HIDDEN.length, 9);
    assert.equal(complete, 52);
});

const heads = lines => lines.map(line => line.slice(18, 40));

test('the public notes of 611 come last: the Thinning or Auvoth in a message or a place do not put them before a rarer entry', () => {
    assert.deepEqual(HIDDEN.slice(-2).map(entry => entry.id), ['crown-keep-closed', 'late-summer-611']);
    const open = ['shared-root', 'northern-tap', 'crown-keep-closed', 'late-summer-611'];
    for (const place of ['Auvoth', 'Bluewatch Village', '']) {
        const lines = linesOf(open, 'We wait out the Thinning at Auvoth, then ride north.', place);
        assert.deepEqual(heads(lines), ['The Shared Root of Chu', "Startrace's Northern T"], place);
    }
});

test('named, an entry goes first: the Crown Keep, Elwin or the succession for Crown Keep Closed, behind the Emperor\'s Chamber in the Keep; Fenwald or the northern tap for the tap', () => {
    const open = ['shared-root', 'northern-tap', 'crown-keep-closed', 'late-summer-611'];
    for (const said of ['Where is Elwin?', 'Where is Prince Elwin?', "What's happening with Highmark's succession?", 'Why is Crown Keep closed?', 'Is Reinmar well?']) {
        assert.equal(heads(linesOf(open, said))[0], 'Crown Keep Closed: On ', said);
    }
    for (const said of ['What about Fenwald?', 'How do we close the northern tap?', 'We take the Hollow Aurora route.', 'Veyr’s sealing records are in Auvoth.']) {
        assert.deepEqual(heads(linesOf(['iron-archive', 'shared-root', 'northern-tap'], said)).slice(0, 1), ["Startrace's Northern T"], said);
    }
    // In the Keep, or with Reinmar named, the Chamber comes first by pack order, the closed Keep second; both whole (561 and 200 characters).
    for (const [said, place] of [['We wait in the hall.', 'Highmark Capital / Crown Keep'], ['Can we see Reinmar?', 'Highmark Capital / Crown Keep'], ['Ride for the Crown Keep.', '']]) {
        const lines = linesOf(['northern-tap', 'emperors-chamber', 'crown-keep-closed'], said, place);
        assert.deepEqual(heads(lines), ["The Emperor's Chamber:", 'Crown Keep Closed: On '], said);
        assert.ok(whole(lines[0], 'emperors-chamber') && whole(lines[1], 'crown-keep-closed'), said);
    }
});

test('the public heir and the closed Keep: Highmark Succession names Crown Prince Elwin; the closed Keep tells only the public news', () => {
    const succession = content.lore.find(entry => entry.title === 'Highmark Succession');
    assert.match(succession.text, /Crown Prince Elwin, born in CY 587 and acknowledged by Emperor Reinmar as his eldest son, stands first in the succession unless the Diet formally removes him\./);
    for (const key of ['Crown Prince Elwin', 'Prince Elwin', 'Elwin', "Highmark's heir", "Highmark's succession"]) assert.ok(succession.keys.includes(key), key);
    const closed = byId('crown-keep-closed');
    assert.equal(closed.gate, 'fact:crown-keep-sealed-611');
    assert.doesNotMatch(closed.text, /Elwyn|daughter|woman|decree|Ottilde|necroman|Veil|dead/i);
    const page = content.cast.find(person => person.id === 'clover').secrets.find(secret => secret.id === 'the-blank-page');
    assert.doesNotMatch(page.text, /\byou(r)?\b|\{\{user\}\}/i);
    assert.equal(page.gate, 'meter affection >= 60 or meter tension >= 45');
});

test('a real host, a chat from 1 October 611: with the Northern Tap and the Shared Root open the prompt carries both leads, and nothing more of either than the cap', async () => {
    const card = JSON.parse(buildCard(JSON.parse(WORLD)).json).data;
    const world = content.start.world;
    // The traced tap is a fact the world's own event writes; it is given from the start here (the same anchor), and the Shared Root opens at its place.
    const undo = overrideWorld(seen => ({ ...seen, startWorld: { set: world.set, facts: [...world.facts, 'tap-feeds-the-wild'] } }));
    let host = null;
    const module = createModule({ host: { settings: id => host?.sdk.settings(id) ?? null, substitute: text => host?.sdk.substitute(text), feature: id => host?.features.on(id) } });
    // (a 32k context: at the fake host's 8k the tail has no room for optional lines; from about 12k both entries arrive)
    host = await createHost({ modules: [module], settings: { modules: { 'story-director': { 'tracker.maxJump': 60 } } }, st: { contextSize: 32768 } });
    try {
        host.features.set('story-director.world-events', true);
        assert.equal((await host.packs.packs.install(WORLD, { origin: 'pack.json' })).ok, true);
        assert.equal((await host.packs.packs.install(read('ersveil-game'), { origin: 'game.json' })).ok, true);
        await host.st.loadChat([greetingOf('<!-- ~ start CY 611-10-01 15:00 | place: Bluewatch Village -->\nThe gate.')]);
        const say = async (lines, text) => { castPlans.clear(); await host.send(text, reply('Time passes.', lines)); };
        await say(['~ place Holy City of Aurelion / Silent Cloisters'], 'Go on.');
        const from = host.st.promptLog.length;
        // The Thinning and Auvoth (everyday words) in the message do not put the open notes of 611 first.
        await say([], 'We talk of the Thinning at Auvoth.');
        const prompt = host.st.promptLog.slice(from).map(entry => String(entry.value ?? '')).join('\n');
        const lines = prompt.split('\n').filter(line => line.startsWith('Lore (now open)'));
        assert.deepEqual(lines.map(line => line.slice(18, 40)), ['The Shared Root of Chu', "Startrace's Northern T"]);
        assert.ok(lines[0].includes(lead('shared-root')) && lines[1].includes(lead('northern-tap')));
        assert.ok(lines.every(line => line.length <= 600) && lines.join('').length <= 1000);
        if (process.env.SHOW_PROMPT) console.log(lines.join('\n\n'));
    } finally { host.close(); undo(); }
});
