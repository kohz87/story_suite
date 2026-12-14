// A pack as one zip (zip.js, bundle.js): Story Studio's export, pack.json and a portraits/ folder. What it reads, and what it
// refuses in plain words: encrypted, zip64, several disks, a path with "..", a file the pack does not name, too much unpacked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readZip, ZipProblem } from '../../packs/zip.js';
import { readPackZip } from '../../packs/bundle.js';
import { ZIP_LIMITS } from '../../packs/limits.js';
import { installFakeDom, texts } from '../helpers/ui-fake-dom.js';
import { renderPacksPanel } from '../../packs/panel.js';
import { createPacksPart } from '../../packs/index.js';
import { fakeSettings } from './helpers/fake-settings.js';
import { fakeFiles, fakeImageIo, png, pngOf, webp } from './helpers/portraits.js';
import { pack } from './helpers/fixtures.js';
import { zip } from './helpers/zip.js';

const person = (id, portrait) => ({ kind: 'companion', id, name: id[0].toUpperCase() + id.slice(1), role: 'A friend.', look: 'Look.', start: { place: 'Docks', goal: 'A goal.' }, portrait });
const packText = (...people) => JSON.stringify(pack({ content: { cast: people } }));
const text = value => new TextEncoder().encode(value);
const good = () => zip([
    { name: 'pack.json', bytes: text(packText(person('fenna', 'fenna.webp'), person('sera', 'sera.png'))) },
    { name: 'portraits/', bytes: new Uint8Array(0) },
    { name: 'portraits/fenna.webp', bytes: webp(500, 1), method: 'store' },
    { name: 'portraits/sera.png', bytes: png(500, 2) },
]);
const refusedWith = async (bytes, pattern) => {
    const result = await readPackZip(bytes);
    assert.equal(result.ok, false);
    assert.match(result.message, pattern);
};

test('a good zip: pack.json and the portraits it names, stored and deflated', async () => {
    const result = await readPackZip(good());
    assert.equal(result.ok, true);
    assert.equal(JSON.parse(result.text).id, 'mini');
    assert.deepEqual(result.files.map(file => [file.name, file.size]), [['fenna.webp', 500], ['sera.png', 500]]);
    assert.deepEqual(await result.files[0].read(), webp(500, 1));
    assert.deepEqual(await result.files[1].read(), png(500, 2));
});

test('a zip is read by its central directory: names, sizes, folders left out', async () => {
    const entries = readZip(good());
    assert.deepEqual(entries.map(entry => entry.name), ['pack.json', 'portraits/fenna.webp', 'portraits/sera.png']);
});

test('a path that climbs out of the folder is refused (zip slip), as are absolute and backslash paths', async () => {
    const slip = name => zip([{ name: 'pack.json', bytes: text(packText(person('a', 'a.png'))) }, { name, bytes: png() }]);
    for (const name of ['portraits/../../evil.png', '../a.png', 'portraits/..', '/etc/a.png', 'portraits\\a.png', 'C:/a.png']) {
        await refusedWith(slip(name), /path that is not allowed/);
    }
    assert.throws(() => readZip(slip('a/../b.png')), ZipProblem);
});

const MB = 1024 * 1024;
// A zip whose directory declares `count` portraits of `size` bytes each (the data itself is tiny: only the directory is read here).
const declared = (count, size, extra = {}) => zip([
    { name: 'pack.json', bytes: text(packText(...Array.from({ length: count }, (_, n) => person(`p${n}`, `p${n}.png`)))) },
    ...Array.from({ length: count }, (_, n) => ({ name: `portraits/p${n}.png`, bytes: png(100, n), size, method: 'store', packed: size, ...extra })),
]);

test('too much unpacked: by the sizes the zip declares, and by what really comes out of a zip that lies', async () => {
    // 64 portraits at 10 MB (the most a pack may name: cast and lore figures together) fit; one more does not, nor does a file over 10 MB
    const full = await readPackZip(declared(64, 10 * MB));
    assert.equal(full.ok, true);
    assert.deepEqual(full.files.map(file => file.size), Array(64).fill(10 * MB));
    await refusedWith(declared(65, 10 * MB), /unpacks to more than 644 MB/);
    await refusedWith(declared(1, 10 * MB + 1), /"portraits\/p0.png" in the zip is larger than 10 MB/);
    // a small file whose directory claims a size smaller than the truth: the unpacking stops at the claim
    const lie = zip([{ name: 'pack.json', bytes: text(packText(person('a', 'a.png'))) }, { name: 'portraits/a.png', bytes: new Uint8Array(100_000), size: 1000 }]);
    const result = await readPackZip(lie);
    assert.equal(result.ok, true);
    await assert.rejects(result.files[0].read(), /larger than the zip says/);
});

