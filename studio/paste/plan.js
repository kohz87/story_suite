// The job: what a pasted text would change in a world pack, piece by piece, before anything is changed. Pure: a parsed pack and the text in, the
// pieces with their offers out. An offer is one thing to tick: a lore entry, a place's note, its goods, its beasts, a new place. studio/paste/apply.js makes the
// edits of the ticked ones. Keys, risks and the narrator's lines are the Lore check's and the game's own, read from the pack as it would be.

import { cleanAbout } from '../../modules/atlas/atlas/domain-parts/about.js';
import { keyOf } from '../../modules/atlas/atlas/domain-parts/text.js';
import { RECORD_LIMITS } from '../../packs/limits.js';
import { slugify } from '../../packs/validate/core-parts/record-ids.js';
import { LORE_CHECK_LIMITS, loreCheck } from '../lore-check.js';
import { lastPart, spellings } from '../lore-keys.js';
import { riskLines } from '../risk-words.js';
import { pastedPack, toldLines } from './apply.js';
import { beastsOf, bookOf, goodsOf, strings } from './book.js';
import { readPaste } from './read.js';
import { spotFinder } from './spot.js';

const TEXT_MAX = 4000;
const NAMED_NOTE = 160; // a place that is only named is told by this much of its note (modules/atlas/atlas/note-parts/about-lines.js)
const MOVE = 'To move it, drag it on the map (Places & routes › Map), or change X and Y on its page.';
const WORDS = { kind: 'Kind', region: 'Region', at: 'At', near: 'Near', note: 'Note', makes: 'Cheap', lacks: 'Dear', beasts: 'Beasts' };
const NO_BEASTS = 'None: no beasts are told there'; // an empty list, which stands in for the region's

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const records = value => (Array.isArray(value) ? value : []).map((record, index) => ({ record, index })).filter(({ record }) => isObject(record));
const number = n => n.toLocaleString('en-US');
const some = (list, max) => (list.length > max ? `${list.slice(0, max).join(', ')} and ${list.length - max} more` : list.join(', '));
const loose = name => keyOf(name).replace(/^the /, '');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const noteWhy = note => (note.length > RECORD_LIMITS.note ? `The note has ${number(note.length)} characters; a note holds at most ${RECORD_LIMITS.note}.` : '');
const noteTips = note => (cleanAbout(note).length > NAMED_NOTE ? [`${number(note.length)} characters. Where the place is only named, the narrator is told the first ${NAMED_NOTE}.`] : []);
const bothWhy = (makes, lacks) => { const both = makes.find(item => lacks.some(other => keyOf(other) === keyOf(item))); return both ? `“${both}” is in both Cheap and Dear.` : ''; };

// Says what of a piece can't be used; the page keeps such a piece in the box.
const loses = (item, why) => { item.lost = true; item.warnings.push(why); };

// The kind and region a block gives, in the pack's own words, with a warning for each the pack does not have.
function readSort(book, fields, item) {
    const kind = fields.kind === undefined ? null : book.kinds.find(word => keyOf(word) === keyOf(fields.kind)) ?? null;
    const region = fields.region === undefined ? null : book.region(fields.region);
    if ((fields.kind !== undefined && !kind) || (fields.region !== undefined && !region?.record)) item.lost = true;
    if (fields.kind !== undefined && !kind) item.warnings.push(`This pack has no kind “${fields.kind}”. Its kinds: ${some(book.kinds, 24)}.`);
    if (fields.region !== undefined && !region?.record) item.warnings.push(region?.many ? `${region.many} regions are called “${fields.region}”. Give the region’s id instead.`
        : book.areas.length ? `This pack has no region “${fields.region}”. Its regions: ${some(book.areas.map(({ record }) => String(record.name ?? record.id)), 24)}.` : `This pack has no regions yet. Add “${fields.region}” under Places & routes first.`);
    return { kind, region: region?.record?.id ?? null };
}

