// Which carrier of the edited Bag text is which carrier of the text the window opened with (H22, Bag v4), and the changes that makes: a
// header in the same place is the same carrier (its number may change); a header of the same name somewhere else is that carrier moved, with
// its load; the only gone and the only new header under one owner and one parent are a rename; a new header makes a new carrier; a header
// that is gone deletes its carrier, unless the lines it held are still written under the header above where it was ("move what is in it
// first"); a new header named as one of your item lines whose line is deleted turns that thing into the carrier (bag-text-turn.js; its line
// kept, or the header a rename too, is a line error). Pure over parseBagText's answers.

import { turnedLines, keptTurns } from './bag-text-turn.js';
import { lineDest, mountId, mountOfId } from './bag-text-ops.js';

const low = text => String(text ?? '').toLowerCase();

/** Where a carrier goes: under another carrier (`id`), loose with a person (`owner`), or at a place. Its key, for comparing two. */
function destOf(carrier, idOf) {
  const place = carrier.root.kind === 'asset' ? carrier.root.place : null;
  const container = carrier.parent ? idOf(carrier.parent) ?? '' : '';
  // (a bag under a story mount's header is loaded on that mount)
  if (mountOfId(container)) return { to: 'carried', mount: mountOfId(container) };
  if (place !== null) return { to: 'left', place, ...(container ? { container } : {}), ...(carrier.root.person && !container ? { owner: carrier.root.person.id } : {}) };
  return { to: 'carried', container, ...(carrier.root.person && !container ? { owner: carrier.root.person.id } : {}) };
}
const destKey = dest => `${dest.to}|${dest.container ?? ''}|${low(dest.place ?? '')}|${dest.owner ?? ''}|${dest.mount ?? ''}`;

// Pairs the start carriers (with their stacks) to the edited ones → `{ pairs, guesses }`: Map edited key → start carrier, and for a turned
// header the start carrier it would be a rename of (not taken: keptTurns decides).
function pairUp(start, edited, turned) {
  const pairs = new Map();
  const guesses = new Map();
  const used = new Set();
  const take = (e, s) => { pairs.set(e.key, s); used.add(s.key); };
  for (const e of edited) { const s = start.find(row => row.key === e.key); if (s) take(e, s); }
  for (const e of edited.filter(row => !pairs.has(row.key))) {
    const named = start.filter(s => !used.has(s.key) && low(s.name) === low(e.name));
    if (named.length === 1) take(e, named[0]);
  }
  const parentOf = e => (e.parent ? pairs.get(e.parent)?.key ?? `new:${e.parent}` : null);
  for (const e of edited.filter(row => !pairs.has(row.key))) {
    const options = start.filter(s => !used.has(s.key) && s.owner === e.owner && s.parent === parentOf(e));
    const rivals = edited.filter(other => !pairs.has(other.key) && other.owner === e.owner && parentOf(other) === parentOf(e));
    if (options.length === 1 && rivals.length === 1) {
      if (turned.has(e.key)) guesses.set(e.key, options[0]);
      else take(e, options[0]);
    }
  }
  return { pairs, guesses };
}

/** The line error of a deleted header (`row`, a start carrier) when a line that was in it is still written, or []: it would fall into the nearest group above it that is still there. */
export function leftIn(before, parsed, pairs, row) {
  const at = before.groups.findIndex(group => group.line === row.line);
  const now = new Set(parsed.groups.map(group => group.key));
  // (a bag or mount above it that is gone too is passed over; any other group above it is where its lines would fall)
  const above = before.groups.slice(0, Math.max(at, 0)).findLast(group => now.has(group.key) || !group.chain.length)?.key ?? null;
  // (not the line of that group itself, whose higher count took what was in it: bag-text-piles.js)
  const its = line => pairs.some(([was, other]) => other.line === line.line && was.carrier !== row.key);
  const still = pairs.find(([was, line]) => was.carrier === row.key && above !== null && line.key === above && !its(line));
  return still ? [{ line: still[1].line, message: `Line ${still[1].line}: ${row.name}'s header is gone but ${still[1].name} was in it: move what is in it first.` }] : [];
}