test('a deflated file that claims to unpack to over 100 times its packed size is refused unread; small files and ordinary ratios are not', async () => {
    const squeezed = (size, packed) => zip([{ name: 'pack.json', bytes: text(packText(person('a', 'a.png'))) }, { name: 'portraits/a.png', bytes: png(100), size, packed }]);
    await refusedWith(squeezed(5 * MB, 20 * 1024), /"portraits\/a.png" in the zip claims to unpack to far more than it is packed from \(over 100 times\)/);
    assert.equal((await readPackZip(squeezed(5 * MB, 60 * 1024))).ok, true, 'about 85 times is allowed');
    assert.equal((await readPackZip(squeezed(200 * 1024, 100))).ok, true, 'a small file is never held to the ratio');
});

test('a pack.json over 2 MB inside a zip refuses the zip before it is unpacked', async () => {
    const big = zip([{ name: 'pack.json', bytes: text('x'), size: 2 * 1024 * 1024 + 1, method: 'store', packed: 2 * 1024 * 1024 + 1 }]);
    await refusedWith(big, /The pack.json in the zip is larger than 2048 KB/);
});

test('notes at the top level (README.md, notes .txt) are left out, not refused', async () => {
    const withNotes = zip([{ name: 'pack.json', bytes: text(packText(person('a', 'a.png'))) }, { name: 'portraits/a.png', bytes: png() }, { name: 'README.md', bytes: text('# notes') }, { name: 'validation.txt', bytes: text('ok') }]);
    const read = await readPackZip(withNotes);
    assert.equal(read.ok, true);
    assert.deepEqual(read.files.map(f => f.name), ['a.png']);
});

test('a file that is not pack.json or a portrait the pack names refuses the whole zip', async () => {
    const withExtra = name => zip([{ name: 'pack.json', bytes: text(packText(person('a', 'a.png'))) }, { name: 'portraits/a.png', bytes: png() }, { name, bytes: text('x') }]);
    await refusedWith(withExtra('docs/notes.txt'), /"docs\/notes.txt", which is not pack.json or a portrait the pack's cast or lore names/);
    await refusedWith(withExtra('script.js'), /"script.js"/);
    await refusedWith(withExtra('portraits/stray.png'), /"portraits\/stray.png"/);
    await refusedWith(withExtra('portraits/sub/a.png'), /"portraits\/sub\/a.png"/);
    await refusedWith(withExtra('__MACOSX/a'), /__MACOSX/);
    await refusedWith(zip([{ name: 'portraits/a.png', bytes: png() }]), /no pack.json/);
});

test('encrypted, zip64, split and unknown-method zips, damage, and things that are not zips', async () => {
    const files = [{ name: 'pack.json', bytes: text(packText(person('a'))) }];
    await refusedWith(zip([{ ...files[0], flags: 1 }]), /Encrypted/);
    await refusedWith(zip(files, { zip64Locator: true }), /Zip64/);
    await refusedWith(zip(files, { totalEntries: 0xffff }), /Zip64/);
    await refusedWith(zip(files, { disk: 1 }), /several disks/);
    await refusedWith(zip([{ ...files[0], crc: 1 }]), /damaged/);
    await refusedWith(text('this is not a zip file at all, just text'), /not a zip/);
    await refusedWith(new Uint8Array(5), /not a zip/);
    await refusedWith(zip(Array.from({ length: ZIP_LIMITS.entries + 1 }, (_, n) => ({ name: `f${n}`, bytes: text('x') }))), /at most 72/);
    await refusedWith(zip([files[0], files[0]]), /twice/);
    const truncated = good().slice(0, 100);
    await refusedWith(truncated, /not a zip/);
    // (only the length is read before the zip is refused: no 644 MB buffer is made for this)
    await refusedWith({ length: ZIP_LIMITS.archive + 1 }, /larger than 644 MB/);
});

// ---- through the Packs panel and an install ----

const doc = installFakeDom();
const tick = () => new Promise(resolve => setTimeout(resolve, 5));
const fileOf = (name, bytes, type = '') => ({ name, type, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), text: async () => new TextDecoder().decode(bytes) });
function mount(portraitIo = null) {
    const files = fakeFiles();
    const made = createPacksPart({ settings: fakeSettings(), portraitFiles: files, portraitIo });
    const root = doc.createElement('div');
    renderPacksPanel(root, { packs: made.packs, readLorebook: async () => ({ character: '', entries: [], problem: '' }), doc });
    const pick = async list => { const input = root.querySelector('.ss-packs-file'); input.files = list; input.dispatch('change'); await tick(); for (let n = 0; n < 200 && !texts(root, '.ss-packs-message')[0]; n += 1) await tick(); };
    return { files, made, root, pick };
}

