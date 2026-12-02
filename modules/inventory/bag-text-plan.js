// The edited Bag text as one Bag Edit (H20): the text the window opened with and the text now, read and matched line to line
// (bag-text-match.js), become the one `inventory.bagEdit` payload of the Save: renames, counts, notes, groups and moves of your items, new
// items and bags, deletes, and keepsakes taken back. A line moved under another header is a move. Pure.

import { parseBagText } from './bag-text-parse.js';
import { matchBagLines } from './bag-text-match.js';
import { bagTextChecks } from './bag-text-checks.js';
import { lineOps } from './bag-text-ops.js';

const low = text => String(text ?? '').toLowerCase();
const CARRY = ['carried', 'in', 'worn'];

/**
 * `model` the Bag Edit model; `start` = `{ text, refs }` (bagText); `text` the edited text; `ctx` = `{ reader, people }` (parseBagText's).
 * → `{ payload, errors, parsed, fresh }`: `payload` is null when nothing changed or a line is wrong; `errors` `[{ line, message }]` in line
 * order; `parsed` the edited text read; `fresh` the keys of its groups the start text did not have.
 */
export function planBagText(model, start, text, ctx = {}) {
  const before = parseBagText(start.text, ctx);
  for (const item of before.items) item.ref = start.refs[item.line - 1] ?? null;
  const parsed = parseBagText(text, ctx);
  const known = new Set(before.groups.map(group => group.key));
  const fresh = new Set(parsed.groups.map(group => group.key).filter(key => !known.has(key)));
  const done = errors => ({ payload: null, errors: errors.sort((a, b) => a.line - b.line), parsed, fresh });
  if (parsed.errors.length) return done([...parsed.errors]);
  const { pairs, removed, added } = matchBagLines(before.items, parsed.items);
  const items = new Map((model?.items ?? []).map(item => [item.stack, item]));
  const checks = bagTextChecks(pairs, added, stack => items.get(stack)?.defId ?? stack, stack => items.get(stack)?.name ?? null);
  // (a bag named by an "In" header: the carried line of that name)
  const bagLines = new Map();
  for (const item of parsed.items) if (CARRY.includes(item.root.kind)) bagLines.set(low(item.name), item);
  const bagged = new Set(parsed.items.filter(item => item.root.kind === 'in').map(item => low(item.root.bag)));
  const startBag = name => before.items.find(item => CARRY.includes(item.root.kind) && low(item.name) === low(name))?.ref?.stack ?? '';
  const ops = lineOps({ items, pairs, removed, added, bagLines, bagged, startBag });
  const errors = [...checks, ...ops.errors];
  if (errors.length) return done(errors);
  return { payload: ops.payload, errors: [], parsed, fresh };
}