// "12, -30" → a spot; the true minus sign, or a dash right before a number, counts as "-".
function readSpot(text) {
    const typed = String(text ?? '').replace(/−|(?<=^|[\s,;:=(])[–‒‐‑](?=\d)/g, '-');
    const found = /^\D*?(-?\d+(?:\.\d+)?)\D+?(-?\d+(?:\.\d+)?)\D*$/.exec(typed);
    return found ? { x: Number(found[1]), y: Number(found[2]) } : null;
}

// One offer to set fields of a record the pack has: ticked when it fills a gap, not when it replaces something.
function change(item, list, index, field, was, now, set, more = {}) {
    item.offers.push({ id: `${item.id}|${field}`, field, label: was ? `${WORDS[field]}, in place of what is there` : WORDS[field], was, now, tick: !was, all: true, why: '', tips: [], warnings: [], edit: { list, index, set }, ...more });
}

// A place with one list of its own gets neither of its region's (modules/atlas/atlas/trade.js). `shared`: the region's lists.
const halfTips = (shared, field, other) => (shared?.[other].length ? [`With ${WORDS[field]} of its own the place no longer gets its region’s ${WORDS[other]} (${shared[other].join(', ')}). Give both.`] : []);

// "Cheap: none" where the pack has a list: the paste empties no list, so that is said.
const emptyWarning = field => `“${WORDS[field]}: none” changes nothing. To empty the list, take the names out on its page in Places & routes.`;

// "Cheap: none" on a place without goods of its own, which takes its region's all the same.
const sharedWarnings = (shared, fields, own) => (own.makes.length || own.lacks.length ? [] : ['makes', 'lacks'].filter(field => fields[field] !== undefined && shared?.[field].length)
    .map(field => `“${WORDS[field]}: none” says nothing: a place with no goods of its own takes its region’s (${shared[field].join(', ')}).`));

// Cheap and Dear for a place or a region that is there.
function goodsChanges(item, list, { record, index }, fields, shared = null) {
    const lists = { makes: strings(record.makes), lacks: strings(record.lacks) };
    const given = ['makes', 'lacks'].filter(field => fields[field] !== undefined).map(field => ({ field, ...goodsOf(fields[field]) })).filter(({ field, names }) => { if (!names.length && lists[field].length) item.warnings.push(emptyWarning(field)); return names.length; });
    const next = Object.assign({ ...lists }, ...given.map(({ field, names }) => ({ [field]: names })));
    item.warnings.push(...sharedWarnings(shared, fields, next));
    for (const { field, names, why } of given) {
        if (same(names, lists[field])) { item.already.push(WORDS[field]); continue; }
        const other = field === 'makes' ? 'lacks' : 'makes';
        change(item, list, index, field, lists[field].join(', '), names.join(', '), { [field]: names }, { why: why || bothWhy(next.makes, next.lacks), tips: next[other].length ? [] : halfTips(shared, field, other) });
    }
}

// Beasts for a place or a region that is there. `shared`: its region's that are told there. "none" empties a place's list, where that changes anything.
function beastsChange(item, list, { record, index }, text, shared = []) {
    const { names, why } = beastsOf(text ?? '');
    const own = Array.isArray(record.beasts) ? strings(record.beasts) : null;
    if (list === 'regions' && text !== undefined && !names.length && own?.length) item.warnings.push(emptyWarning('beasts'));
    if (text === undefined || (!names.length && (list === 'regions' || (!own && !shared.length)))) return;
    if (own && same(names, own)) { item.already.push(WORDS.beasts); return; }
    const shown = beasts => beasts.join(', ') || NO_BEASTS;
    change(item, list, index, 'beasts', own && list === 'places' ? shown(own) : (own ?? []).join(', '), shown(names), { beasts: names }, { why, tips: own ? [] : insteadTips(shared) });
}
const insteadTips = shared => (shared.length ? [`In place of its region’s: ${shared.join(', ')}.`] : []);

function placeChanges(book, item, { record, index }, fields) {
    const { kind, region } = readSort(book, fields, item);
    if (kind) { if (kind === record.kind) item.already.push('Kind'); else change(item, 'places', index, 'kind', String(record.kind ?? ''), kind, { kind }); }
    if (region) { if (region === record.region) item.already.push('Region'); else change(item, 'places', index, 'region', book.regionName(record.region), book.regionName(region), { region }); }
    const spot = fields.at === undefined ? null : readSpot(fields.at);
    if (fields.at !== undefined && !spot) loses(item, `“At: ${fields.at}” is not two numbers, like 12, 30.`);
    if (spot) { if (spot.x === record.x && spot.y === record.y) item.already.push('At'); else change(item, 'places', index, 'at', `x ${record.x}, y ${record.y}`, `x ${spot.x}, y ${spot.y}`, spot); }
    if (fields.near !== undefined) loses(item, 'Near is for a new place; this one stays where it is.');
    if (fields.note !== undefined) {
        if (fields.note === record.note) item.already.push('Note');
        else change(item, 'places', index, 'note', String(record.note ?? '').trim(), fields.note, { note: fields.note }, { why: noteWhy(fields.note), tips: noteTips(fields.note) });
    }
    goodsChanges(item, 'places', { record, index }, fields, book.goods(region ?? record.region));
    beastsChange(item, 'places', { record, index }, fields.beasts, book.beasts({ kind: kind ?? record.kind, region: region ?? record.region }));
    namesake(book, item, fields);
}

// Lists alone under a name that a place and a region share: they may be meant for the region, so they wait for a tick.
function namesake(book, item, fields) {
    const region = book.region(item.said);
    const lists = item.offers.filter(({ field }) => ['makes', 'lacks', 'beasts'].includes(field));
    if (!region?.record || region.index < 0 || ['kind', 'region', 'at', 'near', 'note'].some(field => fields[field] !== undefined)) return;
    if (!['makes', 'lacks', 'beasts'].some(field => fields[field] !== undefined)) return;
    for (const offer of lists) Object.assign(offer, { tick: false, all: false });
    const { id } = region.record;
    item.warnings.push(`A region is called “${region.record.name ?? id}” too, and these lists are for the place. ${book.place(id) ? 'For the region, change them on its page in Places & routes.' : `For the region, write its id as the name: ${id}`}`);
}

// A place the pack does not have: one offer that makes it, when the block says enough.
function newPlace(book, item, fields) {
    const given = Object.keys(WORDS).filter(field => fields[field] !== undefined);
    if (!given.length) return;
    const { kind, region } = readSort(book, fields, item);
    const missing = ['kind', 'region'].filter(field => fields[field] === undefined).map(field => WORDS[field]);
    if (!kind || !region) {
        const lost = given.filter(field => !['kind', 'region'].includes(field)).map(field => WORDS[field]);
        loses(item, `${missing.length ? `No place here is called “${item.name}”. To make it, add ${missing.map(word => `${word}:`).join(' and ')}.` : `“${item.name}” can’t be made without ${[kind ? '' : 'a kind', region ? '' : 'a region'].filter(Boolean).join(' and ')} of this pack.`}${lost.length ? ` Not used: ${lost.join(', ')}.` : ''}`);
        return;
    }
    const [makes, lacks, beasts, shared] = [goodsOf(fields.makes ?? ''), goodsOf(fields.lacks ?? ''), beastsOf(fields.beasts ?? ''), book.beasts({ kind, region })];
    const lives = beasts.names.length > 0 || (fields.beasts !== undefined && shared.length > 0);
    const base = slugify(item.name) || 'place';
    let id = base;
    for (let n = 2; book.ids.has(id); n++) id = `${base.slice(0, 58)}-${n}`;
    book.ids.add(id);
    item.what = 'new';
    const value = { id, name: item.name, kind, region, ...(fields.note ? { note: fields.note } : {}), ...(makes.names.length ? { makes: makes.names } : {}), ...(lacks.names.length ? { lacks: lacks.names } : {}), ...(lives ? { beasts: beasts.names } : {}) };
    const tips = fields.note ? noteTips(fields.note) : [];
    if (makes.names.length !== lacks.names.length && !(makes.names.length && lacks.names.length)) tips.push(...(makes.names.length ? halfTips(book.goods(region), 'makes', 'lacks') : halfTips(book.goods(region), 'lacks', 'makes')));
    if (lives) tips.push(...insteadTips(shared));
    item.warnings.push(...sharedWarnings(book.goods(region), fields, { makes: makes.names, lacks: lacks.names }));
    item.offers.push({ id: `${item.id}|make`, field: 'make', label: 'Make the place', was: '', now: '', tick: false, all: true, tips, warnings: [],
        why: noteWhy(fields.note ?? '') || makes.why || lacks.why || beasts.why || bothWhy(makes.names, lacks.names), edit: { list: 'places', add: value } });
}

// Where the new places go: those with numbers first, then those by the middle of their region, then those near another (which may be new too).
function placeNew(book, items) {
    const made = items.filter(item => item.what === 'new').map(item => ({ item, offer: item.offers.find(offer => offer.field === 'make'), fields: item.fields }));
    const spots = spotFinder(book.places.map(({ record }) => record));
    const guess = entry => {
        const spot = spots.within(regionOf(entry));
        const region = book.regionName(regionOf(entry));
        put(entry, spot, spot.edge ? `as ${region} has no places yet` : `by the middle of ${region}`);
    };
    const put = (entry, spot, said) => { const { layer } = spot; Object.assign(entry.offer.edit.add, layer ? { layer } : {}, { x: spot.x, y: spot.y }); entry.done = true; entry.offer.now = `x ${spot.x}, y ${spot.y}`; if (said) entry.offer.tips.unshift(`Position guessed: x ${spot.x}, y ${spot.y}, ${said}. ${MOVE}`); };
    const regionOf = entry => entry.offer.edit.add.region;
    for (const entry of made) {
        const spot = readSpot(entry.fields.at);
        if (spot) put(entry, spots.at(spot.x, spot.y, regionOf(entry)));
        else if (entry.fields.at !== undefined) loses(entry.item, `“At: ${entry.fields.at}” is not two numbers, like 12, 30.`);
    }
    for (const entry of made.filter(each => !each.done && each.fields.near === undefined)) guess(entry);
    for (let moved = true; moved;) {
        moved = false;
        for (const entry of made.filter(each => !each.done && each.fields.near !== undefined)) {
            const target = book.place(entry.fields.near)?.record ?? made.find(each => each.done && keyOf(each.item.name) === keyOf(entry.fields.near))?.offer.edit.add;
            if (!Number.isFinite(target?.x) || !Number.isFinite(target?.y)) continue;
            put(entry, spots.near(target, regionOf(entry)), `near ${target.name}`);
            moved = true;
        }
    }
    for (const entry of made.filter(each => !each.done)) {
        loses(entry.item, `No place here is called “${entry.fields.near}”, so Near is not used.`);
        guess(entry);
    }
}

// `found`: what the name means among the places (book.js `place`).
function loreOffer(book, item, found, text) {
    const place = found?.record ?? null;
    // the name as written first: "Bluewatch" may have an entry beside "Bluewatch Village"; an entry that another piece names itself is that piece's
    const titles = [item.said, item.name, ...(place ? [place.name, lastPart(place.name)] : [])];
    const free = book.lore.filter(({ index }) => (book.taken.get(index) ?? item.said) === item.said);
    const there = [keyOf, loose].flatMap(key => titles.map(title => free.find(({ record }) => key(record.title) === key(title)))).find(Boolean);
    if (there) book.taken.set(there.index, item.said);
    const tips = [], warnings = item.doubt ? [item.doubt] : [];
    if (text.length > LORE_CHECK_LIMITS.text) warnings.push(`${number(text.length)} characters is very long: it crowds out the story each time it is sent. Shorten it, or split it into two pieces.`);
    const why = text.length > TEXT_MAX ? `The text has ${number(text.length)} characters; an entry holds at most ${number(TEXT_MAX)}. Split it into two pieces.` : '';
    const offer = { id: `${item.id}|lore`, field: 'lore', now: text, was: '', tick: !item.doubt, all: !item.doubt, why, tips, warnings };
    if (there) {
        const was = String(there.record.text ?? '').trim();
        if (was === text) { item.already.push('Lore'); return; }
        const keys = strings(there.record.keys);
        tips.push(there.record.constant === true ? 'The entry is always sent, as before.' : `Its keys stay: ${some(keys, 6) || 'none'}.`);
        if (there.record.hidden === true) tips.push('The entry is hidden and stays so.');
        item.offers.push({ ...offer, was, tick: offer.tick && !was, label: was ? `Lore entry “${there.record.title}”, in place of its text` : `Lore entry “${there.record.title}”, which has no text yet`, edit: { list: 'lore', index: there.index, set: { text } } });
        return;
    }
    const secret = (place ? [found] : found?.hits ?? []).some(({ record }) => record.hidden === true || record.secret === true);
    if (secret) warnings.push(`${place ? 'This place' : 'A place of this name'} is hidden, and the entry would be public: it is sent when the name is said. Tick it only if the story may know.`);
    const said = place || item.what === 'new' || item.name.includes(' / ') ? lastPart(place?.name ?? item.name) : item.name;
    const short = said.replace(/^the\s+/i, '');
    const sure = spellings(said);
    const extra = [...(short !== said && short.length > 2 ? spellings(short) : []), ...strings(place?.aliases).flatMap(spellings)].filter(key => !sure.includes(key));
    item.offers.push({ ...offer, label: 'New lore entry', tick: offer.tick && !secret, all: offer.all && !secret, sure, edit: { list: 'lore', add: { title: place ? String(place.name) : item.name, keys: [...new Set([...sure, ...extra])], text } } });
}

// The new entries' risks, read by the Lore check from the pack as it would be: a name beside the main one (an alias, the name without "The") that is
// risky is left out of the keys; what is left to say of the main name is said.
function settleKeys(pack, items) {
    const offers = items.flatMap(item => item.offers).filter(offer => offer.sure && !offer.why);
    if (!offers.length) return;
    const read = () => {
        const { doc, added } = pastedPack(pack, items.flatMap(item => item.offers).filter(offer => !offer.why));
        const found = doc ? loreCheck(doc).keys : [];
        return offer => found.find(entry => entry.index === added.get(offer.id))?.risks ?? [];
    };
    const first = read();
    for (const offer of offers) { const bad = new Set(first(offer).map(risk => risk.key)); offer.edit.add.keys = offer.edit.add.keys.filter(key => offer.sure.includes(key) || !bad.has(key)); }
    const then = read();
    for (const offer of offers) {
        offer.keys = offer.edit.add.keys;
        offer.warnings.push(...riskLines(then(offer)).map(line => `May fire too often. ${line}.`));
    }
}

// What the format has no label for, said once for each part the lines went into.
function strangeWarnings(strange) {
    const into = new Map();
    for (const { label, field } of strange) into.set(field, [...new Set([...(into.get(field) ?? []), `“${label}:”`])]);
    return [...into].map(([field, labels]) => `${some(labels, 6)} ${labels.length === 1 ? 'is no label' : 'are no labels'} of this format, so ${labels.length === 1 ? 'that line' : 'those lines'} went into the ${field === 'lore' ? 'lore' : WORDS[field]}.`);
}

// One block as a piece with its offers.
function itemOf(book, { name, fields, twice, strange, doubt, raw, n }, place, region) {
    const item = { id: keyOf(name), name, said: name, what: 'lore', where: '', fields, doubt, raw, n, lost: twice.length > 0, offers: [], already: [], warnings: [...twice.map(label => `${label} is given twice; the first one counts.`), ...strangeWarnings(strange)],
        told: [], wild: null, hushed: false, beasts: beastsOf(fields.beasts ?? '').names.length > 0 };
    const many = `${place?.many} places are called “${name}”. Give the full name, or the id, for the place’s own lines.`;
    if (place?.many && Object.keys(fields).some(field => field !== 'lore')) loses(item, many);
    else if (place?.many) item.warnings.push(many);
    else if (place) { Object.assign(item, { what: 'place', name: String(place.record.name ?? name), where: [place.record.kind, book.regionName(place.record.region)].filter(Boolean).join(' · ') }); placeChanges(book, item, place, fields); }
    else if (region) {
        item.what = 'region';
        const lost = ['kind', 'region', 'at', 'near', 'note'].filter(field => fields[field] !== undefined).map(field => WORDS[field]);
        if (lost.length) loses(item, `“${name}” is a region, which has no ${lost.join(', ')}. Not used.`);
        goodsChanges(item, 'regions', region, fields);
        beastsChange(item, 'regions', region, fields.beasts);
    } else newPlace(book, item, fields);
    if (item.what === 'new') item.where = [item.offers[0].edit.add.kind, book.regionName(item.offers[0].edit.add.region)].join(' · ');
    if (fields.lore) loreOffer(book, item, place, fields.lore);
    return item;
}

/**
 * `text` read against `pack` (the parsed pack.json of a world): `{ items, unused }`. An item is one piece: `{ id, name, what: 'place' | 'new' | 'region' |
 * 'lore', where, offers, already, warnings, lost, doubt, told, wild, hushed, raw, n }`: `lost` says that some of its lines can't be used, `already` the labels the pack has just so, `warnings` what can't be used and
 * why, `told`, `wild` and `hushed` what the narrator reads there once all of it is in (apply.js `toldLines`, which the page asks again for what is
 * ticked), `raw` its lines as typed and `n` its place in the text. An offer is `{ id, field, label, was, now, keys?, tick, all, why, tips, warnings, edit }`:
 * `tick` whether it starts ticked (nothing that replaces, makes a place or is in doubt does), `all` whether "Tick all" takes it, `why` the reason it
 * can't be taken ('' when it can), `edit` what apply.js makes of it. `unused`: `[{ text, why, raw, n }]`. `doubts`: a piece's raw lines → the doubt
 * it had in a longer text, which stands in for what is read from this one (the page: what an Add left in the box).
 */
export function planPaste(pack, text, doubts = {}) {
    const known = new Set([...records(pack?.content?.places).map(({ record }) => record.name), ...records(pack?.content?.lore).map(({ record }) => record.title)].map(keyOf));
    const { blocks, unused } = readPaste(text, name => known.has(keyOf(name)));
    for (const block of blocks) if (Object.hasOwn(doubts, block.raw)) block.doubt = doubts[block.raw];
    const book = { ...bookOf(pack, blocks), taken: new Map() }; // taken: the lore entries a piece has a text for → that piece's name
    const entries = new Map(book.lore.map(entry => [keyOf(entry.record.title), entry]).reverse());
    const about = new Map(), pieces = [];
    for (const block of blocks) {
        const place = book.place(block.name);
        const found = place ? null : book.region(block.name);
        const region = found?.record && found.index >= 0 && !(block.fields.kind && block.fields.region) ? found : null;
        // (two names of one place, or a name with and without its "The", are one piece; not so lore alone for an entry of that very title, where the
        // place has another name: "Bluewatch" beside "Bluewatch Village")
        const entry = entries.get(keyOf(block.name));
        const beside = entry && place?.record && keyOf(block.name) !== keyOf(place.record.name) && Object.keys(block.fields).every(field => field === 'lore');
        const key = (beside ? entry : place ?? region)?.record ?? loose(block.name);
        if (about.has(key)) { unused.push({ text: block.name, why: `It is the same as “${about.get(key)}” above. Put both in one block.`, raw: block.raw, n: block.n }); continue; }
        about.set(key, block.name);
        pieces.push([block, place, region]);
        if (entry && block.fields.lore) book.taken.set(entry.index, block.name);
    }
    const items = pieces.map(piece => itemOf(book, ...piece));
    placeNew(book, items);
    settleKeys(pack, items);
    toldLines(pack, items, items.flatMap(item => item.offers).filter(offer => !offer.why));
    for (const item of items) {
        const make = item.offers.find(offer => offer.field === 'make');
        if (make && !item.fields.note) make.tips.push(item.noted ? `It has no note of its own, so the narrator is told that of ${item.noted}.` : 'It has no note, so the narrator is told nothing of it.');
        if (item.hushed) for (const offer of item.offers) if (offer.field === 'beasts') Object.assign(offer, { tick: false, all: false, tips: [] });
    }
    return { items, unused };
}
