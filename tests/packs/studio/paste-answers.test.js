// What an AI chat's answer looks like when it is pasted whole: code fences, headings for the reader, numbered and marked lines, lists with bullets, and
// paragraphs that go on; names that mean two things (a region and a place, a part of a town, two names of one place, hidden ones); and lines that say nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loreCheck } from '../../../studio/lore-check.js';
import { toldLines } from '../../../studio/paste/apply.js';
import { planPaste } from '../../../studio/paste/plan.js';
import { readPaste } from '../../../studio/paste/read.js';

const place = (id, name, x, y, more = {}) => ({ id, name, kind: 'town', region: 'low', x, y, ...more });
const pack = (more = {}) => ({ id: 'w', format: 4, kind: 'world', version: '1.0.0', name: 'W', requires: { suite: '^0.1' }, content: {
    placeKinds: { town: 'town', quarter: 'none' },
    regions: [{ id: 'low', name: 'The Lowlands', makes: ['grain'], lacks: ['timber'], beasts: ['boars'] }, { id: 'valegard-region', name: 'Valegard', makes: ['rope'] }],
    places: [place('vale', 'Vale', 0, 0, { note: 'Old note.', aliases: ['Valley Town'] }), place('valegard', 'Valegard', 20, 0, { region: 'valegard-region' })],
    lore: [], ...more } });
const read = text => readPaste(text).blocks.map(({ name, fields }) => [name, fields]);
const one = (text, doc = pack()) => planPaste(doc, text).items[0];
const offer = (item, field) => item.offers.find(each => each.field === field);
const F = '```';

test('a code fence or a ruled line ends a block; a remark beside the code block waits for a tick', () => {
    const lore = 'Long lore of the town and its eels. '.repeat(4).trim();
    const { blocks, unused } = readPaste(`Pellwick: ${lore}\n${F}\n**Secrets I kept out:** the reeve is the killer.`);
    assert.deepEqual([blocks.map(({ name, fields }) => [name, fields.lore]), unused], [[['Pellwick', lore], ['Secrets I kept out', 'the reeve is the killer.']], []]);
    assert.deepEqual([blocks[0].doubt, /reads as a heading for you/.test(blocks[1].doubt)], ['', true]);
    const framed = readPaste(`Here is the paste text:\n${F}text\nVale\nNote: ${lore}\n${F}\nOne thing: should I go on?`);
    assert.deepEqual(framed.blocks.map(({ name, fields }) => [name, fields]), [['Vale', { note: lore }], ['One thing', { lore: 'should I go on?' }]]);
    assert.match(framed.blocks[1].doubt, /outside the code block/);
    const map = readPaste(`The Guild: ${lore}\n\nThe Crow: ${lore}\n\n${F}\nA---B\n${F}`);
    assert.deepEqual(map.blocks.map(({ name, doubt }) => [name, doubt]), [['The Guild', ''], ['The Crow', '']], 'a small code block beside the answer is not the answer');
    assert.deepEqual(read('Alpha: a\n---\nBeta: b'), [['Alpha', { lore: 'a' }], ['Beta', { lore: 'b' }]]);
    assert.deepEqual(read('### Dell\n\nKind: town\n\nHill\n====\nNote: x'), [['Dell', { kind: 'town' }], ['Hill', { note: 'x' }]], 'a heading keeps the lines under it');
});

test('headings for the reader are no lore, and what stands under them is not ticked; a name that only starts so is a name', () => {
    const { items, unused } = planPaste(pack(), 'Region to add first: Sedge, coastal\n\nRoutes\n\nVale to Dell: road, 14 km\n\nVale\nCheap: salt\n\nThe Guild: A guild.\n\nSecrets (for you)\n\nOdo Harl: He did it.');
    assert.deepEqual(unused.map(({ text }) => text), ['Routes', 'Secrets (for you)']);
    const ticks = list => list.filter(({ what }) => what === 'lore').map(item => [item.name, offer(item, 'lore').tick, offer(item, 'lore').all]);
    assert.deepEqual(ticks(items), [['Region to add first', false, false], ['Vale to Dell', false, false], ['The Guild', true, true], ['Odo Harl', false, false]]);
    assert.match(offer(items[1], 'lore').warnings[0], /stands under “Routes”/);
    assert.deepEqual(readPaste('Secrets of the Deep: A book.\n\nRoad Wardens: Guards.').unused, []);
});

