// The carriers' and limits' part of a Bag Edit's payload (H22, Bag v4), checked before anything changes: what a new carrier adds and whether
// it is a mount or cart; `carriers.set` (a carrier's new number, and `mount` when a thing you have is made a mount); `limits` (a person's base: `party` for you) and `caps` (a place's cap), a
// value of null going back to the default. Refusals are ctx.fail.

import { CARRY_MAX } from './state.js';

const record = (ctx, value, what) => (value && typeof value === 'object' && !Array.isArray(value) ? value : ctx.fail('INVALID', `${what} must be a record.`));
const text = (ctx, value, what) => (typeof value === 'string' && value.trim() && value.length <= 200 ? value : ctx.fail('INVALID', `${what} must be text.`));
const number = (ctx, value, what, min) => (Number.isSafeInteger(value) && value >= min && value <= CARRY_MAX ? value : ctx.fail('INVALID', `${what} must be a whole number from ${min} to ${CARRY_MAX}.`));

/** A new carrier's own fields of a `containers.add` row: `{ carry?, mount? }` (none for a plain container). */
export function madeCarrier(ctx, row) {
    return {
        ...(row.carry !== undefined ? { carry: number(ctx, row.carry, 'What a carrier adds', 0) } : {}),
        ...(row.mount === true ? { mount: true } : {}),
    };
}

/** `{ carriers: { set }, limits, caps, bases }` from the payload `edit`, every list present; `list(ctx, value, what)` reads a list as the payload's own. */
export function parseCarriers(ctx, edit, list) {
    const carriers = record(ctx, edit.carriers ?? {}, 'carriers');
    const value = (row, what, min) => (row.value === null ? null : number(ctx, row.value, what, min));
    return {
        carriers: { set: list(ctx, carriers.set, 'carriers.set').map(row => ({ stack: text(ctx, record(ctx, row, 'A carrier').stack, 'A carrier'), carry: number(ctx, row.carry, 'What a carrier adds', 0), ...(row.mount === true ? { mount: true } : {}) })) },
        limits: list(ctx, edit.limits, 'limits').map(row => ({ owner: text(ctx, record(ctx, row, 'A limit').owner, 'Whose limit'), value: value(row, 'A limit', 1) })),
        caps: list(ctx, edit.caps, 'caps').map(row => ({ place: text(ctx, record(ctx, row, 'A cap').place, 'The place'), value: value(row, 'A cap', 0) })),
        // ("My base": a place the reader marks or unmarks, `on` true or false)
        bases: list(ctx, edit.bases, 'bases').map(row => ({ place: text(ctx, record(ctx, row, 'A base').place, 'The place'), on: typeof row.on === 'boolean' ? row.on : ctx.fail('INVALID', 'A base is on or off.') })),
    };
}