/**
 * `before` and `parsed` are parseBagText's answers for the start and the edited text; `refOf(carrier)` is the stack of a start carrier (its
 * header's ref) → `{ ids, startIds, turned, adds, sets, renames, moves, deletes, errors }`: `ids` Map edited key → stack (`new:c<n>` for a new one),
 * `startIds` Map start key → stack; `adds` `[{ ref, name, carry, mount }]`; `sets` `[{ stack, carry }]`; `renames` `[{ stack, name }]`;
 * `moves` the carriers' moves (bagEdit's shape); `deletes` the stacks to delete; `errors` `[{ line, message }]`. `pairs` (the item lines
 * matched, `[[start, edited]]`) tell whether a gone header still holds lines; `turned` (the start item lines a header turned into its carrier)
 * leave the lines' own changes.
 */
export function carrierOps(before, parsed, refOf, pairs = [], mounts = []) {
  const start = [...before.carriers.values()].map(row => ({ ...row, stack: refOf(row) })).filter(row => row.stack);
  const startIds = new Map(start.map(row => [row.key, row.stack]));
  // (a story mount's header is a place things are loaded: `mount:<its row key>`, so a line under it knows where it is)
  const mountKey = name => mounts.find(mount => mount.name === name)?.key;
  for (const row of before.carriers.values()) if (row.story && mountKey(row.story)) startIds.set(row.key, mountId(mountKey(row.story)));
  // (a story mount's header is no carrier item: its move is bag-text-mounts.js's)
  const edited = [...parsed.carriers.values()].filter(row => !row.story);
  const turns = turnedLines(start, edited, before.items);
  const { pairs: matched, guesses } = pairUp(start, edited, turns.turned);
  const ids = new Map();
  const out = { adds: [], sets: [], renames: [], moves: [], deletes: [], errors: [...turns.errors, ...keptTurns(turns.turned, guesses, pairs, edited)] };
  let made = 0;
  for (const e of edited) ids.set(e.key, matched.get(e.key)?.stack ?? turns.turned.get(e.key)?.ref.stack ?? `new:c${made += 1}`);
  for (const row of parsed.carriers.values()) if (row.story && mountKey(row.story)) ids.set(row.key, mountId(mountKey(row.story)));
  for (const e of edited) {
    const id = ids.get(e.key);
    const s = matched.get(e.key);
    const dest = destOf(e, key => ids.get(key));
    const line = turns.turned.get(e.key);
    if (line) {
      out.sets.push({ stack: id, carry: e.carry, ...(e.kind === 'mount' ? { mount: true } : {}) });
      if (e.plain !== line.name) out.renames.push({ stack: id, name: e.plain });
      if (destKey(dest) !== destKey(lineDest(line, key => startIds.get(key)))) out.moves.push({ stack: id, ...dest });
      continue;
    }
    if (!s) {
      out.adds.push({ ref: id.slice(4), name: e.plain, carry: e.carry, mount: e.kind === 'mount' });
      if (destKey(dest) !== destKey({ to: 'carried', container: '' })) out.moves.push({ stack: id, ...dest });
      continue;
    }
    // ("Equipment (2)" is the name Equipment: a header still written as it opened, or as the old text wrote it, renames nothing)
    if (e.name !== s.name && e.plain !== s.plain) out.renames.push({ stack: id, name: e.plain });
    // (a container called as a skill of yours holds what the skill says: its number is no setting of the Bag's; one renamed to something else takes its own)
    if (e.explicit && e.carry !== s.carry && s.skill && low(e.plain) === low(s.plain)) out.errors.push({ line: e.line, message: `Line ${e.line}: ${e.name} holds ${s.carry} by your skill ${s.skill}: change the skill's description under You, not the number here.` });
    else if (e.explicit && e.carry !== s.carry) out.sets.push({ stack: id, carry: e.carry });
    // (yours under Carried or under your Equipment is the same: you have it)
    if (destKey(dest) !== destKey(destOf(s, key => startIds.get(key)))) out.moves.push({ stack: id, ...dest });
  }
  const kept = new Set([...matched.values()].map(row => row.key));
  for (const s of start.filter(row => !kept.has(row.key))) {
    out.errors.push(...leftIn(before, parsed, pairs, s));
    out.deletes.push(s.stack);
  }
  return { ids, startIds, turned: new Set(turns.turned.values()), ...out };
}
