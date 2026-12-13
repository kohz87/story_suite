// The job: what a pasted text would change in a world pack, piece by piece, before anything is changed. Pure: a parsed pack and the text in, the
// pieces with their offers out. An offer is one thing to tick: a lore entry, a place's note, its goods, its beasts, a new place. studio/paste/apply.js makes the
// edits of the ticked ones. Keys, risks and the narrator's lines are the Lore check's and the game's own, read from the pack as it would be.

import { beastReader } from '../../modules/atlas/atlas/beasts.js';
import { cleanAbout } from '../../modules/atlas/atlas/domain-parts/about.js';
import { keyOf } from '../../modules/atlas/atlas/domain-parts/text.js';
import { BEAST_LIMITS, PLACE_CLASSES, TRADE_LIMITS, RECORD_LIMITS } from '../../packs/limits.js';
import { slugify } from '../../packs/validate/core-parts/record-ids.js';
import { RESERVED_IDS } from '../../packs/validate/world-pack-parts/realms.js';
import { LORE_CHECK_LIMITS, loreCheck } from '../lore-check.js';
import { lastPart, spellings } from '../lore-keys.js';
import { riskLines } from '../risk-words.js';
import { pastedPack, toldLines } from './apply.js';
import { readPaste } from './read.js';
import { spotFinder } from './spot.js';

const TEXT_MAX = 4000;
const NAMED_NOTE = 160; // a place that is only named is told by this much of its note (modules/atlas/atlas/note-parts/about-lines.js)
const MOVE = 'To move it, drag it on the map (Places & routes › Map), or change X and Y on its page.';
const WORDS = { kind: 'Kind', region: 'Region', at: 'At', near: 'Near', note: 'Note', makes: 'Cheap', lacks: 'Dear', beasts: 'Beasts' };
const NO_BEASTS = 'None: no beasts are told there'; // an empty list, which stands in for the region's

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const records = value => (Array.isArray(value) ? value : []).map((record, index) => ({ record, index })).filter(({ record }) => isObject(record));
const strings = value => (Array.isArray(value) ? value : []).filter(item => typeof item === 'string' && item.trim()).map(item => item.trim());
const number = n => n.toLocaleString('en-US');
const some = (list, max) => (list.length > max ? `${list.slice(0, max).join(', ')} and ${list.length - max} more` : list.join(', '));
const loose = name => keyOf(name).replace(/^the /, '');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The one record `name` means: by full name, else by the part the story says, else by another name; `{ many }` when several fit.
function finderOf(list) {
    const ways = [({ record }) => [record.name], ({ record }) => [lastPart(record.name)], ({ record }) => strings(record.aliases), ({ record }) => [record.id], ({ record }) => [String(record.name ?? '').replace(/^the\s+/i, '')]];
    return name => {
        for (const way of ways) {
            const hits = list.filter(item => way(item).some(text => text && (keyOf(text) === keyOf(name) || (way === ways[4] && keyOf(text) === loose(name)))));
            if (hits.length) return hits.length === 1 ? hits[0] : { many: hits.length };
        }
        return null;
    };
}

// "salt fish, iron." → the names, and why the checker would refuse them. `most`, `chars`: the list's limits; `many`, `one`: what its names are.
function namesIn(text, most, chars, many, one) {
    const names = [...new Map(String(text).split(/[,;]/).map(item => item.replace(/[.\s]+$/, '').replace(/\s+/g, ' ').trim()).filter(item => item && !/^(?:none|nothing|-|–|—)$/i.test(item)).map(item => [keyOf(item), item])).values()];
    const bad = names.find(item => item.length > chars || /[.:]/.test(item));
    return { names, why: names.length > most ? `${names.length} ${many}; a list holds at most ${most}.` : bad ? `“${bad}” is not a plain ${one}: at most ${chars} characters, with no full stop or colon.` : '' };
}
const goodsOf = text => { const { names, why } = namesIn(text, TRADE_LIMITS.goods, TRADE_LIMITS.name, 'goods', 'good'); return { goods: names, why }; };
const beastsOf = text => namesIn(text, BEAST_LIMITS.kinds, BEAST_LIMITS.name, 'beasts', 'name');

