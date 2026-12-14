// The job: what the pack knows, read once for all the pieces of a pasted text: which record a name means, its kinds and regions, and the goods and
// beasts of a region as they would be with what the text says of it. And reading a written list of goods or beasts. Pure.

import { beastReader } from '../../modules/atlas/atlas/beasts.js';
import { keyOf } from '../../modules/atlas/atlas/domain-parts/text.js';
import { BEAST_LIMITS, PLACE_CLASSES, TRADE_LIMITS } from '../../packs/limits.js';
import { RESERVED_IDS } from '../../packs/validate/world-pack-parts/realms.js';
import { lastPart } from '../lore-keys.js';

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const records = value => (Array.isArray(value) ? value : []).map((record, index) => ({ record, index })).filter(({ record }) => isObject(record));
const bareThe = name => String(name ?? '').replace(/^the\s+/i, '');

/** The texts of a list, without their outer spaces. */
export const strings = value => (Array.isArray(value) ? value : []).filter(item => typeof item === 'string' && item.trim()).map(item => item.trim());

// The one record `name` means: by full name, else by the part the story says, else by another name, by id, or with "The" left out; `{ many, hits }` when several fit.
function finderOf(list) {
    const ways = [record => [record.name], record => [lastPart(record.name)], record => strings(record.aliases), record => [record.id], record => [bareThe(record.name)]];
    return name => {
        for (const [n, way] of ways.entries()) {
            const key = keyOf(n === ways.length - 1 ? bareThe(name) : name);
            const hits = list.filter(({ record }) => way(record).some(text => text && keyOf(text) === key));
            if (hits.length) return hits.length === 1 ? hits[0] : { many: hits.length, hits };
        }
        return null;
    };
}

// Quotes around the whole of it, or one left over where a quoted list was cut; those around a part stay ('"Old Tom" gin').
const unquoted = item => (/^["“”„«»][^"“”„«»]*["“”„«»]$/.test(item) || (item.match(/["“”„«»]/g) ?? []).length === 1 ? item.replace(/^["“”„«»]|["“”„«»]$/g, '') : item).replace(/^['‘](.*)['’]$/, '$1');
const edges = item => item.replace(/^[`*_\s]+|[`*_.,\s]+$/g, '');
// "- salt fish", "“iron”", "and wool." → the bare name.
const bareName = item => edges(unquoted(edges(item.trim().replace(/^(?:[-–—*•+]|\d{1,3}[.)])\s+/, '').replace(/^(?:and|or)\s+/i, '')))).replace(/\s+/g, ' ');

// A written list → the names, and why the checker would refuse them. `most`, `chars`: the list's limits; `many`, `one`: what its names are.
function namesIn(text, most, chars, many, one) {
    const names = [...new Map(String(text).split(/[,;，；、\n]/).map(bareName).filter(item => /[\p{L}\p{N}]/u.test(item) && !/^(?:none|nothing)$/i.test(item)).map(item => [keyOf(item), item])).values()];
    const bad = names.find(item => item.length > chars || /[.:]/.test(item));
    return { names, why: names.length > most ? `${names.length} ${many}; a list holds at most ${most}.` : bad ? `“${bad}” is not a plain ${one}: at most ${chars} characters, with no full stop or colon.` : '' };
}
/** "salt fish, iron." → `{ names, why }`, `why` the reason the checker would refuse them. */
export const goodsOf = text => namesIn(text, TRADE_LIMITS.goods, TRADE_LIMITS.name, 'goods', 'good');
/** "dire wolves, boars" → `{ names, why }`, the same for beasts. */
export const beastsOf = text => namesIn(text, BEAST_LIMITS.kinds, BEAST_LIMITS.name, 'beasts', 'name');

/**
 * What `pack` knows, with what `blocks` (read.js) say of its regions: `places`, `lore` and `areas` (the regions, those it only names too: index -1) as
 * `{ record, index }`; `kinds`; `ids` taken; `place(name)` and `region(name)`: the record a name means; `goods(regionId)` → `{ makes, lacks }`;
 * `beasts({ kind, region })`: what the game tells there from the region's list ([] for nothing, as in a town or a dungeon); `regionName(id)`.
 */
export function bookOf(pack, blocks) {
    const content = isObject(pack?.content) ? pack.content : {};
    const [places, regions, lore] = [records(content.places), records(content.regions), records(content.lore)];
    const own = Object.keys(isObject(content.placeKinds) ? content.placeKinds : {});
    const kinds = [...own, ...PLACE_CLASSES.filter(kind => kind !== 'none' && !own.includes(kind))];
    const bare = [...new Set(places.map(({ record }) => record.region).filter(id => typeof id === 'string' && id && !regions.some(({ record }) => record.id === id)))];
    const areas = [...regions, ...bare.map(id => ({ record: { id, name: id }, index: -1 }))]; // a pack may name regions it does not list
    const ids = new Set([...RESERVED_IDS, ...[...places, ...regions, ...records(content.realms)].map(({ record }) => record.id)]);
    const [place, region] = [finderOf(places), finderOf(areas)];
    // (a block whose name is a place's is about the place)
    const said = new Map(blocks.filter(block => !place(block.name)).reverse().map(block => [region(block.name)?.record, block.fields]));
    const recordOf = id => areas.find(each => each.record.id === id)?.record;
    const goods = id => {
        const record = recordOf(id);
        const given = (record && said.get(record)) ?? {};
        return Object.fromEntries(['makes', 'lacks'].map(field => { const { names } = goodsOf(given[field] ?? ''); return [field, names.length ? names : strings(record?.[field])]; }));
    };
    const lives = beastReader(areas.map(({ record }) => { const { names } = beastsOf(said.get(record)?.beasts ?? ''); return names.length ? { ...record, beasts: names } : record; }));
    return { places, lore, kinds, areas, ids, goods, place, region, beasts: at => lives({ kind: at.kind, region: at.region }) ?? [], regionName: id => String(recordOf(id)?.name ?? id ?? '') };
}
