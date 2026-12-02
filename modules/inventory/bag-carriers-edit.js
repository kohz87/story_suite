// The reader's edits of carriers and limits in a Bag Edit (H22, Bag v4): a new carrier (a container made with its number, a mount or cart
// marked as one), a carrier's new number, a person's base limit and a place's cap. Refusals are ctx.fail.

import { isPlainObject } from '../scene/domains/common.js';
import { stackIn, receiverArg } from './stacks.js';
import { addContainer } from './bag-containers-edit.js';

/** Makes the carrier `row` (`{ name, carry?, mount? }`): a carried container of its own, with its number. Returns its stack ID. */
export function addCarrier(ctx, inv, env, row) {
    const id = addContainer(ctx, inv, env, row.name);
    if (row.carry !== undefined) inv.stacks[id].carry = row.carry;
    if (row.mount === true) inv.stacks[id].mount = true;
    return id;
}

/** Sets what the carrier `stackId` adds to its owner's limit (`mount`: a thing you have made a mount or cart). */
export function setCarry(ctx, inv, stackId, carry, mount = false) {
    const stack = stackIn(ctx, inv, stackId);
    stack.carry = carry;
    if (mount) stack.mount = true;
}

// Writes `value` under `key` of the record `field` (null takes it out; an empty record goes).
function write(inv, field, key, value) {
    if (value === null) {
        if (isPlainObject(inv[field])) delete inv[field][key];
        if (isPlainObject(inv[field]) && !Object.keys(inv[field]).length) delete inv[field];
        return;
    }
    if (!isPlainObject(inv[field])) inv[field] = {};
    inv[field][key] = value;
}

/** Sets a person's base limit (`owner` 'party' for you, else someone travelling with you); null goes back to the default. */
export function setLimit(ctx, inv, owner, value) {
    write(inv, 'limits', owner === 'party' ? 'party' : receiverArg(ctx, owner), value);
}

/** Sets a place's cap; null makes it unlimited again. */
export function setCap(ctx, inv, place, value) {
    write(inv, 'caps', String(place).trim(), value);
}