test('the Packs panel imports a pack zip: the pack, its portraits, and a line that says so', async () => {
    const { files, made, root, pick } = mount();
    assert.equal(root.querySelector('.ss-packs-file').multiple, true);
    await pick([fileOf('ersveil-cast.zip', good(), 'application/zip')]);
    assert.deepEqual(texts(root, '.ss-packs-message'), ['Installed mini. 2 portraits saved.']);
    assert.equal(files.files.size, 2);
    assert.ok(made.part.queries['packs.portrait']({}, { pack: 'mini', file: 'sera.png' }));
});

test('the Packs panel: a bad zip imports nothing and says why; a zip picked with other files is not guessed at', async () => {
    const { files, made, root, pick } = mount();
    await pick([fileOf('bad.zip', zip([{ name: 'pack.json', bytes: text(packText(person('a', 'a.png'))) }, { name: 'portraits/../x.png', bytes: png() }]))]);
    assert.deepEqual(texts(root, '.ss-packs-message'), ['bad.zip was not imported.']);
    assert.match(texts(root, '.ss-packs-errors li')[0], /path that is not allowed/);
    await pick([fileOf('a.zip', good()), fileOf('pack.json', text(packText()))]);
    assert.match(texts(root, '.ss-packs-errors li')[0], /Pick the \.zip alone/);
    assert.equal(made.packs.list().length, 0);
    assert.equal(files.files.size, 0);
});

test('the Packs panel: pack.json picked with images; images the pack does not name are listed as not used', async () => {
    const { files, root, pick } = mount();
    await pick([fileOf('pack.json', text(packText(person('a', 'a.png')))), fileOf('a.png', png(300)), fileOf('x.png', png(300, 5)), fileOf('y.gif', text('GIF89a......'))]);
    assert.deepEqual(texts(root, '.ss-packs-message'), ['Installed mini. 1 portrait saved. 2 images not used.']);
    assert.equal(texts(root, '.ss-packs-errors li').length, 2);
    assert.equal(files.files.size, 1);
});

test('the Packs panel: portraits not picked are counted, never named (their file names are the unmet people\'s names)', async () => {
    const { root, pick } = mount();
    const people = ['cassian-orrel', 'mira-vane', 'tobias-kell'].map(id => person(id, `${id}.webp`));
    await pick([fileOf('pack.json', text(packText(...people))), fileOf('mira-vane.webp', webp(300))]);
    const message = texts(root, '.ss-packs-message')[0];
    assert.equal(message, 'Installed mini. 1 portrait saved; 2 portraits not picked; the people show without a picture until you add them.');
    const everything = `${message} ${texts(root, '.ss-packs-errors li').join(' ')}`;
    for (const hidden of ['cassian', 'orrel', 'tobias', 'kell', 'Cassian', 'Tobias']) assert.ok(!everything.includes(hidden), hidden);
    const one = mount();
    await one.pick([fileOf('pack.json', text(packText(person('lone-wolf', 'lone-wolf.png'))))]);
    assert.equal(texts(one.root, '.ss-packs-message')[0], 'Installed mini. 1 portrait not picked; that person shows without a picture until you add it.');
    assert.ok(!texts(one.root, '.ss-packs-message')[0].includes('lone'));
});

test('the Packs panel: large portraits in a zip, and picked beside pack.json, are made smaller and saved; one that cannot be is named', async () => {
    const big = pngOf(3000, 2000, 4 * MB, 3);
    const bundle = zip([
        { name: 'pack.json', bytes: text(packText(person('fenna', 'fenna.png'), person('sera', 'sera.webp'))) },
        { name: 'portraits/fenna.png', bytes: big, method: 'store' },
        { name: 'portraits/sera.webp', bytes: webp(500, 2), method: 'store' },
    ]);
    const zipped = mount(fakeImageIo());
    await zipped.pick([fileOf('cast.zip', bundle, 'application/zip')]);
    assert.deepEqual(texts(zipped.root, '.ss-packs-message'), ['Installed mini. 2 portraits saved.']);
    const sizes = [...zipped.files.files.values()].map(bytes => bytes.length);
    assert.equal(sizes.length, 2);
    assert.ok(sizes.every(size => size <= 150 * 1024));
    const files = mount(fakeImageIo({ bytesAt: () => 200 * 1024 }));
    await files.pick([fileOf('pack.json', text(packText(person('fenna', 'fenna.png')))), fileOf('fenna.png', big)]);
    assert.deepEqual(texts(files.root, '.ss-packs-message'), ['Installed mini. 1 portrait not picked; that person shows without a picture until you add it. 1 image not used.']);
    assert.deepEqual(texts(files.root, '.ss-packs-errors li'), ['fenna.png cannot be made small enough: a portrait may be at most 150 KB.']);
    assert.equal(files.files.files.size, 0);
});