const noteWhy = note => (note.length > RECORD_LIMITS.note ? `The note has ${number(note.length)} characters; a note holds at most ${RECORD_LIMITS.note}.` : '');
const noteTips = note => (cleanAbout(note).length > NAMED_NOTE ? [`${number(note.length)} characters. Where the place is only named, the narrator is told the first ${NAMED_NOTE}.`] : []);
const bothWhy = (makes, lacks) => { const both = makes.find(item => lacks.some(other => keyOf(other) === keyOf(item))); return both ? `“${both}” is in both Cheap and Dear.` : ''; };

// What the pack knows, read once for all the pieces.
function bookOf(pack, blocks) {
    const content = isObject(pack?.content) ? pack.content : {};
    const [places, regions, lore] = [records(content.places), records(content.regions), records(content.lore)];
    const own = Object.keys(isObject(content.placeKinds) ? content.placeKinds : {});
    const kinds = [...own, ...PLACE_CLASSES.filter(kind => kind !== 'none' && !own.includes(kind))];
    const bare = [...new Set(places.map(({ record }) => record.region).filter(id => typeof id === 'string' && id && !regions.some(({ record }) => record.id === id)))];
    const areas = [...regions, ...bare.map(id => ({ record: { id, name: id }, index: -1 }))]; // a pack may name regions it does not list
    const ids = new Set([...RESERVED_IDS, ...[...places, ...regions, ...records(content.realms)].map(({ record }) => record.id)]);
    const region = finderOf(areas);
    // A region's lists as they would be, with what the text says of the region itself.
    const said = new Map([...blocks].reverse().map(block => [region(block.name)?.record, block.fields]));
    const goods = id => {
        const record = areas.find(each => each.record.id === id)?.record;
        const given = (record && said.get(record)) ?? {};
        return Object.fromEntries(['makes', 'lacks'].map(field => [field, given[field] === undefined ? strings(record?.[field]) : goodsOf(given[field]).goods]));
    };
    // `beasts({ kind, region })`: what the game tells of there from the region's list ([] for nothing, as in a town or a dungeon).
    const lives = beastReader(areas.map(({ record }) => { const { names } = beastsOf(said.get(record)?.beasts ?? ''); return names.length ? { ...record, beasts: names } : record; }));
    return { places, lore, kinds, areas, ids, goods, beasts: place => lives({ kind: place.kind, region: place.region }) ?? [], place: finderOf(places), region };
}

const regionName = (book, id) => String(book.areas.find(({ record }) => record.id === id)?.record.name ?? id ?? '');

// The kind and region a block gives, in the pack's own words, with a warning for each the pack does not have.
function readSort(book, fields, item) {
    const kind = fields.kind === undefined ? null : book.kinds.find(word => keyOf(word) === keyOf(fields.kind)) ?? null;
    const region = fields.region === undefined ? null : book.region(fields.region);
    if (fields.kind !== undefined && !kind) item.warnings.push(`This pack has no kind “${fields.kind}”. Its kinds: ${some(book.kinds, 24)}.`);
    if (fields.region !== undefined && !region?.record) item.warnings.push(region?.many ? `${region.many} regions are called “${fields.region}”. Give the region’s id instead.`
        : book.areas.length ? `This pack has no region “${fields.region}”. Its regions: ${some(book.areas.map(({ record }) => String(record.name ?? record.id)), 24)}.` : `This pack has no regions yet. Add “${fields.region}” under Places & routes first.`);
    return { kind, region: region?.record?.id ?? null };
}

function readSpot(text) {
    const found = /^\D*?(-?\d+(?:\.\d+)?)\D+?(-?\d+(?:\.\d+)?)\D*$/.exec(String(text ?? ''));
    return found ? { x: Number(found[1]), y: Number(found[2]) } : null;
}

// One offer to set fields of a record the pack has: ticked when it fills a gap, not when it replaces something.
function change(item, list, index, field, was, now, set, more = {}) {
    item.offers.push({ id: `${item.id}|${field}`, field, label: was ? `${WORDS[field]}, in place of what is there` : WORDS[field], was, now, tick: !was, all: true, why: '', tips: [], warnings: [], edit: { list, index, set }, ...more });
}

// A place with one list of its own gets neither of its region's (modules/atlas/atlas/trade.js). `shared`: the region's lists.
const halfTips = (shared, field, other) => (shared?.[other].length ? [`With ${WORDS[field]} of its own the place no longer gets its region’s ${WORDS[other]} (${shared[other].join(', ')}). Give both.`] : []);

