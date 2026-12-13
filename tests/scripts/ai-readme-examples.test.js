// The worked examples in AI-README.md are run: the module and its test with the testkit, and both packs with the pack checker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { tempDir } from '../../scripts/temp-dir.mjs';
import { checkPack } from '../../authoring-kit/check.mjs';
import { hereLine, mentionedLine } from '../../modules/atlas/atlas/note-parts/about-lines.js';
import { marketLine } from '../../modules/atlas/atlas/note-parts/market-line.js';
import { tradeReader } from '../../modules/atlas/atlas/trade.js';
import { loreCheck } from '../../studio/lore-check.js';

const REPO = path.resolve(import.meta.dirname, '../..');
const README = fs.readFileSync(path.join(REPO, 'AI-README.md'), 'utf8');
const block = tag => {
  const found = new RegExp('```' + tag + '\\n([\\s\\S]*?)\\n```').exec(README);
  assert.ok(found, `AI-README.md has no \`\`\`${tag} block`);
  return found[1];
};

test('the minimal module and its replay test pass in the testkit', () => {
  const dir = tempDir('ai-readme-example-');
  try {
    fs.writeFileSync(path.join(dir, 'lantern.js'), block('js module-example'));
    const testkit = pathToFileURL(path.join(REPO, 'testkit/index.js')).href;
    fs.writeFileSync(path.join(dir, 'lantern.test.js'), block('js test-example').replace('../../testkit/index.js', testkit));
    const result = spawnSync('node', ['--test', path.join(dir, 'lantern.test.js')], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the module example passes the registry checks', async () => {
  const dir = tempDir('ai-readme-example-');
  try {
    fs.writeFileSync(path.join(dir, 'lantern.js'), block('js module-example'));
    const { lantern } = await import(pathToFileURL(path.join(dir, 'lantern.js')).href);
    const { definitionProblems } = await import(pathToFileURL(path.join(REPO, 'core/registry.js')).href);
    assert.deepEqual(definitionProblems(lantern), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the minimal world pack and game pack pass the pack checker', () => {
  for (const tag of ['json pack-example', 'json game-example', 'json lore-example']) {
    const result = checkPack(block(tag));
    assert.equal(result.ok, true, `${tag}: ${JSON.stringify(result.errors)}`);
  }
});

test('the worked town: nothing for the Studio to flag, the lengths the guide gives, and the lines the narrator reads', () => {
  const pack = JSON.parse(block('json lore-example'));
  const { notes, entries, regions, keys, long } = loreCheck(pack);
  assert.deepEqual({ notes, entries, regions, keys, long }, { notes: [], entries: [], regions: [], keys: [], long: [] });
  const trade = tradeReader(pack.content.regions, []);
  const places = pack.content.places.map(place => ({ ...place, trade: trade(place) }));
  const world = { places, find: name => places.find(place => place.name === name) ?? null };
  const town = world.find('Pellwick');
  assert.equal(`${hereLine(town)}\n${marketLine(world, 'Pellwick')}`, block('text lore-lines'));
  for (const place of places) assert.ok(place.note.length >= 60 && place.note.length <= 160, `${place.name}: ${place.note.length}`);
  assert.ok(!mentionedLine(world, 'We left Pellwick.', null).includes('…'), 'a note of that length is told whole');
  const text = pack.content.lore[0].text;
  assert.ok(text.length >= 350 && text.length <= 550, String(text.length));
  // the lengths the guide names are the narrator's own
  const wordy = { id: 'pellwick', name: 'Pellwick', note: 'eels and salt '.repeat(35) };
  assert.ok(hereLine(wordy).length <= 360 && hereLine(wordy).length > 340);
  const said = mentionedLine({ places: [wordy] }, 'We left Pellwick.', null).length - 'Mentioned: Pellwick — '.length;
  assert.ok(said <= 161 && said > 140, String(said));
});

test('the guide names the version the suite has', () => {
  const version = /SUITE_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(REPO, 'core/version.js'), 'utf8'))[1];
  assert.ok(README.includes(`**Version \`${version}\`**`));
});
