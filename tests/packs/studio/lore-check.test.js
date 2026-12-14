// What the Lore check finds (studio/lore-check.js): notes the narrator reads as nothing, settlements by the game's own rule, an entry of a
// place's own, regions without goods, keys as SillyTavern matches them, long entries, the entry started for a place, and bundled Ersveil.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LORE_CHECK_LIMITS, loreCheck, startEntry } from '../../../studio/lore-check.js';
import { openDoc } from '../../../studio/model/doc.js';
import { apply } from '../../../studio/model/edits.js';
import { tradeReader } from '../../../modules/atlas/atlas/trade.js';
import { validatePack } from '../../../packs/validate.js';

const read = rel => JSON.parse(readFileSync(new URL(`../../../${rel}`, import.meta.url), 'utf8'));
const pack = content => ({ id: 'w', format: 4, kind: 'world', content });
const place = (name, more = {}) => ({ id: name.toLowerCase().replace(/\W+/g, '-'), name, kind: 'town', note: 'A place.', ...more });
const entry = (title, keys, more = {}) => ({ title, keys, text: 'Told.', ...more });
const titles = list => list.map(item => item.title);
const risksOf = (found, title) => (found.keys.find(item => item.title === title)?.risks ?? []).map(risk => [risk.key, risk.why, ...(risk.names ?? [])]);

test('a note is missing when the narrator would read nothing in it', () => {
    const found = loreCheck(pack({ places: [place('A1'), place('B1', { note: undefined }), place('C1', { note: '  ' }), place('D1', { note: 'Unknown.' }), place('E1', { note: 'none', region: 'fen' })], regions: [{ id: 'fen', name: 'The Fen' }] }));
    assert.deepEqual(titles(found.notes), ['B1', 'C1', 'D1', 'E1']);
    assert.deepEqual(found.notes[3], { index: 4, title: 'E1', kind: 'town', region: 'The Fen' });
});

test('capitals, cities and towns want an entry of their own, by the class their kind is mapped to; the capitals come first', () => {
    const placeKinds = { port: 'town', camp: 'outpost', quarter: 'site' };
    const places = [place('Ford', { kind: 'port' }), place('Camp', { kind: 'camp' }), place('Ward', { kind: 'quarter' }), place('Hamlet', { kind: 'village' }), place('Throne', { kind: 'capital' }), place('Odd', { kind: 'constructor' })];
    const found = loreCheck(pack({ places, placeKinds }));
    assert.deepEqual(titles(found.entries), ['Throne', 'Ford']);
    assert.deepEqual([found.entries[1].index, found.entries[1].entry], [0, null]);
});

test('an entry is a place\'s own by its title, or by a title that holds the name with the name as a key', () => {
    const lacking = (lore, more) => titles(loreCheck(pack({ places: [place('Ashmere', more)], lore })).entries);
    assert.deepEqual(lacking([entry('ashmere', [])]), []);
    assert.deepEqual(lacking([entry('Ashmere, the city', ['Ashmere'])]), []);
    assert.deepEqual(lacking([entry('The Ash', ['ash'])], { aliases: ['The Ash'] }), [], 'another name of it counts');
    assert.deepEqual(lacking([entry('Rolls of the Kingdom', ['Ashmere'])]), ['Ashmere'], 'a key alone does not make the entry its own');
    assert.deepEqual(lacking([entry('King Anselm of Ashmere', ['Anselm'])]), ['Ashmere'], 'nor the name in a title');
    assert.deepEqual(lacking([entry('Ashmere', ['Ashmere'], { hidden: true })]), ['Ashmere'], 'a hidden entry is not in the lorebook');
    assert.deepEqual(lacking([entry('Ashmere', ['Ashmere'], { hidden: true })], { hidden: true }), [], 'a hidden place may keep hidden lore');
    assert.deepEqual([lacking([], { hidden: true }), lacking([], { secret: true })], [[], []], 'and is not asked for an open entry, which would give it away');
    assert.deepEqual(titles(loreCheck(pack({ places: [place("Bellan's Rest")], lore: [entry('Bellan’s Rest', [])] })).entries), [], 'either apostrophe');
});

