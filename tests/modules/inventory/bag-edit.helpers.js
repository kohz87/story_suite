// Shared helpers for the Bag Edit (H10) tests: a plain ctx whose fail throws, item fixtures, and a harness that runs the Bag Edit commands on
// their own (the inventory commands the Save uses, and the Save's command, under one stand-in module).
import { createHarness } from './helpers/fake-ctx.js';
import { initialInventory, defaultDef } from '../../../modules/inventory/state.js';
import { createInventoryCommands } from '../../../modules/inventory/commands.js';
import { createBagEditCommands } from '../../../modules/inventory/commands/bag-edit.js';

export const plainCtx = () => ({ fail: (code, message) => { throw Object.assign(new Error(message), { code }); } });
export const env = { hooks: () => [], settings: () => ({}) };
export const def = (id, name, fields = {}) => ({ ...defaultDef(id, name), ...fields });
export const stack = (id, defId, qty, fields = {}) => ({ id, def: defId, qty, owner: 'party', equipped: null, note: '', from: '', ...fields });

/** An inventory with the given definitions and stacks (and `groups` when given). */
export function inventoryOf({ defs = [], stacks = [], groups } = {}) {
    const inv = initialInventory();
    for (const item of defs) {
        inv.defs[item.id] = item;
        inv.aliases[item.name.toLowerCase()] = item.id;
    }
    for (const item of stacks) inv.stacks[item.id] = item;
    if (groups) inv.groups = groups;
    return inv;
}

/** The items most tests use: a Pack and a Quiver (containers), arrows, rope, a yew bow (gear) and a lantern. */
export function standardInventory(extra = {}) {
    return inventoryOf({
        defs: [
            def('story/pack', 'Pack', { stack: false }),
            def('story/quiver', 'Quiver', { stack: false }),
            def('story/arrows', 'Arrows'),
            def('story/rope', 'Rope'),
            def('story/bow', 'Yew bow', { kind: 'equipment', slot: 'weapon', stack: false }),
            def('story/lantern', 'Lantern', { stack: false }),
        ],
        stacks: [
            stack('s-pack', 'story/pack', 1),
            stack('s-quiver', 'story/quiver', 1),
            stack('s-arrows', 'story/arrows', 12),
            stack('s-rope', 'story/rope', 2),
            stack('s-bow', 'story/bow', 1),
            stack('s-lantern', 'story/lantern', 1),
        ],
        ...extra,
    });
}

/** A module for the harness: the inventory domain (no validator; the commands are the ones under test) and the Bag Edit command. */
export function bagModule() {
    return {
        id: 'story-block',
        domains: { inventory: { initial: () => initialInventory(), validate: () => [] } },
        commands: { ...createInventoryCommands(env), ...createBagEditCommands(env) },
    };
}

/** A harness holding `inv` as the inventory; `run(payload)` sends one Save. */
export function bagHarness(inv) {
    const harness = createHarness([bagModule()], { state: { v: 2, meta: { rev: 0, claims: {} }, domains: { inventory: inv } } });
    return {
        harness,
        inv: () => harness.state.domains.inventory,
        run: (payload, opts) => harness.run('inventory.bagEdit', payload, opts),
        run2: (type, payload) => harness.run(type, payload),
    };
}