// Cheap and Dear for a place or a region that is there.
function goodsChanges(item, list, { record, index }, fields, shared = null) {
    const lists = { makes: strings(record.makes), lacks: strings(record.lacks) };
    const given = ['makes', 'lacks'].filter(field => fields[field] !== undefined).map(field => ({ field, ...goodsOf(fields[field]) })).filter(({ goods }) => goods.length);
    const next = Object.assign({ ...lists }, ...given.map(({ field, goods }) => ({ [field]: goods })));
    for (const { field, goods, why } of given) {
        if (same(goods, lists[field])) { item.already.push(WORDS[field]); continue; }
        const other = field === 'makes' ? 'lacks' : 'makes';
        change(item, list, index, field, lists[field].join(', '), goods.join(', '), { [field]: goods }, { why: why || bothWhy(next.makes, next.lacks), tips: next[other].length ? [] : halfTips(shared, field, other) });
    }
}

// Beasts for a place or a region that is there. `shared`: its region's that are told there. "none" empties a place's list, where that changes anything.
function beastsChange(item, list, { record, index }, text, shared = []) {
    const { names, why } = beastsOf(text ?? '');
    const own = Array.isArray(record.beasts) ? strings(record.beasts) : null;
    if (text === undefined || (!names.length && (list === 'regions' || (!own && !shared.length)))) return;
    if (own && same(names, own)) { item.already.push(WORDS.beasts); return; }
    const shown = beasts => beasts.join(', ') || NO_BEASTS;
    change(item, list, index, 'beasts', own && list === 'places' ? shown(own) : (own ?? []).join(', '), shown(names), { beasts: names }, { why, tips: own ? [] : insteadTips(shared) });
}
const insteadTips = shared => (shared.length ? [`In place of its region’s: ${shared.join(', ')}.`] : []);

function placeChanges(book, item, { record, index }, fields) {
    const { kind, region } = readSort(book, fields, item);
    if (kind) { if (kind === record.kind) item.already.push('Kind'); else change(item, 'places', index, 'kind', String(record.kind ?? ''), kind, { kind }); }
    if (region) { if (region === record.region) item.already.push('Region'); else change(item, 'places', index, 'region', regionName(book, record.region), regionName(book, region), { region }); }
    const spot = fields.at === undefined ? null : readSpot(fields.at);
    if (fields.at !== undefined && !spot) item.warnings.push(`“At: ${fields.at}” is not two numbers, like 12, 30.`);
    if (spot) { if (spot.x === record.x && spot.y === record.y) item.already.push('At'); else change(item, 'places', index, 'at', `x ${record.x}, y ${record.y}`, `x ${spot.x}, y ${spot.y}`, spot); }
    if (fields.near !== undefined) item.warnings.push('Near is for a new place; this one stays where it is.');
    if (fields.note !== undefined) {
        if (fields.note === record.note) item.already.push('Note');
        else change(item, 'places', index, 'note', String(record.note ?? '').trim(), fields.note, { note: fields.note }, { why: noteWhy(fields.note), tips: noteTips(fields.note) });
    }
    goodsChanges(item, 'places', { record, index }, fields, book.goods(region ?? record.region));
    beastsChange(item, 'places', { record, index }, fields.beasts, book.beasts({ kind: kind ?? record.kind, region: region ?? record.region }));
}

