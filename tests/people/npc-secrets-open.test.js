import test from 'node:test';
import assert from 'node:assert/strict';
import { suite, dossiers } from './helpers/pacing-suite.js';
import { normalizeSecrets } from '../../modules/people/meters/npc-meters.js';
import { openSecrets } from '../../modules/people/meters/npc-meters-secrets-parts/open-list.js';

// `npc.secrets.open`: each present person's first pack secret not yet told, in the pack's order, with whether its gate is open; never a text.
const WORLD = 'story-director.world-events';
const anchors = [];
const stub = {
    id: 'story-director', name: 'Story Director stand-in',
    features: [{ id: WORLD, label: 'World events', describe: 'The world switch (a stand-in).', default: false }],
    queries: { 'chronicle.world.anchors': () => [...anchors] },
};
const FIRST = { packId: 'rite', gate: 'meter trust >= 10', text: 'He forged the last rite.', title: 'The rite', from: 'pack' };
const SECOND = { packId: 'paid', gate: 'meter trust >= 40 or fact:vault-opened', text: 'The prior paid him for it.', from: 'pack' };
const THIRD = { packId: 'hid', gate: 'meter tension >= 5', text: 'He hid the ledger.', from: 'pack' };
const [A, B, C] = normalizeSecrets([FIRST, SECOND, THIRD]).map(note => note.id);
const people = (secrets, extra = {}) => { const all = dossiers(); Object.assign(all.npc_oren, { secrets, seenCount: 4 }, extra); return all; };
const open = (records, features = { [WORLD]: true }) => suite({ lines: true, records, features, modules: [stub] });
const ask = (s, args = {}) => s.host.sdk.query('npc.secrets.open', args);
const brief = s => ask(s).map(row => [row.person, row.note, row.ready]);

test('in pack order: an event that came early, or tension, never brings a later secret before the first', async () => {
    anchors.splice(0, anchors.length, 'fact:vault-opened');
    const s = await open(people([FIRST, SECOND, THIRD]));
    await s.say(['~ npc Oren | tension: +3 | impact: major', '~ npc Oren | tension: +3 | impact: major']);
    assert.deepEqual(brief(s), [['npc_oren', A, false]], 'the first waits, so nothing is ready');
    await s.host.sdk.command('npc.set', { name: 'Oren', meters: { trust: 12 } });
    assert.deepEqual(brief(s), [['npc_oren', A, true]]);
    await s.host.sdk.command('npc.open', { name: 'Oren', open: [A], close: [] });
    assert.deepEqual(brief(s), [['npc_oren', B, true]], 'told: the next, open by its event');
    await s.host.sdk.command('npc.open', { name: 'Oren', open: [], close: [B] });
    assert.equal(ask(s)[0].note, C, 'closed by hand counts as done');
});

test('ids and names only; the replies they were in', async () => {
    const s = await open(people([FIRST, SECOND]));
    const rows = ask(s);
    assert.deepEqual(rows, [{ person: 'npc_oren', name: 'Oren', note: A, ready: false, present: true, seen: 4 }]);
    assert.doesNotMatch(JSON.stringify(rows), /forged|prior|rite|trust/);
});

test('left out: someone away (listed as met), the dead, the archived, meter and scan notes, and a secret with no telling left', async () => {
    const s = await open(people([FIRST], { present: false }));
    assert.deepEqual(ask(s), []);
    assert.deepEqual(ask(s, { met: true }).map(row => [row.person, row.present]), [['npc_oren', false]]);
    const rows = extra => openSecrets({ order: ['npc_oren'], npcs: people([FIRST], extra) }, { recordOf: () => null, byId: new Map() });
    assert.equal(rows({}).length, 1);
    for (const extra of [{ lifeState: 'deceased', lifeStateCertainty: 'explicit' }, { archived: true }]) assert.deepEqual(rows(extra), [], JSON.stringify(extra));
    assert.deepEqual(ask(await open(people([{ text: 'An old one.', meter: 'trust', at: 0, from: 'pack' }, { text: 'A scan note.', when: 'the duke falls', from: 'scan' }]))), []);
    assert.deepEqual(ask(await open(dossiers())), [], 'no pack secrets');
    assert.deepEqual(ask(await open(people([FIRST]), {})), [], 'World events off');
});

test('a gate that waits for words is never ready to be asked for; its other way in is', async () => {
    const quoted = await open(people([{ ...FIRST, gate: 'quote: the ninth bell' }]));
    assert.deepEqual(brief(quoted).map(row => row[2]), [false]);
    anchors.splice(0, anchors.length, 'fact:vault-opened');
    const either = await open(people([{ ...FIRST, gate: 'quote: the ninth bell or fact:vault-opened' }]));
    assert.deepEqual(brief(either).map(row => row[2]), [true]);
});
