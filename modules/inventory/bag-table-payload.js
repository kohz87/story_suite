// The free-form table's part of a Save (H17): `table: { add, edit, delete }`, checked before anything changes. Lists keep the order given.
//   add:    [{ ref, name, qty, desc, path, rarity?, weight?, more? }]  a new carried item (`more`: one more of an item you have); `ref` names it for the moves of this Save (as `new:<ref>`)
//   edit:   [{ stack, qty?, name?, desc?, path?, rarity?, weight? }]   qty is the stack's; name, desc, path, rarity (H26) and weight (what one weighs, null: the default) are its definition's
//   delete: [stack]                                   the item goes (a container's contents go Carried, loose)
// A `path` is a list of up to three level names ([] = the kind's group). Refusals are ctx.fail.

import { BAG_PATH_DEPTH, BAG_SEGMENT_MAX } from './bag-path.js';
import { MAX_NAME, RARITIES } from './state.js';

// (the same limit as the other lists of a Bag Edit: bag-edit-payload.js)
const BAG_EDIT_LIMIT = 200;
const record = (ctx, value, what) => (value && typeof value === 'object' && !Array.isArray(value) ? value : ctx.fail('INVALID', `${what} must be a record.`));
const text = (ctx, value, what) => (typeof value === 'string' && value.trim() && value.length <= 200 ? value : ctx.fail('INVALID', `${what} must be text.`));
const blankOk = (ctx, value, what, max) => (value === undefined || value === null ? '' : typeof value === 'string' && value.length <= max ? value : ctx.fail('INVALID', `${what} must be text.`));
const list = (ctx, value, what) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.length > BAG_EDIT_LIMIT) ctx.fail('INVALID', `${what} must be a list of at most ${BAG_EDIT_LIMIT} changes.`);
    return value;
};
const rarityOf = (ctx, value) => (RARITIES.includes(value) ? value : ctx.fail('INVALID', `A rarity is one of ${RARITIES.join(', ')}.`));
const qtyOf = (ctx, value, what) => (Number.isSafeInteger(value) && value >= 1 && value <= 99999 ? value : ctx.fail('INVALID', `${what} must be a whole number from 1.`));

// A path the Save sends: levels of text, at most three and each at most BAG_SEGMENT_MAX characters, no blank level.
function pathArg(ctx, value, what) {
    if (!Array.isArray(value) || value.length > BAG_PATH_DEPTH) ctx.fail('INVALID', `${what} must be up to ${BAG_PATH_DEPTH} levels.`);
    return value.map(level => {
        const name = text(ctx, level, `A level of ${what}`);
        if ([...name].length > BAG_SEGMENT_MAX) ctx.fail('INVALID', `A level of ${what} is at most ${BAG_SEGMENT_MAX} characters.`);
        return name;
    });
}

function addArg(ctx, row) {
    const item = record(ctx, row, 'A new item');
    const name = text(ctx, item.name, 'A new item\'s name');
    if ([...name].length > MAX_NAME) ctx.fail('INVALID', `An item's name is at most ${MAX_NAME} characters.`);
    return {
        ref: text(ctx, item.ref, 'A ref'), name, qty: qtyOf(ctx, item.qty ?? 1, 'A new item\'s quantity'), desc: blankOk(ctx, item.desc, 'A description', 200),
        path: pathArg(ctx, item.path ?? [], 'A category'), ...(item.rarity !== undefined ? { rarity: rarityOf(ctx, item.rarity) } : {}),
        ...(item.weight !== undefined ? { weight: item.weight } : {}),
        ...(item.more === true ? { more: true } : {}),
    };
}

function editArg(ctx, row) {
    const change = record(ctx, row, 'An item change');
    const out = { stack: text(ctx, change.stack, 'An item') };
    if (change.qty !== undefined) out.qty = qtyOf(ctx, change.qty, 'A quantity');
    if (change.name !== undefined) out.name = text(ctx, change.name, 'An item\'s name');
    if (change.desc !== undefined) out.desc = blankOk(ctx, change.desc, 'A description', 200);
    if (change.path !== undefined) out.path = pathArg(ctx, change.path, 'A category');
    if (change.rarity !== undefined) out.rarity = rarityOf(ctx, change.rarity);
    // (its number is checked where it is set: edit-parts/number-edit.js)
    if (change.weight !== undefined) out.weight = change.weight;
    if (Object.keys(out).length === 1) ctx.fail('INVALID', 'An item change names what it changes.');
    return out;
}

/** The table part of a Save in the shape above (every list present). Refuses a shape it cannot read, and an item both edited and deleted. */
export function parseTable(ctx, value) {
    const table = record(ctx, value ?? {}, 'The table');
    const out = {
        add: list(ctx, table.add, 'table.add').map(row => addArg(ctx, row)),
        edit: list(ctx, table.edit, 'table.edit').map(row => editArg(ctx, row)),
        delete: list(ctx, table.delete, 'table.delete').map(id => text(ctx, id, 'An item')),
    };
    const deleted = new Set(out.delete);
    if (out.edit.some(row => deleted.has(row.stack))) ctx.fail('INVALID', 'An item cannot be changed and deleted in one Save.');
    if (new Set(out.add.map(row => row.ref)).size !== out.add.length) ctx.fail('INVALID', 'Each new item has its own ref.');
    return out;
}
