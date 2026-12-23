// Adds, changes or removes one mount row in the scene draft.

import { STRINGS, fill } from '../../../core/strings.js';
import { escapeKey } from '../../../core/ops.js';
import { MAX_ROWS } from './caps-count.js';
import { paceOfKind } from './pace.js';
import { nameKey, rowKey } from './shared-keys.js';
import { MAX_WAS, WHERE_SHOWN } from './caps-told.js';
import { trimText } from '../names.js';
import { ageClock, ageShown, ageTold, isCart } from './age.js';
import { mountOnceNamed } from './known-name.js';

const M = STRINGS.mounts;

const told = ctx => ctx.cause !== 'story';

// A story reply captured before the cap was raised has no `mountRiders` mark (turn/rule-marks.js): a Re-read keeps its six rows.
const rowCap = ctx => (ctx.cause === 'story' && !ctx.carrier?.rules?.includes('mountRiders') ? 6 : MAX_ROWS);

function rowOf(scene, name) {
    const key = nameKey(name);
    return Object.entries(scene.mounts ?? {}).find(([, row]) => nameKey(row.name) === key) ?? [null, null];
}

const FIELDS = ['name', 'kind', 'count', 'pace', 'condition', 'where', 'carry', 'desc', 'age'];

const taken = (scene, name, own = null) => Object.values(scene.mounts ?? {}).some(other => other !== own && nameKey(other.name) === nameKey(name));

// The names a row had before, the newest first, once `old` is one of them and `name` is what it is called now.
const wasNow = (row, old, name) => [old, ...(row.was ?? [])].filter((each, n, all) => nameKey(each) !== nameKey(name) && all.findIndex(other => nameKey(other) === nameKey(each)) === n).slice(0, MAX_WAS);

// The age `text` gives (null: the line says none), written on the row; '' (the pencil's) clears it. What is no age is refused by hand, and a note of the story's line.
function setAge(ctx, row, text, notes) {
    if (text === null || text === undefined) return;
    if (text === '') { delete row.age; return; }
    const cart = isCart(row);
    const age = cart ? null : ageTold(text, row.age, ageClock((name, args) => ctx.query(name, args)));
    if (age) { row.age = age; return; }
    const why = fill(cart ? M.cartAge : M.notAge, { name: row.name });
    if (told(ctx)) ctx.fail('INVALID', why);
    notes.push(why);
}

