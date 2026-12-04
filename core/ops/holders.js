// Rule (i): a keyed holder a domain names (`holders`, SPEC §2.2) is remade on replay when a later block writes under an entry only a
// deleted reply had made, and replayed writes inside its entries are fitted to what is there. Pure.
//
// A domain may name maps of keyed holders (the people's dossiers and per-person meter records): every entry is made whole by the
// first reply that writes it, and every later write of it is a leaf change under it. When that first reply is deleted, a replayed
// block that writes under the entry would fail whole. Instead, an add or replace strictly under an entry that is not there (the map
// is, and no earlier op of the block wrote the entry) first finds the entry as `make(key, slice, { state, receipts })` (the domain's
// slice and the whole state before the block, and the block's receipts; of a receipt only what is never trimmed may be read, not
// its `data`; `false` passes the block's writes under that entry over and keeps the rest of the block; any other value that is not
// an object leaves the block as written, so it fails as before). A holder is that maker, or
// { make, list, after }: `list` an index list in the domain that gets the remade key; `after` a holder declared before it, whose
// entry of the same key is remade first (the maker reads it from the slice). The block's ops inside an entry that is there (or
// remade) are fitted, since a part of it only a deleted reply made may be gone too (a later reply's leaf under the entry's `turn`):
// the objects on the way are made ({}, or [] for an append), a `replace` of something not there becomes an `add` (a counted one,
// `was`, adds its change alone, as rule (a) counts from 0), and a `remove` of something not there is passed over. Ops marked
// `within` (rule d) are left to rule (d). The list itself: ./holder-lists.js. Never for a live command.

import { escapeKey, parsePath, valueAt } from './paths.js';
import { clone, isPlainObject } from './json.js';
import { apply } from './apply.js';
import { listFitted } from './holder-lists.js';

// A holder as declared: the maker alone, or { make, list, after }.
const specOf = value => (typeof value === 'function' ? { make: value } : value);
const pointer = (name, parts) => `/domains/${[name, ...parts].map(escapeKey).join('/')}`;
const keysOf = path => { try { return typeof path === 'string' ? parsePath(path) : null; } catch { return null; } };
const inside = (path, at) => path === at || path.startsWith(`${at}/`);

// The entry `path` lies strictly under: { root, map, key, … } for /domains/<name>/<map…>/<key>/<more…>, else null.
function entryOf(keys, holdersOf) {
    if (keys?.[0] !== 'domains' || keys.length < 4 || typeof holdersOf !== 'function') return null;
    const holders = holdersOf(keys[1]);
    if (!isPlainObject(holders)) return null;
    for (const map of Object.keys(holders)) {
        const parts = map.split('/');
        if (keys.length < parts.length + 4 || !parts.every((part, n) => keys[2 + n] === part)) continue;
        const found = holderEntry(keys[1], holders, map, keys[2 + parts.length]);
        if (found) return found;
    }
    return null;
}

// Entry `key` of the holder `map` of domain `name`, or null when the map is not a holder's.
function holderEntry(name, holders, map, key) {
    const spec = specOf(holders[map]);
    if (typeof spec?.make !== 'function') return null;
    const above = pointer(name, map.split('/'));
    return { name, holders, map: above, key, root: `${above}/${escapeKey(key)}`, spec, rank: Object.keys(holders).indexOf(map) };
}

// The entries the block writes under that are not there, in the order they are to be remade (the domain's declaration order); an
// entry whose holder names another (`after`) brings the same key of that one, which its maker reads.
function wanted(state, ops, lookup) {
    const out = new Map();
    const written = [];
    const want = entry => {
        // (the cheap looks first: nearly every entry written under is there)
        if (!entry || out.has(entry.root) || valueAt(state, entry.root) !== undefined
            || !isPlainObject(valueAt(state, entry.map)) || written.some(at => inside(entry.root, at))) return;
        out.set(entry.root, entry);
        if (typeof entry.spec.after === 'string') want(holderEntry(entry.name, entry.holders, entry.spec.after, entry.key));
    };
    for (const op of ops) {
        if ((op?.op === 'add' || op?.op === 'replace') && typeof op.within !== 'string') want(entryOf(keysOf(op.path), lookup));
        if ((op?.op === 'add' || op?.op === 'replace') && typeof op.path === 'string') written.push(op.path);
    }
    return [...out.values()].sort((a, b) => a.rank - b.rank);
}

// Each wanted entry its maker can make, put on `state` one after another: → { made: the ops that put them there, passed: the roots
// of the entries whose maker answered `false` (the block's writes under them are passed over), state }.
function remake(state, entries, receipts) {
    const made = [];
    const passed = new Set();
    let next = state;
    for (const entry of entries) {
        const domain = `/domains/${escapeKey(entry.name)}`;
        const value = entry.spec.make(entry.key, clone(valueAt(next, domain)), { state: next, receipts });
        if (value === false) passed.add(entry.root);
        if (!isPlainObject(value)) continue;
        const put = [{ op: 'add', path: entry.root, value: clone(value) }];
        if (typeof entry.spec.list === 'string') {
            const list = pointer(entry.name, entry.spec.list.split('/'));
            const held = valueAt(next, list);
            if (Array.isArray(held) && !held.includes(entry.key)) put.push({ op: 'add', path: `${list}/-`, value: entry.key });
        }
        next = apply(next, put);
        made.push(...put);
    }
    return { made, passed, state: next };
}

