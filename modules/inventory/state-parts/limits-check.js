// The shape check of the Bag's limits (H22, Bag v4): `limits` holds each person's base limit the reader wrote (`party` for the reader, else a
// person's ID), `caps` each place's cap. Both are absent until the reader writes one.

import { isPlainObject, OWNER_RE } from '../../scene/domains/common.js';
import { CARRY_MAX } from './carry.js';

const whole = value => Number.isSafeInteger(value) && value >= 0 && value <= CARRY_MAX;

/** The errors of `limits` and `caps` ([] when both are fine or absent). */
export function limitsErrors(limits, caps) {
    const errors = [];
    if (limits !== undefined) {
        if (!isPlainObject(limits)) errors.push('The Bag\'s limits are not a record.');
        else for (const [owner, value] of Object.entries(limits)) {
            if (!OWNER_RE.test(owner)) errors.push(`A limit belongs to "${owner}", who is neither the party nor a person's ID.`);
            if (!(whole(value) && value >= 1)) errors.push(`The limit of ${owner} is ${value}; it is a whole number from 1 to ${CARRY_MAX}.`);
        }
    }
    if (caps !== undefined) {
        if (!isPlainObject(caps)) errors.push('The Bag\'s place caps are not a record.');
        else for (const [place, value] of Object.entries(caps)) {
            if (!place.trim()) errors.push('A place cap has no place.');
            if (!whole(value)) errors.push(`The cap of ${place} is ${value}; it is a whole number from 0 to ${CARRY_MAX}.`);
        }
    }
    return errors;
}
