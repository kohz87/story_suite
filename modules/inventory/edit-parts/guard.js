// The replay guard of a reader edit: recording it and judging it again on a Re-read.

import { isPlainObject } from '../../scene/domains/common.js';
import { E } from '../stacks.js';
import { editPieces, addDecision, renameDecision } from './witness.js';
import { kindState } from './kind-edit.js';
import { BAG_EDIT_ACTION, checkBagEditGuard } from '../bag-edit-guard.js';
import { parseBagEdit } from '../bag-edit-payload.js';
import { keepsakePeople } from '../keepsake-people.js';

export const INVENTORY_EDIT_GUARD = 'inventory.reader-edit';

// A reader action is a guarded ordinary command. If a later Re-read makes its saved ops
// invalid, the existing replay machinery can leave just this action off and report it.
// `wide`, for an edit of the definition: `slotPieces` (a slot Edit) is every piece of it as it was, since the slot is the definition's and takes off whichever pieces
// no longer fit; `kindPieces` (a kind correction) is `kindState`: the definition's gear words and each piece's count too.
export function guardReaderEdit(ctx, action, target = null, pieces = null, decision = null, { slotPieces = null, kindPieces = null } = {}) {
    if (ctx.cause !== 'ui' || ctx.caller !== null || typeof ctx.replayGuard !== 'function' || !ctx.source) return;
    const predicate = { kind: INVENTORY_EDIT_GUARD, action, ...(target ? { target } : {}), ...(pieces ? { pieces: ctx.hash(pieces) } : {}),
        ...(slotPieces ? { slotPieces: ctx.hash(slotPieces) } : {}), ...(kindPieces ? { kindPieces: ctx.hash(kindPieces) } : {}),
        ...(decision ? { decision: { ...decision, witness: ctx.hash(decision.witness) } } : {}) };
    ctx.replayGuard({ owner: 'story-block', version: 2, epoch: ctx.epoch, rulesHash: null,
        inputHash: ctx.hash({ predicate, source: ctx.source }), predicate });
}

// A Bag Edit (H10): the same checks on the record, then its witness over the Save's payload as it reads now.
function bagEditJudged({ state, hash }, { guard, source, operation }, bad) {
    const p = guard.predicate;
    if (guard.owner !== 'story-block' || guard.version !== 2 || guard.rulesHash !== null || !isPlainObject(p) || p.kind !== INVENTORY_EDIT_GUARD
        || operation?.type !== BAG_EDIT_ACTION || Object.keys(p).some(key => !['kind', 'action', 'witness'].includes(key))
        || typeof p.witness !== 'string' || !/^[a-f0-9]{64}$/.test(p.witness) || hash({ predicate: p, source }) !== guard.inputHash
        || !state?.domains?.inventory) return bad;
    let parsed;
    try {
        parsed = parseBagEdit({ fail(code, message) { throw new Error(`${code}: ${message}`); } }, operation.payload);
    } catch { return bad; }
    return checkBagEditGuard(state.domains.inventory, p, parsed, keepsakePeople(state), hash);
}

export function inventoryEditGuard({ state, hash }, { guard, source, operation }) {
    const p = guard?.predicate;
    const bad = { ok: false, reason: E.itemEditDamaged };
    if (p?.action === BAG_EDIT_ACTION) return bagEditJudged({ state, hash }, { guard, source, operation }, bad);
    if (guard?.owner !== 'story-block' || guard.version !== 2 || guard.rulesHash !== null
        || !isPlainObject(p) || p.kind !== INVENTORY_EDIT_GUARD
        || !['inventory.add', 'inventory.edit', 'inventory.drop'].includes(p.action)
        || operation?.type !== p.action || Object.keys(p).some(key => !['kind', 'action', 'target', 'pieces', 'decision', 'slotPieces', 'kindPieces'].includes(key))
        || hash({ predicate: p, source }) !== guard.inputHash) return bad;
    const inventory = state?.domains?.inventory;
    if (p.decision !== undefined) {
        const d = p.decision, payload = operation?.payload;
        if (!isPlainObject(d) || !inventory || !isPlainObject(payload) || typeof payload.name !== 'string'
            || typeof d.witness !== 'string' || !/^[a-f0-9]{64}$/.test(d.witness)) return bad;
        let witness;
        if (p.action === 'inventory.add' && Object.keys(d).length === 2 && typeof d.def === 'string') {
            witness = addDecision(inventory, payload, d.def);
        } else if (p.action === 'inventory.edit' && (Object.keys(d).length === 1 || (Object.keys(d).length === 2 && d.story === 1)) && inventory.stacks?.[payload.stack]
            && inventory.defs?.[inventory.stacks[payload.stack].def]) {
            witness = renameDecision(inventory, inventory.stacks[payload.stack], payload, d.story === 1);
        } else return bad;
        if (hash(witness) !== d.witness) return { ok: false, reason: E.itemDecisionChanged };
    }
    // Earlier saved guards did not have a decision witness; keep their existing replay behavior.
    if (p.action === 'inventory.add') return p.target === undefined && p.pieces === undefined && p.slotPieces === undefined && p.kindPieces === undefined ? { ok: true } : bad;
    if (!isPlainObject(p.target) || Object.keys(p.target).length !== 3
        || typeof p.target.id !== 'string' || p.target.id !== operation?.payload?.stack
        || typeof p.target.def !== 'string' || typeof p.target.owner !== 'string') return bad;
    const stack = inventory?.stacks?.[p.target.id];
    if (!stack || stack.def !== p.target.def || stack.owner !== p.target.owner || !inventory?.defs?.[stack.def]) {
        return { ok: false, reason: E.itemEditGone };
    }
    if (p.pieces !== undefined && (p.action !== 'inventory.edit' || operation?.payload?.group !== true
        || !(Array.isArray(p.pieces) || (typeof p.pieces === 'string' && /^[a-f0-9]{64}$/.test(p.pieces))))) return bad;
    const piecesHash = Array.isArray(p.pieces) ? hash(p.pieces) : p.pieces;
    if (p.pieces !== undefined && hash(editPieces(inventory, p.target)) !== piecesHash) {
        return { ok: false, reason: E.itemPiecesChanged };
    }
    // (a guard saved without this field is judged as before)
    if (p.slotPieces !== undefined) {
        if (p.action !== 'inventory.edit' || operation?.payload?.slot === undefined || typeof p.slotPieces !== 'string' || !/^[a-f0-9]{64}$/.test(p.slotPieces)) return bad;
        if (hash(editPieces(inventory, p.target, true)) !== p.slotPieces) return { ok: false, reason: E.itemPiecesChanged };
    }
    if (p.kindPieces !== undefined) {
        if (p.action !== 'inventory.edit' || operation?.payload?.kind === undefined || typeof p.kindPieces !== 'string' || !/^[a-f0-9]{64}$/.test(p.kindPieces)) return bad;
        if (hash(kindState(inventory, p.target.def)) !== p.kindPieces) return { ok: false, reason: E.itemPiecesChanged };
    }
    return { ok: true };
}
