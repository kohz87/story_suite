import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { checkRelease } from '../../scripts/release/check.mjs';
import { bundledPacks, packRangeProblems, planPackRanges } from '../../scripts/release/pack-ranges.mjs';
import { writeVersions } from '../../scripts/release/versions.mjs';
import { buildArsveilZip } from '../../scripts/core/build-example-zip.mjs';
import { SUITE_VERSION } from '../../core/version.js';
import { tempDir } from '../../scripts/temp-dir.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const files = {
  'package.json': `{\n  "name": "x",\n  "version": "${SUITE_VERSION}"\n}\n`,
  'core/version.js': `export const SUITE_VERSION = '${SUITE_VERSION}';\n`,
  // Tab-indented, as two of the real packs are; the game pack is the zip's game.json.
  'examples/packs/arsveil/pack.json': '{\n\t"id": "arsveil",\n\t"version": "0.1.6",\n\t"requires": {\n\t\t"suite": "^0.1.7"\n\t},\n\t"content": {}\n}\n',
  'examples/packs/ersveil-game/pack.json': '{\n  "id": "ersveil-game",\n  "version": "4.3.2",\n  "requires": { "suite": "^0.1" },\n  "content": {}\n}\n',
};
function fake(overrides = {}) {
  const dir = tempDir('release-pack-ranges-');
  for (const [name, text] of Object.entries({ ...files, ...overrides })) {
    if (text === null) continue;
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}
const read = (dir, name) => fs.readFileSync(path.join(dir, name), 'utf8');

test('every bundled pack in the tree admits the suite version', () => {
  assert.ok(bundledPacks(root).length >= 6);
  assert.deepEqual(packRangeProblems(root, SUITE_VERSION), []);
});

test('a release writes ^major.minor into each bundled pack, leaves its own version and layout, and rebuilds the zip', () => {
  const dir = fake({ 'examples/packs/arsveil.zip': 'stale' });
  try {
    writeVersions(dir, '0.2.3');
    assert.equal(read(dir, 'examples/packs/arsveil/pack.json'), files['examples/packs/arsveil/pack.json'].replace('^0.1.7', '^0.2'));
    assert.equal(read(dir, 'examples/packs/ersveil-game/pack.json'), files['examples/packs/ersveil-game/pack.json'].replace('^0.1', '^0.2'));
    assert.deepEqual(packRangeProblems(dir, '0.2.3'), []);
    const zip = fs.readFileSync(path.join(dir, 'examples/packs/arsveil.zip'));
    assert.equal(Buffer.compare(zip, Buffer.from(buildArsveilZip(new URL(`file://${dir}/examples/packs/`)))), 0, 'the zip is what the build gives');
    assert.match(zip.toString('latin1'), /"suite":"\^0\.2"/);
    assert.equal(fs.existsSync(path.join(dir, 'examples/packs/ersveil.zip')), false, 'a zip the tree does not have is not made');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a pack with no single requires.suite stops the release before anything is written', () => {
  const dir = fake({ 'examples/packs/ersveil-game/pack.json': '{ "id": "g", "requires": {} }\n' });
  try {
    assert.throws(() => planPackRanges(dir, '0.2.0'), /ersveil-game\/pack\.json has no single requires\.suite/);
    assert.throws(() => writeVersions(dir, '0.2.0'), /no single requires\.suite/);
    assert.equal(JSON.parse(read(dir, 'package.json')).version, SUITE_VERSION);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the release gate names a bundled pack whose range does not admit the suite version', async () => {
  const dir = fake({ 'examples/packs/arsveil/pack.json': '{ "id": "a", "requires": { "suite": "^0.2" } }\n', 'examples/packs/x/pack.json': '{ "id": "x" }\n' });
  execFileSync('git', ['init', '-q'], { cwd: dir });
  try {
    const { problems } = await checkRelease({ repoRoot: dir, outRoot: path.join(dir, 'out'), sets: [] });
    assert.deepEqual(problems, [
      `examples/packs/arsveil/pack.json requires.suite is ^0.2, which does not admit the suite version ${SUITE_VERSION}`,
      'examples/packs/x/pack.json has no requires.suite',
    ]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the authoring kit\'s example and reference packs are bundled packs too: listed, rewritten and checked', () => {
  const listed = bundledPacks(root);
  assert.ok(listed.includes('authoring-kit/examples/tiny-world/pack.json'));
  assert.ok(listed.includes('authoring-kit/reference/data-modules/faction-standing.pack.json'));
  const kit = '{\n  "id": "tiny",\n  "version": "1.0.0",\n  "requires": { "suite": "^0.1" }\n}\n';
  const dir = fake({ 'authoring-kit/examples/tiny/pack.json': kit, 'authoring-kit/reference/data-modules/meters.pack.json': kit, 'authoring-kit/reference/data-modules/notes.md': 'x' });
  try {
    assert.deepEqual(packRangeProblems(dir, '0.2.0').filter(line => line.startsWith('authoring-kit/')), [
      'authoring-kit/examples/tiny/pack.json requires.suite is ^0.1, which does not admit the suite version 0.2.0',
      'authoring-kit/reference/data-modules/meters.pack.json requires.suite is ^0.1, which does not admit the suite version 0.2.0',
    ]);
    writeVersions(dir, '0.2.0');
    assert.equal(read(dir, 'authoring-kit/examples/tiny/pack.json'), kit.replace('^0.1', '^0.2'));
    assert.equal(read(dir, 'authoring-kit/reference/data-modules/meters.pack.json'), kit.replace('^0.1', '^0.2'));
    assert.deepEqual(packRangeProblems(dir, '0.2.0'), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a zip that cannot be built stops the release before anything is written', () => {
  // The cast names a portrait the folder does not have: the zip build fails while it is planned.
  const broken = '{\n  "id": "arsveil",\n  "requires": { "suite": "^0.1" },\n  "content": { "cast": [{ "portrait": "gone.png" }] }\n}\n';
  const dir = fake({ 'examples/packs/arsveil/pack.json': broken, 'examples/packs/arsveil.zip': 'stale' });
  const before = Object.fromEntries(['package.json', 'core/version.js', 'examples/packs/arsveil/pack.json', 'examples/packs/ersveil-game/pack.json', 'examples/packs/arsveil.zip'].map(name => [name, read(dir, name)]));
  try {
    assert.throws(() => writeVersions(dir, '0.2.0'), /gone\.png/);
    for (const [name, text] of Object.entries(before)) assert.equal(read(dir, name), text, `${name} is untouched`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
