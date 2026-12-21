// The shipped Arsveil-Type0 world: it installs and pairs with the game pack it recommends, no troubled event waits on a set day,
// no one-off can lapse, and the wild-swarm score has events that raise it and events that lower it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkPairing, validatePack } from '../../packs/validate.js';
import { readDefs } from '../../modules/world/daily/defs.js';
import { ENGINE_FACTS } from '../../modules/world/chronicle/world-daily/holding-facts.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const written = JSON.parse(read('arsveil-type0'));

test('the pack check passes, and the pairing check with Frontier rules finds nothing', () => {
    const world = validatePack(read('arsveil-type0'));
    assert.equal(world.ok, true, JSON.stringify(world.errors));
    assert.deepEqual(world.warnings ?? [], []);
    const paired = checkPairing(world.pack, validatePack(read('ersveil-game')).pack);
    assert.deepEqual([paired.errors, paired.warnings], [[], []]);
    assert.equal(written.recommends.game.id, 'ersveil-game');
});

test('the world step reads every event and template', () => {
    const defs = readDefs({ ...written.content, events: written.content.worldEvents });
    assert.deepEqual(defs.warnings, []);
    assert.equal(defs.events.length, written.content.worldEvents.length);
    assert.equal(defs.templates.length, written.content.templates.length);
});

// (the great one-offs have a window of years from the start: arsveil-type0-early-years.test.js)
test('no dated plot: only the opening, the first frost and the southern war come on near-set days from the start, and no template waits for a date', () => {
    const dated = written.content.worldEvents.filter(event => event.on || (/^(start|date:)/.test(event.window?.after ?? '') && !/^\d years$/.test(event.window.within))).map(event => event.id);
    assert.deepEqual(dated.sort(), ['ard-ashkaran-front', 'bg-first-frost', 'bw-first-week-tallies', 'bw-thinning-opens']);
    // Four events require a date: the Open Muster rumour and the two notes of late summer 611 (the early flood and the sealed Crown Keep), which only a chat that starts
    // earlier can hear (arsveil-type0-muster.test.js, arsveil-type0-news-only.test.js), and the Depths seals straining (the Depths shortage), which the owner allows only
    // from December 611 on.
    assert.deepEqual(written.content.worldEvents.filter(event => (event.requires ?? []).some(text => text.startsWith('date:'))).map(event => event.id).sort(), ['auv-depths-scratching', 't0-crown-keep-sealed', 't0-late-summer-611', 't0-muster-rumour']);
    assert.ok(!written.content.worldEvents.some(event => event.id.startsWith('late-')));
    assert.ok(!JSON.stringify(written.content.templates).includes('date:'));
});

// A closed window prints "Lapsed: <summary>", news of something that never happened. So a window may rest only on what stays true once it has happened.
test('no one-off can lapse: a windowed one requires nothing that can stop holding', () => {
    const lasting = text => /^(fact|fired|ended|stage):/.test(text);
    const risky = written.content.worldEvents
        .filter(event => event.kind !== 'recurring' && event.window)
        .filter(event => ![...(event.requires ?? []), ...(event.requires_any ?? [])].every(lasting) || (event.certainty !== 'set-in-motion' && !event.waits_for && !event.on))
        .map(event => event.id);
    assert.deepEqual(risky, []);
});

test('the wild-swarm score has pack events that raise it and pack events that lower it', () => {
    const moves = written.content.worldEvents.map(event => event.effects?.scores?.['wild-swarm'] ?? 0);
    assert.ok(moves.some(move => move > 0) && moves.some(move => move < 0));
});

test('every flag the constant Narrator Flags entry names is a declared condition of that scope, and an event reads it', () => {
    const entry = written.content.lore.find(lore => lore.title === 'Narrator Flags');
    assert.equal(entry.constant, true);
    const named = new Map();
    let scope;
    for (const line of entry.text.split('\n')) {
        scope = /^(Region|Place) flags:$/.exec(line)?.[1].toLowerCase() ?? scope;
        const flags = /^- ([a-z-]+(?:, [a-z-]+)*):/.exec(line)?.[1];
        for (const flag of flags?.split(', ') ?? []) named.set(flag, scope);
    }
    // The flags are the conditions Type0 declares on top of Arsveil's, so one that the entry leaves out fails too.
    const original = new Set(JSON.parse(read('arsveil')).content.conditions.map(condition => condition.name));
    const added = written.content.conditions.filter(condition => !original.has(condition.name));
    assert.deepEqual([...named].sort(), added.map(condition => [condition.name, condition.scope]).sort());
    const unread = [...named.keys()].filter(flag => !written.content.worldEvents
        .some(event => [...(event.requires ?? []), ...(event.requires_any ?? [])].some(text => text.startsWith(`${flag}@`))));
    assert.deepEqual(unread, []);
});

/** Every fact id a pack's content writes: event, outcome, template and cast facts. */
function writtenFacts(node, found = new Set()) {
    if (!node || typeof node !== 'object') return found;
    for (const fact of Array.isArray(node.facts) ? node.facts : []) found.add(fact.id ?? fact);
    if (node.writes_fact) found.add(node.writes_fact);
    for (const value of Object.values(node)) writtenFacts(value, found);
    return found;
}

// Wording of the dated plot that Type0 cannot make true: a second empty throne, an Ardelian vote, a delay after an event, a push or trouble that may not exist.
const GONE_WORDING = [/empty thrones/i, /regency@ardelian-empire/, /Electoral Diet/i, /Lesser Estates/i, /\ban elector\b/i,
    /(before|changes) the vote/i, /Diet's favorite/i, /Ardelian (gold|minutes)/i, /weeks ago/i, /push on the Reach breaks/i, /against the Teeming/i];

test('no event or template names a removed event or fact, or keeps wording that only the removed plot made true', () => {
    const source = JSON.parse(read('arsveil')).content;
    const kept = new Set(written.content.worldEvents.map(event => event.id));
    // The holding facts are written by the engine; the start's by the start.
    const facts = writtenFacts(written.content, new Set([...(written.content.start.world.facts ?? []), ...ENGINE_FACTS]));
    const gone = [...source.worldEvents.map(event => event.id).filter(id => !kept.has(id)), ...[...writtenFacts(source)].filter(id => !facts.has(id))];
    assert.ok(gone.length > 100);
    const named = new RegExp(`(?<![\\w-])(${gone.join('|')})(?![\\w-])`);
    const bad = [...written.content.worldEvents, ...written.content.templates].flatMap(item => {
        const text = JSON.stringify(item);
        return [named, ...GONE_WORDING].filter(pattern => pattern.test(text)).map(pattern => `${item.id ?? item.template}: ${pattern.exec(text)[0]}`);
    });
    assert.deepEqual(bad, []);
});

test('Bluewatch cannot fall before the Thinning has run a month (a fall in the run-up from the prologue moved its cast away before the start)', () => {
    const fall = written.content.worldEvents.find(event => event.id === 'bw-bluewatch-falls');
    assert.ok(fall.requires.includes('fired:bw-thinning-opens + 30 days'), JSON.stringify(fall.requires));
});
