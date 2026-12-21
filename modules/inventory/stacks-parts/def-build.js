// Building a new def through the `item.define` hooks and storing it.

import { isPlainObject, clone } from '../../scene/domains/common.js';
import { aliasKey } from '../../scene/names.js';
import { gearDefine, packWeight, soakCap } from '../gear.js';
import { RARITIES, STORY_KIND, packCarry } from '../state.js';
import { legendaryEarned } from '../validate.js';
import { economyOf } from './economy.js';
import { isAmmunition, asAmmunition } from '../ammunition.js';

// The most a pack's place allows the story's items to be (`loot: { maxRarity }` on the place the party is at, by name or alias), or null.
function placeCeiling(ctx) {
    try {
        const here = ctx.read('scene')?.place?.name;
        if (typeof here !== 'string' || !here.trim()) return null;
        const places = ctx.query('packs.content', { kind: 'places' });
        const key = aliasKey(here);
        const place = (Array.isArray(places) ? places : []).find(entry => [entry?.name, ...(Array.isArray(entry?.aliases) ? entry.aliases : [])].some(other => typeof other === 'string' && aliasKey(other) === key));
        const top = place?.loot?.maxRarity;
        return RARITIES.includes(top) ? top : null;
    } catch { return null; }
}

// A new def through the `item.define(def, { note, owner })` hooks (each may mutate the def or
// return fields to merge), then stored with its name as an alias. `keep` = fields the caller set
// that the hooks may not change; the ID is never theirs to change, and equipment never stacks.
// A hook that throws leaves the def as it was before that hook and goes to the Problems list: one
// module's bug never stops the item being gained.
// The money scale the item.define hooks price a new thing with (MODULES §F104): the reader's, else the pack's, else 1.
function hookScale(env) {
    try {
        return economyOf(env.settings?.(), typeof env.economy === 'function' ? env.economy() : null).scale;
    } catch {
        return 1;
    }
}

function buildDef(def, env, about, keep = {}) {
    const id = def.id;
    // The kind word of a story line (`+ item Healing Draught | kind: consumable`): a new plain item takes the inventory kind it names (consumable, material, quest);
    // a gear word (weapon, cloak, ...) is not one and is read by the gear step below.
    const kindWords = String(about.words?.kind ?? '').normalize('NFKC').toLowerCase().trim().split(/[^a-z]+/);
    const saidKind = STORY_KIND[kindWords.find(word => Object.hasOwn(STORY_KIND, word))];
    // `kind: supply` counts with gear on or off, for a line under the `supplyKind` rule mark.
    if (about.supplyKind === true && def.kind === 'goods' && kindWords.some(word => word === 'supply' || word === 'supplies')) def.kind = 'supply';
    if (about.story === true && saidKind && def.kind === 'goods') def.kind = saidKind;
    // Gear: the slot and rarity the line's words and the name give, before the modules' hooks.
    if (about.story === true) {
        gearDefine(def, about.words ?? {}, {
            allowLegendary: about.legendary, ceiling: about.ceiling,
            onHeld: (wanted, given) => env.problem?.({ module: 'story-block', code: 'HELD', message: `${def.name} was written ${wanted}; the story's items reach ${given} here${about.legendary?.() === true ? '' : ' (legendary needs a quest completed or a hard fight won in the same reply)'}.` }),
        });
        // A supply is never worn: a slot noun in its name gives it no slot or soak.
        if (def.kind === 'supply') { def.slot = null; delete def.soak; }
    }
    const hooks = env.hookEntries?.('item.define') ?? env.hooks('item.define').map(fn => ({ moduleId: null, fn }));
    for (const { moduleId, fn } of hooks) {
        const before = clone(def);
        try {
            const out = fn(def, { note: about.note ?? '', owner: about.owner ?? 'party', scale: hookScale(env) });
            if (isPlainObject(out) && out !== def) Object.assign(def, out);
        } catch (error) {
            for (const key of Object.keys(def)) delete def[key];
            Object.assign(def, before);
            env.problem?.({ module: moduleId, code: 'FAILED', message: `item.define failed on "${def.name}": ${error?.message ?? error}. The item keeps the rules it had before.` });
        }
    }
    Object.assign(def, keep, { id });
    // A carry capacity only a pack's def keeps (whatever a hook wrote): the story never sets one.
    const carry = packCarry(id, def.carry);
    if (carry === null) delete def.carry;
    else def.carry = carry;
    // A load weight only a pack's def keeps (whatever a hook wrote); the line that made a new story item (story-parts/item-weight.js) and the reader's Edit set it afterwards.
    const weight = packWeight(id, def.weight);
    if (weight === null) delete def.weight;
    else def.weight = weight;
    // A soak is a whole number inside the slot's cap (a hook cannot raise it, nor a line); none outside a protecting slot.
    const soak = Number.isSafeInteger(def.soak) ? Math.min(def.soak, soakCap(def.slot)) : 0;
    if (soak > 0) def.soak = soak;
    else delete def.soak;
    // Ammunition (a line under `cartLoad`) is goods in one row, whatever word of its name the gear step took for a weapon's.
    if (about.ammo === true && isAmmunition(def.name)) asAmmunition(def);
    if (def.kind === 'equipment') def.stack = false;   // MODULES.md F6
    return def;
}

function addDef(inv, def, env, about, keep = {}) {
    buildDef(def, env, about, keep);
    inv.defs[def.id] = clone(def);
    inv.aliases[aliasKey(def.name)] ??= def.id;
    return inv.defs[def.id];
}

// Store a new definition, with generic item hooks when appropriate.
export function registerNew(ctx, inv, def, env, about, { keep = {}, hooks = true } = {}) {
    return hooks ? addDef(inv, def, env, { ...about, story: true, legendary: () => legendaryEarned(ctx), ceiling: () => placeCeiling(ctx) }, keep) : storeDef(inv, def);
}

// A def stored as it is (its hooks, if any, have run).
export function storeDef(inv, def) {
    inv.defs[def.id] = clone(def);
    inv.aliases[aliasKey(def.name)] ??= def.id;
    return inv.defs[def.id];
}