test('an answer pasted with the message before it: what the AI listed for the reader, secrets and all, waits for a tick', () => {
    const list = '1. Routes, to add on the Map:\n   - Vale to Dell, 14 km\n2. Secrets I kept out of the notes:\n   - The reeve is the killer.';
    for (const name of ['**Message 1: what you do by hand**', 'First message: by hand', 'By hand: as you asked']) for (const gap of ['\n', '\n\n']) {
        const { items } = planPaste(pack(), `${name}${gap}${list}\n\nThe Guild: A guild.`);
        const lore = items.map(item => [item.name, offer(item, 'lore')]);
        const secret = lore.filter(([, { edit }]) => /killer/.test(edit.add.text));
        assert.deepEqual(secret.map(([, { tick, all }]) => [tick, all]), [[false, false]], name + gap);
        assert.equal(lore.at(-1)[1].tick, true, name + gap);
    }
    assert.deepEqual(read('The Message: A letter that never came.').length, 1);
    assert.equal(readPaste('Message Riders: Couriers who ride by night.').blocks[0].doubt, '');
});

test('a heading with text after it, the next heading, and "Regions" leave the pieces after them alone; a title like one can be ticked', () => {
    const ticks = text => planPaste(pack(), text).items.map(item => [item.name, offer(item, 'lore').tick, offer(item, 'lore').all]);
    const guilds = [['The Guild', true, true], ['The Crow', true, true]];
    assert.deepEqual(ticks('Secrets: none.\n\nThe Guild: A guild.\n\nThe Crow: A crow.'), [['Secrets', false, false], ...guilds]);
    assert.deepEqual(ticks('## Secrets\n\nOdo Harl: He did it.\n\n## Guilds\n\nThe Guild: A guild.\n\nThe Crow: A crow.'), [['Odo Harl', false, false], ...guilds]);
    for (const heading of ['## Regions', 'Realms', 'The Regions:']) assert.deepEqual(ticks(`${heading}\n\nThe Guild: A guild.\n\nThe Crow: A crow.`), guilds, heading);
    const titles = ['The Realm', 'The Route', 'The Plan', 'Keys to the City', 'Notes for Travellers'];
    const { items, unused } = planPaste(pack(), titles.map(title => `${title}: A story.`).join('\n\n'));
    assert.deepEqual([unused, items.map(item => [item.name, offer(item, 'lore').tick, offer(item, 'lore').why])], [[], titles.map(title => [title, false, ''])]);
});

const NAMES = ['Night Watch', 'White Tower', 'Iron Hand', 'Salt Bridge', 'Her Majesty’s Fleet', 'Still Waters', 'Bread and Salt', 'Glass Crown', 'Order of the Silver Mark', 'The Guild', 'The Red Hand', 'Some Like It Cold',
    'Guild of Smoke', 'Lantern eel', 'Dire wolf', 'Odo Harl', 'The Long Night', 'Both Sisters', 'House of Will', 'Deep Ones', 'The Old Way', 'Black Company', 'Free Riders', 'Marsh drake', 'Stone Men', 'First Light',
    'Day of Ash', 'Sea Kings', 'Water Court', 'Those Below'];

