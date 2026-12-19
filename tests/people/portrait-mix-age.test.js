// Who a Dark Fantasy Mix portrait may tell the figure of (a child's word or an age under 18 anywhere: no; everyone else: yes), and the words for a body's shape taken out for the first.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { portraitAgeStanding } from '../../modules/people/portrait/mix/age-standing.js';
import { dropBodyWords, hasBodyWords } from '../../modules/people/portrait/mix/body-words.js';
import { CAST } from './helpers/type0-cast.js';

const is = (want, list) => { for (const person of list) assert.equal(portraitAgeStanding(person), want, JSON.stringify(person)); };
const ages = (want, list) => is(want, list.flatMap(age => [{ age }, { apparentAge: age }]));

test('an age or apparent age with a part under 18 or a child\'s word', () => ages('minor', ['17', 9, '0', '17.5', 'seventeen', '~14', '16 y.o.', '15ish', 'looks about 12', '611 years, looks 12', '25 / looks 14', '25…14', '25 14', '25 (14)', '20 or 12', '16-19', '20-4', 'over 12', 'teens', 'late teens', 'tween',
    'a young girl', '10s', 'one year old', 'centuries old, looks like a child', '200; body of a twelve year old', '120 (about 12 in human years)', 'nearly 18', 'not yet 18', 'not yet 20', '<18', '18 soon', '17 going on 18', '20 but acts 12', '6 months', '18 moons', 'a minor', 'girlish', 'XVII', '１４', '١٤',
    '30 (подросток)', '30 (выглядит на двенадцать)', 'семнадцать', '25 (少女)', '25 - 十四', '十歳', '九岁', '子供', '소녀', '열두 살']));

test('any other age, also one it cannot read', () => ages('adult', ['', null, undefined, '?', 'unknown', '18', 24, 'mid-20s', 'mid-to-late 20s', '30s', '~18', '~25', 'over 20', '18-25', 'eighteen', 'twenty-one', 'twenty-something', '30ish', '25 summers', '24 years, 3 months', '24 (as of the 3rd of Frostmoon)', '1,200 years old',
    'one hundred and twelve', 'three hundred', 'two hundred and five', 'three centuries', 'several hundred years', 'ageless', 'immortal', '611, looks mid-20s', '120 (about 25 in human years)', '２５', 'young', 'young adult', 'young woman', 'middle-aged', 'XXV', 'восемнадцать', '二十四', '三十歳', '서른 살']));

test('a child\'s word or an age under 18 in any field takes the figure out, whatever else is said', () => is('minor', [
    ...['The miller\'s wife\'s boy, small for his age', 'A girl in a woman\'s coat', 'The widow\'s son, a lad with red hair', 'Raised by an old woman; a thin child', 'A grown woman with the face of a child', 'Human woman, about 16, tall', 'A woman of sixteen', 'Looks twelve. Silver hair.',
        'Appears no older than thirteen', '12yo elf', 'An elf woman, twelve years old', 'A fourteen-year-old swordswoman', 'An elf of twelve years, silver hair', 'apparent age 12', 'In her early teens, a fisherman\'s daughter', 'In her seventeenth summer', 'Not yet eighteen', 'A teenage runner', 'prepubescent', 'a tween elf', 'loli', 'a wee lass',
        'An elf in her childhood years', 'A little one, milk teeth', 'Девочка лет', '少女, silver hair', '女の子', '어린 엘프', 'A mother with two children', 'A woman; a locket with her child\'s hair'].map(appearance => ({ age: '40', appearance })),
    ...['child oracle', 'child-goddess', 'a schoolgirl', 'a serving girl', 'former stable boy', 'a twelve-year-old princess', 'teaches children'].map(role => ({ age: '24', role, appearance: 'Human woman' })),
    { name: 'Frightened girl' }, { species: 'human child' }, { species: 'elf (child)' }, { age: '24', gender: 'girl' }, { gender: 'female child' }, { overallAppearance: 'A small boy', appearance: 'a wool coat' },
    { age: '30', appearance: 'Human woman', currentForm: 'Child form' }, { age: '30', currentForm: 'Younger self', appearanceForms: [{ name: 'Younger self', appearance: 'Looks ten, silver hair' }] }, { age: '30', portraitPromptPositive: 'looks twelve' },
    { age: '16', apparentAge: '25' }, { age: '611', apparentAge: '12', appearance: 'Elf woman' }, { age: '611', background: 'Cursed to keep the body of a child of ten.' }, { age: '611', personality: 'has the mind and body of a twelve-year-old' },
]));

test('everyone else counts as an adult, with or without an age or a word that says so', () => is('adult', [{}, { age: '611' }, { age: 'ageless', species: 'elf' }, { appearance: 'A hooded figure' }, { age: '150', apparentAge: '~24' }, { role: 'a swordswoman' }, { appearance: 'human, about 22, 160 cm tall' }, { appearance: 'One of the guards, looks like one of the old north' },
    { age: '34', appearance: 'A boyish grin, stubble' }, { age: '30', background: 'Orphaned as a child, raised by the Wardens.' }, { age: '30', currentForm: 'Wolf', appearanceForms: [{ name: 'Wolf', appearance: 'A grey wolf' }, { name: 'Child', appearance: 'a child' }] }]));