test('an entry with no text still counts as missing, and is named', () => {
    const found = loreCheck(pack({ places: [place('Ford')], lore: [entry('Other', []), entry('Ford', ['Ford'], { text: ' ' })] }));
    assert.deepEqual(found.entries.map(item => [item.title, item.entry]), [['Ford', 1]]);
});

test('a region is listed when it has neither list and a settlement looks to it, as the market line does', () => {
    const places = [place('Ford', { region: 'fen' }), place('Own', { region: 'fen', makes: ['eels'] }), place('Cave', { region: 'caves', kind: 'site' }), place('Port', { region: 'coast' }), place('Dry', { region: 'dear' }), place('Rich', { region: 'self', lacks: ['iron'] })];
    const regions = [{ id: 'fen', name: 'The Fen', makes: [' '] }, { id: 'caves', name: 'Caves' }, { id: 'coast', name: 'Coast', makes: ['fish'] }, { id: 'dear', name: 'Dear', lacks: ['rope'] }, { id: 'self', name: 'Self' }];
    assert.deepEqual(loreCheck(pack({ places, regions })).regions, [{ index: 0, title: 'The Fen', settled: 2, bare: 1 }]);
    const trade = tradeReader(regions, [{}]);
    assert.deepEqual(places.filter(item => !trade(item)).map(item => item.name), ['Ford', 'Cave'], 'the ones the game has no goods for');
});

test('keys: an everyday word, one this pack writes often, one two entries share, and one inside another place\'s name', () => {
    const prose = Array.from({ length: LORE_CHECK_LIMITS.spread }, (_, n) => place(`P${n}`, { note: 'Home of tidefolk.' }));
    const places = [...prose, place('Auvoth'), place('Auvoth Depths', { kind: 'site' }), place('Auvoth / Pale Market', { kind: 'site' }), place('Old Fordham'), place('Shornmarch')];
    const lore = [
        entry('Auvoth', ['Auvoth', 'Market']), entry('Tidefolk', ['Tidefolk']), entry('Compact', ['auvoth']), entry('The Ford', ['Old Ford', 'Shorn']),
        entry('Coins', ['coin'], { secondaryKeys: ['price'] }), entry('Notes', ['coin'], { hidden: true }), entry('Rules', ['king'], { constant: true }), entry('Pattern', ['/king|queen/i']),
    ];
    const found = loreCheck(pack({ places, lore }));
    assert.deepEqual(risksOf(found, 'Auvoth'), [['Auvoth', 'shared', 'Compact'], ['Auvoth', 'inside', 'Auvoth Depths'], ['Market', 'common'], ['Market', 'inside', 'Auvoth / Pale Market']]);
    assert.deepEqual(found.keys.find(item => item.title === 'Tidefolk').risks, [{ key: 'Tidefolk', why: 'often', count: LORE_CHECK_LIMITS.spread }]);
    assert.deepEqual(risksOf(found, 'The Ford'), [['Old Ford', 'inside', 'Old Fordham']], 'several words match as letters, one word as a whole word');
    assert.deepEqual(titles(found.keys), ['Auvoth', 'Tidefolk', 'Compact', 'The Ford'], 'a second key holds a common one back; hidden, always sent and pattern entries are left alone');
});

test('keys: one that second keys guard is not risky, for itself or for an entry that shares it; a guard that stands in the key is none', () => {
    const guard = (keys, secondaryKeys, more = {}) => entry(`G ${keys[0]}`, keys, { secondaryKeys, logic: 'and any', ...more });
    const risky = (...lore) => titles(loreCheck(pack({ places: [place('Coin Yard')], lore })).keys);
    assert.deepEqual(risky(guard(['coin'], ['price', 'cost'])), []);
    assert.deepEqual(risky(guard(['Auvoth'], ['price']), entry('Auvoth', ['Auvoth'])), []);
    assert.deepEqual(risky(guard(['coin'], ['price', 'coin'])), ['G coin']);
    assert.deepEqual(risky(guard(['coin'], ['price', 'coin'], { logic: 'and all' })), []);
    assert.deepEqual(risky(guard(['coin'], ['price'], { logic: 'not any' })), ['G coin']);
});