test('a long ordinary list comes ticked, every piece of it: all the places of the bundled world with their lore, and 30 guilds and creatures', async () => {
    const world = JSON.parse(await readFile(new URL('../../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8'));
    const open = world.content.places.filter(({ hidden, secret }) => !hidden && !secret);
    const names = [...new Map(open.map(({ name }) => [name.toLowerCase(), name])).values()];
    assert.ok(names.length > 300);
    const lore = new Map(world.content.lore.map(({ title, text }) => [title, text.replace(/\s+/g, ' ').trim()]));
    const expected = [...names.map(name => [name, lore.get(name) || `What is told of ${name}.`]), ...NAMES.map(name => [name, `The story of ${name}.`])];
    const empty = { ...world, content: { ...world.content, lore: [] } };
    const read = ({ items, unused }) => [items.map(item => [item.said, item.offers.map(({ field, now, tick, all }) => [field, now, tick, all])]), unused];
    const told = expected.map(([name, text]) => [name, [['lore', text, true, true]]]);
    assert.deepEqual(read(planPaste(empty, expected.map(([name, text]) => `${name}: ${text}`).join('\n\n'))), [told, []]);
    const entries = told.slice(names.length);
    for (const mark of ['- ', '* ', '• ', '1. ', '– ']) assert.deepEqual(read(planPaste(empty, NAMES.map(name => `${mark}${name}: The story of ${name}.`).join('\n'))), [entries, []], mark);
    const titles = world.content.lore.map(({ title }) => title).filter(title => !title.includes(': ') && title.length <= 80 && title.split(/\s+/).length <= 10);
    assert.ok(titles.length > 400);
    for (const title of titles) assert.equal(readPaste(`Dell: A dell.\n\n${title}\nLore: x`).blocks[1]?.doubt, '', title);
});

test('a paragraph that goes on is not ticked as an entry of its own, where a name after lore is', () => {
    const { items } = planPaste(pack(), 'Dell\nLore: A dell.\n\nIts trouble: the eels are dying.\n\nThe Smokewives: A guild.\n\nLantern eel: An eel.\n\nThe Guild: A guild.\n\nTrouble: More of it.');
    assert.deepEqual(items.map(item => [item.name, offer(item, 'lore').tick]), [['Dell', true], ['Its trouble', false], ['The Smokewives', true], ['Lantern eel', true], ['The Guild', true], ['Trouble', false]]);
    assert.match(offer(items[1], 'lore').warnings[0], /may belong to the lore of “Dell” above/);
});

test('marks an AI chat adds: numbered labels and pieces, single stars, quotes, a full-width colon', () => {
    assert.deepEqual(read('1. **Name:** Pellwick\n2. **Kind:** town'), [['Pellwick', { kind: 'town' }]]);
    assert.deepEqual(read('1. Alpha: a\n2. Beta: b\n3. Gamma\nKind: town'), [['Alpha', { lore: 'a' }], ['Beta', { lore: 'b' }], ['Gamma', { kind: 'town' }]]);
    assert.deepEqual(read('*Vale*\n*Note:* x\n*Lore*: y'), [['Vale', { note: 'x', lore: 'y' }]]);
    assert.deepEqual(read('> Vale\n> Kind：town\n>\n> Dell: d'), [['Vale', { kind: 'town' }], ['Dell', { lore: 'd' }]]);
    assert.deepEqual(read('- Inn of Eels: it has\n- a bar: long\n- a bed: soft\n- Dell: d'), [['Inn of Eels', { lore: 'it has\n- a bar: long\n- a bed: soft' }], ['Dell', { lore: 'd' }]]);
    assert.deepEqual(read('- Dell: d\n- the Reed: r'), [['Dell', { lore: 'd' }], ['the Reed', { lore: 'r' }]]);
    const dotted = ['Pellwick', { kind: 'town', region: 'low', lore: '- Population: 900', makes: '- salt\n- eel', lacks: 'iron' }];
    assert.deepEqual(read('- Pellwick\n- Kind: town\n- Region: low\n- Population: 900\n- Cheap:\n- salt\n- eel\n- Dear: iron'), [dotted], 'a bullet on every line of one place');
    assert.deepEqual(read('- Dell\n- Kind: town\n- Hill\n- Kind: village'), [['Dell', { kind: 'town' }], ['Hill', { kind: 'village' }]]);
    assert.deepEqual(read('- Dell\nCheap:\n- salt\n- eel\nDear: iron\n- Hill: h'), [['Dell', { makes: '- salt\n- eel', lacks: 'iron' }], ['Hill', { lore: 'h' }]]);
    assert.deepEqual(read('Inn\nLore: There are:\n1. a bar: long\n2. a bed'), [['Inn', { lore: 'There are: 1. a bar: long 2. a bed' }]], 'a list inside lore stays there');
});

test('what an AI chat says right above the first name is no piece and does not take the name with it', () => {
    for (const intro of ['Here is the text: as asked', 'Here’s the block you asked for:', 'Sure! Here it is.', 'As requested: one place']) {
        const { blocks, unused } = readPaste(`${intro}\nVale\nNote: x`);
        assert.deepEqual([blocks.map(({ name, fields }) => [name, fields]), unused.map(({ text }) => text)], [[['Vale', { note: 'x' }]], [intro]]);
    }
    assert.deepEqual(read('Below Deck: A bar.\n\nHere Be Dragons: A map.\n\nSure Foot: A mule.\n\nGreat Hall\nNote: x').map(([name]) => name), ['Below Deck', 'Here Be Dragons', 'Sure Foot', 'Great Hall']);
});

test('goods and beasts: bullets, numbers, quotes and a last "and" are not part of a name', () => {
    const goods = text => offer(one(`Vale\nCheap: ${text}`), 'makes').edit.set.makes;
    assert.deepEqual(goods('\n- salt\n- eel'), ['salt', 'eel']);
    assert.deepEqual(goods('\n1. salt\n2. eel'), ['salt', 'eel']);
    assert.deepEqual(goods('salt, fish, and iron.'), ['salt', 'fish', 'iron']);
    assert.deepEqual(goods('"salt fish", “iron”, sand and gravel, smokers’ salt'), ['salt fish', 'iron', 'sand and gravel', 'smokers’ salt']);
    assert.deepEqual(goods('"Old Tom" gin, ‘blue’ ale, "salt, eel"'), ['"Old Tom" gin', '‘blue’ ale', 'salt', 'eel']);
    for (const mark of ['– ', '— ', '+ ', '']) assert.deepEqual(goods(`\n${mark}salt\n${mark}smoked eel\n${mark}iron`), ['salt', 'smoked eel', 'iron'], `"${mark}"`);
    assert.deepEqual(goods('\nsalt, smoked\neel, iron'), ['salt', 'smoked eel', 'iron'], 'a list with commas may be folded');
    assert.deepEqual(goods('salt, smoked\neel'), ['salt', 'smoked eel']);
    assert.deepEqual(offer(one('The Lowlands\nBeasts:\n* "dire wolves"\n* elk'), 'beasts').edit.set.beasts, ['dire wolves', 'elk']);
});

test('a label the format does not have is said, with where its line went', () => {
    assert.deepEqual(one('Vale\nNote: n\nPopulation: 900').warnings, ['“Population:” is no label of this format, so that line went into the Note.']);
    assert.deepEqual(one('Dell: A dell.\nKeys: Dell, Eel town\n- Ruler: none').warnings, ['“Keys:”, “Ruler:” are no labels of this format, so those lines went into the lore.']);
    assert.deepEqual(one('Dell: A dell.\nit has one rule: pay.').warnings, []);
});

test('lore for a new part of a town is found by the part’s name', () => {
    const item = one('Vale / Eel Stairs\nKind: quarter\nRegion: The Lowlands\nLore: Stairs.');
    assert.deepEqual([offer(item, 'lore').edit.add.title, offer(item, 'lore').keys], ['Vale / Eel Stairs', ['Eel Stairs']]);
    assert.deepEqual(offer(one('Vale / Eel Stairs: Stairs.'), 'lore').keys, ['Eel Stairs']);
    assert.deepEqual(offer(one('The War — Year One: Fire.'), 'lore').keys, ['The War — Year One', 'War — Year One'], 'a dash in the title of a piece of lore is none');
});

test('a region with a place’s name: its lists wait, the region’s id is named, and no other place is told them as the region’s', () => {
    const [item, other] = planPaste(pack(), 'Valegard\nCheap: bells\nDear: salt\nBeasts: elk\n\nNew\nKind: town\nRegion: valegard-region\nDear: iron').items;
    assert.deepEqual(item.offers.map(({ field, tick, all }) => [field, tick, all]), [['makes', false, false], ['lacks', false, false], ['beasts', false, false]]);
    assert.match(item.warnings.join(' '), /A region is called “Valegard” too, and these lists are for the place\..*write its id as the name: valegard-region/);
    assert.match(offer(other, 'make').tips.join(' '), /its region’s Cheap \(rope\)/);
    assert.deepEqual(one('valegard-region\nCheap: bells').what, 'region');
    const told = one('Valegard\nNote: A fort.\nCheap: bells');
    assert.deepEqual([told.warnings, offer(told, 'makes').tick], [[], true], 'a note says that the place is meant');
});

test('two blocks for one place, or one name spelled twice, are one too many; one lore entry takes one text', () => {
    const { items, unused } = planPaste(pack(), 'Vale\nNote: one\n\nValley Town\nNote: two\n\nMiller’s Rest: a\n\nMiller\'s Rest: b\n\nThe Guild: a\n\nGuild: b');
    assert.deepEqual(items.map(({ name }) => name), ['Vale', 'Miller’s Rest', 'The Guild']);
    assert.deepEqual(unused.map(({ text }) => text).sort(), ['Guild', 'Miller\'s Rest: b', 'Valley Town']);
    assert.match(unused.find(({ text }) => text === 'Valley Town').why, /the same as “Vale” above/);
    const doc = pack({ lore: [{ title: 'Vale', keys: ['Vale'], text: 'Old.' }, { title: 'Valley Town', keys: ['Valley'], text: 'Old.' }] });
    const two = planPaste(pack({ ...doc.content, places: [place('a', 'North / Vale', 0, 0), place('b', 'Vale', 9, 0)], lore: doc.content.lore.slice(0, 1) }), 'North / Vale: one\n\nVale: two').items;
    assert.deepEqual(two.map(item => [offer(item, 'lore').edit.add?.title, offer(item, 'lore').edit.index, item.warnings]), [['North / Vale', undefined, []], [undefined, 0, []]], 'the entry is for the piece of its own name');
});

test('an entry with the very name counts before the one of the place it is short for, and both can be in one text', () => {
    const doc = pack({ places: [place('blue', 'Bluewatch Village', 0, 0, { aliases: ['Bluewatch'] })], lore: [{ title: 'Bluewatch Village', keys: ['Bluewatch Village'], text: 'Old.' }, { title: 'Bluewatch', keys: ['Bluewatch'], text: 'Old.' }] });
    const index = item => offer(item, 'lore').edit.index;
    assert.equal(index(one('Bluewatch: x', doc)), 1);
    for (const text of ['Bluewatch: x\n\nBluewatch Village: y', 'Bluewatch Village: y\n\nBluewatch: x']) {
        const { items, unused } = planPaste(doc, text);
        assert.deepEqual([items.map(item => [item.said, index(item), item.warnings]).sort(([a], [b]) => a.length - b.length), unused], [[['Bluewatch', 1, []], ['Bluewatch Village', 0, []]], []]);
    }
    const same = planPaste(pack({ lore: [{ title: 'Vale', keys: ['Vale'], text: 'Old.' }, { title: 'Guild', keys: ['Guild'], text: 'Old.' }] }), 'Valley Town: a\n\nVale: b\n\nThe Guild: a\n\nGuild: b');
    assert.deepEqual([same.items.map(index), same.unused.length], [[0, 1], 2]);
});

test('"none" that changes nothing is said where there is a list', () => {
    assert.match(one('The Lowlands\nCheap: none\nBeasts: none').warnings.join(' '), /“Cheap: none” changes nothing\..*“Beasts: none” changes nothing\./);
    assert.match(one('Vale\nDear: none', pack({ places: [place('vale', 'Vale', 0, 0, { lacks: ['salt'] })] })).warnings[0], /“Dear: none” changes nothing/);
    const shared = ['“Cheap: none” says nothing: a place with no goods of its own takes its region’s (grain).'];
    assert.deepEqual([one('Vale\nCheap: none').warnings, one('New\nKind: town\nRegion: low\nCheap: none').warnings, one('Vale\nCheap: none\nDear: salt').warnings], [shared, shared, []]);
});

test('hidden things: a name that fits two hidden places, and a hidden entry with "The" before its title', () => {
    const doc = pack({ places: [place('a', 'North / Den', 0, 0, { hidden: true }), place('b', 'South / Den', 9, 0, { secret: true })], lore: [{ title: 'The Red Hand', keys: ['Red Hand'], text: 'Old.', hidden: true }] });
    const den = offer(one('Den: A den.', doc), 'lore');
    assert.deepEqual([den.tick, den.all], [false, false]);
    assert.match(den.warnings[0], /^A place of this name is hidden/);
    const hand = offer(one('Red Hand: A gang.', doc), 'lore');
    assert.deepEqual([hand.tick, hand.edit], [false, { list: 'lore', index: 0, set: { text: 'A gang.' } }]);
    assert.match(hand.tips.join(' '), /hidden and stays so/);
});

test('a spot with a true minus sign or a dash for one', () => {
    const at = text => offer(one(`Vale\nAt: ${text}`), 'at').edit.set;
    assert.deepEqual([at('−40, −12'), at('x: –4, y: 3.5'), at('12 – 30')], [{ x: -40, y: -12 }, { x: -4, y: 3.5 }, { x: 12, y: 30 }]);
});

test('small words are risky keys', () => {
    for (const name of ['It', 'She', 'He', 'Will', 'May']) assert.match(offer(one(`${name}: A story.`), 'lore').warnings.join(' '), /an everyday word/, name);
    assert.equal(loreCheck(pack({ lore: [{ title: 'W', keys: ['will'], text: 'x' }] })).keys.length, 1);
});

test('the narrator’s lines are those of the offers asked for; a part with no note is told by its town’s', () => {
    const doc = pack();
    const plan = planPaste(doc, 'Vale\nNote: New note.\nCheap: bells\nDear: salt\n\nVale / Stairs\nKind: quarter\nRegion: The Lowlands');
    const [vale, stairs] = plan.items;
    assert.deepEqual(vale.told, ['Here: Vale — New note.', 'Cheap here: bells. Dear: salt.']);
    assert.deepEqual(stairs.told, ['Here: Vale — New note.', 'Cheap here: bells. Dear: salt.']);
    assert.match(offer(stairs, 'make').tips.join(' '), /no note of its own, so the narrator is told that of Vale/);
    toldLines(doc, plan.items, [offer(vale, 'lacks')]);
    assert.deepEqual(vale.told, ['Here: Vale — Old note.', 'Dear here: salt.']);
});