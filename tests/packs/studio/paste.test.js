// Pasted text into a world pack: what the format reads (names, labels in any order, lore over several lines, what is no piece and why), what each
// piece would change and what waits for a tick, keys and their risks, where a new place goes, and the whole way to the checked pack and the exported book.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkPack } from '../../../studio/check.js';
import { exportLorebook } from '../../../studio/lorebook-export.js';
import { loreCheck } from '../../../studio/lore-check.js';
import { spellings } from '../../../studio/lore-keys.js';
import { pastedPack, pastePatches, pasteRefusal } from '../../../studio/paste/apply.js';
import { planPaste } from '../../../studio/paste/plan.js';
import { PASTE_FORMAT, readPaste } from '../../../studio/paste/read.js';
import { spotFinder } from '../../../studio/paste/spot.js';

const place = (id, name, x, y, more = {}) => ({ id, name, kind: 'town', region: 'low', x, y, ...more });
const pack = (more = {}) => ({ id: 'w', format: 4, kind: 'world', version: '1.0.0', name: 'W', requires: { suite: '^0.1' }, content: {
    placeKinds: { town: 'town', hamlet: 'village', Fort: 'outpost' },
    regions: [{ id: 'low', name: 'The Lowlands', aliases: ['Low Country'], makes: ['grain'], lacks: ['timber'] }, { id: 'moor', name: 'High Moor' }],
    places: [place('ford', 'Stone Ford', 0, 0, { note: 'Old note.', makes: ['rope'], aliases: ['The Crossing', 'market'] }), place('vale', 'Vale', 20, 0), place('rest', "Miller's Rest-House", 10, 10), place('den', 'Den', 0, 20, { hidden: true }), place('deep', 'Vale / Old Cellars', 20, 1, { kind: 'none' })],
    lore: [{ title: 'Vale', keys: ['Vale', 'the vale'], text: 'Old text.' }, { title: 'Blank', keys: ['Blank'], text: '' }], ...more } });
const offersOf = plan => plan.items.flatMap(item => item.offers);
const open = plan => offersOf(plan).filter(offer => !offer.why);
const byField = item => Object.fromEntries(item.offers.map(offer => [offer.field, offer]));
const one = (text, doc = pack()) => planPaste(doc, text).items[0];

test('reading: a name on its own line or before a colon, labels in any order and case, lore over several lines', () => {
    const { blocks, unused } = readPaste('Millbrook: a mill town on the river,\nwith six wheels.\n\n\nSalt Ford\r\nLORE: First line\r\nsecond line\nnote: A ford.\ndear here: iron, salt\nKind : town\nand more lore\n\n## **The Guild**\n- Note: none\n- Cheap here: rope');
    assert.deepEqual(blocks.map(({ name, fields }) => ({ name, fields })), [
        { name: 'Millbrook', fields: { lore: 'a mill town on the river, with six wheels.' } },
        { name: 'Salt Ford', fields: { lore: 'First line second line and more lore', note: 'A ford.', lacks: 'iron, salt', kind: 'town' } },
        { name: 'The Guild', fields: { note: 'none', makes: 'rope' } }]);
    assert.deepEqual(unused, []);
});

test('reading: what is no piece is listed with the reason, and marks around the text are dropped', () => {
    const { blocks, unused } = readPaste("```text\nSt. Alban’s: A chapel.\n```\n\n---\n\nThe wheel turned all night. Nobody slept.\n\nKind: town\nNote: x\n\nAlone\n\nName: Dell\nLore: A dell.\n\nDell: Again.\n\n" + `${'long '.repeat(30)}: text\n\na@b: text\n\nInn\nNote: one\nNote: two\nLore: list:\n- a\n- b`);
    assert.deepEqual(blocks.map(({ name }) => name), ['St. Alban’s', 'Dell', 'Inn']);
    const { name, fields, twice, strange, doubt } = blocks[2];
    assert.deepEqual({ name, fields, twice, strange, doubt }, { name: 'Inn', fields: { note: 'one', lore: 'list:\n- a\n- b' }, twice: ['Note'], strange: [], doubt: '' });
    assert.deepEqual(unused.map(({ text }) => text.slice(0, 12)), ['The wheel tu', 'Kind: town', 'Alone', 'Dell: Again.', 'long long lo', 'a@b: text']);
    for (const [n, why] of [/reads as a sentence/, /starts with “Kind:”/, /only a name/, /in the text twice/, /reads as a sentence/, /“@”/].entries()) assert.match(unused[n].why, why);
    assert.deepEqual(readPaste(''), { blocks: [], unused: [] });
    assert.equal(readPaste('Names: Human Cultures\nLore: x', name => name === 'Names: Human Cultures').blocks[0].name, 'Names: Human Cultures');
});

