// Records of one content kind from every enabled pack, and the merged craft table.

import { CONTENT_KINDS, DEFAULT_CRAFTS } from '../limits.js';
import { deepFreeze, isDeepFrozen } from '../../core/ops/freeze.js';
import { copy, shared } from './shared-copy.js';

// Each pack's cast rows (each person with the pack's version), made once per pack and kept while its cast list and version are the
// ones they were made from: the same rows come back on every ask, so a reader may key a cache on them (the cast's entry signature, LPA).
const castByPack = new WeakMap();
function castRows(entry) {
    const cast = entry.content.cast ?? [];
    const kept = castByPack.get(entry);
    if (kept && kept.cast === cast && kept.version === entry.version) return kept.rows;
    const rows = deepFreeze(cast.map(person => ({ ...person, packVersion: entry.version })));
    castByPack.set(entry, { cast, version: entry.version, rows });
    return rows;
}

// The joined list of one kind as it was last given for every enabled pack: asked hundreds of times a reply, so the same list comes back
// while it is made of the very same lists (a pack installed, updated, switched or selected gives other ones). Only frozen lists are kept.
const lastJoined = new Map();
const NONE = Object.freeze([]);
function joinRows(kind, lists) {
    const last = lastJoined.get(kind);
    if (last && last.lists.length === lists.length && lists.every((list, at) => list === last.lists[at])) return last.rows;
    const rows = shared(lists.flat());
    if (lists.every(isDeepFrozen)) lastJoined.set(kind, { lists, rows });
    return rows;
}

/**
 * Records of one kind from every enabled pack, in pack order then file order.
 * `kind`: a content kind (items, creatures, shops, recipes, events, quests, races, talents,
 * skills, presets, places, routes, terms: `{ id, slug, pack, name?, levelName?, xpName?, tiers? }`, the
 * words a world uses for levels and XP, MODULES §F25; ranks: `{ id, pack, title?, levels?, reward?, xp? }`,
 * each pack's ladder lowest first, so a reader takes one pack's ranks; crafts: `{ id, slug, pack, title,
 * stats, stations, note? }`, see craftsOf for the merged table; meterPresets: `{ id, slug, pack, title,
 * meters, stages? }`, ready-made NPC meter sets; cast: `{ id, pack, packVersion, name, aliases, about, look, wears?, voice?, personality?, behaviour?, mannerisms?, withYou?, history?,
 * portrait?, birthday?, start: { place, goal, routine? }, drawnTo?, meters?, stages?, fields?, secrets?, canDieUnmet? }`, the hand-written people of cast.js, `id` their own
 * slug in the pack),
 * `currency` (one `{ pack, name, short }` per pack that suggests one), `layouts`,
 * `screens` (each with its `pack`), or `theme` (one `{ pack, tokens }` per pack that has a
 * theme), or `placeIds` (the ids of the packs that name places by file id, `"placeIds": true`). Unknown kinds give [].
 * `pack` narrows to one pack id.
 * The records are the packs' own, frozen (not copies): copy one before editing it.
 */
export function contentOf(packs, kind, { pack = null } = {}) {
    if (kind === 'currency') return shared(packs.filter(entry => entry.currency && (!pack || entry.id === pack)).map(entry => ({ pack: entry.id, ...entry.currency })));
    const chosen = pack ? packs.filter(entry => entry.id === pack) : packs;
    if (kind === 'placeIds') return shared(chosen.filter(entry => entry.placeIds === true).map(entry => entry.id));
    // The cast: each person with the version of the pack that gave them (a newer version changes who is new and who changed).
    const join = lists => (pack ? shared(lists.flat()) : joinRows(kind, lists));
    if (kind === 'cast') return join(chosen.map(castRows));
    if (CONTENT_KINDS.includes(kind)) return join(chosen.map(entry => entry.content[kind] ?? NONE));
    if (kind === 'layouts' || kind === 'screens') return shared(chosen.flatMap(entry => entry[kind]));
    if (kind === 'theme') return shared(chosen.filter(entry => Object.keys(entry.theme).length).map(entry => ({ pack: entry.id, tokens: entry.theme })));
    return [];
}

/**
 * The craft table crafting reads (MODULES §F102): the default crafts as `[{ craft, title, stats, stations, note?, pack }]` (`pack` is null for a default).
 * Packs no longer add crafts (pack format 3 ignores `content.crafts`), so the table is the defaults.
 */
export function craftsOf() {
    return DEFAULT_CRAFTS.map(craft => ({ ...copy(craft), pack: null }));
}
