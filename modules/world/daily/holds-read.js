// World events, the daily step: reading conditions (spec v0.10 §2): whether an entry is active (a timer not yet ended, an open
// setter, or an event hold), and whether a condition holds at a ref through the scope hierarchy and local clears. Pure (reads `ws`).

import { ancestors } from './geo-scope.js';

// geo → condition name → ref → the keys the condition may be kept under there, narrow → broad (a built map never changes).
const keysOn = new WeakMap();

function keysAt(geo, name, ref) {
    let names = keysOn.get(geo);
    if (!names) keysOn.set(geo, names = new Map());
    let refs = names.get(name);
    if (!refs) names.set(name, refs = new Map());
    let keys = refs.get(ref);
    if (!keys) refs.set(ref, keys = ancestors(geo, ref).map(level => `${name}@${level}`));
    return keys;
}

/** Whether the entry is active at `minute`. */
export function entryActive(entry, minute) {
    if (!entry) return false;
    if (Array.isArray(entry.holds) && entry.holds.length) return true;
    return entry.fadesAt === null || entry.fadesAt > minute;
}

/** Whether a condition of this name stands anywhere (active or not): with none, it holds at no place. */
export function standsSomewhere(ws, name) {
    const head = `${name}@`;
    for (const key in ws.table) if (key.startsWith(head)) return true;
    return false;
}

/** Whether `name` holds at `ref` at `minute`: there, or at a broader ref containing it, unless a local clear masks it on the way. */
export function conditionHolds(ws, name, ref, minute) {
    for (const key of keysAt(ws.geo, name, ref)) {
        if (ws.masks[key]) return false;
        if (entryActive(ws.table[key], minute)) return true;
    }
    return false;
}
