// Builds `gear.view`, the one answer the gear screens (Inventory tab, Party slot card) draw.

import { isPlainObject } from '../../../scene/domains/common.js';
import { STRINGS } from '../../../../core/strings.js';
import { ridersOf } from '../../../scene/mounts-parts/riders.js';
import { WHERE_SHOWN } from '../../../scene/mounts-parts/caps-told.js';
import { trimText } from '../../../scene/names.js';
import { GEAR } from '../stats.js';
import { soakFor, soakCap, weightFor, handDef, slotWordOf, placeOf } from '../stats.js';
import { condWord } from '../conditions.js';
import { loadLevel } from '../carry.js';
import { soakRecord } from './soak.js';
import { wornStacks } from './worn.js';
import { slotCarriers } from './slot-carriers.js';
import { goneOwners } from './gone.js';
import { WORN_PLACE } from '../../wear-parts/put-on.js';

const PLACES = GEAR.places;
const S = STRINGS.inventory.gear;

// ---- The gear screens' picture (Inventory tab, the slot card on the Party tab): `gear.view`.
// How full a condition bar is drawn for each word (Good full, Broken empty).
const FILL = Object.freeze({ good: 1, worn: 0.66, torn: 0.33, broken: 0 });


/**
 * `gear.view { owner?, who?, own? }`: everything the gear screens draw, in one answer:
 * { on, owner, carry: { load, capacity, pct, level: normal | heavy | over, lose, breakdown, away, parts } (the reader's own load and capacity),
 *   rows: { [stack]: { cond, word, broken, place, by, byId } } (every stack: the condition word good | worn | torn | broken,
 *   where it is worn and by whom; `gone` the name of an owner who left), bag: [{ stack, name, rarity, fits }] (the unworn, unbound equipment, `fits` its slot word), wearers: [{ value, label }] (who has a piece on, the main character first), owners: [{ value, label }] (who can wear: the main character first), slots: { [place]: { stack, name, rarity, cond, word, broken } | null } (what `owner` has on) }.
 * `names(id)` is how an owner is called ("Astra"); `owners` the wearers it offers. `who` (a name) picks the owner by name, `own` the main character's.
 */
