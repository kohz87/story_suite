// Which known places a text names: the one reading for the narrator's lines about places just named (where they lie, the way there, what they are).

import { keyOf } from '../domain.js';

const wordsOf = text => String(text ?? '').match(/[\p{L}\p{N}]+/gu) ?? [];

// A place's last word that only says what it is: people leave it out ("Bluewatch" for Bluewatch Village).
const KIND_WORDS = new Set(['Village', 'Hamlet', 'Settlement', 'Town', 'City', 'Capital', 'Outpost', 'Watch', 'Fort', 'Fortress', 'Castle', 'Keep', 'Hold', 'Garrison', 'Crossing', 'Ford', 'Bridge', 'Ferry', 'Landing', 'Port', 'Harbour', 'Harbor', 'Station']);
// The kinds of place people live or keep guard in, by the kind's last word ("lock town"); a place with no kind goes by its name's last word.
const LIVED_IN = new Set(['', 'village', 'hamlet', 'settlement', 'town', 'city', 'capital', 'outpost', 'fort', 'fortress', 'castle', 'keep', 'garrison', 'port', 'harbour', 'harbor', 'crossing', 'station']);
// Leading words that say nothing alone, though written with a capital ("the North" is not North Watch).
const PLAIN = new Set(['North', 'South', 'East', 'West', 'Northern', 'Southern', 'Eastern', 'Western', 'Upper', 'Lower', 'Middle', 'Old', 'New', 'High', 'Low', 'Great', 'Grand', 'Little', 'Deep', 'Black', 'White', 'Red', 'Green', 'Blue', 'Grey', 'Gray', 'Stone', 'Iron', 'River', 'Lake', 'Sea', 'Royal', 'Imperial', 'The', 'Free', 'First', 'Last']);

// The short names of the world's towns, villages and forts: `[{ words, place }]`, each one that only one of them begins with. A town's part and a hidden place have none,
// nor has a name whose rest is a possessive ("Hollin's Keep": "Hollin's" is any thing of Hollin's), a plain word or a region.
function shortNames(world) {
    const regions = new Set(world.places.map(place => keyOf(place.region ?? '')));
    const towns = world.places.filter(place => !place.hidden && !place.parent && !place.name.includes('/') && LIVED_IN.has(wordsOf(place.kind).at(-1)?.toLowerCase() ?? ''))
        .map(place => ({ place, words: wordsOf(place.name) }));
    // (how many of them begin with a word or words: by those words)
    const begin = new Map();
    for (const { words } of towns) for (let n = 1; n < words.length; n += 1) { const head = words.slice(0, n).join(' '); begin.set(head, (begin.get(head) ?? 0) + 1); }
    return towns.map(({ place, words }) => ({ place, last: words.at(-1), words: words.slice(0, -1) }))
        .filter(({ place, last, words }) => words.length && KIND_WORDS.has(last) && begin.get(words.join(' ')) === 1 && !/['’]s?\s+\S+$/u.test(place.name)
            && !(words.length === 1 && PLAIN.has(words[0])) && !regions.has(keyOf(words.join(' '))));
}

// Every name to look for, by its first word: `Map(word → [{ key, words, place, alias, short }])`; `place` null for an other name two places share.
function namesOf(world) {
    const names = new Map();
    const add = (words, place, { alias = false, short = false } = {}) => {
        const key = words.join(' ');
        if (key.length < 3) return;
        const list = names.get(words[0]) ?? names.set(words[0], []).get(words[0]);
        const same = list.find(entry => entry.key === key);
        if (!same) list.push({ key, words, place, alias, short });
        else if (short) return;
        else if (same.alias && !alias) Object.assign(same, { place, alias });
        else if (same.alias && same.place !== place) same.place = null;
    };
    const proper = name => /^\p{Lu}/u.test(name.trim());
    for (const place of world.places) if (proper(place.name)) add(wordsOf(place.name), place);
    for (const place of world.places) for (const alias of place.aliases ?? []) if (proper(alias)) add(wordsOf(alias), place, { alias: true });
    for (const { words, place } of shortNames(world)) if (proper(words[0])) add(words, place, { alias: true, short: true });
    return names;
}

// A frozen world (world.js keeps one per state) → its names, and the last text read against them.
const kept = new WeakMap();

/**
 * The places `said` names, in the order it first names them: `[{ place, alias, sure, opens }]`, hidden ones too. Whole words, the case kept, the longest name at each
 * spot ("Auvoth Depths" is not Auvoth); a place's own name, else one of its other names (one two places share names neither), else its short name
 * ("Bluewatch" for Bluewatch Village, when no other town begins so and no other name follows). `alias`: only by another or short name; `sure`: false for an
 * other name of one word seen only where a sentence starts ("Shackles clinked"); `opens`: true for any name seen only so ("Oren frowned"). A short name of one word does not count there at all. `people`: the names that mean
 * a person (people-names.js), which name no place; the same Set for every ask about one prompt.
 */
export function namedPlaces(world, said, people = null) {
    const text = String(said ?? '');
    let memo = kept.get(world);
    if (!memo) {
        memo = { names: namesOf(world), text: null, people: null, found: [] };
        if (Object.isFrozen(world)) kept.set(world, memo);
    }
    if (memo.text !== text || memo.people !== people) Object.assign(memo, { text, people, found: read(text, memo.names, people) });
    return memo.found;
}

function read(text, names, people) {
    const tokens = [...text.matchAll(/[\p{L}\p{N}]+/gu)];
    const between = i => text.slice(tokens[i - 1].index + tokens[i - 1][0].length, tokens[i].index);
    const starts = i => i === 0 || /[.!?\n"“*:]/.test(between(i));
    // ("the Bluewatch Ruins" are another place, known or not)
    const goesOn = i => i < tokens.length && /^ +$/.test(between(i)) && /^\p{Lu}/u.test(tokens[i][0]);
    const found = new Map();
    for (let i = 0; i < tokens.length; i += 1) {
        const fits = (names.get(tokens[i][0]) ?? []).filter(entry => entry.words.every((word, n) => tokens[i + n]?.[0] === word)).sort((a, b) => b.words.length - a.words.length)[0];
        if (!fits) continue;
        const opens = fits.words.length === 1 && starts(i);
        const lone = fits.alias && opens;
        if (fits.place && !people?.has(fits.key) && !(fits.short && (lone || goesOn(i + fits.words.length)))) {
            const before = found.get(fits.place);
            found.set(fits.place, { place: fits.place, alias: fits.alias && before?.alias !== false, sure: !lone || before?.sure === true, opens: opens && before?.opens !== false });
        }
        i += fits.words.length - 1;
    }
    return [...found.values()];
}
