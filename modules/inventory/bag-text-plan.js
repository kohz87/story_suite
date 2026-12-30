// The edited Bag text as one Bag Edit (H20; H22 Bag v4): the text the window opened with and the text now, read and matched line to line
// (bag-text-match.js, bag-text-piles.js) and carrier to carrier (bag-text-carriers.js), become the one `inventory.bagEdit` payload of the Save: renames,
// counts, notes, groups and moves of your items, new items, deletes, keepsakes taken back, new, moved, renamed and deleted carriers and their
// numbers (a thing you have turned into one included), and the limits written on a person or a place; a story mount's header moved or
// renamed is not in that payload but in `mounts` (bag-text-mounts.js, mountRenames below). Pure.

import { parseBagText } from './bag-text-parse.js';
import { matchPiles } from './bag-text-piles.js';
import { bagTextChecks } from './bag-text-checks.js';
import { lineOps } from './bag-text-ops.js';
import { carrierOps } from './bag-text-carriers.js';
import { limitOps } from './bag-text-limits.js';
import { readPurse } from './bag-text-purse.js';
import { markWas } from './bag-weigh.js';
import { mountMoves } from './bag-text-mounts.js';
import { mountInfoEdits, strayInfo } from './bag-text-mount-info.js';
import { mountRemoves, sameHeader } from './bag-text-mounts-gone.js';

const low = text => String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

// A story mount's header renamed (review 6 Dec: it made a second, Bag-made mount and added its carry twice): a story mount's header gone and a
// new top-level carrier header with the same number and most of the lines that were under the mount's header (any, when it held none or nothing is written under the new one; a line's count or note may change, a line be added, removed or moved out) is that mount renamed, the one that keeps most lines, one to one in header order: first
// at the same person or place, then (renamed and moved at once) the one left anywhere when exactly one of each is left. It is marked as the
// mount, so no carrier is made, and sent as `mounts.edit`'s name. A Bag-made carrier gone at the same spot may be what was renamed, so no
// rename is read there. Any other new header is a new carrier (a mount's header left out takes the mount away: mountRemoves). → [{ mount, name }].
const spotOf = root => (root?.kind === 'asset' ? `asset:${low(root.place)}` : root?.kind === 'keep' ? root.person?.id : 'party');
function mountRenames(before, parsed) {
  const nowNames = new Set([...parsed.carriers.values()].map(row => low(row.name)));
  const now = new Set([...parsed.carriers.values()].filter(row => row.story).map(row => row.story));
  const had = new Set([...before.carriers.values()].map(row => low(row.name)));
  const { kept, fits } = sameHeader(before, parsed);
  const bagGone = new Set([...before.carriers.values()].filter(row => !row.story && !nowNames.has(low(row.name))).map(row => spotOf(row.root)));
  const fresh = [...parsed.carriers.values()].filter(row => !row.story && !row.parent && !had.has(low(row.name))).sort((a, b) => a.line - b.line);
  const gone = [...before.carriers.values()].filter(row => row.story && !now.has(row.story)).sort((a, b) => a.line - b.line);
  const out = [];
  const take = (mount, row) => {
    fresh.splice(fresh.indexOf(row), 1);
    gone.splice(gone.indexOf(mount), 1);
    Object.assign(row, { story: mount.story, kind: 'mount', carry: mount.carry });
    out.push({ mount: mount.story, name: row.name });
  };
  for (const mount of [...gone]) {
    if (bagGone.has(spotOf(mount.root))) continue;
    const rows = fresh.filter(item => item.carry === mount.carry && spotOf(item.root) === spotOf(mount.root) && fits(item, mount));
    const row = rows.reduce((best, item) => (!best || kept(item, mount) > kept(best, mount) ? item : best), null);
    if (row) take(mount, row);
  }
  const left = fresh.filter(item => !bagGone.has(spotOf(item.root)));
  if (gone.length === 1 && left.length === 1 && left[0].carry === gone[0].carry && !bagGone.size && fits(left[0], gone[0])) take(gone[0], left[0]);
  return out;
}