// `match` is the mount the line names; `rename` (the pencil, a story line under the `mountTold` mark) is the name it should have now, its old one kept in `was`;
// `nameAsDesc`: the old name is its description from now on when it has none; `placed`: `where` is a place the reader typed in the Bag's Edit, its own words the place's name;
// `wroteAt`: the scene's place when a story line told the `where` (null: not kept), for a place in it that nobody knows (inventory/mount-town.js).
export function apply(ctx, { match, rename: to = null, kind, count, pace, condition, where, carry = null, desc = null, age = null, nameAsDesc = false, placed = false, wroteAt = null }, { create, notes = [] }) {
    const scene = ctx.draft('scene');
    const [key, found] = rowOf(scene, match);
    if (!found) {
        if (!create) return ctx.fail('NOT_FOUND', fill(M.none, { name: match }));
        const rows = Object.keys(scene.mounts ?? {}).length;
        const cap = rowCap(ctx);
        if (rows >= cap) return ctx.fail('REFUSED', fill(M.full, { max: cap, name: match }));
        const name = to || match;
        if (to && taken(scene, to)) return ctx.fail('REFUSED', fill(M.taken, { name: to }));
        scene.mounts ??= {};
        let at = rowKey(name);
        for (let n = 2; Object.hasOwn(scene.mounts, at); n += 1) at = `${rowKey(name)}#${n}`;
        const row = { name, kind: kind ?? '', count: count ?? 1, pace: pace ?? paceOfKind(kind), condition: condition ?? '', where: where ?? '' };
        if (carry) row.carry = carry;
        if (wroteAt) row.wroteAt = wroteAt;
        if (nameKey(name) !== nameKey(match)) row.was = [match];
        if (desc) row.desc = desc;
        setAge(ctx, row, age || null, notes);
        scene.mounts[at] = row;
        return { summary: fill(M.added, { name, n: row.count > 1 ? ` ×${row.count}` : '', about: [row.kind, `${row.pace} km/day`].filter(Boolean).join(', ') }), data: { name, key: at, created: true }, narrate: told(ctx), ...(notes.length ? { problem: notes.join(' ') } : {}) };
    }
    // Only this row's own changes are written, so a replay after an earlier reply was deleted finds it as it is.
    ctx.ifThere('scene', `/mounts/${escapeKey(key)}`);
    const row = scene.mounts[key];
    const before = { ...row };
    if (to && to !== row.name) {
        if (taken(scene, to, row)) return ctx.fail('REFUSED', fill(M.taken, { name: to }));
        const was = wasNow(row, row.name, to);
        if (was.length) row.was = was; else delete row.was;
        if (nameAsDesc && !row.desc && !desc) row.desc = row.name;
        row.name = to;
    }
    if (kind !== null && kind !== undefined) {
        // A pace left at the old kind's usual one follows the new kind, unless the line gives one.
        if (pace === null && row.pace === paceOfKind(row.kind)) row.pace = paceOfKind(kind);
        row.kind = kind;
    }
    if (count !== null && count !== undefined) row.count = count;
    if (pace !== null && pace !== undefined) row.pace = pace;
    if (condition !== null && condition !== undefined) row.condition = condition;
    if (where !== null && where !== undefined && (placed || where !== row.where)) {
        row.where = where;
        if (placed) row.placed = true; else delete row.placed;
        delete row.wroteAt;
    }
    // (the same words told again somewhere else mean that place)
    if (where && wroteAt) row.wroteAt = wroteAt;
    // The reader's own carry (0 or empty clears it, back to the kind's usual one).
    if (carry !== null && carry !== undefined) { if (carry > 0) row.carry = carry; else delete row.carry; }
    if (desc !== null && desc !== undefined) { if (desc) row.desc = desc; else delete row.desc; }
    setAge(ctx, row, age, notes);
    const ageWords = () => ageShown(row, ageClock((name, args) => ctx.query(name, args)));
    const changed = FIELDS.filter(field => row[field] !== before[field]);
    const parts = changed.filter(field => field !== 'name').map(field => (field === 'pace' ? `${row.pace} km/day` : field === 'count' ? `×${row.count}` : field === 'carry' ? (row.carry ? `carry ${row.carry}` : fill(M.cleared, { field })) : field === 'desc' ? row.desc ?? fill(M.cleared, { field: 'description' }) : field === 'age' ? ageWords() || fill(M.cleared, { field }) : field === 'where' && row.where ? trimText(row.where, WHERE_SHOWN) : row[field] || fill(M.cleared, { field })));
    const rename = changed.includes('name') ? fill(M.renamed, { old: before.name, name: row.name }) : '';
    return {
        summary: changed.length ? `${[rename, parts.length ? `${row.name}: ${parts.join(', ')}` : ''].filter(Boolean).join('; ')}.` : fill(M.same, { name: row.name }),
        data: { name: row.name, key, changed },
        narrate: told(ctx) && changed.length > 0,
        ...(notes.length ? { problem: notes.join(' ') } : {}),
    };
}

// Whether this very reply gave the mount its new name: it began with `name` for it, or without it.
function renamedHere(ctx, key, name) {
    let start = null;
    try { start = ctx.carrier?.atStart?.('scene') ?? null; } catch { start = null; }
    if (!start) return false;
    const row = start.mounts?.[key];
    return !row || nameKey(row.name) === nameKey(name);
}

// `byOld`: a name the mount had before means it too (a story line under the `mountTold` mark, when nothing else has the name).
export function remove(ctx, name, { byOld = false } = {}) {
    const scene = ctx.draft('scene');
    const once = byOld ? mountOnceNamed(scene, name) : null;
    const [key, row] = once ? [once, scene.mounts[once]] : rowOf(scene, name);
    // (a reply that renames a mount and then takes the old name off its list takes nobody away)
    if (once && renamedHere(ctx, once, name)) return { summary: fill(M.renamed, { old: name, name: row.name }) + '.', data: { name: row.name, key }, narrate: false };
    // The story often takes away a mount the party never had (or already lost): nothing to undo, as with `- present`.
    if (!row && ctx.cause === 'story') return { summary: fill(M.notWith, { name }), data: { name, missing: true }, narrate: false };
    if (!row) return ctx.fail('NOT_FOUND', fill(M.none, { name }));
    ctx.ifThere('scene', `/mounts/${escapeKey(key)}`);
    // What is on the mount (a stack's `on`, cartLoad) is not lost with it: the inventory carries it loose, or leaves it where the mount was stabled.
    // A story line only for a reply with the `cartLoad` mark; the reader's own Remove always.
    const loaded = (ctx.cause !== 'story' || ctx.carrier?.rules?.includes('cartLoad')) && Object.values(ctx.read('inventory')?.stacks ?? {}).some(stack => stack.on === key);
    if (loaded) ctx.call('inventory.mountGone', { key });
    delete scene.mounts[key];
    return { summary: fill(M.removed, { name: row.name }), data: { name: row.name, key, removed: true }, narrate: told(ctx) };
}