// ---- game.json (pack format 4, job P6) ----

const world4 = { id: 'w4', format: 4, kind: 'world', version: '1.0.0', name: 'World four', requires: { suite: '^0.1' }, content: { lore: [{ id: 'a', title: 'A', keys: ['a'], text: 'Text.' }] } };
const game4 = { id: 'g4', format: 4, kind: 'game', version: '1.0.0', name: 'Game four', requires: { suite: '^0.1' }, content: { currency: { name: 'mark', coins: [{ name: 'mark', value: 1 }] } } };
const withGame = (game = game4) => zip([{ name: 'pack.json', bytes: text(JSON.stringify(world4)) }, { name: 'game.json', bytes: text(typeof game === 'string' ? game : JSON.stringify(game)) }]);

test('a zip may carry game.json: its text comes back beside the pack; a zip without one has no `game` key at all', async () => {
    const result = await readPackZip(withGame());
    assert.equal(result.ok, true);
    assert.equal(JSON.parse(result.game).id, 'g4');
    assert.deepEqual(result.files, []);
    assert.equal('game' in (await readPackZip(good())), false);
});

test('game.json is not a portrait and is not guessed at: a game.json alone has no pack.json; one over 2 MB refuses the zip', async () => {
    await refusedWith(zip([{ name: 'game.json', bytes: text(JSON.stringify(game4)) }]), /no pack.json/);
    await refusedWith(zip([{ name: 'pack.json', bytes: text(JSON.stringify(world4)) }, { name: 'game.json', bytes: text(' '.repeat(2 * 1024 * 1024 + 1)), method: 'store' }]), /game\.json in the zip is larger than 2048 KB/);
    await refusedWith(zip([{ name: 'pack.json', bytes: text(JSON.stringify(world4)) }, { name: 'portraits/game.json', bytes: text('x') }]), /portraits\/game\.json/);
});

test('the Packs panel installs both packs of a zip with a game.json, and says so', async () => {
    const { made, root, pick } = mount();
    await pick([fileOf('w4.zip', withGame(), 'application/zip')]);
    assert.deepEqual(texts(root, '.ss-packs-message'), ['Installed World four. Installed Game four (its game pack).']);
    assert.deepEqual(made.packs.list().map(item => [item.id, item.kind]).sort(), [['g4', 'game'], ['w4', 'world']]);
});

test('a game.json the checker refuses leaves the world installed and says which file was not imported; a pack.json alone installs one pack as before', async () => {
    const { made, root, pick } = mount();
    await pick([fileOf('w4.zip', withGame({ ...game4, kind: 'world' }), 'application/zip')]);
    assert.match(texts(root, '.ss-packs-message')[0], /^Installed World four\. w4\.zip's game\.json was not imported\.$/);
    assert.ok(texts(root, '.ss-packs-errors li').length > 0);
    assert.deepEqual(made.packs.list().map(item => item.id), ['w4']);
});

test('a zip\'s game.json that is a world pack, or a game with the world\'s own id, is not installed: the world stays as it was (REVPF4 10)', async () => {
    const asWorld = mount();
    await asWorld.pick([fileOf('w4.zip', withGame({ ...world4, id: 'other', name: 'Other world' }), 'application/zip')]);
    assert.match(texts(asWorld.root, '.ss-packs-message')[0], /^Installed World four\. w4\.zip's game\.json was not imported\.$/);
    assert.deepEqual(texts(asWorld.root, '.ss-packs-errors li'), ['game.json must be a game pack (it says kind "world").']);
    assert.deepEqual(asWorld.made.packs.list().map(item => item.id), ['w4']);
    const sameId = mount();
    await sameId.pick([fileOf('w4.zip', withGame({ ...game4, id: 'w4' }), 'application/zip')]);
    assert.deepEqual(texts(sameId.root, '.ss-packs-errors li'), ['game.json has the world\'s own id "w4"; a game pack needs an id of its own.']);
    assert.deepEqual(sameId.made.packs.list().map(item => [item.id, item.kind]), [['w4', 'world']], 'the world was not replaced');
});
