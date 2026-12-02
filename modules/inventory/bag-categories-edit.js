// The reader's edits of the Bag's categories (H10): make one, rename one (a kind group too), put them in another order, and put an item in a
// category. They write `inv.groups` (names and order) and `def.group`, never `def.kind`. Each refusal is ctx.fail, so a Save changes nothing.

import { cleanName, slugify } from '../scene/names.js';
import { categoryList } from './bag-categories.js';

const MAX_CATEGORY = 40;

// `inv.groups` as a record with both lists (made on the first edit).
function groupsOf(inv) {
    if (!inv.groups || typeof inv.groups !== 'object') inv.groups = {};
    inv.groups.names ??= {};
    inv.groups.order ??= [];
    return inv.groups;
}

// A category name: 1 to 40 characters, and no other category already has it (in any letter case).
function cleanCategory(ctx, inv, written, except = null) {
    const name = cleanName(String(written ?? ''));
    if (!name || [...name].length > MAX_CATEGORY) ctx.fail('INVALID', `A category name is 1 to ${MAX_CATEGORY} characters.`);
    const clash = categoryList(inv).some(row => row.id !== except && row.name.toLowerCase() === name.toLowerCase());
    if (clash) ctx.fail('REFUSED', `There is already a category called ${name}.`);
    return name;
}

/** Renames a category (a kind group's name is kept in `inv.groups.names` too). Returns the new name. */
export function renameCategory(ctx, inv, id, written) {
    if (!categoryList(inv).some(row => row.id === id)) ctx.fail('NOT_FOUND', 'There is no such category.');
    const name = cleanCategory(ctx, inv, written, id);
    const groups = groupsOf(inv);
    groups.names[id] = name;
    groups.order = categoryList(inv).map(row => row.id);
    return name;
}

/** Makes a category at the end of the list; its ID is `grp-` and its name's slug, with a number when that is taken. Returns the ID. */
export function addCategory(ctx, inv, written) {
    const name = cleanCategory(ctx, inv, written);
    const groups = groupsOf(inv);
    const order = categoryList(inv).map(row => row.id);
    const base = `grp-${slugify(name) || 'category'}`;
    let id = base;
    for (let n = 2; order.includes(id) || groups.names[id] !== undefined; n += 1) id = `${base}-${n}`;
    groups.names[id] = name;
    groups.order = [...order, id];
    return id;
}

/** Puts the categories in `ids` order: it must name every category once. */
export function orderCategories(ctx, inv, ids) {
    const now = categoryList(inv).map(row => row.id);
    const sameSet = Array.isArray(ids) && ids.length === now.length && new Set(ids).size === now.length && ids.every(id => now.includes(id));
    if (!sameSet) ctx.fail('INVALID', 'The categories to put in order are not the Bag\'s categories.');
    groupsOf(inv).order = [...ids];
}

/** Puts an item's definition in `group` (a category ID); '' or its own kind's group takes the reader's choice off. Its kind is not changed. */
export function setCategory(ctx, inv, defId, group) {
    const def = inv.defs?.[defId];
    if (!def) ctx.fail('NOT_FOUND', 'That item is not in the Bag.');
    if (group === '' || group === null || group === undefined || group === def.kind) {
        delete def.group;
        return;
    }
    if (!categoryList(inv).some(row => row.id === group)) ctx.fail('REFUSED', 'That is not one of the Bag\'s categories.');
    def.group = group;
}