test('the format the Studio copies is read as three pieces, a town, a wild place and a piece of lore', () => {
    const { blocks } = readPaste(PASTE_FORMAT.slice(PASTE_FORMAT.indexOf('\n\n'), PASTE_FORMAT.indexOf('\n\nRules:')));
    assert.deepEqual(blocks.map(({ fields }) => Object.keys(fields)), [['kind', 'region', 'near', 'note', 'makes', 'lacks', 'lore'], ['kind', 'region', 'note', 'beasts'], ['lore']]);
});

test('keys: both apostrophes, the spelling without its hyphen, the part the story says; other names only when they are safe', () => {
    assert.deepEqual(spellings("Miller's Rest-House"), ["Miller's Rest-House", 'Miller’s Rest-House', "Miller's Rest House", 'Miller’s Rest House']);
    assert.deepEqual(byField(one("Miller's Rest-House: An inn.")).lore.keys, spellings("Miller's Rest-House"));
    const ford = byField(one('stone ford: A ford.')).lore;
    assert.deepEqual([ford.edit.add.title, ford.keys], ['Stone Ford', ['Stone Ford', 'The Crossing']]); // "market" is an everyday word
    assert.deepEqual(byField(one('Old Cellars: Cold.')).lore.keys, ['Old Cellars']);
    assert.deepEqual(byField(one('The Smokewives: A guild.')).lore.keys, ['The Smokewives', 'Smokewives']);
    assert.deepEqual(byField(one('The King: A king.')).lore.keys, ['The King']);
    const risky = byField(one('Silver: A coin.')).lore;
    assert.deepEqual([risky.keys, risky.tick], [['Silver'], true]);
    assert.match(risky.warnings[0], /^May fire too often\. “Silver”: an everyday word\./);
});

test('lore: a new entry is ticked, a replaced text waits for a tick, an empty entry is filled, a hidden place’s entry waits, a long text is said', () => {
    const vale = byField(one('Vale: New text.')).lore;
    assert.deepEqual([vale.tick, vale.all, vale.was, vale.now, vale.edit], [false, true, 'Old text.', 'New text.', { list: 'lore', index: 0, set: { text: 'New text.' } }]);
    assert.match(vale.tips[0], /Its keys stay: Vale, the vale\./);
    assert.equal(byField(one('Blank: Filled.')).lore.tick, true);
    assert.deepEqual(one('Vale: Old text.').already, ['Lore']);
    const den = byField(one('Den: A den of thieves.')).lore;
    assert.deepEqual([den.tick, den.all], [false, false]);
    assert.match(den.warnings[0], /This place is hidden/);
    assert.match(byField(one(`Inn: ${'word '.repeat(400)}`)).lore.warnings[0], /is very long/);
    assert.match(byField(one(`Inn: ${'word '.repeat(900)}`)).lore.why, /holds at most 4,000/);
});

test('a place that is there: only what the block gives changes; what replaces something shows the old and waits', () => {
    const item = one('Stone Ford\nKind: FORT\nRegion: low country\nAt: 5, -3\nNote: New note.\nDear: iron, salt.');
    const { kind, region, at, note, lacks, makes } = byField(item);
    assert.deepEqual([kind.tick, kind.was, kind.now], [false, 'town', 'Fort']);
    assert.equal(region, undefined);
    assert.deepEqual(item.already, ['Region']);
    assert.deepEqual([at.tick, at.was, at.edit.set], [false, 'x 0, y 0', { x: 5, y: -3 }]);
    assert.deepEqual([note.tick, note.was, note.now], [false, 'Old note.', 'New note.']);
    assert.deepEqual([lacks.tick, lacks.edit.set], [true, { lacks: ['iron', 'salt'] }]);
    assert.equal(makes, undefined);
    assert.deepEqual(item.told, ['Here: Stone Ford — New note.', 'Cheap here: rope. Dear: iron, salt.']);
    assert.match(byField(one('Vale\nCheap: bells')).makes.tips[0], /no longer gets its region’s Dear \(timber\)/);
    assert.deepEqual(one('The Lowlands\nCheap: flour\nNote: x').told, ['Cheap here: flour. Dear: timber.']);
    assert.match(one('The Lowlands\nCheap: flour\nNote: x').warnings[0], /is a region, which has no Note/);
});

