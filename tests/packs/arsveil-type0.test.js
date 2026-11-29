// The shipped Arsveil-Type0 world: it installs and pairs with the game pack it recommends, no troubled event waits on a set day,
// no one-off can lapse, and the wild-swarm score has events that raise it and events that lower it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkPairing, validatePack } from '../../packs/validate.js';
import { readDefs } from '../../modules/world/daily/defs.js';

const read = folder => readFileSync(new URL(`../../examples/packs/${folder}/pack.json`, import.meta.url), 'utf8');
const written = JSON.parse(read('arsveil-type0'));

test('the pack check passes, and the pairing check with Frontier rules finds nothing', () => {
    const world = validatePack(read('arsveil-type0'));
    assert.equal(world.ok, true, JSON.stringify(world.errors));
    // The only warnings: hidden lore whose event openers went with the dated plot.
    assert.deepEqual((world.warnings ?? []).filter(warning => warning.code !== 'UNWRITTEN_FACT'), []);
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

test('no dated plot: only the opening, the first frost and the southern war count from the start, and no template waits for a date', () => {
    const dated = written.content.worldEvents.filter(event => event.on || /^(start|date:)/.test(event.window?.after ?? '')).map(event => event.id);
    assert.deepEqual(dated.sort(), ['ard-ashkaran-front', 'bg-first-frost', 'bw-first-week-tallies', 'bw-thinning-opens']);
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
