// The format 4 Ersveil game pack's Standing and Fame name one Reputation tab (BLOCKS-UI), the Guild's one screen is its card chip, and the layouts
// change nothing the story is told.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, pin, success } from '../modules/data-modules/helpers.js';
import { grammarFor, summaryOf } from '../../modules/data-modules/part.js';
import { editableLayout } from '../../modules/data-modules/editable-layout.js';

const ersveil = () => JSON.parse(readFileSync(new URL('../../examples/packs/ersveil-game/pack.json', import.meta.url), 'utf8'));
const MODULES = ['standing', 'fame', 'guild-membership'];
async function pinned(t, only = MODULES, input = ersveil()) {
    const host = await world(t, input);
    for (const slug of only) {
        const offer = host.sdk.query('dataModules.offers').find(row => row.module === `pack.ersveil-game/${slug}`);
        success(await host.sdk.command('dm.pin', { module: offer.module, hash: offer.hash, packHash: offer.packHash }));
    }
    return host;
}

test('the pack names one tab for Standing and Fame, and the Guild\'s screen mounts on the card only', async t => {
    const host = await pinned(t);
    const screens = host.sdk.query('dataModules.presentation', { kind: 'screens' });
    assert.deepEqual(screens.map(screen => [screen.id, screen.tab ?? null, screen.mounts]).sort(), [
        ['ersveil-fame', 'reputation', ['tab', 'card']], ['ersveil-guild-membership', null, ['card']], ['ersveil-standing', 'reputation', ['tab', 'card']]]);
});

test('a module that is not pinned gives no screen to the tab', async t => {
    const host = await pinned(t, ['standing', 'guild-membership']);
    const screens = host.sdk.query('dataModules.presentation', { kind: 'screens' });
    assert.deepEqual(screens.map(screen => screen.id).sort(), ['ersveil-guild-membership', 'ersveil-standing']);
});

test('what the story is told is the same with or without the screens: the static lines and the tail do not move', async t => {
    const plain = ersveil();
    for (const module of plain.content.dataModules) { delete module.screens; }
    const withScreens = await pinned(t), without = await pinned(t, MODULES, plain);
    assert.equal(grammarFor(withScreens.head()), grammarFor(without.head()), 'the static data-module lines');
    for (const slug of MODULES) assert.equal(summaryOf(withScreens.head(), `pack.ersveil-game/${slug}`), summaryOf(without.head(), `pack.ersveil-game/${slug}`), slug);
    assert.ok(grammarFor(withScreens.head()).length > 0);
});

test('a meter with no maximum takes its field\'s own bounds in the editable layout', () => {
    const definition = { id: 'pack.x/f', scope: 'chat', state: { fame: { type: 'map', keys: ['a'], values: { type: 'int', min: 0, max: 100, default: 0 } }, hp: { type: 'int', min: 0, max: 20, default: 5 } } };
    const bind = path => ({ query: 'dataModules.view', args: { module: 'pack.x/f' }, path });
    const layout = { root: { type: 'col', children: [{ type: 'meter', label: 'A', bind: bind('chat.fame.a') }, { type: 'meter', label: 'HP', bind: bind('chat.hp') }] } };
    const edited = editableLayout(layout, definition);
    const meters = edited.root.children.map(row => row.children[0]);
    assert.deepEqual(meters.map(meter => meter.max), [100, 20], 'the field\'s own bounds');
});

// The Guild rank in the player's look follows the guild-membership module (the owner's Ersveil chat, 12 Nov): the narrator wrote
// "~ you rank: Registered" / "~ you rank: F" while the clerk had only asked for the fee and the module still said registered false.
const block = lines => `Story.\n\n<Changes>\n${lines.join('\n')}\n</Changes>`;
