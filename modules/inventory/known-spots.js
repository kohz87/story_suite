// The places a mount's `where` can mean (rule mark `mountPlace`): where things are left, the bases and capped places of the Bag, the scene's place, the map's
// and the packs'. Each is looked up by its words, whole or by the spot of a "Town / Spot" name, never walked for a mount; the map's and the packs' tables are
// made once and kept while the map and the packs are the same objects. Nothing is made until a mount asks.

import { isDeepFrozen } from '../../core/ops/freeze.js';

/** The words a place's name is compared by: lower case, no marks, no "the". */
export const spotWords = text => (String(text ?? '').normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter(word => word !== 'the');
const keyOf = text => spotWords(text).join(' ');

// `{ full: Map(key → name), spots: Map(spot's key → [names]), towns: Map(town's key → [names]), firsts: Set(first words) }` of `rows` (`[{ name, aliases? }]`).
function tableOf(rows) {
    const table = { full: new Map(), spots: new Map(), towns: new Map(), firsts: new Set() };
    const add = (map, key, name) => { if (key && !map.get(key)?.includes(name)) map.set(key, [...(map.get(key) ?? []), name]); };
    const first = key => { if (key) table.firsts.add(key.split(' ')[0]); };
    for (const row of rows) {
        if (typeof row?.name !== 'string') continue;
        for (const name of [row.name, ...(Array.isArray(row.aliases) ? row.aliases : [])]) {
            const key = keyOf(name);
            if (key && !table.full.has(key)) table.full.set(key, row.name);
            first(key);
        }
        const [town, ...rest] = row.name.split(' / ');
        const spot = keyOf(rest.join(' '));
        if (!spot) continue;
        // (the town of a spot is a place too, also when the map has only the spot)
        if (!table.full.has(keyOf(town))) table.full.set(keyOf(town), town.trim());
        first(keyOf(town));
        add(table.spots, spot, row.name);
        add(table.towns, keyOf(town), row.name);
        first(spot);
    }
    return table;
}

// What was read of each `where` already, kept while the places are the same ones: a reply asks many times where the same mounts stand.
let last = { own: null, tables: [], said: new Map() };

const kept = new WeakMap();
function keptTable(source, rowsOf) {
    if (source === null || typeof source !== 'object') return null;
    const had = kept.get(source);
    if (had) return had;
    const table = tableOf(rowsOf(source));
    if (isDeepFrozen(source)) kept.set(source, table);
    return table;
}

/**
 * The places of `{ scene, inventory, atlas }` (the domains, each may be missing) and of the packs (`query(name, args)`), to ask by key (spotWords joined):
 * `named(key)` the place of that name or alias, or null; `spots(key)` the "Town / Spot" places whose spot is called so; `inTown(key)` those of a town;
 * `starts(word)` whether any name starts with the word; `said()` a Map for what was read of each `where` already.
 */
export function knownSpots({ scene, inventory, atlas }, query = null) {
    let tables = null;
    let said = null;
    const all = () => {
        if (tables) return tables;
        const own = new Set(Object.values(inventory?.stacks ?? {}).map(stack => stack?.place).filter(Boolean));
        for (const name of [...Object.keys(inventory?.caps ?? {}), ...(Array.isArray(inventory?.bases) ? inventory.bases : []), scene?.place?.name ?? '']) own.add(name);
        let packs = null;
        try { packs = query?.('packs.content', { kind: 'places' }) ?? null; } catch { packs = null; }
        const names = JSON.stringify([...own]);
        const others = [keptTable(atlas?.places, Object.values), keptTable(Array.isArray(packs) ? packs : null, rows => rows.filter(row => !row?.hidden && !row?.secret))].filter(Boolean);
        if (last.own !== names || last.tables.length !== others.length + 1 || others.some((table, n) => table !== last.tables[n + 1])) last = { own: names, tables: [tableOf([...own].map(name => ({ name }))), ...others], said: new Map() };
        ({ tables, said } = last);
        return tables;
    };
    // (one place, one name: the first table that has it says how it is written)
    const joined = (which, key) => [...new Map(all().flatMap(table => table[which].get(key) ?? []).map(name => [keyOf(name), name]).reverse()).values()];
    return {
        said: () => { all(); return said; },
        starts: word => all().some(table => table.firsts.has(word)),
        named: key => all().find(table => table.full.has(key))?.full.get(key) ?? null,
        spots: key => joined('spots', key),
        inTown: key => joined('towns', key),
    };
}

/** The known places for a story line or a command (`inventory` the draft when there is one), or null for a line of a reply without the `mountPlace` mark: it reads as it did. */
export function spotsFor(ctx, inventory = null) {
    const old = mark => ctx.cause === 'story' && !ctx.carrier?.rules?.includes(mark);
    if (old('mountPlace')) return null;
    const read = name => { try { return ctx.read(name); } catch { return null; } };
    const spots = knownSpots({ scene: read('scene'), inventory: inventory ?? read('inventory'), atlas: read('atlas') }, (name, args) => ctx.query(name, args));
    // (a reply without the `mountWhole` mark reads a where cut inside a name as it did: mount-stand.js)
    // (nor one without `townLoad` that a wagon is stolen or ridden off)
    const asThen = { ...(old('mountWhole') ? { cuts: false } : {}), ...(old('townLoad') ? { gone: false } : {}) };
    return Object.keys(asThen).length ? { ...spots, ...asThen } : spots;
}