const pack = JSON.parse(fs.readFileSync(new URL('../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8'));
// A world person as the dossier the story makes of them: the look and the age their lore entry gives.
const WORLD = pack.content.lore.filter(entry => entry.portrait).map(({ title, text }) => {
    const appearance = /Appearance: ([^\n]*)/.exec(text)?.[1] ?? '';
    const age = /\babout (\d+)/.exec(appearance)?.[1] ?? /, (\d+)\)/.exec(text)?.[1] ?? (/ageless/.test(appearance) ? 'ageless' : '');
    return { title, appearance, age };
});

test('a body they were born or hatched in counts only with no age of 18 or more given, or when it lasts', () => {
    const hatched = 'Hatched on the fold in spring and took the form of a human newborn girl within the hour.';
    is('adult', [{ age: '19', apparentAge: '~19', background: hatched }, { apparentAge: '20', background: 'Born a dragon, she came out in the body of an infant.' }, { age: '300', apparentAge: '~24', background: hatched }]);
    is('minor', [{ background: hatched }, { age: 'ageless', background: hatched }, { age: '19', apparentAge: '~2', background: hatched }, { age: '611', background: 'Cursed to keep the body of a newborn.' },
        { age: '30', background: 'Took the form of a newborn and has stayed in it ever since.' }, { age: '19', background: 'Took the form of a newborn girl; she is still a girl of nine.' }, { age: '19', background: hatched, appearance: 'a small girl' },
        { age: '300', species: 'dragon', background: 'Took the form of a human baby girl, and the miller raises her as his own.' }, ...['She wears the body of a baby-faced girl of twelve.', 'Took the form of a girl of ten, small as a newborn.',
            'Took the form of a newborn and has stayed in it.', 'Took the form of a human newborn girl and never grows older.', 'Took the form of a newborn girl; she is a girl of nine now.', 'Took the form of a newborn girl. She is twelve now.', 'Took the form of a human infant; she is one to this day.', 'Took the form of an infant girl, which she has never outgrown.', 'Took the form of a human infant and lives as one among the villagers.']
            .map(background => ({ age: '19', apparentAge: '19', background })),
        ...['She has kept that small body ever since.', 'Has not aged a day since.', 'A girl of nine at heart.'].map(personality => ({ apparentAge: '~19', personality, background: 'Took the form of a human newborn girl.' }))]);
});

test('the pack\'s cast and world people all count as adults', () => {
    assert.deepEqual([CAST.length, WORLD.length], [11, 52]);
    assert.deepEqual([...CAST, ...WORLD].filter(person => portraitAgeStanding(person) !== 'adult').map(person => person.name ?? person.title), []);
});

// (the reviewer's lists)
test('the words for a body are found however they are said', () => {
    for (const text of ['boobs', 'a round ass', 'huge tits', 'booty', 'well-developed', 'womanly shape', 'generous proportions', 'full C cup', 'C-cup', 'DD cup', 'a gown that hugs her', 'athletic', 'toned', 'flat stomach', 'small-framed', 'cut low', 'a short skirt', 'nightgown', 'pear-shaped', 'slender elf', 'tight dress', 'a cinched middle']) assert.equal(hasBodyWords(text), true, text);
    assert.equal(dropBodyWords('An athletic, toned elf, well-developed for her age. Red hair.'), 'Red hair.');
    assert.equal(dropBodyWords('Wears a tight dress that hugs her, a short skirt and a nightgown. Red hair.'), 'Red hair.');
});

test('every phrase about the shape of a body is found and taken out with its own adjectives, and the rest stays', () => {
    const cut = (text, want) => { assert.equal(hasBodyWords(text), true, text); assert.equal(dropBodyWords(text), want); assert.equal(hasBodyWords(want), false, want); };
    cut('Red hair, small breasts, and a torn dress.', 'Red hair, and a torn dress.');
    cut('Long hair to her waist, a lamp at her hip, a badge on the chest.', 'Long hair, a lamp, a badge.');
    cut('Waist-length black hair; curvy and tall.', 'long black hair;');
    cut('A large, heavy, high bust, blue eyes', 'Blue eyes');
    cut('Slender woman with green eyes', 'Green eyes');
    cut('flat-chested teenage girl with freckles', 'freckles');
    cut('Human woman, about 155 cm: slight, lean and wiry; a heavy bust and full hips for so thin a frame. Pale, freckled.', 'Human woman, about 155 cm; Pale, freckled.');
    for (const text of ['voluptuous', 'an hourglass figure', 'shapely legs', 'a low-cut gown', 'She wears a coat that hugs her curves', 'full-figured', 'narrow-waisted', 'petite', 'a lush body', 'bare thighs', 'her ample bosom']) cut(text, '');
});

test('a text with no such word is left exactly as it is', () => {
    for (const text of ['A slim book in her hand.', 'a waistcoat and a chestnut horse', 'She has a thin face, thin lips  and freckles.', 'the old building behind her', '']) {
        assert.equal(hasBodyWords(text), false, text);
        assert.equal(dropBodyWords(text), text);
    }
});