const wild = () => pack({ placeKinds: { town: 'town', wood: 'none', dungeon: 'none' },
    regions: [{ id: 'low', name: 'The Lowlands', makes: ['grain'], beasts: ['boars'] }, { id: 'moor', name: 'High Moor' }],
    places: [place('ford', 'Ford', 0, 0), place('wood', 'Dark Wood', 9, 0, { kind: 'wood' }), place('pit', 'Pit', 0, 9, { kind: 'dungeon' }), place('hush', 'Hush', 9, 9, { kind: 'wood', beasts: [] })] });
const BEASTS = names => `Beasts here, among others: ${names}. None need appear.`;

test('beasts of a place: told in the wild, its own in place of its region’s; where goods are told that is said', () => {
    const pit = one('Pit\nBeasts: cave bears, blind crabs,\nblind crabs.', wild());
    assert.deepEqual([byField(pit).beasts.tick, byField(pit).beasts.edit.set, byField(pit).beasts.tips, pit.told, pit.warnings], [true, { beasts: ['cave bears', 'blind crabs'] }, [], [BEASTS('cave bears, blind crabs')], []]);
    const wood = one('Dark Wood\nBeasts here: stags', wild());
    assert.deepEqual([byField(wood).beasts.tips, wood.told], [['In place of its region’s: boars.'], [BEASTS('stags')]]);
    for (const name of ['Ford', 'Ford / Cellars\nKind: dungeon\nRegion: The Lowlands']) {
        const town = one(`${name}\nBeasts: rats`, wild());
        assert.equal(town.hushed, true);
        assert.deepEqual(town.told, ['Cheap here: grain.']);
    }
    assert.deepEqual([byField(one('Ford\nBeasts: rats', wild())).beasts.tick, byField(one('Ford\nBeasts: rats', wild())).beasts.all], [false, false]);
    const camp = { ...wild(), content: { ...wild().content, placeKinds: { ...wild().content.placeKinds, camp: 'outpost' }, places: [place('camp', 'Ore Camp', 3, 3, { kind: 'camp' })] } };
    assert.deepEqual(byField(one('Ore Camp\nBeasts: rats', camp)).beasts.tips, [], 'a camp with a market is not told its region’s beasts either');
    const made = one('Deep Pit\nKind: dungeon\nRegion: High Moor\nAt: 30, 3\nBeasts: moles', wild());
    assert.deepEqual([byField(made).make.edit.add.beasts, made.told], [['moles'], [BEASTS('moles')]]);
    assert.match(byField(one('Pit\nBeasts: a, b, c, d, e, f, g, h, i', wild())).beasts.why, /9 beasts; a list holds at most 8/);
    assert.match(byField(one(`Pit\nBeasts: ${'x'.repeat(41)}`, wild())).beasts.why, /not a plain name: at most 40/);
});

test('“Beasts: none” empties a place’s list only where its region’s would be told; an emptied list is kept until something replaces it', () => {
    const wood = one('Dark Wood\nBeasts: none', wild());
    assert.deepEqual([byField(wood).beasts.edit.set, byField(wood).beasts.now, wood.told], [{ beasts: [] }, 'None: no beasts are told there', []]);
    assert.equal(pasteRefusal(wild(), wood.offers), '');
    for (const name of ['Ford', 'Pit', 'The Lowlands']) assert.deepEqual(one(`${name}\nBeasts: none`, wild()).offers, [], name);
    assert.deepEqual(one('Hush\nBeasts: none', wild()).already, ['Beasts']);
    const hush = byField(one('Hush\nBeasts: owls', wild())).beasts;
    assert.deepEqual([hush.tick, hush.was], [false, 'None: no beasts are told there']);
    const made = text => byField(one(`New\nKind: ${text}\nRegion: The Lowlands\nBeasts: none`, wild())).make.edit.add;
    assert.deepEqual([made('wood').beasts, 'beasts' in made('dungeon')], [[], false]);
});

