// What the packs answer again and again is made once per stored pack: the joined list of a content kind and a pack's size. A changed pack, selection or
// order gives a changed answer, and the kept answer is the one made afresh.
import test from 'node:test';
import assert from 'node:assert/strict';

import { contentOf } from '../../packs/content.js';
import { createInstalled } from '../../packs/installed.js';
import { validatePack } from '../../packs/validate.js';
import { deepFreeze } from '../../core/ops/freeze.js';
import { fakeSettings } from './helpers/fake-settings.js';
import { itemsPack, pack } from './helpers/fixtures.js';

const normal = input => { const result = validatePack(input); assert.equal(result.ok, true, JSON.stringify(result.errors)); return result.pack; };
const frozen = input => deepFreeze(normal(input));
const names = list => list.map(item => item.name);
const sizeOf = value => new TextEncoder().encode(JSON.stringify(value)).length;

test('the joined list of a kind is the same list while the packs are the same, and equals one made afresh', () => {
    const packs = [frozen(itemsPack('alpha', [{ name: 'Rope' }])), frozen(itemsPack('beta', [{ name: 'Coil' }]))];
    const first = contentOf(packs, 'items');
    assert.equal(contentOf([...packs], 'items'), first);
    assert.ok(Object.isFrozen(first) && first.every(Object.isFrozen));
    assert.deepEqual(first, contentOf(packs.map(entry => structuredClone(entry)), 'items'));
    assert.deepEqual(names(contentOf(packs, 'items', { pack: 'beta' })), ['Coil'], 'one pack asked for by id never takes the joined list');
    assert.equal(contentOf(packs, 'items').length, 2);
    assert.deepEqual(contentOf(packs, 'creatures'), []);
});

test('another pack, order or version gives another list, and back again the first one', () => {
    const [alpha, beta, newer] = [itemsPack('alpha', [{ name: 'Rope' }]), itemsPack('beta', [{ name: 'Coil' }]), itemsPack('alpha', [{ name: 'Chain' }])].map(frozen);
    const asked = [[alpha], [alpha, beta], [beta, alpha], [newer, beta], [], [alpha, beta]].map(packs => names(contentOf(packs, 'items')));
    assert.deepEqual(asked, [['Rope'], ['Rope', 'Coil'], ['Coil', 'Rope'], ['Chain', 'Coil'], [], ['Rope', 'Coil']]);
});

test('a list that is not frozen is never kept: an edit of it shows', () => {
    const loose = { id: 'x', version: '1.0.0', content: { items: [{ name: 'Rope' }] } };
    assert.deepEqual(names(contentOf([loose], 'items')), ['Rope']);
    loose.content.items.push({ name: 'Coil' });
    assert.deepEqual(names(contentOf([loose], 'items')), ['Rope', 'Coil']);
});

test('the cast carries the version of the pack it came from, kept or not', () => {
    const cast = deepFreeze([{ id: 'p', name: 'Rika' }]);
    const at = version => ({ id: 'x', version, content: { cast } });
    const one = at('1.0.0');
    assert.equal(contentOf([one], 'cast'), contentOf([one], 'cast'));
    assert.deepEqual([one, at('1.1.0'), one].map(entry => contentOf([entry], 'cast')[0].packVersion), ['1.0.0', '1.1.0', '1.0.0']);
});

test('the installed list tells each pack\'s size: the same after many asks, another after an update', async () => {
    const settings = fakeSettings({});
    const installed = createInstalled({ settings });
    await installed.install(pack({ id: 'a' }));
    const size = () => installed.list().map(row => row.bytes);
    const before = size();
    assert.deepEqual(before, [sizeOf(settings.root.packs[0].pack)]);
    assert.deepEqual(size(), before);
    await installed.install(pack({ id: 'a', version: '1.1.0', name: 'A much longer name than before' }));
    assert.deepEqual(size(), [sizeOf(settings.root.packs[0].pack)]);
    assert.notDeepEqual(size(), before);
    settings.root.packs.push({ id: 'lost', enabled: false, pack: null });
    assert.deepEqual(size().at(-1), 4, 'a pack that is missing is measured as it stands');
});