// A place the pack does not have: one offer that makes it, when the block says enough.
function newPlace(book, item, fields) {
    const given = Object.keys(WORDS).filter(field => fields[field] !== undefined);
    if (!given.length) return;
    const { kind, region } = readSort(book, fields, item);
    const missing = ['kind', 'region'].filter(field => fields[field] === undefined).map(field => WORDS[field]);
    if (!kind || !region) {
        const lost = given.filter(field => !['kind', 'region'].includes(field)).map(field => WORDS[field]);
        item.warnings.push(`${missing.length ? `No place here is called “${item.name}”. To make it, add ${missing.map(word => `${word}:`).join(' and ')}.` : `“${item.name}” can’t be made without ${[kind ? '' : 'a kind', region ? '' : 'a region'].filter(Boolean).join(' and ')} of this pack.`}${lost.length ? ` Not used: ${lost.join(', ')}.` : ''}`);
        return;
    }
    const [makes, lacks, beasts, shared] = [goodsOf(fields.makes ?? ''), goodsOf(fields.lacks ?? ''), beastsOf(fields.beasts ?? ''), book.beasts({ kind, region })];
    const lives = beasts.names.length > 0 || (fields.beasts !== undefined && shared.length > 0);
    const base = slugify(item.name) || 'place';
    let id = base;
    for (let n = 2; book.ids.has(id); n++) id = `${base.slice(0, 58)}-${n}`;
    book.ids.add(id);
    item.what = 'new';
    const value = { id, name: item.name, kind, region, ...(fields.note ? { note: fields.note } : {}), ...(makes.goods.length ? { makes: makes.goods } : {}), ...(lacks.goods.length ? { lacks: lacks.goods } : {}), ...(lives ? { beasts: beasts.names } : {}) };
    const tips = fields.note ? noteTips(fields.note) : ['It has no note, so the narrator is told nothing of it.'];
    if (makes.goods.length !== lacks.goods.length && !(makes.goods.length && lacks.goods.length)) tips.push(...(makes.goods.length ? halfTips(book.goods(region), 'makes', 'lacks') : halfTips(book.goods(region), 'lacks', 'makes')));
    if (lives) tips.push(...insteadTips(shared));
    item.offers.push({ id: `${item.id}|make`, field: 'make', label: 'Make the place', was: '', now: '', tick: false, all: true, tips, warnings: [],
        why: noteWhy(fields.note ?? '') || makes.why || lacks.why || beasts.why || bothWhy(makes.goods, lacks.goods), edit: { list: 'places', add: value } });
}

// Where the new places go: those with numbers first, then those by the middle of their region, then those near another (which may be new too).
function placeNew(book, items) {
    const made = items.filter(item => item.what === 'new').map(item => ({ item, offer: item.offers.find(offer => offer.field === 'make'), fields: item.fields }));
    const spots = spotFinder(book.places.map(({ record }) => record));
    const guess = entry => {
        const spot = spots.within(regionOf(entry));
        const region = regionName(book, regionOf(entry));
        put(entry, spot, spot.edge ? `as ${region} has no places yet` : `by the middle of ${region}`);
    };
    const put = (entry, spot, said) => { const { layer } = spot; Object.assign(entry.offer.edit.add, layer ? { layer } : {}, { x: spot.x, y: spot.y }); entry.done = true; entry.offer.now = `x ${spot.x}, y ${spot.y}`; if (said) entry.offer.tips.unshift(`Position guessed: x ${spot.x}, y ${spot.y}, ${said}. ${MOVE}`); };
    const regionOf = entry => entry.offer.edit.add.region;
    for (const entry of made) {
        const spot = readSpot(entry.fields.at);
        if (spot) put(entry, spots.at(spot.x, spot.y, regionOf(entry)));
        else if (entry.fields.at !== undefined) entry.item.warnings.push(`“At: ${entry.fields.at}” is not two numbers, like 12, 30.`);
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
        entry.item.warnings.push(`No place here is called “${entry.fields.near}”, so Near is not used.`);
        guess(entry);
    }
}