test('beasts of a region: its towns’ line and its open country’s, with the places that get it; a place in the same text reads them too', () => {
    const { items } = planPaste(wild(), 'The Lowlands\nBeasts: boars, stags\n\nDark Wood\nBeasts: none\n\nHigh Moor\nBeasts: moor cats');
    const [low, wood, moor] = items;
    assert.deepEqual([byField(low).beasts.tick, byField(low).beasts.was, low.told, low.wild], [false, 'boars', ['Cheap here: grain.'], { line: BEASTS('boars, stags'), places: [] }]);
    assert.deepEqual(byField(wood).beasts.tips, ['In place of its region’s: boars, stags.']);
    assert.deepEqual([moor.told, moor.wild], [[], { line: BEASTS('moor cats'), places: [] }]);
    assert.deepEqual(one('The Lowlands\nBeasts: stags', wild()).wild.places, ['Dark Wood']);
    assert.deepEqual(one('The Lowlands\nBeasts: boars', wild()).already, ['Beasts']);
});

test('what the checker would refuse is said on the row and can’t be ticked', () => {
    assert.match(byField(one(`Vale\nNote: ${'x'.repeat(501)}`)).note.why, /holds at most 500/);
    assert.match(byField(one('Vale\nCheap: a, b, c, d, e, f, g, h, i')).makes.why, /9 goods/);
    assert.match(byField(one('Vale\nCheap: salt\nDear: Salt')).makes.why, /in both Cheap and Dear/);
    assert.match(byField(one('New\nKind: town\nRegion: High Moor\nCheap: no. 5 rope')).make.why, /not a plain good/);
});

test('a new place: made from its kind and region with a free id, off until ticked; a kind or region the pack lacks is said, never made', () => {
    const made = byField(one('Moor\nKind: Hamlet\nRegion: the high moor\nAt: 7, 9\nNote: Wind.')).make;
    assert.deepEqual([made.tick, made.edit.add], [false, { id: 'moor-2', name: 'Moor', kind: 'hamlet', region: 'moor', note: 'Wind.', x: 7, y: 9 }]);
    const wrong = one('Dell\nKind: metropolis\nRegion: Atlantis\nNote: x\nLore: A dell.');
    assert.match(wrong.warnings.join(' '), /no kind “metropolis”\. Its kinds: town, hamlet, Fort, .*no region “Atlantis”\. Its regions: The Lowlands, High Moor\..*Not used: Note\./);
    assert.deepEqual(wrong.offers.map(offer => offer.field), ['lore']);
    assert.match(one('Dell\nNote: x').warnings[0], /To make it, add Kind: and Region:\. Not used: Note\./);
    assert.deepEqual(planPaste(pack({ places: [] }), '東京\nKind: town\nRegion: High Moor').items[0].offers[0].edit.add.id, 'place-2'); // ("place" is a reserved word)
});

