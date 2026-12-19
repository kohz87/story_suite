// Installed packs kept as SillyTavern user files (packs/pack-bodies.js through packs/installed.js): written and read back on install, read with
// the checker before a chat can use them, a pack still inside the settings moved out once, and a file that cannot be read held as failed, never as "no pack".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createInstalled } from '../../packs/installed.js';
import { createPackBodies } from '../../packs/pack-bodies.js';
import { stPackFiles } from '../../packs/st-adapter-parts/pack-files.js';
import { fakeSettings } from './helpers/fake-settings.js';

const sampleText = readFileSync(new URL('./fixtures/riverside-starter.json', import.meta.url), 'utf8');
const sample = () => JSON.parse(sampleText);

// A file store in memory, counting what it was asked; `refuse` makes put fail, `garble` makes the read-back differ.
const fakeFiles = ({ refuse = false, garble = false } = {}) => {
    const kept = new Map();
    const files = { kept, puts: 0, gets: 0, ready: () => true,
        put: async (name, text) => { files.puts += 1; if (refuse) throw new Error('the server answered 500'); kept.set(name, garble ? text + ' ' : text); },
        get: async name => { files.gets += 1; return kept.has(name) ? kept.get(name) : null; } };
    return files;
};
const setup = (files, initial = {}) => {
    const settings = fakeSettings(initial);
    return { settings, installed: createInstalled({ settings, bodies: createPackBodies({ files }) }) };
};
const settle = async () => { for (let turn = 0; turn < 20; turn += 1) await new Promise(resolve => setTimeout(resolve, 0)); };

test('an install writes the pack as a file, read back, and the settings keep only where it is', async () => {
    const files = fakeFiles();
    const { settings, installed } = setup(files);
    const result = await installed.install(sampleText, { origin: 'riverside.json' });
    assert.equal(result.ok, true);
    const [entry] = settings.root.packs;
    assert.equal(entry.pack, undefined, 'no pack inside the settings');
    assert.match(entry.file, /^storysuite-pack-riverside-starter-[0-9a-f]{16}\.json$/);
    assert.deepEqual(JSON.parse(files.kept.get(entry.file)), sample());
    assert.equal(entry.bytes, new TextEncoder().encode(JSON.stringify(sample())).length);
    assert.equal(installed.list()[0].bytes, entry.bytes);
    assert.equal(installed.packs()[0].content.items.length, 4);
    assert.deepEqual(installed.written('riverside-starter'), sample());
    assert.equal((await installed.install(sampleText)).action, 'unchanged', 'the same pack again is unchanged');
});

test('a page that opens on a pack kept as a file waits for it, then reads it whole', async () => {
    const files = fakeFiles();
    const first = setup(files);
    await first.installed.install(sampleText);
    const { installed } = setup(files, first.settings.root);
    assert.equal(installed.unchecked(), 'loading');
    assert.deepEqual(installed.packs(), [], 'no content before the file is read');
    assert.equal(installed.list()[0].bytes, first.settings.root.packs[0].bytes, 'its size as written meanwhile');
    await installed.ready();
    assert.equal(installed.unchecked(), null);
    assert.deepEqual(installed.packs().map(pack => pack.id), ['riverside-starter']);
    assert.equal(installed.ready(), undefined, 'nothing left to wait for');
});

test('a file that cannot be read holds the start as missing and says why; it is read again when asked again', async () => {
    const files = fakeFiles();
    const first = setup(files);
    await first.installed.install(sampleText);
    const name = first.settings.root.packs[0].file;
    const text = files.kept.get(name);
    files.kept.delete(name);
    const { installed } = setup(files, first.settings.root);
    await installed.ready();
    assert.equal(installed.unchecked(), 'missing', 'not "no pack": nothing that depends on it is written');
    assert.deepEqual(installed.packs(), []);
    assert.match(installed.list()[0].problem, /^The pack's file could not be read: storysuite-pack-riverside-starter-.*missing from SillyTavern's user files; install the pack again\.$/);
    files.kept.set(name, text);
    await installed.ready();
    assert.equal(installed.unchecked(), null);
    assert.equal(installed.packs().length, 1);
});

test('a pack still inside the settings is moved to a file once, the checked pack and its hash unchanged', async () => {
    const files = fakeFiles();
    const inside = setup(null);
    await inside.installed.install(sampleText);
    const { settings, installed } = setup(files, inside.settings.root);
    await installed.ready();
    const before = installed.packs()[0];
    await settle();
    const [entry] = settings.root.packs;
    assert.equal(entry.pack, undefined);
    assert.deepEqual(JSON.parse(files.kept.get(entry.file)), sample());
    assert.equal(settings.saves, 1, 'saved once');
    assert.equal(installed.packs()[0], before, 'the same checked pack: not checked again, the same hash');
    // An open page that still has the old list writes the pack back inside: the next page moves it again, to the same file.
    entry.pack = sample();
    const again = setup(files, settings.root);
    await again.installed.ready();
    await settle();
    assert.equal(again.settings.root.packs[0].pack, undefined);
    assert.equal(again.settings.root.packs[0].file, entry.file);
});