/**
 * The block `ops` replayed onto `state` with rule (i): { made, ops }, where `made` are the `add` ops that put each remade entry
 * there (to apply first) and `ops` the block with its writes inside an entry fitted. `holdersOf`: a domain name → its `holders`
 * map, or null. `receipts`: the block's receipts, or a function giving them (asked only when an entry is to be remade). Ops are not
 * changed in place.
 */
export function remakeHolders(state, ops, holdersOf, receipts = []) {
    // A domain's holders are looked up once a block (the registry hands out a copy each time).
    const known = new Map();
    const lookup = name => { if (!known.has(name)) known.set(name, holdersOf(name)); return known.get(name); };
    const missing = wanted(state, ops, lookup);
    const done = missing.length ? remake(state, missing, (typeof receipts === 'function' ? receipts() : receipts) ?? []) : { made: [], passed: new Set(), state };
    const shadows = new Map();   // entry root → what it holds as the block goes (a copy)
    const written = [];
    const out = [];
    for (const op of ops) {
        const keys = keysOf(op?.path);
        const entry = keys ? entryOf(keys, lookup) : null;
        // An entry that is there (or was remade) and that no earlier op of the block wrote whole: its writes are fitted.
        const open = entry && !written.some(at => inside(entry.root, at));
        if (open && done.passed.has(entry.root)) continue;
        if (open && !shadows.has(entry.root) && isPlainObject(valueAt(done.state, entry.root))) shadows.set(entry.root, clone(valueAt(done.state, entry.root)));
        const rest = open && shadows.has(entry.root) ? keys.slice(parsePath(entry.root).length) : null;
        if (rest && typeof op.within !== 'string') out.push(...fitted(shadows, entry.root, op, rest));
        else {
            // An op marked `within` a thing is rule (d)'s: it stands as written, and the shadow follows it when its thing is there.
            if (rest && held(shadows.get(entry.root), entry.root, op)) fitted(shadows, entry.root, { ...op }, rest);
            out.push(...listFitted(done.state, ops, op, keys, lookup, written));
        }
        if ((op?.op === 'add' || op?.op === 'replace') && typeof op.path === 'string') written.push(op.path);
    }
    return { made: done.made, ops: out };
}

// Whether the thing a `within` op is marked with is in the entry as it stands (`value`, at `root`), or is what the op makes.
function held(value, root, op) {
    if (!inside(op.within, root) || (op.op === 'add' && op.path === op.within)) return true;
    let node = value;
    for (const key of parsePath(op.within).slice(parsePath(root).length)) {
        if (!isPlainObject(node) || !Object.hasOwn(node, key)) return false;
        node = node[key];
    }
    return true;
}

// One op inside a remade entry, fitted to what the entry holds (`rest`: the keys below the entry's root); the shadow follows it.
function fitted(shadows, root, op, rest) {
    const holder = { v: shadows.get(root) };
    const keep = () => shadows.set(root, holder.v);
    let node = holder.v;
    let at = root;
    const out = [];
    for (let n = 0; n < rest.length - 1; n++) {
        const key = rest[n];
        if (Array.isArray(node)) return [op];   // a list position on the way: as written
        if (!isPlainObject(node)) return [op];
        if (node[key] === undefined) {
            if (op.op === 'remove') return [];   // a remove of something not there is passed over
            node[key] = rest[n + 1] === '-' && n + 1 === rest.length - 1 ? [] : {};
            out.push({ op: 'add', path: `${at}/${escapeKey(key)}`, value: clone(node[key]) });
        }
        node = node[key];
        at = `${at}/${escapeKey(key)}`;
    }
    const last = rest.at(-1);
    if (Array.isArray(node)) {
        if (op.op === 'add' && last === '-') node.push(clone(op.value));
        else return [...out, op];   // a position in a list: as written (the shadow no longer follows it)
        keep();
        return [...out, op];
    }
    if (!isPlainObject(node)) return [...out, op];
    if (op.op === 'remove') {
        if (!Object.hasOwn(node, last)) return out;
        delete node[last];
        keep();
        return [...out, op];
    }
    const absent = !Object.hasOwn(node, last);
    const counted = op.op === 'replace' && typeof op.was === 'number' && typeof op.value === 'number';
    const put = absent && op.op === 'replace' ? { op: 'add', path: op.path, value: counted ? op.value - op.was : op.value } : op;
    node[last] = clone(put.value);
    keep();
    return [...out, put];
}