test('guessed positions: near the named place or by the middle of the region, never on another place, and said so', () => {
    const block = (name, more = '') => `${name}\nKind: town\nRegion: The Lowlands\n${more}`;
    const plan = planPaste(pack(), [block('A', 'Near: B'), block('B'), block('C'), block('D', 'Near: Vale'), block('E', 'Near: Nowhere'), block('F').replace('The Lowlands', 'High Moor')].join('\n\n'));
    const made = plan.items.map(item => item.offers[0]);
    const all = [...pack().content.places, ...made.map(offer => offer.edit.add)];
    for (const [n, a] of all.entries()) for (const b of all.slice(n + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 0.5, `${a.name} and ${b.name}`);
    assert.match(made[0].tips[0], /^Position guessed: x -?[\d.]+, y -?[\d.]+, near B\. To move it, drag it on the map/);
    assert.match(made[1].tips[0], /by the middle of The Lowlands/);
    assert.ok(Math.hypot(made[3].edit.add.x - 20, made[3].edit.add.y) < 10);
    assert.match(plan.items[4].warnings[0], /No place here is called “Nowhere”/);
    assert.match(made[5].tips[0], /as High Moor has no places yet/);
    const spots = spotFinder([]);
    assert.deepEqual([spots.within('x'), spots.within('x').edge], [{ x: 0, y: 0, layer: '', edge: true }, undefined]);
    const caves = spotFinder([{ x: 5, y: 5, layer: 'under', region: 'r' }, { x: 50, y: 5, region: 'q' }]);
    assert.equal(caves.within('r').layer, 'under');
});

test('the whole way: one list of patches, a pack the checker takes, and the exported book with the keys and text in it', () => {
    const before = pack();
    const plan = planPaste(before, "Millbrook\nKind: town\nRegion: The Lowlands\nNote: Mill town on the river; flour and quarrels.\nCheap: flour, river fish\nDear: iron, salt\nLore: A mill town.\n\nMiller's Rest-House: An inn.\n\nVale: New text.");
    assert.deepEqual(plan.items[0].told, ['Here: Millbrook — Mill town on the river; flour and quarrels.', 'Cheap here: flour, river fish. Dear: iron, salt.']);
    assert.equal(pasteRefusal(before, open(plan)), '');
    assert.deepEqual(pastePatches(before, open(plan)).map(patch => [patch.op, ...patch.path].join('.')), ['set.content.lore.0.text', 'insert.content.places.5', 'insert.content.lore.2', 'insert.content.lore.3']);
    const { doc } = pastedPack(before, open(plan));
    const made = doc.content.places[5];
    assert.deepEqual([made.id, made.region, made.makes], ['millbrook', 'low', ['flour', 'river fish']]);
    // (the blank entry the pack came with is the one error, before and after)
    assert.deepEqual(checkPack(JSON.stringify(doc)).errors.map(({ path }) => path), ['content.lore[1].text']);
    const book = JSON.parse(new TextDecoder().decode(exportLorebook({ doc, kind: 'world' }).bytes));
    const entry = title => Object.values(book.entries).find(({ comment }) => comment === title);
    assert.deepEqual([entry('Millbrook').key, entry('Millbrook').content], [['Millbrook'], 'A mill town.']);
    assert.deepEqual([entry("Miller's Rest-House").key, entry("Miller's Rest-House").content], [spellings("Miller's Rest-House"), 'An inn.']);
    assert.equal(entry('Vale').content, 'New text.');
    assert.deepEqual(pastedPack(before, []).doc, before);
});

test('a world with no lists yet takes a paste, and one the checker refuses is told why and left alone', () => {
    const empty = { ...pack(), content: { regions: [{ id: 'low', name: 'Low' }] } };
    const plan = planPaste(empty, 'Dell\nKind: town\nRegion: Low\nLore: A dell.');
    assert.equal(pasteRefusal(empty, open(plan)), '');
    assert.equal(pastedPack(empty, open(plan)).doc.content.places.length, 1);
    const many = { ...pack(), content: { ...pack().content, lore: Array.from({ length: 600 }, (_, n) => ({ title: `T${n}`, keys: [`T${n}`], text: 'x' })) } };
    const copy = JSON.stringify(many);
    assert.match(pasteRefusal(many, open(planPaste(many, 'Dell: A dell.'))), /at most 600 entries/);
    assert.equal(JSON.stringify(many), copy);
    const broken = { ...pack(), content: { ...pack().content, lore: Array.from({ length: 25 }, (_, n) => ({ title: `T${n}`, keys: [], text: '' })) } };
    assert.match(pasteRefusal(broken, open(planPaste(broken, 'Dell: A dell.'))), /already stops at 20 problems/);
});

test('the bundled world: a pasted region’s worth goes in with no new check finding, and quickly', () => {
    const world = JSON.parse(fs.readFileSync(new URL('../../../examples/packs/ersveil/pack.json', import.meta.url), 'utf8'));
    const region = world.content.regions[0].name;
    const text = Array.from({ length: 20 }, (_, n) => `Quillmere ${'ABCDEFGHIJKLMNOPQRST'[n]}\nKind: town\nRegion: ${region}\nNote: A town of reeds.\nLore: Reeds and eels.`).join('\n\n');
    const start = performance.now();
    const plan = planPaste(world, text);
    assert.equal(pasteRefusal(world, open(plan)), '');
    const took = performance.now() - start;
    assert.ok(took < 5000, `${Math.round(took)} ms`); // (about 0.25 s; the preview is drawn again as the reader types)
    const after = pastedPack(world, open(plan)).doc;
    assert.deepEqual([loreCheck(after).notes.length, loreCheck(after).keys.length], [loreCheck(world).notes.length, loreCheck(world).keys.length]);
    const at = after.content.places.slice(-20);
    assert.equal(new Set(at.map(({ x, y }) => `${x},${y}`)).size, 20);
});
