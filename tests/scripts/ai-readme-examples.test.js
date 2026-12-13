// The worked examples in AI-README.md are run: the module and its test with the testkit, and both packs with the pack checker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { tempDir } from '../../scripts/temp-dir.mjs';
import { checkPack } from '../../authoring-kit/check.mjs';
import { beastReader } from '../../modules/atlas/atlas/beasts.js';
import { beastsLine } from '../../modules/atlas/atlas/note-parts/beasts-line.js';
import { hereLine, mentionedLine } from '../../modules/atlas/atlas/note-parts/about-lines.js';
import { marketLine } from '../../modules/atlas/atlas/note-parts/market-line.js';
import { tradeReader } from '../../modules/atlas/atlas/trade.js';
import { loreCheck } from '../../studio/lore-check.js';
import { pastedPack, pasteRefusal } from '../../studio/paste/apply.js';
import { planPaste } from '../../studio/paste/plan.js';
import { PASTE_FORMAT } from '../../studio/paste/read.js';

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
  const beasts = beastReader(pack.content.regions);
  const places = pack.content.places.map(place => ({ ...place, trade: trade(place), beasts: beasts(place) }));
  const world = { places, find: name => places.find(place => place.name === name) ?? null };
  const town = world.find('Pellwick');
  assert.equal(`${hereLine(town)}\n${marketLine(world, 'Pellwick')}`, block('text lore-lines'));
  assert.equal(['The Hag Reeds', 'The Salt Cellars'].flatMap(name => [hereLine(world.find(name)), marketLine(world, name) || beastsLine(world, name)]).join('\n'), block('text beast-lines'));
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

test('the paste format is the one the Studio copies, and the example goes through the real parser to the same places and entries as the JSON', () => {
  assert.equal(block('text paste-format'), PASTE_FORMAT);
  const whole = JSON.parse(block('json lore-example'));
  const { placeKinds, regions, places, lore } = whole.content;
  const bare = { ...whole, content: { placeKinds, regions: regions.map(({ id, name, climate }) => ({ id, name, climate })) } };
  const { items, unused } = planPaste(bare, block('text paste-example'));
  const offers = items.flatMap(item => item.offers);
  assert.deepEqual([unused, items.flatMap(item => item.warnings), offers.flatMap(offer => [offer.why, ...offer.warnings]).filter(Boolean)], [[], [], []]);
  assert.equal(pasteRefusal(bare, offers), '');
  const { doc } = pastedPack(bare, offers);
  assert.deepEqual(doc.content, { placeKinds, regions, places, lore });
  const told = name => items.find(item => item.name === name).told;
  assert.equal(told('Pellwick').join('\n'), block('text lore-lines'));
  assert.equal([...told('The Hag Reeds'), ...told('The Salt Cellars')].join('\n'), block('text beast-lines'));
  assert.deepEqual(items[0].wild.places, ['The Hag Reeds']);
  assert.equal(checkPack(doc).ok, true);
});

test('an answer to the first prompt, pasted whole all the same: its headings are no lore, and nothing under them is ticked', () => {
  const { items, unused } = planPaste(JSON.parse(block('json lore-example')), 'Region to add first: Salt Reach, coastal.\n\nRoutes:\n- Pellwick to Low Fenning: road, 14 km\n\nThe Tidewrights: They mend the poles.\n\n## Secrets\n\nOdo Harl: He sank both boats.');
  assert.deepEqual(unused.map(({ text }) => text), ['Secrets']);
  assert.deepEqual(items.map(({ name, offers }) => [name, offers[0].tick, offers[0].all]), [['Region to add first', false, false], ['Routes', false, false], ['The Tidewrights', true, true], ['Odo Harl', false, false]]);
});

test('the ready prompts name only commands and Studio words that are there', () => {
  const studio = ['studio/parts.js', 'studio/views/map.js', 'studio/edit/regions.js'].map(rel => fs.readFileSync(path.join(REPO, rel), 'utf8')).join('\n');
  for (const tag of ['new-region', 'fill', 'check']) assert.match(block(`text prompt-${tag}`), /Follow "Writing places, notes and lore" in AI-README\.md/);
  for (const name of ['Lore check', 'Paste', 'Dry run', 'Problems', 'Places & routes']) assert.ok(studio.includes(`name: '${name}'`), name);
  assert.ok(studio.includes("'Add a route'") && studio.includes('+ Add a ${NOUN[key].one}') && fs.existsSync(path.join(REPO, 'authoring-kit/check.mjs')));
});

test('the guide names the version the suite has', () => {
  const version = /SUITE_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(REPO, 'core/version.js'), 'utf8'))[1];
  assert.ok(README.includes(`**Version \`${version}\`**`));
});