test('a server that will not keep the file leaves the pack inside the settings, and is asked once a page', async () => {
    for (const files of [fakeFiles({ refuse: true }), fakeFiles({ garble: true })]) {
        const { settings, installed } = setup(files);
        assert.equal((await installed.install(sampleText)).ok, true);
        assert.deepEqual(settings.root.packs[0].pack, sample());
        assert.equal(settings.root.packs[0].file, undefined);
        const puts = files.puts;
        await installed.ready();
        await settle();
        await installed.ready();
        await settle();
        assert.ok(files.puts <= puts + 1, 'one move a page at most');
        assert.deepEqual(settings.root.packs[0].pack, sample());
        assert.equal(installed.packs().length, 1);
    }
});

test('an update writes a new file and a remove deletes none: a page still open on the old list reads them', async () => {
    const files = fakeFiles();
    const { settings, installed } = setup(files);
    await installed.install(sampleText);
    const old = settings.root.packs[0].file;
    assert.equal((await installed.install({ ...sample(), version: '4.0.1' })).action, 'updated');
    const now = settings.root.packs[0].file;
    assert.notEqual(now, old);
    await installed.remove('riverside-starter');
    assert.deepEqual(settings.root.packs, []);
    assert.deepEqual([files.kept.has(old), files.kept.has(now)], [true, true]);
    // Removed and installed again: the same file, read back whole.
    await installed.install(sampleText);
    assert.equal(settings.root.packs[0].file, old);
    const { installed: next } = setup(files, settings.root);
    await next.ready();
    assert.equal(next.unchecked(), null);
});

test('a pack nobody uses that lost its file says so in its row and holds no chat', async () => {
    const files = fakeFiles();
    const first = setup(files);
    await first.installed.install(sampleText);
    files.kept.clear();
    const unused = setup(files, { ...first.settings.root, selected: { world: null } });
    await unused.installed.ready();
    assert.equal(unused.installed.unchecked(), null);
    assert.match(unused.installed.list()[0].problem, /missing from SillyTavern's user files/);
    const used = setup(files, first.settings.root);
    await used.installed.ready();
    assert.equal(used.installed.unchecked(), 'missing', 'the selected world holds the start');
});

test('without SillyTavern a pack kept as a file is missing, not loading forever', async () => {
    const { installed } = setup(null, { selected: { world: 'riverside-starter' }, packs: [{ id: 'riverside-starter', version: '4.0.0', kind: 'world', enabled: true, source: 'file', origin: '', file: 'storysuite-pack-riverside-starter-0000000000000000.json', bytes: 10 }] });
    await installed.ready();
    assert.equal(installed.unchecked(), 'missing');
    assert.match(installed.list()[0].problem, /pack files cannot be read on this page/);
});

test('the SillyTavern file store: UTF-8 text up as base64, read back past the cache, a missing file is null', async () => {
    const calls = [];
    const saved = new Map();
    const fetchImpl = async (url, options = {}) => {
        calls.push({ url, cache: options.cache, method: options.method ?? 'GET' });
        if (url === '/api/files/upload') { const body = JSON.parse(options.body); saved.set(body.name, new TextDecoder().decode(Uint8Array.from(atob(body.data), ch => ch.charCodeAt(0)))); return { ok: true, status: 200 }; }
        const name = url.slice('/user/files/'.length);
        return saved.has(name) ? { ok: true, status: 200, text: async () => saved.get(name) } : { ok: false, status: 404 };
    };
    const files = stPackFiles({ fetchImpl });
    assert.equal(files.ready(), false, 'no SillyTavern here');
    globalThis.SillyTavern = { getContext: () => ({ getRequestHeaders: () => ({ 'Content-Type': 'application/json' }) }) };
    try {
        assert.equal(files.ready(), true);
        await files.put('storysuite-pack-a-1.json', '{"name":"Ærsveil — “quoted”"}');
        assert.equal(await files.get('storysuite-pack-a-1.json'), '{"name":"Ærsveil — “quoted”"}');
        assert.equal(await files.get('storysuite-pack-gone.json'), null);
        assert.equal(calls.find(call => call.url.startsWith('/user/files/')).cache, 'no-store');
    } finally {
        delete globalThis.SillyTavern;
    }
});
