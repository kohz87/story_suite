// Gear's constants: the rarities, slots, places, soak, weights and limits.

export const GEAR = Object.freeze({
    // The five rarities an item can have, least first.
    rarities: Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary']),
    // The slots a piece can occupy.
    slots: Object.freeze(['weapon', 'body', 'off-hand', 'head', 'cloak', 'feet', 'accessory']),
    // The keys a worn piece is filed under (accessories have two places).
    places: Object.freeze(['weapon', 'body', 'off-hand', 'head', 'cloak', 'feet', 'accessory-1', 'accessory-2']),
    // The built-in RPG's seven stat names (its sheet and saved character files read them; gear itself gives no stats). LUK from an older save is WIS: gearStatKey.
    stats: Object.freeze(['STR', 'VIT', 'AGI', 'DEX', 'INT', 'WIS', 'CHA']),
    // The most stats a saved character file's piece may name.
    maxStats: 2,
    // The story's own words reach `epic` at most; legendary comes from a pack or a module's reward.
    storyRarityMax: 'epic',
    // Soak (Combat rules v1, decisions 36.7/38.5, the approved mock: party.html soakOf): each piece has its own soak (its definition's `soak`: a pack's, the reader's Edit, or a story line's
    // `soak: N`; default 0), held by code to its slot's cap, so a story line cannot mint it: body 2, off-hand 2, head 1, cloak, feet and accessory 0. 1 point = 1 % of damage. A piece in a
    // worse state than `minCond` (the Worn word's floor: torn and broken pieces) gives none. A member's soak is at most `max`.
    soak: Object.freeze({ caps: Object.freeze({ body: 2, 'off-hand': 2, head: 1, cloak: 0, feet: 0, accessory: 0 }), capMax: 2, max: 50, minCond: 40 }),
    // Load weights (a thing weighs `weight` a unit; coins 0): a pack's `weight`, the reader's Edit, or the `weight:` of the line that makes a new story item (story-parts/item-weight.js), 0 up to `max`; with none the default by slot (equipment) or kind.
    weight: Object.freeze({ max: 99, bySlot: Object.freeze({ weapon: 3, body: 5, 'off-hand': 4, head: 2, cloak: 2, feet: 2, accessory: 0 }), byKind: Object.freeze({ quest: 0 }), other: 1 }),
    // Small blades: equipment whose head noun is one of these (plurals too; weight.js headNoun) weighs at most `smallBladeWeight` by default, not its slot's 3 (owner 15 Dec: twelve throwing knives weighed 36).
    smallBlades: Object.freeze(['knife', 'dagger', 'dart', 'spike', 'dirk', 'stiletto']),
    smallBladeWeight: 1,
    // Paperwork: goods or material whose head noun is one of these (a whole word, plurals too; weight.js headNoun) weighs 0 by default.
    paperwork: Object.freeze(['paper', 'parchment', 'ledger', 'pass', 'permit', 'licence', 'license', 'tally', 'chit', 'slip', 'warrant', 'writ', 'deed', 'receipt', 'ticket', 'voucher', 'invoice', 'letter', 'note', 'notice', 'scroll', 'map', 'contract', 'certificate', 'charter', 'manifest', 'document', 'page', 'sheet', 'bond', 'envelope', 'blueprint']),
});

/** A stat name as gear keeps it: upper case, and LUK (what gear's sixth stat was called before it was WIS) is WIS. Any other word is returned in upper case as it is. */
export const gearStatKey = raw => { const key = String(raw ?? '').trim().toUpperCase(); return key === 'LUK' ? 'WIS' : key; };
