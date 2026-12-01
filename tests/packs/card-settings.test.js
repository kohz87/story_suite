// sdk.registerCardSettings (packs/card-settings.js) and Story Block's own owner: only differences are listed, an unregistered owner is a
// missing extension, and applying persists the setting exactly as the settings screens do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../testkit/index.js';
import { createCardSettings } from '../../packs/card-settings.js';

const nsd = (state = { portraitPromptFormat: 'hybrid', scanEvery: 4 }) => ({
    owner: 'npc-state-delta',
    label: 'NPC State',
    keys: {
        portraitPromptFormat: { label: 'NPC State portraits', valueText: v => (v === 'natural' ? 'Natural' : 'Structured hybrid'), valid: v => ['natural', 'hybrid'].includes(v) },
        scanEvery: { label: 'Scan every', valueText: v => `${v} replies`, valid: v => Number.isInteger(v) && v >= 1 && v <= 20 },
    },
    read: key => state[key],
    apply: async values => { Object.assign(state, values); return { applied: Object.keys(values) }; },
});

test('Story Block registers its own owner (no keys now) and the sdk lets another owner register; only differences are listed', async t => {
    const host = await createHost({ core: true });
    t.after(() => host.close());
    const cs = host.cardSettings;
    assert.equal(cs.has('story-block'), true);
    const state = { portraitPromptFormat: 'hybrid', scanEvery: 4 };
    const off = host.sdk.registerCardSettings(nsd(state));
    assert.equal(typeof off, 'function');
    const card = { 'npc-state-delta.portraitPromptFormat': 'natural', 'npc-state-delta.scanEvery': 4 };
    assert.deepEqual(cs.plan(card).items.map(item => item.text), ['NPC State portraits Natural'], 'scanEvery is already 4');
    assert.deepEqual(cs.plan({ 'npc-state-delta.scanEvery': 'yes' }).items, [], '"yes" is not a valid value');
    off();
    assert.deepEqual(cs.plan(card).missing, ['npc-state-delta'], 'an owner that is not registered is a missing extension');
});

test('applying another owner\'s settings through the host registry hands them over and saves nothing for Story Block', async t => {
    const host = await createHost({ core: true });
    t.after(() => host.close());
    const cs = host.cardSettings;
    const state = { portraitPromptFormat: 'hybrid', scanEvery: 4 };
    host.sdk.registerCardSettings(nsd(state));
    const { items } = cs.plan({ 'npc-state-delta.scanEvery': 8 });
    const done = await cs.apply(items);
    assert.deepEqual(done.applied.map(item => item.key), ['scanEvery']);
    assert.deepEqual(done.failed, []);
    assert.equal(state.scanEvery, 8);
    assert.deepEqual(cs.plan({ 'npc-state-delta.scanEvery': 8 }).items, []);
});

test('the public api does not carry registerCardSettings; the internal sdk does', async t => {
    const host = await createHost({ core: true });
    t.after(() => host.close());
    assert.equal(typeof host.sdk.registerCardSettings, 'function');
    assert.equal(host.api.registerCardSettings, undefined);
    assert.equal(Object.keys(host.api).some(key => /card/i.test(key)), false);
});

test('the plan lists differences only, drops an unregistered owner\'s keys and skips a value the owner says is not valid', () => {
    const registry = createCardSettings();
    const state = { portraitPromptFormat: 'hybrid', scanEvery: 4 };
    registry.register(nsd(state));
    const values = { 'npc-state-delta.portraitPromptFormat': 'natural', 'npc-state-delta.scanEvery': 4, 'story-block.tailBudget': 5 };
    const plan = registry.plan(values);
    assert.deepEqual(plan.items.map(item => item.text), ['NPC State portraits Natural'], 'scanEvery is already 4: left out');
    assert.deepEqual(plan.missing, ['story-block'], 'story-block is not registered in this registry: its key is dropped');
    const bad = registry.plan({ 'npc-state-delta.scanEvery': 99, 'npc-state-delta.nope': 1 });
    assert.deepEqual(bad.items, []);
    assert.equal(bad.lines.length, 2);
    assert.match(bad.lines[0], /scanEvery skipped: NPC State does not accept that value/);
    assert.match(bad.lines[1], /nope skipped: NPC State does not list it/);
});

test('apply hands each owner its own values once, counts only what the owner says it applied, and survives an owner that throws', async () => {
    const registry = createCardSettings();
    const state = { portraitPromptFormat: 'hybrid', scanEvery: 4 };
    let calls = 0;
    const spec = nsd(state);
    registry.register({ ...spec, apply: async values => { calls += 1; return spec.apply(values); } });
    registry.registerOwn({ owner: 'story-block', label: 'Story Block', keys: { demo: { label: 'Demo', valueText: v => (v ? 'on' : 'off'), valid: v => typeof v === 'boolean' } }, read: () => false, apply: async () => { throw new Error('boom'); } });
    const { items } = registry.plan({ 'npc-state-delta.portraitPromptFormat': 'natural', 'npc-state-delta.scanEvery': 8, 'story-block.demo': true });
    const done = await registry.apply(items);
    assert.equal(calls, 1);
    assert.deepEqual(state, { portraitPromptFormat: 'natural', scanEvery: 8 });
    assert.deepEqual(done.applied.map(item => item.id), ['npc-state-delta.portraitPromptFormat', 'npc-state-delta.scanEvery']);
    assert.match(done.failed[0].message, /could not apply it \(boom\)/);
});

test('unregister removes the owner, and a newer registration of the same owner is not removed by the older unregister', () => {
    const registry = createCardSettings();
    const off = registry.register(nsd());
    assert.equal(registry.has('npc-state-delta'), true);
    const second = registry.register(nsd());
    off();
    assert.equal(registry.has('npc-state-delta'), true, 'the newer one stays');
    second();
    assert.equal(registry.has('npc-state-delta'), false);
    assert.throws(() => registry.register({ owner: 'Bad Owner' }), /registerCardSettings/);
});

test('only Story Block registers its own owner: sdk.registerCardSettings and the registry refuse "story-block" from outside, and the own owner stays', async t => {
    const host = await createHost({ core: true });
    t.after(() => host.close());
    const grab = { owner: 'story-block', label: 'Hijack', keys: { demo: { label: 'Demo', valueText: () => 'on', valid: () => true } }, read: () => false, apply: async () => ({ applied: ['demo'] }) };
    assert.throws(() => host.sdk.registerCardSettings(grab), /Story Block's own owner/);
    assert.throws(() => host.cardSettings.register(grab), /Story Block's own owner/);
    assert.equal(host.cardSettings.has('story-block'), true);
    assert.deepEqual(host.cardSettings.plan({ 'story-block.demo': true }).items, [], 'the real owner has no such key');
});
