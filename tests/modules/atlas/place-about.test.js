import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { validatePack } from '../../../packs/validate.js';
import { contentOf } from '../../../packs/content.js';
import { atlasView } from '../../../modules/atlas/atlas/map.js';
import { packWorld, worldOf } from '../../../modules/atlas/atlas/world.js';
import { initialAtlas } from '../../../modules/atlas/atlas/domain.js';
import { selectWorld } from '../../../ui/select/world.js';

const raw = JSON.parse(fs.readFileSync(new URL('../../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8'));
const checked = validatePack(raw);
const pack = packWorld((name, { kind }) => contentOf([checked.pack], kind));
const atlasWith = (...names) => {
    const atlas = initialAtlas();
    names.forEach((name, i) => {
        const id = `pl_0000000${i}`;
        atlas.places[id] = { id, name, region: '', kind: '', layer: '', discovered: true, rev: 1 };
        atlas.keys[name.toLowerCase()] = id;
    });
    return atlas;
};
const seen = (atlas, here = '') => {
    const world = selectWorld({ atlasView: atlasView(worldOf(atlas, pack), here) });
    return [...world.places, ...world.unmapped];
};
const named = (places, name) => places.find(place => place.name === name);

test('a shipped pack\'s place note and features reach the World view, visited or not', () => {
    const places = seen(atlasWith('Bluewatch Village'), 'Bluewatch Village');
    assert.match(named(places, 'Bluewatch Village').note, /river watchpoint, Auvoth convoy supplies/);
    assert.equal(named(places, 'Bluewatch Village').visited, true);
    assert.match(named(places, 'Ledgerford').note, /^Banking city/);
    assert.equal(named(places, 'Ledgerford').visited, false);
    assert.deepEqual(named(places, 'Brightwater Lock').tags, ['river', 'toll']);
    const told = raw.content.places.filter(place => place.note && !place.hidden);
    assert.equal(raw.content.places.filter(place => !place.note).length, 0, 'every place of the pack says what it is');
    for (const place of told) assert.equal(named(places, place.name)?.note, place.note.trim(), place.name);
    assert.equal(places.some(place => place.tags.some(tag => tag.startsWith('clear-'))), false, 'a clearance tag is not a feature');
});

test('a place the pack says nothing about, or the story made, has no note', () => {
    const bare = packWorld((name, { kind }) => (kind === 'places' ? [{ name: 'Plain Town', x: 1, y: 2, tags: ['river', 7, ''] }, { name: 'Odd Town', x: 3, y: 4, note: 5, tags: 'river' }] : []));
    const plain = selectWorld({ atlasView: atlasView(worldOf(initialAtlas(), bare), '') }).places;
    assert.deepEqual([named(plain, 'Plain Town').note, named(plain, 'Plain Town').tags], [null, ['river']]);
    assert.deepEqual([named(plain, 'Odd Town').note, named(plain, 'Odd Town').tags], [null, []]);
    const places = seen(atlasWith('Mardle\'s Switch'));
    assert.equal(named(places, 'Mardle\'s Switch').note, null);
    assert.deepEqual(named(places, 'Mardle\'s Switch').tags, []);
});

test('a hidden place and its note stay out until the story goes there', () => {
    const hidden = raw.content.places.filter(place => place.hidden);
    assert.ok(hidden.length);
    const before = JSON.stringify(seen(atlasWith('Bluewatch Village')));
    for (const place of hidden) assert.equal(before.includes(JSON.stringify(place.note)), false, place.name);
    assert.match(named(seen(atlasWith('Veilgrave')), 'Veilgrave').note, /Hidden cult town/);
});
