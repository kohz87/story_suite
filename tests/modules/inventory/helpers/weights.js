// What each stack weighs in load, read from gear.view's rows (a unit's weight) and the held stacks' counts.
export const weightsOf = (view, stacks) => Object.fromEntries(Object.entries(view.rows).map(([id, row]) => [id, row.weight * stacks[id].qty]));