// Text written in the old layout ([Equipment > Ys], with no [Inventory > Ys] group of theirs) never listed what a companion owns outside a bag
// (loose or worn things, anything left at a place): such a Save may not delete what it could not have written. Only a person under old roots
// only is spared; text with their new groups can delete. → `before` without those start lines and the carriers at a place of theirs.
function sparedOld(before, parsed, items) {
  const old = new Set();
  const current = new Set();
  for (const group of parsed.groups) {
    const who = group.root.person?.id;
    if (!who) continue;
    if (group.root.kind === 'keep' && !group.root.inventory && !group.root.sub) old.add(who);
    else current.add(who);
  }
  const spared = new Set([...old].filter(who => !current.has(who)));
  if (!spared.size) return before;
  const safe = stack => { const item = items.get(stack); return Boolean(item) && spared.has(item.owner) && (item.place !== null || (!item.inside && !item.carrier)); };
  return { ...before, items: before.items.filter(item => !safe(item.ref?.stack)), carriers: new Map([...before.carriers].filter(([, row]) => !safe(row.stack))) };
}

// The story mounts' `mounts.edit` payloads: each move, with a rename and a new description or age (`told`) folded into its own mount's.
const withRenames = (moves, renames, told) => {
  const out = new Map();
  for (const row of [...moves, ...renames, ...told]) out.set(row.mount, { ...out.get(row.mount), ...row });
  return [...out.values()];
};

// The purse line's change (H25): `{ op, errors, amount }`. `op` is the payload's `purse` (`{ amount, starting? }`) when the line reads as
// another amount than the model's; `amount` what the purse is after the Save (null when the model has none). Removing the line changes nothing.
function purseOp(model, parsed) {
  const now = Number.isFinite(model?.purse) ? model.purse : null;
  if (!parsed.purse || now === null) return { op: null, errors: [], amount: now };
  const read = readPurse(parsed.purse.text, model.currency);
  if (read.error) return { op: null, errors: [{ line: parsed.purse.line, message: `Line ${parsed.purse.line}: ${read.error}` }], amount: now };
  return { op: read.amount === now ? null : { amount: read.amount, ...(model.starting === true ? { starting: true } : {}) }, errors: [], amount: read.amount };
}

// The companions' purses the Save changes: `{ ops: [{ person, amount }], errors }`.
function theirPurseOps(model, parsed) {
  const ops = [];
  const errors = [];
  for (const [id, { line, text }] of parsed.purses) {
    const now = (model?.people ?? []).find(person => person.id === id)?.purse;
    if (!Number.isFinite(now)) continue;
    const read = readPurse(text, model.currency);
    if (read.error) errors.push({ line, message: `Line ${line}: ${read.error}` });
    else if (read.amount !== now) ops.push({ person: id, amount: read.amount });
  }
  return { ops, errors };
}

/**
 * The start text read, with each line's ref and the carriers the Bag has (`known`, for reading the edited text): `{ before, known }`.
 * `model` gives each carrier's kind as stored.
 */
function readStart(model, start, ctx = {}) {
  // (the Bag's own text reads whole: a keepsake's longer note is never dropped from it)
  const before = parseBagText(start.text, { ...ctx, mounts: start.mounts, roomy: true });
  for (const item of before.items) item.ref = start.refs[item.line - 1] ?? null;
  const kinds = new Map((model?.items ?? []).filter(item => item.carrier).map(item => [item.stack, item.carrier.kind]));
  const skills = new Map((model?.items ?? []).filter(item => item.carrier?.skill).map(item => [item.stack, item.carrier.skill]));
  const known = new Map();
  for (const carrier of before.carriers.values()) {
    carrier.stack = start.refs[carrier.line - 1]?.carrier ?? null;
    known.set(carrier.key, { carry: carrier.carry, kind: kinds.get(carrier.stack) ?? carrier.kind, ...(skills.has(carrier.stack) ? { skill: skills.get(carrier.stack) } : {}) });
    if (skills.has(carrier.stack)) carrier.skill = skills.get(carrier.stack);
    if (kinds.has(carrier.stack)) carrier.kind = kinds.get(carrier.stack);
  }
  return { before, known };
}

/**
 * `model` the Bag Edit model; `start` = `{ text, refs }` (bagText); `text` the edited text; `ctx` = `{ reader, people }` (parseBagText's).
 * → `{ payload, errors, parsed, fresh, purse, mounts }`: `mounts` the `mounts.edit` payloads of the story mounts moved, and first `{ mount, remove: true }` for each taken away ([] while a line is
 * wrong); `payload` is null when nothing else changed or a line is wrong; `errors` `[{ line, message }]` in line
 * order; `parsed` the edited text read (without a line a header turned into its carrier, which is shown as that header); `fresh` the keys
 * of its groups the start text did not have; `purse` what the purse is after the Save (H25: the purse line, sent as `purse` when it
 * changes, `starting` while `model.starting` says the story has not begun), null when the model has none.
 */
