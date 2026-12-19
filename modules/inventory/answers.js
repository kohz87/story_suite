// The inventory domain's query table (moved out of domains/inventory.js unchanged; inventory.js re-exports it): the answers other modules ask
// for. It reads the kit and the story tally, so it sits above queries.js, whose helpers it uses, and below nothing but the facade.

import { clone, isPlainObject } from '../scene/domains/common.js';
import { resolveDef } from '../scene/names.js';
import { resolveCurrency } from './money.js';
import { createGearQueries } from './gear.js';
import { FEATURE, condOf, condEvents } from './state.js';
import { tryGearAnswer } from './try-answer.js';
import { armourAnswer } from './armour-answer.js';
import { legendEarned, holderName, membersOf } from './validate.js';
import {
    definitionsOf, listItems, boundNames, equipmentView, encumbrance, defCarry, readerLoad, loadAnswer, mountRowsOf,
    ENCUMBERED_PENALTY, gearWearers,
} from './queries.js';
import { economyOf } from './stacks.js';
import { kitOpen } from './edit.js';
import { storedTally, clicksOf, tallied } from './lines.js';
import { bagGroups } from './bag-groups.js';
import { stabledRows } from './mount-rows.js';
import { standsOf } from './mount-load.js';
import { keepsakePeople } from './keepsake-people.js';
import { travellersOnly } from './bag-travellers.js';
import { bagEditAnswer, loadsAnswer } from './bag-answers.js';

// A companion's NPC State keepsakes (the owner is the person's ID; `party` finds none: the reader is read from what they wear).
const keepsakesOf = (state, args) => keepsakePeople(state).find(person => person.id === args?.owner)?.keepsakes ?? [];

/**
 * The inventory queries; `env.settings()` gives the currency for `inventory.currency` and the reader's
 * money scale, `env.economy()` the enabled pack's ({ scale } or null) for `inventory.economy`.
 */
