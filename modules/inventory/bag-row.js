// One row of the Bag's list (B2, bag-engine item 4): a stack's name, quantity and description, with its condition when it is not good.
// Pure over one listItems row.

/** The row the Bag shows for one listed item: `{ stack, name, qty, desc }`, plus `cond` when the item is worn down. */
export function bagRow(item) {
    return {
        stack: item.stack, name: item.name, qty: item.qty, desc: item.desc ?? '',
        ...(typeof item.cond === 'number' ? { cond: item.cond } : {}),
    };
}
