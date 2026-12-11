// A lore entry's figure fields (validate/world-pack-parts/lore-figure.js): `portrait` and `names` go together, names are full names (two or more words,
// or one hyphenated word), 1 to 6 of at most 60 characters, and a name belongs to one entry.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePack } from '../../packs/validate.js';
import { pack } from './helpers/fixtures.js';

const entry = (title, extra = {}) => ({ title, keys: [title.split(' ')[0]], text: `About ${title}.`, ...extra });
const check = (...lore) => validatePack(pack({ content: { lore } }));
const problems = result => (result.ok ? [] : result.errors.map(error => `${error.code} ${error.path}: ${error.message}`));
const refusedWith = (result, pattern) => {
    assert.equal(result.ok, false, 'should be refused');
    assert.ok(problems(result).some(line => pattern.test(line)), `${pattern} not in ${JSON.stringify(problems(result))}`);
};

test('a figure with a portrait and its full names is kept as written; a plain entry is unchanged', () => {
    const figure = entry('Lady Wren Tallow', { portrait: 'wren.webp', names: ['Lady Wren Tallow', 'Wren Tallow', 'Meadowsweet-at-Dusk'] });
    const result = check(figure, entry('The Old Mill'));
    assert.equal(result.ok, true, JSON.stringify(problems(result)));
    assert.deepEqual(result.pack.content.lore[0], figure);
    assert.deepEqual(result.pack.content.lore[1], entry('The Old Mill'));
});

test('portrait and names need each other; a bad file name is refused as a cast portrait\'s is', () => {
    refusedWith(check(entry('Wren Tallow', { portrait: 'wren.webp' })), /lore\[0\]\.names: .*needs "names"/);
    refusedWith(check(entry('Wren Tallow', { names: ['Wren Tallow'] })), /lore\[0\]\.portrait: .*"names" belongs to a lore entry with a "portrait"/);
    for (const bad of ['wren', 'wren.gif', '../wren.webp', 'a b.webp', 5, '']) refusedWith(check(entry('Wren Tallow', { portrait: bad, names: ['Wren Tallow'] })), /lore\[0\]\.portrait: .*portrait must be the name of an image file/);
});

test('names: 1 to 6 full names of at most 60 characters; a lone first name is refused', () => {
    for (const bad of [[], 'Wren Tallow', ['A b', 'C d', 'E f', 'G h', 'I j', 'K l', 'M n']]) refusedWith(check(entry('Wren Tallow', { portrait: 'wren.webp', names: bad })), /names must be a list of 1 to 6 full names/);
    for (const bad of [[''], ['   '], [7], [`Wren ${'x'.repeat(60)}`]]) refusedWith(check(entry('Wren Tallow', { portrait: 'wren.webp', names: bad })), /each name must be text of 1 to 60 characters/);
    refusedWith(check(entry('Wren Tallow', { portrait: 'wren.webp', names: ['Wren Tallow', 'Wren'] })), /"Wren" is one word; a figure's name is a full name/);
    refusedWith(check(entry('Wren Tallow', { portrait: 'wren.webp', names: ['-Wren'] })), /"-Wren" is one word/);
    assert.equal(check(entry('Wren Tallow', { portrait: 'wren.webp', names: ['A b', 'C d', 'E f', 'G h', 'I j', 'K l'] })).ok, true, 'six is the most');
});

test('a figure\'s name that is a cast person\'s name or alias is refused; more than 64 picture files in all are refused', () => {
    const cast = [{ kind: 'companion', id: 'marlow', name: 'Marlow Venn', aliases: ['Old Marlow'], role: 'A friend.', look: 'Look.', start: { place: 'Docks', goal: 'A goal.' }, portrait: 'marlow.webp' }];
    const withCast = (...lore) => validatePack(pack({ content: { cast, lore } }));
    refusedWith(withCast(entry('Marlow Venn', { portrait: 'm.webp', names: ['marlow venn'] })), /^DUPLICATE content\.lore\[0\]\.names: .*"marlow venn" is a name of the cast person "Marlow Venn"/);
    refusedWith(withCast(entry('Marlow Venn', { portrait: 'm.webp', names: ['Old Marlow'] })), /cast person "Marlow Venn"/);
    assert.equal(withCast(entry('Wren Tallow', { portrait: 'marlow.webp', names: ['Wren Tallow'] })).ok, true, 'a file shared with the cast is one file');
    const many = n => Array.from({ length: n }, (_, i) => entry(`Figure Number ${i}`, { portrait: `f${i}.webp`, names: [`Figure Number ${i}`] }));
    assert.equal(withCast(...many(63)).ok, true, '63 figures and one cast picture: 64 files');
    refusedWith(withCast(...many(64)), /^BAD_CONTENT content: The pack names 65 different picture files \(the cast's and the lore figures' together\); a pack may name at most 64\./);
});

test('a name two lore entries share, or one entry lists twice (any case or spacing), is refused; two entries may share one picture file', () => {
    const shared = check(entry('Wren Tallow', { portrait: 'wren.webp', names: ['Wren Tallow'] }), entry('Pim Ashby', { portrait: 'pim.webp', names: ['Pim Ashby', 'wren  TALLOW'] }));
    refusedWith(shared, /^DUPLICATE content\.lore\[1\]\.names: .*"wren {2}TALLOW" is also a name of the lore entry "Wren Tallow"/);
    refusedWith(check(entry('Wren Tallow', { portrait: 'wren.webp', names: ['Wren Tallow', 'Wren-Tallow'] })), /"Wren-Tallow" is listed twice/);
    assert.equal(check(entry('Wren Tallow', { portrait: 'same.webp', names: ['Wren Tallow'] }), entry('Pim Ashby', { portrait: 'same.webp', names: ['Pim Ashby'] })).ok, true);
    // an entry refused for another reason does not hold its names against a later one
    const later = check(entry('Wren Tallow', { portrait: 'wren.webp', names: ['Wren Tallow'], order: 'x' }), entry('Wren Tallow 2', { portrait: 'wren.webp', names: ['Wren Tallow'] }));
    assert.ok(!problems(later).some(line => /also a name/.test(line)), JSON.stringify(problems(later)));
});