export const createInventoryQueries = env => ({
    // { scale, source: 'pack' | 'settings' | 'default' } (MODULES §F104): multiply built-in money defaults by scale.
    'inventory.economy': () => {
        let pack = null;
        try { pack = typeof env.economy === 'function' ? env.economy() : null; } catch { /* no packs: none */ }
        return economyOf(env.settings(), pack);
    },
    // { name, plural, short }: the chat's one currency (MODULES.md F1); name singular ("mark").
    // The reader's currency, the pack's, or gold.
    'inventory.currency': () => resolveCurrency(env.settings()),
    // [def copies], ID-sorted: every definition the inventory holds (default) or those of `ids` that it
    // has; unknown IDs are left out, malformed arguments give []. It reads the definitions as the asking
    // transaction has them (drafts included), makes nothing and does not depend on a pack being installed:
    // a pack's item registered by the rules module stays here after the pack is removed.
    'inventory.definitions': (state, args) => definitionsOf(state?.domains?.inventory, args),
    'inventory.items': (state, args = {}, tools) => listItems(state?.domains?.inventory, args?.owner ?? null, boundNames(state, tools, env)),
    'inventory.counts': state => {
        const inventory = state?.domains?.inventory, stacks = Object.values(inventory?.stacks ?? {}), totals = new Map();
        for (const stack of stacks) {
            const key = JSON.stringify([stack.def, stack.owner, stack.place ?? null]);
            totals.set(key, (totals.get(key) ?? 0) + stack.qty);
        }
        return Object.fromEntries(stacks.map(stack => [stack.id, inventory.defs?.[stack.def]?.stack === false
            ? totals.get(JSON.stringify([stack.def, stack.owner, stack.place ?? null])) : stack.qty]));
    },
    // { budget, paid, left, vouched }: the story money (`+ coin` lines and modules' `wallet.receive { story:
    // true }`) the current reply has given (RX-E-2); `vouched` is the part of `paid` that modules' vouched
    // payouts gave (quest rewards), so a module can tell a reply whose money its own payouts gave from one
    // whose coin lines did. There is no per-reply limit (the story decides what it pays), so `budget` and
    // `left` are always null; they stay in the answer for modules written when a limit could be set. The
    // current reply is the one the asking command is stored on (tools.reply: a capture's carrier, else the
    // head carrier); with none known, nothing is counted as given yet.
    'inventory.storyBudget': (state, args, tools) => {
        const stored = storedTally(state?.domains?.inventory, tools?.reply?.sid);
        const clicks = tools?.reply?.sid ? clicksOf(state?.domains?.inventory, tools.reply.sid) : 0;
        const paid = tallied(stored?.coin) + clicks;
        return { budget: null, paid, left: null, vouched: Math.min(paid, tallied(stored?.vouched) + clicks) };
    },
    'inventory.wallet': (state, args = {}) => ({ ...(state?.domains?.inventory?.wallets?.[args?.owner ?? 'party'] ?? {}) }),
    // The Bag's three groups (bag-groups.js): { carried, equipment, left }, equipment with the keepsakes of the people travelling with you (away ones too; others' stay in their dossier).
    'inventory.bagGroups': (state, args, tools) => bagGroups(stabledRows(listItems(state?.domains?.inventory, 'party', boundNames(state, tools, env), true), state?.domains?.inventory, standsOf(state, (name, args) => tools?.query?.(name, args), false)),
        travellersOnly(keepsakePeople(state), membersOf((name, args) => tools?.query?.(name, args), { withAway: true })), state?.domains?.inventory),
    // The Bag Edit window's model (bag-answers.js): `args.people` is who travels with you, `[{ id, name }]`, each with their keepsakes (H20); the chat's limits and caps (H22).
    'inventory.bagEdit': (state, args, tools) => bagEditAnswer(state, args, env, tools),
    // Each person's load against their limit (H22): the reader, then everyone travelling with you.
    'inventory.loads': (state, args, tools) => loadsAnswer(state, tools, env),
    // { status: 'found' | 'ambiguous' | 'none', defs: [def copies], stacks: [items of the found def] }
    'inventory.find': (state, args = {}, tools) => {
        const inventory = state?.domains?.inventory;
        const found = resolveDef(inventory, args?.name ?? '');
        return {
            status: found.status,
            defs: found.ids.map(id => clone(inventory.defs[id])),
            stacks: found.status === 'found' ? listItems(inventory, null, boundNames(state, tools, env)).filter(item => item.def === found.id) : [],
        };
    },
    'inventory.equipment': (state, args, tools) => equipmentView(state, tools),
    // { stack } → { stack, cond, events: [{ key, d, n }] } (the events as they apply), or null.
    'inventory.condition': (state, args = {}) => {
        const inventory = state?.domains?.inventory;
        const stack = typeof args?.stack === 'string' && isPlainObject(inventory?.stacks?.[args.stack]) ? inventory.stacks[args.stack] : null;
        return stack ? { stack: stack.id, cond: condOf(stack, inventory), events: condEvents(inventory, stack.id) } : null;
    },
    'inventory.legendEarned': (_state, _args, tools) => legendEarned(tools),
    // The reader's own load against their limit: their base, their carriers and the scene's mounts and carts with them that no companion rides or leads (queries-parts/own-load.js); a carry module's `items.carry` takes its place.
    'items.carry': Object.assign((state, args, tools) => loadAnswer(state, args, tools, env), { fallback: true }),
    'inventory.encumbrance': Object.assign((state, args, tools) => encumbrance(state, tools), { feature: FEATURE.encumbrance }),
    // For the checks module: the piece a person has made for a try ({ owner, words }) with its rarity, and whether they wear armour or hold a shield ({ owner }).
    'inventory.tryGear': (state, args) => tryGearAnswer(state, args, { condOf, keepsakes: keepsakesOf(state, args) }),
    'inventory.armour': (state, args) => armourAnswer(state, args, { condOf, keepsakes: keepsakesOf(state, args) }),
    // `inventory.gear { owner }` (what is worn, the soak, and for `party` the load), `gear.view` (the Bag's picture) and `gear.statLabels`.
    ...createGearQueries({
        kit: () => kitOpen(env), empty: () => { try { return env?.chatEmpty?.() === true; } catch { return false; } },
        condOf, carryOf: defCarry, penalty: ENCUMBERED_PENALTY, mountsOf: mountRowsOf, loadOf: (state, tools) => readerLoad(state, tools, env),
        names: (state, tools, id) => gearWearers(state, tools, env).names.get(id) ?? (id === 'party' ? 'The party' : holderName((name, args) => tools?.query?.(name, args), id)),
        owners: (state, tools) => gearWearers(state, tools, env).owners,
    }),
});
