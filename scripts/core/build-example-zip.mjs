// Builds examples/packs/ersveil.zip from examples/packs/ersveil/ (the format 4 world pack, with its companion game pack examples/packs/ersveil-game/pack.json as
// game.json and its CONVERSION-NOTES.md):
// pack.json first, then portraits/<file> for each picture the cast names, in cast order, and each a lore figure names (not already in), in lore order, then the extra files. This is the layout Story Studio exports and Story Block's zip import reads (src/v2/packs/bundle.js).
// Also examples/packs/arsveil.zip and arsveil-type0.zip (no conversion notes).
// Their pack.json and game.json go in minified (the source file is pretty-printed for diffs; minified, the zip stays small); every other file goes in byte for byte.
// Deterministic: the zip is written by studio/zip-write.js (the one writer, shared with the Studio): every file is stored (no compression, so no dependence on the zlib version), names are UTF-8, there are no folder
// entries or extra fields, and the time stamp is fixed (1980-01-01), so rebuilding always gives the same bytes.
//
//   node scripts/core/build-example-zip.mjs           write the zips
//   node scripts/core/build-example-zip.mjs --check   exit 1 if a zip on disk is not what a rebuild gives
// Each builder takes the examples/packs/ folder as a URL (default: this tree's); planExampleZips(repoRoot, from) builds, without writing, the zips another
// tree has (from another copy of its examples/packs/, like a release's rewritten one: scripts/release/versions.mjs).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import { writeStoredZip } from '../../studio/zip-write.js';
import { packPortraitNames } from '../../packs/portrait-names.js';

const ownRoot = new URL('../../examples/packs/', import.meta.url);

const asWritten = bytes => bytes;
const minified = bytes => new TextEncoder().encode(JSON.stringify(JSON.parse(new TextDecoder().decode(bytes))));

/**
 * The zip of examples/packs/<folder>/: pack.json, then portraits/<file> for each picture the cast and then the lore figures name, then `extra` (`[[name in the zip, path from examples/packs/]]`).
 * `json`: what happens to pack.json and game.json on the way in.
 */
function buildFolderZip(root, folderName, extra, json = asWritten) {
    const folder = new URL(`${folderName}/`, root);
    const packBytes = new Uint8Array(readFileSync(new URL('pack.json', folder)));
    const names = packPortraitNames(JSON.parse(new TextDecoder().decode(packBytes)));
    const files = [
        { name: 'pack.json', bytes: json(packBytes) },
        ...names.map(name => ({ name: `portraits/${name}`, bytes: new Uint8Array(readFileSync(new URL(`portraits/${name}`, folder))) })),
    ];
    for (const [name, from] of extra) {
        const bytes = new Uint8Array(readFileSync(new URL(from, root)));
        files.push({ name, bytes: name === 'game.json' ? json(bytes) : bytes });
    }
    return writeStoredZip(files);
}

/** The Ersveil zip: the world pack examples/packs/ersveil/pack.json, the portraits its cast names, the game pack as game.json and the conversion notes. */
export function buildErsveilZip(root = ownRoot) { return buildFolderZip(root, 'ersveil', [['game.json', 'ersveil-game/pack.json'], ['CONVERSION-NOTES.md', 'ersveil/CONVERSION-NOTES.md']]); }

/** The Arsveil zip: Ersveil's world with its own cast (examples/packs/arsveil/pack.json), the portraits its cast names and the same game pack as game.json; both JSON files minified. */
export function buildArsveilZip(root = ownRoot) { return buildFolderZip(root, 'arsveil', [['game.json', 'ersveil-game/pack.json']], minified); }

/** The Arsveil-Type0 zip, built as Arsveil's: its own pack.json and the portraits its cast and its lore figures name, and the same game pack as game.json; both JSON files minified. */
export function buildArsveilType0Zip(root = ownRoot) { return buildFolderZip(root, 'arsveil-type0', [['game.json', 'ersveil-game/pack.json']], minified); }

const ZIPS = [['ersveil.zip', buildErsveilZip], ['arsveil.zip', buildArsveilZip], ['arsveil-type0.zip', buildArsveilType0Zip]];

/**
 * Builds, without writing, each example zip that `repoRoot`'s examples/packs/ has: [{ file (absolute path in that folder), bytes }]. `from`: the
 * examples/packs/ folder to build them from (a path; default: that same folder).
 */
export function planExampleZips(repoRoot, from = null) {
    const own = `${repoRoot.replace(/\/+$/, '')}/examples/packs/`;
    const source = pathToFileURL(`${(from ?? own).replace(/\/+$/, '')}/`);
    return ZIPS.filter(([file]) => existsSync(`${own}${file}`)).map(([file, build]) => ({ file: `${own}${file}`, bytes: build(source) }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    const check = process.argv.includes('--check');
    let stale = false;
    for (const [file, bytes] of ZIPS.map(([name, build]) => [name, build()])) {
        const target = new URL(file, ownRoot);
        if (check) {
            let onDisk = null;
            try { onDisk = readFileSync(target); } catch { /* missing */ }
            if (!onDisk || Buffer.compare(Buffer.from(bytes), onDisk) !== 0) { console.error(`examples/packs/${file} is not what scripts/core/build-example-zip.mjs builds; run it and commit the result.`); stale = true; }
            else console.log(`${file} is up to date`);
        } else {
            writeFileSync(target, bytes);
            console.log(`wrote examples/packs/${file} (${bytes.length} bytes)`);
        }
    }
    if (stale) process.exit(1);
}
