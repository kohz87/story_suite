// The shipped Arsveil-Type0 zip: it holds a portrait for each of its cast, each small enough to be kept as it is, and is what the build script gives.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readPackZip } from '../../packs/bundle.js';
import { PORTRAIT_LIMITS } from '../../packs/limits.js';
import { readZip } from '../../packs/zip.js';
import { buildArsveilType0Zip } from '../../scripts/core/build-example-zip.mjs';

const packs = new URL('../../examples/packs/', import.meta.url);
const written = JSON.parse(readFileSync(new URL('arsveil-type0/pack.json', packs), 'utf8')).content.cast;
const onDisk = () => new Uint8Array(readFileSync(new URL('arsveil-type0.zip', packs)));

test('each has a portrait that is kept as it is, and the zip holds them and is up to date', async () => {
    const files = readdirSync(new URL('arsveil-type0/portraits/', packs)).sort();
    assert.deepEqual(files, written.map(person => person.portrait).sort());
    for (const file of files) assert.ok(readFileSync(new URL(`arsveil-type0/portraits/${file}`, packs)).length <= PORTRAIT_LIMITS.bytes, file);
    assert.ok(Buffer.from(onDisk()).equals(Buffer.from(buildArsveilType0Zip())), 'examples/packs/arsveil-type0.zip is out of date');
    const read = await readPackZip(onDisk());
    assert.equal(read.ok, true, read.message);
    assert.equal(read.files.length, written.length);
});

test('the zip carries pack.json and game.json minified: the same content in the same order as the pretty-printed source files', async () => {
    const entries = readZip(onDisk());
    for (const [name, from] of [['pack.json', 'arsveil-type0/pack.json'], ['game.json', 'ersveil-game/pack.json']]) {
        const inside = new TextDecoder().decode(await entries.find(entry => entry.name === name).read());
        const source = readFileSync(new URL(from, packs), 'utf8');
        assert.equal(inside, JSON.stringify(JSON.parse(source)), name);
        assert.ok(!inside.includes('\n'), `${name} has no line breaks`);
        assert.deepEqual(JSON.parse(inside), JSON.parse(source), name);
    }
});
