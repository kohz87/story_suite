// A pack's picture set is its cast's portraits and its lore figures': an import stores both, a zip may carry both, the Studio exports both,
// `packs.figures` lists the figures whose picture is stored; a card carries the cast's pictures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPacksPart } from '../../packs/index.js';
import { readPackZip } from '../../packs/bundle.js';
import { readPortraitsEntry } from '../../packs/card.js';
import { castPortraitNames, packPortraitNames } from '../../packs/portrait-names.js';
import { readZip } from '../../packs/zip.js';
import { exportZip } from '../../studio/export.js';
import { portraitNames } from '../../studio/load.js';
import { fakeSettings } from './helpers/fake-settings.js';
import { pack } from './helpers/fixtures.js';
import { fakeFiles, picked, png, webp } from './helpers/portraits.js';
import { zip } from './helpers/zip.js';

const person = (id, portrait) => ({ kind: 'companion', id, name: id[0].toUpperCase() + id.slice(1), role: 'A friend.', look: 'Look.', start: { place: 'Docks', goal: 'A goal.' }, ...(portrait ? { portrait } : {}) });
const figure = (title, portrait, names) => ({ title, keys: [title.split(' ')[0]], text: `About ${title}.`, portrait, names });
const world = (version = '1.0.0', lore = [figure('Wren Tallow', 'wren.webp', ['Wren Tallow', 'Lady Wren']), figure('Pim Ashby', 'pim.png', ['Pim Ashby'])]) =>
    pack({ version, content: { cast: [person('marlow', 'marlow.webp')], lore: [...lore, { title: 'The Old Mill', keys: ['mill'], text: 'A mill.' }] } });
const setup = () => {
    const files = fakeFiles();
    const { part, packs } = createPacksPart({ settings: fakeSettings(), portraitFiles: files });
    return { files, packs, figures: () => part.queries['packs.figures']({}, {}) };
};

test('the picture names: the cast\'s in cast order, then the lore figures\' in lore order, each once; the cast\'s alone for a card', () => {
    const doc = world('1.0.0', [figure('Wren Tallow', 'wren.webp', ['Wren Tallow']), figure('Pim Ashby', 'marlow.webp', ['Pim Ashby'])]);
    assert.deepEqual(packPortraitNames(doc), ['marlow.webp', 'wren.webp']);
    assert.deepEqual(castPortraitNames(doc), ['marlow.webp']);
    assert.deepEqual(portraitNames(world()), ['marlow.webp', 'wren.webp', 'pim.png'], 'the Studio opens and exports the same set');
    assert.deepEqual(packPortraitNames(null), []);
});

test('an import stores the lore figures\' pictures beside the cast\'s, says which are missing, and still refuses a file no one names', async () => {
    const { packs, files } = setup();
    const result = await packs.install(world(), { files: [picked('marlow.webp', webp()), picked('wren.webp', webp(300, 1)), picked('stray.png', png())] });
    assert.equal(result.ok, true);
    assert.deepEqual(result.portraits.stored, ['marlow.webp', 'wren.webp']);
    assert.deepEqual(result.portraits.missing, ['pim.png']);
    assert.match(result.portraits.refused[0].message, /stray.png is not named by any person in this pack \(no cast or lore entry has "portrait": "stray.png"\)/);
    assert.equal(files.files.size, 2);
});

test('a pack whose only pictures are lore figures\' still reports its portraits; packs.figures { all } gives the unstored figures with url null', async () => {
    const { packs, part } = createPacksPart({ settings: fakeSettings(), portraitFiles: fakeFiles() });
    const result = await packs.install(pack({ content: { lore: [figure('Wren Tallow', 'wren.webp', ['Wren Tallow'])] } }));
    assert.deepEqual(result.portraits, { stored: [], refused: [], missing: ['wren.webp'], dropped: 0 });
    assert.deepEqual(part.queries['packs.figures']({}, {}), []);
    assert.deepEqual(part.queries['packs.figures']({}, { all: true }), [{ pack: 'mini', title: 'Wren Tallow', file: 'wren.webp', names: ['Wren Tallow'], url: null }]);
});

test('packs.figures: the world\'s figures whose picture is stored, with their names and URL; a newer version without the figure drops it', async () => {
    const { packs, figures } = setup();
    assert.deepEqual(figures(), [], 'nothing installed');
    await packs.install(world(), { files: [picked('wren.webp', webp())] });
    const listed = figures();
    assert.equal(listed.length, 1, 'Pim has no stored picture: left out');
    assert.deepEqual({ ...listed[0], url: undefined }, { pack: 'mini', title: 'Wren Tallow', file: 'wren.webp', names: ['Wren Tallow', 'Lady Wren'], url: undefined });
    assert.match(listed[0].url, /^\/user\/files\/storysuite-portrait-mini-[0-9a-f]{8}\.webp$/);
    const later = await packs.install(world('1.1.0', [figure('Pim Ashby', 'pim.png', ['Pim Ashby'])]), { files: [picked('pim.png', png())] });
    assert.equal(later.portraits.dropped, 1, 'wren.webp left with the figure');
    assert.deepEqual(figures().map(item => item.title), ['Pim Ashby']);
});

test('a zip may carry the lore figures\' pictures; one no cast or lore entry names still refuses the zip', async () => {
    const text = new TextEncoder().encode(JSON.stringify(world()));
    const read = await readPackZip(zip([{ name: 'pack.json', bytes: text }, { name: 'portraits/marlow.webp', bytes: webp() }, { name: 'portraits/wren.webp', bytes: webp(300, 1) }, { name: 'portraits/pim.png', bytes: png() }]));
    assert.equal(read.ok, true, read.message);
    assert.deepEqual(read.files.map(file => file.name), ['marlow.webp', 'wren.webp', 'pim.png']);
    const stray = await readPackZip(zip([{ name: 'pack.json', bytes: text }, { name: 'portraits/ghost.png', bytes: png() }]));
    assert.equal(stray.ok, false);
    assert.match(stray.message, /"portraits\/ghost.png", which is not pack.json or a portrait the pack's cast or lore names/);
});

test('the Studio\'s zip carries the cast\'s pictures, then the figures\', and names the ones it does not hold', () => {
    const doc = world();
    const out = exportZip({ text: JSON.stringify(doc), doc, portraits: [{ name: 'wren.webp', bytes: webp() }, { name: 'marlow.webp', bytes: webp(200, 1) }] });
    assert.deepEqual(readZip(out.bytes).map(entry => entry.name), ['pack.json', 'portraits/marlow.webp', 'portraits/wren.webp']);
    assert.deepEqual(out.missing, ['pim.png']);
});

test('a card\'s portraits entry is read for the cast only: a lore figure\'s picture on a card is skipped', () => {
    const data = 'data:image/png;base64,' + Buffer.from(png()).toString('base64');
    const normalized = { id: 'mini', version: '1.0.0', content: world().content };
    const got = readPortraitsEntry(JSON.stringify({ v: 1, pack: 'mini', version: '1.0.0', files: { 'marlow.webp': data.replace('image/png', 'image/webp').replace(/base64,.*/, 'base64,' + Buffer.from(webp()).toString('base64')), 'wren.webp': data } }), normalized);
    assert.equal(got.ok, true);
    assert.deepEqual(got.files.map(file => file.name), ['marlow.webp']);
    assert.deepEqual(got.lines, ['Card portrait wren.webp skipped: no cast member of the pack names that file.']);
});
