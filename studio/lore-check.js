// What a world pack leaves the narrator without: places with no note, settlements with no lore entry of their own, regions that say nothing
// of what they make and lack, lore keys that fire too often, and entries that are very long. Pure: a parsed pack in, plain lists out. The
// rules are the ones a chat plays by: a note as the atlas reads it (modules/atlas/atlas/note-parts/about-lines.js), settlements as the market
// line reads them (modules/atlas/atlas/trade.js), and keys as SillyTavern matches them in the book packs/lorebook-make builds (hidden entries
// stay out of it; a one-word key matches that whole word, a longer one wherever its letters stand, whatever the case; "/…/" is a pattern).

import { cleanAbout } from '../modules/atlas/atlas/domain-parts/about.js';
import { keyOf } from '../modules/atlas/atlas/domain-parts/text.js';
import { tradeReader } from '../modules/atlas/atlas/trade.js';
import { COMMON_WORDS } from './common-words.js';
import { lastPart, spellings } from './lore-keys.js';

/** An entry longer than `text` characters is very long; a lone key in the running text of `spread` other records or more fires often. */
export const LORE_CHECK_LIMITS = Object.freeze({ text: 1500, spread: 10 });
const ENTRY_CLASSES = ['capital', 'city', 'town']; // the settlements big enough for an entry; a smaller place can do with its note

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const records = value => (Array.isArray(value) ? value : []).map((record, index) => ({ record, index })).filter(({ record }) => isObject(record));
const strings = value => (Array.isArray(value) ? value : []).filter(item => typeof item === 'string' && item.trim()).map(item => item.trim());
const titleOf = (record, index) => String(record.title ?? record.name ?? record.id ?? `#${index + 1}`);
const namesOf = place => [String(place.name ?? '').trim(), lastPart(place.name), ...strings(place.aliases)].filter(Boolean);
const wordsIn = text => ` ${keyOf(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const oneWord = key => !/\s/.test(key);
const isPattern = key => /^\/.+\/[a-z]*$/.test(key);
const hasText = entry => Boolean(String(entry.text ?? '').trim());

// `key` as SillyTavern looks for it: `(text in small letters) => found`.
function finder(key) {
    const needle = key.toLowerCase();
    if (!oneWord(needle)) return text => text.includes(needle);
    const word = new RegExp(`(?:^|\\W)${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\W)`);
    return text => word.test(text);
}

// Whether a lore entry (`{ title, words, keys }` as they are compared) is the own one of a place called `names` (`[{ key, words }]`): titled with
// the place's name, or its title holds the name and the name is a key of it ("Ashmere, the city", but not "Rolls of the Kingdom" with the key Ashmere).
const isOwn = (entry, names) => names.some(name => name.key === entry.title || (entry.keys.includes(name.key) && entry.words.includes(name.words)));

function classReader(placeKinds) {
    const classes = Object.fromEntries(Object.entries(isObject(placeKinds) ? placeKinds : {}).map(([kind, klass]) => [keyOf(kind), klass]));
    return place => { const kind = keyOf(place.kind); return Object.hasOwn(classes, kind) ? classes[kind] : kind; };
}

// How many records of the pack write each word in small letters (a capital is a name, not the everyday word): word → record count.
function wordCounts(texts) {
    const counts = new Map();
    for (const text of texts) for (const word of new Set(String(text ?? '').match(/[\p{L}\p{N}'’-]+/gu) ?? [])) counts.set(word, (counts.get(word) ?? 0) + 1);
    return counts;
}

// The entries whose keys are sent by: in the lorebook, not always sent.
const keyed = lore => lore.filter(({ record }) => record.hidden !== true && record.constant !== true);

// Whether second keys hold `key` back: they must be said too, and the key alone does not say them ("how much for" has the second key "how much" in it).
function held(entry, key) {
    const seconds = strings(entry.secondaryKeys);
    const logic = entry.logic ?? 'and any';
    if (!seconds.length || !String(logic).startsWith('and')) return false;
    const said = second => (isPattern(second) ? false : finder(second)(key.toLowerCase()));
    return logic === 'and all' ? !seconds.every(said) : !seconds.some(said);
}

// Which entries a key sends by itself: key in small letters → its entries.
function keyOwners(lore) {
    const owners = new Map();
    for (const item of keyed(lore)) for (const key of new Set(strings(item.record.keys).filter(text => !held(item.record, text)).map(text => text.toLowerCase()))) owners.set(key, [...(owners.get(key) ?? []), item]);
    return owners;
}

function riskyKeys(lore, places) {
    const owners = keyOwners(lore);
    const counts = wordCounts([...lore.map(({ record }) => record.text), ...places.map(({ record }) => record.note)]);
    const named = places.map(({ record, index }) => ({ title: titleOf(record, index), said: lastPart(record.name).toLowerCase(), names: namesOf(record).map(keyOf) }));
    return keyed(lore).map(({ record: entry, index }) => {
        const own = strings(entry.keys);
        const mine = new Set([entry.title, ...own].map(keyOf));
        const here = wordCounts([entry.text]);
        const risks = [];
        for (const key of own.filter(text => !isPattern(text) && !held(entry, text))) {
            const word = key.toLowerCase();
            const others = (counts.get(word) ?? 0) - (here.get(word) ?? 0);
            if (oneWord(key)) {
                if (COMMON_WORDS.has(word)) risks.push({ key, why: 'common' });
                else if (others >= LORE_CHECK_LIMITS.spread) risks.push({ key, why: 'often', count: others });
            }
            const shared = owners.get(word).filter(item => item.index !== index);
            if (shared.length) risks.push({ key, why: 'shared', names: shared.map(item => titleOf(item.record, item.index)) });
            // (a place this entry is about, or one that lies in what the key names, is where the key belongs)
            const found = finder(key);
            const inside = named.filter(place => found(place.said) && !place.names.some(name => mine.has(name)));
            if (inside.length) risks.push({ key, why: 'inside', names: inside.map(place => place.title) });
        }
        return { index, title: titleOf(entry, index), risks };
    }).filter(item => item.risks.length);
}

/**
 * Checks a world pack (the parsed pack.json): `{ places, lore, notes, entries, regions, keys, long }`. `places` and `lore` are how many the
 * pack holds; each list holds `{ index, title, … }` of the record to open (its index in its own content list):
 * `notes` places that tell nothing (`kind`, `region`: its region's name) · `entries` capitals, cities and towns that are not hidden, with no lore entry of their own
 * (`kind`, `region`; `entry`: the index of one that has no text yet, else null), the capitals first · `regions` those with neither list while
 * `bare` of their `settled` settlements look to them · `keys` entries with `risks`: `[{ key, why: 'common' | 'often' | 'shared' | 'inside', count?,
 * names? }]` · `long` entries over the limit (`length`), the longest first.
 */
export function loreCheck(pack) {
    const content = isObject(pack?.content) ? pack.content : {};
    const [places, lore, regions] = [records(content.places), records(content.lore), records(content.regions)];
    const regionName = id => regions.find(({ record }) => record.id === id)?.record.name ?? id ?? '';
    const row = ({ record, index }) => ({ index, title: titleOf(record, index), kind: String(record.kind ?? ''), region: String(regionName(record.region)) });
    const classOf = classReader(content.placeKinds);

    const told = lore.map(({ record, index }) => ({ record, index, title: keyOf(record.title), words: wordsIn(record.title), keys: strings(record.keys).map(keyOf) }));
    // (an entry is open to the story, so a hidden place is left alone)
    const entries = places.filter(({ record }) => record.hidden !== true && record.secret !== true && ENTRY_CLASSES.includes(classOf(record)) && namesOf(record).length).flatMap(item => {
        const place = item.record;
        const names = namesOf(place).map(name => ({ key: keyOf(name), words: wordsIn(name) }));
        const own = told.filter(entry => entry.record.hidden !== true && isOwn(entry, names));
        if (own.some(({ record }) => hasText(record))) return [];
        return [{ ...row(item), entry: own[0]?.index ?? null, rank: ENTRY_CLASSES.indexOf(classOf(place)) }];
    }).sort((a, b) => a.rank - b.rank).map(({ rank, ...item }) => item);

    // A place that would get a region's lists is one the game reads as a settlement with none of its own.
    const probe = tradeReader(regions.map(({ record }) => ({ id: record.id, makes: ['goods'] })), [isObject(content.placeKinds) ? content.placeKinds : {}]);
    const silent = record => !strings(record.makes).length && !strings(record.lacks).length;
    const bareRegions = regions.filter(({ record }) => silent(record)).map(item => {
        const settled = places.filter(({ record }) => record.region === item.record.id && probe({ kind: record.kind, region: record.region }));
        return { index: item.index, title: titleOf(item.record, item.index), settled: settled.length, bare: settled.filter(({ record }) => silent(record)).length };
    }).filter(item => item.bare);

    return {
        places: places.length, lore: lore.length,
        notes: places.filter(({ record }) => !cleanAbout(record.note)).map(row),
        entries, regions: bareRegions, keys: riskyKeys(lore, places),
        long: lore.filter(({ record }) => record.hidden !== true).map(({ record, index }) => ({ index, title: titleOf(record, index), length: String(record.text ?? '').length }))
            .filter(item => item.length > LORE_CHECK_LIMITS.text).sort((a, b) => b.length - a.length),
    };
}

/**
 * The edit that starts a place's lore entry, its text left blank: `{ patches, index }` (the new entry's index), or null when there is no such place.
 * The title is the place's name (told apart when another entry has it); the keys are the name as the story says it and the other names no
 * entry has yet and that are not everyday words.
 */
export function startEntry(pack, placeIndex) {
    const place = pack?.content?.places?.[placeIndex];
    if (!isObject(place) || !namesOf(place).length) return null;
    const lore = records(pack.content.lore);
    const taken = new Set(lore.map(({ record }) => keyOf(record.title)));
    const name = namesOf(place)[0];
    const wanted = [name, `${name}, the ${String(place.kind ?? '').trim() || 'place'}`];
    let title = wanted.find(text => !taken.has(keyOf(text)));
    for (let n = 2; !title; n++) if (!taken.has(keyOf(`${name} ${n}`))) title = `${name} ${n}`;
    const used = keyOwners(lore);
    const aliases = strings(place.aliases).filter(alias => !used.has(alias.toLowerCase()) && !COMMON_WORDS.has(alias.toLowerCase()));
    const keys = [...spellings(lastPart(place.name) || name), ...aliases].filter((key, at, all) => all.findIndex(other => other.toLowerCase() === key.toLowerCase()) === at);
    const value = { title, keys, text: '' };
    const index = Array.isArray(pack.content.lore) ? pack.content.lore.length : 0;
    return { index, patches: [Array.isArray(pack.content.lore) ? { op: 'insert', path: ['content', 'lore', index], value } : { op: 'set', path: ['content', 'lore'], value: [value] }] };
}
