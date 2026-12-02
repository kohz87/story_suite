// The reader's correction of a story item's kind, goods to equipment and back, and what that edit witnesses for replay.

import { gearSlotOf, handDef } from '../gear.js';
import { fill } from '../../../core/strings.js';
import { MAX_UNSTACKED, COND_MAX, condOf, condWrite } from '../state.js';
import { E, addStack } from '../stacks.js';
import { handSlot } from './kit.js';
import { fitSlot, refuseAnyBound } from './slot-edit.js';

const CORRECTABLE = Object.freeze(['goods', 'equipment']);

/**
 * Is this `inventory.edit` a kind correction: the other of goods and equipment, on an item of the story's (a `story/` definition that is not the reader's to
 * remake), asking for no rarity? A pack's definition is not: later grants by its ID (a cast member's keepsake at their join) take the chat's copy.
 */
export const kindCorrection = (inv, def, payload) => def.id.startsWith('story/') && !handDef(inv, def)
    && CORRECTABLE.includes(def.kind) && CORRECTABLE.includes(payload.kind) && payload.kind !== def.kind
    && (payload.rarity === undefined || payload.rarity === null);

const piecesOf = (inv, defId) => Object.values(inv.stacks).filter(item => item.def === defId);

/** What the correction's replay guard witnesses: the definition's gear words and every piece of it, with its count and condition (the edit splits a counted stack into pieces and copies the condition onto each). */
export function kindState(inv, defId) {
    const def = inv?.defs?.[defId] ?? {};
    return {
        def: { kind: def.kind ?? null, rarity: def.rarity ?? null, slot: def.slot ?? null, soak: def.soak ?? null },
        pieces: piecesOf({ stacks: inv?.stacks ?? {} }, defId)
            .map(item => ({ id: item.id, owner: item.owner, qty: item.qty, equipped: item.equipped, bound: item.bound ?? null, cond: condOf(item, inv) }))
            .sort((a, b) => (a.id < b.id ? -1 : 1)),
    };
}

// Equipment is one piece a stack: each unit past the first becomes a stack of its own that keeps the first one's owner, note, origin, story mark and condition.
function onePieceEach(ctx, inv, def) {
    const pieces = piecesOf(inv, def.id);
    if (pieces.reduce((sum, item) => sum + item.qty, 0) > MAX_UNSTACKED) ctx.fail('INVALID', fill(E.kitMany, { max: MAX_UNSTACKED }));
    for (const item of pieces) {
        const cond = condOf(item, inv);
        for (let n = 1; n < item.qty; n += 1) {
            const id = addStack(ctx, inv, def.id, 1, item.owner, item.note, item.key === true, item.story === true);
            inv.stacks[id].from = item.from;
            if (cond < COND_MAX) condWrite(ctx, inv, inv.stacks[id], cond - COND_MAX);
        }
        item.qty = 1;
    }
}

/**
 * Makes the story's goods equipment, or its equipment goods (the definition, so every piece of that item). Equipment takes the slot chosen, else the
 * name's, else none (H26: no slot is needed), and comes out Common: rarity is the story's to give, so one that was rarer does not get it back. Goods give up the slot and are taken off.
 * Refused while a cast member holds any piece, and with a new count in the same Save.
 */
export function correctKind(ctx, inv, def, payload) {
    refuseAnyBound(ctx, inv, def);
    if (payload.qty !== undefined) ctx.fail('REFUSED', E.kindCount);
    if (payload.kind === 'goods') {
        if (payload.slot) ctx.fail('INVALID', E.gearNeedsEquipment);
        fitSlot(def, piecesOf(inv, def.id), 'goods', null);
        Object.assign(def, { kind: 'goods', stack: true });
    } else {
        const slot = payload.slot === undefined ? gearSlotOf(null, def.name) : handSlot(ctx, payload.slot);
        onePieceEach(ctx, inv, def);
        Object.assign(def, { kind: 'equipment', rarity: 'common', stack: false });
        delete def.wasKind;
        // (H26: no slot is needed; with none, what is worn stays worn)
        if (slot) fitSlot(def, piecesOf(inv, def.id), 'equipment', slot);
        else { def.slot = null; delete def.soak; }
    }
}