export function gearView(state, args, { condOf, carryOf, penalty, picture, mounts, roster = null, names, owners, kit = () => false, empty = () => false, crew = [] }) {
    const inventory = state?.domains?.inventory;
    const defs = isPlainObject(inventory?.defs) ? inventory.defs : {};
    const stacks = Object.values(isPlainObject(inventory?.stacks) ? inventory.stacks : {}).filter(stack => isPlainObject(stack) && isPlainObject(defs[stack.def]))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const list = owners();
    let owner = typeof args?.owner === 'string' && args.owner ? args.owner : null;
    if (!owner && typeof args?.who === 'string' && args.who.trim()) {
        const key = args.who.trim().toLowerCase();
        owner = args.own === true ? 'party' : list.find(entry => entry.label.toLowerCase() === key)?.value ?? null;
    }
    if (!owner && !(typeof args?.who === 'string' && args.who.trim())) owner = 'party';
    // No piece of this definition is bound to a cast member, one set aside while they are away included.
    const freeDef = id => !stacks.some(other => other.def === id && typeof other.bound === 'string' && other.bound)
        && !Object.values(inventory?.kept ?? {}).some(list => Array.isArray(list) && list.some(entry => entry?.def === id));
    const rows = {};
    for (const stack of stacks) {
        const def = defs[stack.def];
        const cond = condOf(stack, inventory);
        const worn = typeof stack.equipped === 'string';
        rows[stack.id] = {
            cond, word: condWord(cond), broken: cond <= 0,
            place: worn ? stack.equipped : '', by: worn ? names(stack.owner) : '', byId: worn ? stack.owner : '',
            // Where it would be worn (H26: no slot is needed): where it is worn, else the place an older slot names, else WORN_PLACE ('' for a non-equipment piece).
            slotKey: worn ? stack.equipped : (def.kind === 'equipment' ? (slotWordOf(def.slot) ? placeOf(slotWordOf(def.slot)) : WORN_PLACE) : ''),
            fill: FILL[condWord(cond)], soak: soakFor(def, cond),
            // What one unit weighs in load and the soak the piece has of its own (torn or not), with the most its slot allows: the Bag Edit's Weight and Soak (any unbound piece).
            weight: weightFor(def), soakOwn: def.kind === 'equipment' && Number.isSafeInteger(def.soak) ? Math.min(def.soak, soakCap(def.slot)) : 0, soakMax: def.kind === 'equipment' ? soakCap(def.slot) : 0,
            // A piece the reader added by hand (its Edit offers Kind and Rarity; H26: no slot).
            ...(handDef(inventory, def) ? { hand: true } : {}),
            // The story's goods or equipment, none a cast member's: the reader may correct its kind to the other (edit-parts/kind-edit.js).
            ...((def.kind === 'goods' || def.kind === 'equipment') && def.id.startsWith('story/') && !handDef(inventory, def) && freeDef(stack.def) ? { kindEdit: true } : {}),
            // A cast member's signature piece: whose it is, for the chip ("Bound to Mara").
            ...(typeof stack.bound === 'string' && stack.bound ? { bound: { who: names(stack.bound) || stack.bound } } : {}),
        };
    }
    const worn = wornStacks(state, owner);
    const slotOf = ({ stack, def }, place) => {
        const cond = condOf(stack, inventory);
        return { stack: stack.id, name: def.name, rarity: def.rarity, soak: soakFor(def, cond, place), cond, word: condWord(cond), broken: cond <= 0,
            ...(typeof stack.bound === 'string' && stack.bound ? { bound: { who: names(stack.bound) || stack.bound } } : {}) };
    };
    const slots = Object.fromEntries(PLACES.map(place => [place, worn[place] ? slotOf(worn[place], place) : null]));
    // The bag (the slot card's "Equip from bag"): equipment nobody wears and that is not a cast member's signature piece (H26: no slot needed;
    // `fits` the slot word an older piece has, else null).
    const bag = stacks.filter(stack => typeof stack.equipped !== 'string' && stack.place === undefined && !(typeof stack.bound === 'string' && stack.bound) && defs[stack.def].kind === 'equipment')
        .map(stack => ({ stack: stack.id, name: defs[stack.def].name, rarity: defs[stack.def].rarity, soak: soakFor(defs[stack.def], condOf(stack, inventory)), fits: slotWordOf(defs[stack.def].slot) ?? null }));
    // Who wears something, for the Inventory's Worn list: the main character first, then by name (a member who left still counts: their pieces are listed).
    const wearers = [...new Set(stacks.filter(stack => typeof stack.equipped === 'string').map(stack => stack.owner))].map(value => ({ value, label: names(value) || value }))
        .sort((a, b) => (a.value === 'party' ? -1 : b.value === 'party' ? 1 : a.label.localeCompare(b.label, 'en')));
    // What someone who left still holds is marked with their name, so the Bag can offer to take it back.
    for (const [id, name] of goneOwners(state, stacks, roster, names)) for (const stack of stacks) if (stack.owner === id) rows[stack.id].gone = name;
    const heldBags = stacks.filter(stack => carryOf(defs[stack.def]) && stack.owner === 'party' && (defs[stack.def].kind !== 'equipment' || stack.equipped !== null));
    // The Mount and Bag slots of the Party paper-doll: what `owner` rides and carries, and every mount and bag the pickers list.
    const doll = slotCarriers({ owner, stacks, defs, mounts, away: new Set((Array.isArray(picture.animals) ? picture.animals : []).filter(animal => !animal.withParty).map(animal => animal.name)), names, carryOf, crew });
    // "Carries 30 · Leather pack +10 · Brown mare +120 · Grey +40 (with the party)" (H22): the reader's base, what each of their carriers adds
    // (load-people.js), then the scene's mounts and carts with the party that are yours (load-animals.js, the picture's `animals`: a companion's adds to theirs); those left behind are dim.
    const carriers = Array.isArray(picture.carriers) ? picture.carriers : [];
    const mountRows = (Array.isArray(mounts) ? mounts : []).filter(row => row);
    const animals = (Array.isArray(picture.animals) ? picture.animals : []).map(animal => {
        const where = String(mountRows.find(row => row.name === animal.name)?.where ?? '').trim();
        return { name: animal.name, carry: animal.carry, withParty: animal.withParty, yours: (animal.owner ?? 'party') === 'party', riders: ridersOf(where, crew), where: trimText(where, WHERE_SHOWN) };
    });
    const counted = [{ label: 'You', value: picture.fixed, text: `Carries ${picture.fixed}`, dim: false },
        ...carriers.map(row => ({ label: row.name, value: row.carry, text: `${row.name} +${row.carry}`, dim: false })),
        ...animals.filter(row => row.withParty && row.yours).map(row => ({ label: row.name, value: row.carry, text: `${row.name} +${row.carry} ${S.withParty}`, dim: false }))];
    const awayRows = animals.filter(row => !row.withParty).map(row => ({ label: row.name, value: row.carry, text: `${row.name} +${row.carry} · ${row.where}, not with you`, dim: true }));
    return {
        on: true, owner, owners: list, rows, slots, bag, wearers, soak: soakRecord(state, owner, condOf),
        // The starting kit (the chat has no message from the reader yet): Rarity may be set by hand.
        kit: { open: kit() === true, ...(empty() === true ? { empty: true } : {}) },
        carry: {
            load: picture.load, capacity: picture.capacity, pct: picture.capacity > 0 ? Math.round(picture.load * 100 / picture.capacity) : 0,
            level: loadLevel(picture.load, picture.capacity), lose: Math.abs(penalty), breakdown: counted.map(part => part.text).join(' · '), away: awayRows.map(row => row.text),
            // The same breakdown as rows ({ label, value, text, dim: dim for what is left behind), for the Bag's load chips.
            parts: [...counted, ...awayRows],
        },
        // What carries the load: the reader's mounts and carts (their own, then the scene's, with the party or left behind; `riders`: the names its `where` says ride or lead it),
        // and the party's pack items, so the Bag can link a mount or a bag to its slot.
        carriers: { mounts: [...carriers.filter(row => row.kind === 'mount').map(({ name, carry }) => ({ name, carry, withParty: true, riders: [] })),
            ...animals.map(({ name, carry, withParty, riders }) => ({ name, carry, withParty, riders }))], bags: heldBags.map(stack => ({ stack: stack.id, name: defs[stack.def].name, carry: carryOf(defs[stack.def]) })),
            // (the Party pickers' lists: every mount with kind, pace, seats and where; every bag-like item with whose it is)
            rides: doll.mounts, packs: doll.packs },
        // What `owner` rides and carries as a bag (the Mount and Bag slots), or null.
        ride: doll.ride, bagSlot: doll.bag,
    };
}