test('a long entry is over the limit, the longest first; a hidden one is left alone', () => {
    const text = n => 'x'.repeat(LORE_CHECK_LIMITS.text + n);
    const found = loreCheck(pack({ lore: [entry('At', [], { text: text(0) }), entry('Over', [], { text: text(1) }), entry('Most', [], { text: text(9), constant: true }), entry('Hid', [], { text: text(5), hidden: true })] }));
    assert.deepEqual(found.long, [{ index: 2, title: 'Most', length: LORE_CHECK_LIMITS.text + 9 }, { index: 1, title: 'Over', length: LORE_CHECK_LIMITS.text + 1 }]);
});

test('an entry started for a place has its title and keys and no text; the checker asks for the text and nothing else', () => {
    const world = read('tests/packs/studio/fixtures/world4-mini.json');
    const before = validatePack(JSON.stringify(world));
    const made = startEntry(world, 0);
    assert.deepEqual(made, { index: 1, patches: [{ op: 'insert', path: ['content', 'lore', 1], value: { title: 'Fenhold', keys: ['Fenhold'], text: '' } }] });
    const edited = apply(openDoc({ doc: world }), made.patches).doc.doc;
    assert.deepEqual(validatePack(JSON.stringify(edited)).errors.map(error => error.path).filter(path => !(before.errors ?? []).some(error => error.path === path)), ['content.lore[1].text']);
    assert.equal(loreCheck(edited).entries[0].entry, 1);
    const done = apply(openDoc({ doc: edited }), [{ op: 'set', path: ['content', 'lore', 1, 'text'], value: 'A lock town.' }]).doc.doc;
    assert.equal(validatePack(JSON.stringify(done)).ok, before.ok);
    assert.deepEqual(loreCheck(done).entries, []);
});

test('a started entry: the first of a pack, a taken title, a part of a town, and other names only when free and not everyday words', () => {
    assert.deepEqual(startEntry(pack({ places: [place('Ford')] }), 0).patches, [{ op: 'set', path: ['content', 'lore'], value: [{ title: 'Ford', keys: ['Ford'], text: '' }] }]);
    const valueOf = (item, lore) => startEntry(pack({ places: [item], lore }), 0).patches[0].value;
    assert.equal(valueOf(place('Ford', { kind: 'port' }), [entry('Ford', [], { hidden: true })]).title, 'Ford, the port');
    assert.equal(valueOf(place('Ford'), [entry('Ford', []), entry('Ford, the town', [])]).title, 'Ford 2');
    assert.deepEqual(valueOf(place('Auvoth / Pale Market', { aliases: ['The Pale', 'Market', 'Guildhome', 'the pale'] }), [entry('Guild', ['guildhome'])]), { title: 'Auvoth / Pale Market', keys: ['Pale Market', 'The Pale'], text: '' });
    assert.equal(startEntry(pack({ places: [] }), 0), null);
});

test('odd packs answer plainly, and the bundled Ersveil is read whole', () => {
    for (const odd of [null, {}, { content: null }, pack({ places: 'x', lore: [null, 3, {}], regions: {}, placeKinds: [] }), pack({ places: [{}, { name: 4 }] })]) assert.ok(Array.isArray(loreCheck(odd).notes));
    const ersveil = read('examples/packs/ersveil/pack.json');
    const found = loreCheck(ersveil);
    assert.deepEqual([found.places, found.lore], [ersveil.content.places.length, ersveil.content.lore.length]);
    for (const item of [...found.notes, ...found.entries]) assert.equal(ersveil.content.places[item.index].name, item.title);
    for (const item of [...found.keys, ...found.long]) assert.equal(ersveil.content.lore[item.index].title, item.title);
});
