// The living cast and the story's own moves (switch story-director.world-events; spec v0.14.7 §8 Latest base wins, rulings 36-37).
// After a reply's lines, for each pack person with an NPC State dossier (`castFrom.key`): the narrator's `~ npc … | where:` changed
// the dossier's place → a story base there; they stop travelling with You (no longer in `people.travelling`, away not counted) → a stays record at the party's
// place ("waits for You at <place>"); they rejoined → their base is cleared (they travel with You). What was last seen (the dossier
// place, whether they had left) is kept in the `told` slot, so only a change counts; the first sight is only noted. Pure.

import { MAX_DOING, MAX_PLACE, cutPoints, cutWords, isRecord, slotOf } from '../domain.js';

const low = text => String(text ?? '').trim().toLowerCase();

/** The dossiers made from the pack, by cast key: `{ [key]: { where } }`, the place cut as `told` keeps it (a longer one would refuse the whole step). */
function dossiers(npcs) {
    const out = {};
    for (const id of Object.keys(isRecord(npcs) ? npcs : {}).sort()) {
        const npc = npcs[id];
        const key = npc?.castFrom?.key;
        if (typeof key === 'string' && !(key in out)) out[key] = { where: cutPoints(npc.location, MAX_PLACE) };
    }
    return out;
}

/**
 * Whether the person travels with You now (by name or alias, `party` is `people.travelling` with `withAway`: someone only away still travels) and whether they have left: false while they travel; true once
 * they no longer are in it, having travelled when last seen; null when they never travelled (`told` is what was last seen).
 */
function leftOf(person, party, told) {
    const names = new Set([person.name, ...(Array.isArray(person.aliases) ? person.aliases : [])].map(low).filter(Boolean));
    if ((Array.isArray(party) ? party : []).some(item => names.has(low(item?.name)))) return false;
    return told?.left === false || told?.left === true ? true : null;
}

/**
 * The `cast.story` payload for the reply: `{ set: [{ key, at, by, routine }], clear: [key], told: [{ key, where, left }] }`, or null
 * when nothing changed. `slice` the cast store, `npcs` NPC State's dossiers, `party` `people.travelling` with `withAway`, `place` the party's place.
 */
export function storyBases(slice, { npcs = {}, party = [], place = '' } = {}) {
    const people = isRecord(slice?.people) ? slice.people : {};
    const made = dossiers(npcs);
    const out = { set: [], clear: [], told: [] };
    for (const key of Object.keys(people).sort()) {
        const person = people[key];
        if (!isRecord(person) || person.alive === false || !made[key]) continue;
        const where = made[key].where;
        const told = slotOf(person.told);
        const left = leftOf(person, party, told);
        if (told && told.where === where && told.left === left) continue;
        out.told.push({ key, where, left });
        if (!told) continue;
        const base = slotOf(person.base);
        if (where && low(where) !== low(told.where)) out.set.push({ key, at: where, by: 'story', routine: cutWords(`staying at ${where}`, MAX_DOING) });
        else if (left === true && told.left === false && place) out.set.push({ key, at: cutPoints(place, MAX_PLACE), by: 'stays', routine: cutWords(`waits for You at ${place}`, MAX_DOING) });
        else if (left === false && told.left === true && base) out.clear.push(key);
    }
    return out.set.length || out.clear.length || out.told.length ? out : null;
}
