// The replay guard of a Bag Edit (H10): recorded before the Save runs, and judged again on a Re-read by inventoryEditGuard (guard.js), which
// calls checkBagEditGuard. The witness is bagEditWitness; any change to what the Save names leaves the whole Save off.

import { bagEditWitness } from './bag-edit-witness.js';
import { INVENTORY_EDIT_GUARD } from './edit-parts/guard.js';

export const BAG_EDIT_ACTION = 'inventory.bagEdit';
const CHANGED = 'The Bag changed since this edit was saved, so the whole edit was left off.';

/** Records the guard for a Save about to run (reader's own Save only: a story line or a module's call is not guarded). */
export function recordBagEditGuard(ctx, inv, payload, people = []) {
    if (ctx.cause !== 'ui' || ctx.caller !== null || typeof ctx.replayGuard !== 'function' || !ctx.source) return;
    const predicate = { kind: INVENTORY_EDIT_GUARD, action: BAG_EDIT_ACTION, witness: ctx.hash(bagEditWitness(inv, payload, people)) };
    ctx.replayGuard({ owner: 'story-block', version: 2, epoch: ctx.epoch, rulesHash: null,
        inputHash: ctx.hash({ predicate, source: ctx.source }), predicate });
}

/** Judges a recorded Bag Edit guard against the state the Save would run on: `{ ok: true }` or `{ ok: false, reason }`. */
export function checkBagEditGuard(inventory, predicate, payload, people, hash) {
    const witness = hash(bagEditWitness(inventory, payload, people));
    return witness === predicate.witness ? { ok: true } : { ok: false, reason: CHANGED };
}
