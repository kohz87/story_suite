// The shape of a Bag Edit's payload (H10), checked before anything changes. The window sends one Save as:
//   categories: { add: [{ ref, name }], rename: [{ id, name }], order: [id], set: [{ stack, group }] }
//   containers: { add: [{ ref, name }], rename: [{ stack, name }], remove: [stack] }
//   moves: [{ stack, to, container?, slot?, person?, place? }]
//   table: { add, edit, delete }   (H17, the free-form table: bag-table-payload.js)
//   takeBack: [{ ref, person, name, alone?, remove?, owner? }]   (H20: a companion's keepsake back as your item, `new:<ref>`; `remove` lets it go;
//   `owner`: it is going to that person's Inventory in the same Save, so it is held to no limit of yours)
//   (H22) containers.add rows may carry `carry` (what the carrier adds) and `mount`; carriers: { set: [{ stack, carry, mount? }] }; limits: [{ owner,
//   value }] and caps: [{ place, value }] (value null: back to the default); bases: [{ place, on }] ("My base" marked or unmarked); a move may name `owner` (a carrier loose with a companion) and a
//   `container` at a place; a move to `carried` may name a story `mount` (its row key): loaded on it.
//   (H25) purse: { amount, starting? }   (the purse line: wallet.set for the reader in the same Save; `starting` before the story began)
//   purses: [{ person, amount }]   (a companion's own purse, by their ID)
// A `ref` names a thing this Save makes; anywhere an ID is taken, `new:<ref>` means that thing. Lists are kept in the order given. Refusals are ctx.fail.

import { parseTable } from './bag-table-payload.js';
import { parseCarriers, madeCarrier } from './bag-carriers-payload.js';

export const BAG_EDIT_LIMIT = 200;
const TO = ['carried', 'worn', 'give', 'left'];

const list = (ctx, value, what) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > BAG_EDIT_LIMIT) ctx.fail('INVALID', `${what} must be a list of at most ${BAG_EDIT_LIMIT} changes.`);
    return value;
};
const text = (ctx, value, what, { blank = false } = {}) => {
    if (typeof value !== 'string' || (!blank && !value.trim()) || value.length > 200) ctx.fail('INVALID', `${what} must be text.`);
    return value;
};
const record = (ctx, value, what) => (value && typeof value === 'object' && !Array.isArray(value) ? value : ctx.fail('INVALID', `${what} must be a record.`));

// A move names one destination: `to` one of TO, with what that destination needs.
function moveArg(ctx, row) {
    const move = record(ctx, row, 'A move');
    text(ctx, move.stack, 'A move\'s item');
    if (!TO.includes(move.to)) ctx.fail('INVALID', 'A move goes to carried, worn, give or left.');
    const out = { stack: move.stack, to: move.to };
    if (move.container !== undefined) out.container = text(ctx, move.container, 'A container', { blank: true });
    if (move.slot !== undefined) out.slot = text(ctx, move.slot, 'A slot');
    if (move.to === 'give') out.person = text(ctx, move.person, 'Who gets it');
    if (move.to === 'left') out.place = text(ctx, move.place, 'The place');
    if (move.owner !== undefined) out.owner = text(ctx, move.owner, 'Whose it is');
    // (a story mount's row key: `carried` with it loads the item on that mount, mount-load.js)
    if (move.mount !== undefined) out.mount = text(ctx, move.mount, 'The mount');
    return out;
}

// A keepsake taken back: its ref, the person (ID or name), the keepsake's name, and whether it gets its own stack or is let go.
function takeBackArg(ctx, row) {
    const back = record(ctx, row, 'A keepsake taken back');
    return { ref: text(ctx, back.ref, 'A ref'), person: text(ctx, back.person, 'Who has it'), name: text(ctx, back.name, 'The keepsake'), alone: back.alone === true, remove: back.remove === true, ...(back.owner === undefined ? {} : { owner: text(ctx, back.owner, 'Whose it will be') }) };
}

// The purse the Save sets (H25), or null: a whole amount from 0 (wallet.set checks it again) and whether it is the starting purse.
function purseArg(ctx, value) {
    if (value === undefined || value === null) return null;
    const purse = record(ctx, value, 'The purse');
    if (purse.starting !== undefined && typeof purse.starting !== 'boolean') ctx.fail('INVALID', 'starting must be true or false.');
    return { amount: purse.amount, starting: purse.starting === true };
}

/** The Save's changes in the shape above, every list present (empty when the Save does not change it), `purse` null when it does not set one. Refuses a shape it cannot read, and an item moved twice. */
export function parseBagEdit(ctx, payload) {
    const edit = record(ctx, payload ?? {}, 'The Bag Edit');
    const cats = record(ctx, edit.categories ?? {}, 'categories');
    const conts = record(ctx, edit.containers ?? {}, 'containers');
    const moves = list(ctx, edit.moves, 'moves').map(row => moveArg(ctx, row));
    if (new Set(moves.map(move => move.stack)).size !== moves.length) ctx.fail('INVALID', 'An item can be moved only once in one Save.');
    return {
        categories: {
            add: list(ctx, cats.add, 'categories.add').map(row => ({ ref: text(ctx, record(ctx, row, 'A category').ref, 'A ref'), name: text(ctx, row.name, 'A category name') })),
            rename: list(ctx, cats.rename, 'categories.rename').map(row => ({ id: text(ctx, record(ctx, row, 'A category').id, 'A category'), name: text(ctx, row.name, 'A category name') })),
            order: list(ctx, cats.order, 'categories.order').map(id => text(ctx, id, 'A category')),
            set: list(ctx, cats.set, 'categories.set').map(row => ({ stack: text(ctx, record(ctx, row, 'An item').stack, 'An item'), group: text(ctx, row.group ?? '', 'A category', { blank: true }) })),
        },
        containers: {
            add: list(ctx, conts.add, 'containers.add').map(row => ({ ref: text(ctx, record(ctx, row, 'A container').ref, 'A ref'), name: text(ctx, row.name, 'A container name'), ...madeCarrier(ctx, row) })),
            rename: list(ctx, conts.rename, 'containers.rename').map(row => ({ stack: text(ctx, record(ctx, row, 'A container').stack, 'A container'), name: text(ctx, row.name, 'A container name') })),
            remove: list(ctx, conts.remove, 'containers.remove').map(id => text(ctx, id, 'A container')),
        },
        moves,
        table: parseTable(ctx, edit.table),
        takeBack: list(ctx, edit.takeBack, 'takeBack').map(row => takeBackArg(ctx, row)),
        ...parseCarriers(ctx, edit, list),
        purse: purseArg(ctx, edit.purse),
        purses: list(ctx, edit.purses, 'purses').map(row => ({ person: text(ctx, record(ctx, row, 'A purse').person, 'Whose purse'), amount: row.amount })),
    };
}