function loreOffer(book, item, place, text) {
    const titles = [item.name, ...(place ? [place.name, lastPart(place.name)] : [])].map(keyOf);
    const there = titles.map(title => book.lore.find(({ record }) => keyOf(record.title) === title)).find(Boolean);
    const tips = [], warnings = [];
    if (text.length > LORE_CHECK_LIMITS.text) warnings.push(`${number(text.length)} characters is very long: it crowds out the story each time it is sent. Shorten it, or split it into two pieces.`);
    const why = text.length > TEXT_MAX ? `The text has ${number(text.length)} characters; an entry holds at most ${number(TEXT_MAX)}. Split it into two pieces.` : '';
    const offer = { id: `${item.id}|lore`, field: 'lore', now: text, was: '', tick: true, all: true, why, tips, warnings };
    if (there) {
        const was = String(there.record.text ?? '').trim();
        if (was === text) { item.already.push('Lore'); return; }
        const keys = strings(there.record.keys);
        tips.push(there.record.constant === true ? 'The entry is always sent, as before.' : `Its keys stay: ${some(keys, 6) || 'none'}.`);
        if (there.record.hidden === true) tips.push('The entry is hidden and stays so.');
        item.offers.push({ ...offer, was, tick: !was, label: was ? `Lore entry “${there.record.title}”, in place of its text` : `Lore entry “${there.record.title}”, which has no text yet`, edit: { list: 'lore', index: there.index, set: { text } } });
        return;
    }
    const secret = place && (place.hidden === true || place.secret === true);
    if (secret) warnings.push('This place is hidden, and the entry would be public: it is sent when the name is said. Tick it only if the story may know.');
    const said = place ? lastPart(place.name) : item.name;
    const short = said.replace(/^the\s+/i, '');
    const sure = spellings(said);
    const extra = [...(short !== said && short.length > 2 ? spellings(short) : []), ...strings(place?.aliases).flatMap(spellings)].filter(key => !sure.includes(key));
    item.offers.push({ ...offer, label: 'New lore entry', tick: !secret, all: !secret, sure, edit: { list: 'lore', add: { title: place ? String(place.name) : item.name, keys: [...new Set([...sure, ...extra])], text } } });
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

/**
 * `text` read against `pack` (the parsed pack.json of a world): `{ items, unused }`. An item is one piece: `{ id, name, what: 'place' | 'new' | 'region' |
 * 'lore', where, offers, already, warnings, told, wild? }`: `already` the labels the pack has just so, `warnings` what can't be used and why, `told` the
 * lines the narrator reads there once all of it is in, `wild` what a region's open country is told (toldLines). An offer is `{ id, field, label, was, now, keys?, tick, all, why, tips, warnings, edit }`:
 * `tick` whether it starts ticked (nothing that replaces or makes a place does), `all` whether "Tick all" takes it, `why` the reason it can't be
 * taken ('' when it can), `edit` what apply.js makes of it. `unused`: `[{ text, why }]`.
 */
export function planPaste(pack, text) {
    const known = new Set([...records(pack?.content?.places).map(({ record }) => record.name), ...records(pack?.content?.lore).map(({ record }) => record.title)].map(keyOf));
    const { blocks, unused } = readPaste(text, name => known.has(keyOf(name)));
    const book = bookOf(pack, blocks);
    const items = blocks.map(({ name, fields, twice }) => {
        const item = { id: keyOf(name), name, what: 'lore', where: '', fields, offers: [], already: [], warnings: twice.map(label => `${label} is given twice; the first one counts.`), told: [] };
        const place = book.place(name);
        const region = place ? null : book.region(name);
        if (place?.many) item.warnings.push(`${place.many} places are called “${name}”. Give the full name, or the id, for the place’s own lines.`);
        else if (place) { Object.assign(item, { what: 'place', name: String(place.record.name ?? name), where: [place.record.kind, regionName(book, place.record.region)].filter(Boolean).join(' · ') }); placeChanges(book, item, place, fields); }
        else if (region?.record && region.index >= 0 && !(fields.kind && fields.region)) {
            item.what = 'region';
            const lost = ['kind', 'region', 'at', 'near', 'note'].filter(field => fields[field] !== undefined).map(field => WORDS[field]);
            if (lost.length) item.warnings.push(`“${name}” is a region, which has no ${lost.join(', ')}. Not used.`);
            goodsChanges(item, 'regions', region, fields);
            beastsChange(item, 'regions', region, fields.beasts);
        } else newPlace(book, item, fields);
        if (item.what === 'new') item.where = [item.offers[0].edit.add.kind, regionName(book, item.offers[0].edit.add.region)].join(' · ');
        if (fields.lore) loreOffer(book, item, place?.record ?? null, fields.lore);
        return item;
    });
    placeNew(book, items);
    settleKeys(pack, items);
    const { doc } = pastedPack(pack, items.flatMap(item => item.offers).filter(offer => !offer.why));
    if (doc) toldLines(doc, items);
    for (const item of items.filter(each => each.hushed && beastsOf(each.fields.beasts ?? '').names.length)) {
        for (const offer of item.offers) if (offer.field === 'beasts') Object.assign(offer, { tick: false, all: false, tips: [] });
        item.warnings.push('Its beasts are not told: it is a place with a market, or lies in one, and the narrator is told the goods there instead.');
    }
    return { items, unused };
}