export function planBagText(model, start, text, ctx = {}) {
  const read = readStart(model, start, ctx);
  const { known } = read;
  // (a line written again as the Bag wrote it keeps its length; one the reader wrote or changed is held to the limits)
  const own = new Set(String(start.text ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean));
  let parsed = parseBagText(text, { ...ctx, known, mounts: start.mounts, roomy: own });
  const before = sparedOld(read.before, parsed, new Map((model?.items ?? []).map(item => [item.stack, item])));
  const had = new Set(before.groups.map(group => group.key));
  const fresh = new Set(parsed.groups.map(group => group.key).filter(key => !had.has(key)));
  const purse = purseOp(model, parsed);
  const theirs = theirPurseOps(model, parsed);
  const done = errors => ({ payload: null, errors: errors.sort((a, b) => a.line - b.line), parsed, fresh, purse: purse.amount, mounts: [] });
  if (parsed.errors.length || purse.errors.length || theirs.errors.length) return done([...parsed.errors, ...purse.errors, ...theirs.errors]);
  const renamed = mountRenames(before, parsed);
  const items = new Map((model?.items ?? []).map(item => [item.stack, item]));
  const matched = matchPiles(before.items, parsed.items, stack => items.get(stack)?.piece === true);
  const carriers = carrierOps(before, parsed, carrier => carrier.stack, matched.pairs, start.mounts, model);
  markWas(parsed, { pairs: matched.pairs, ids: carriers.ids, renamed: new Set(carriers.renames.map(row => row.stack)), items });
  // (a line a header turned into its carrier is that header now: deleted, it changes nothing more; still written, it is a line error and the
  // preview and the loads count the thing once, as its header)
  const twice = new Set(matched.pairs.filter(([start]) => carriers.turned.has(start)).map(([, now]) => now));
  const once = list => list.filter(item => !twice.has(item));
  if (twice.size) parsed = { ...parsed, items: once(parsed.items), groups: parsed.groups.map(group => ({ ...group, items: once(group.items) })) };
  const pairs = matched.pairs.filter(([start]) => !carriers.turned.has(start));
  const removed = matched.removed.filter(start => !carriers.turned.has(start));
  const { added } = matched;
  const checks = bagTextChecks(pairs, added, stack => items.get(stack)?.defId ?? stack, stack => items.get(stack)?.name ?? null);
  const lines = lineOps({ items, pairs, removed, added, ids: carriers.ids, startIds: carriers.startIds });
  const taken = mountRemoves(before, parsed, matched.pairs);
  const errors = [...strayInfo(parsed), ...checks, ...carriers.errors, ...taken.errors, ...lines.errors];
  if (errors.length) return done(errors);
  // (a renamed bag keeps its own weight too, whatever a name used before had)
  const weightOf = stack => { const item = items.get(stack); return item?.ownWeight === undefined ? {} : { weight: item.ownWeight }; };
  const table = { add: lines.table.add, edit: [...carriers.renames.map(row => ({ stack: row.stack, name: row.name, ...weightOf(row.stack) })), ...lines.table.edit], delete: [...lines.table.delete, ...carriers.deletes] };
  const limits = limitOps(model, before, parsed);
  const payload = {};
  if (carriers.adds.length) payload.containers = { add: carriers.adds };
  if (carriers.sets.length) payload.carriers = { set: carriers.sets };
  if (lines.takeBack.length) payload.takeBack = lines.takeBack;
  if (table.add.length || table.edit.length || table.delete.length) payload.table = table;
  // (a carrier worn in a gear slot of its own is taken off before it goes, as a worn line is)
  const off = carriers.deletes.filter(stack => items.get(stack)?.worn && items.get(stack).worn !== 'bag' && items.get(stack).place === null).map(stack => ({ stack, to: 'carried', container: '' }));
  if (carriers.moves.length || lines.moves.length || off.length) payload.moves = [...carriers.moves, ...lines.moves, ...off];
  if (limits.limits.length) payload.limits = limits.limits;
  if (limits.caps.length) payload.caps = limits.caps;
  if (limits.bases.length) payload.bases = limits.bases;
  if (purse.op) payload.purse = purse.op;
  if (theirs.ops.length) payload.purses = theirs.ops;
  return { payload: Object.keys(payload).length ? payload : null, errors: [], parsed, fresh, purse: purse.amount, mounts: [...taken.removes, ...withRenames(mountMoves(before, parsed, start.mounts), renamed, mountInfoEdits(before, parsed))] };
}
