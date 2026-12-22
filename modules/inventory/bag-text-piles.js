// A line of the Bag text that stands for several pieces of gear, each a stack of its own (owner, 13 Dec: six throwing knives are one line of 6): joinPiles
// writes the alike ones of one group as one line, and matchPiles gives every piece its place in the edited lines of that name, so a smaller count deletes
// some, a line written in another group moves some, and what stays is not touched. Everything else matches as matchBagLines has it. Pure.

import { matchBagLines } from './bag-text-match.js';

const low = text => String(text ?? '').toLowerCase();

/** `rows` (`{ qty, note, rarity, weight, pile?, piece?, ref: { stack } }`, one group's) with the alike pieces (the same `pile`, note, rarity and written weight) as one, its `ref.pile` the stacks: `[{ stack }]`. */
export function joinPiles(rows) {
  const at = new Map();
  const out = [];
  for (const row of rows) {
    const key = row.piece && row.pile !== undefined ? JSON.stringify([row.pile, row.note, row.rarity ?? null, row.weight ?? null]) : null;
    const first = key === null ? undefined : at.get(key);
    if (!first) {
      out.push({ ...row });
      if (key !== null) at.set(key, out.at(-1));
      continue;
    }
    first.ref = { ...first.ref, pile: [...(first.ref.pile ?? [{ stack: first.ref.stack }]), { stack: row.ref.stack }] };
    first.qty += row.qty;
  }
  return out;
}

// Shares the pieces of the start lines `ours` among the edited `lines` of their name (`was`: the start line an edited one is, by matchBagLines) → { pairs,
// removed, added }. Each line takes one piece first, its own before another's, then what its count still asks for; what no piece covers is added to the count
// of its last one (more pieces are made of it), and a line that got none is new.
function share(ours, lines, was) {
  const left = ours.flatMap(from => (from.ref.pile ?? [{ stack: from.ref.stack }]).map(({ stack }) => ({ from, start: { ...from, qty: 1, ref: { stack } } })));
  const jobs = lines.map(line => ({ line, own: was.get(line) ?? null, need: line.qty, got: [] }));
  const take = (job, piece) => {
    if (!piece || job.need < 1) return false;
    left.splice(left.indexOf(piece), 1);
    job.need -= 1;
    job.got.push([piece.start, { ...job.line, qty: 1, whole: job.line.qty }]);
    return true;
  };
  const own = job => left.find(piece => piece.from === job.own);
  // (another line's: one that line can spare, then the one most like this line: its group and note, its group, its note; the last of those)
  const spare = from => left.filter(piece => piece.from === from).length > jobs.filter(job => job.own === from).reduce((sum, job) => sum + job.need, 0);
  const worth = (job, { from }) => (spare(from) ? 4 : 0) + (from.key === job.line.key ? 2 : 0) + (from.note === job.line.note ? 1 : 0);
  const other = job => left.reduce((best, piece) => (!best || worth(job, piece) >= worth(job, best) ? piece : best), null);
  for (const job of jobs) take(job, own(job));
  for (const job of jobs) if (!job.got.length) take(job, other(job));
  for (const job of jobs) while (take(job, own(job)));
  for (const job of jobs) while (take(job, other(job)));
  for (const job of jobs) if (job.got.length) job.got.at(-1)[1].qty += job.need;
  return { pairs: jobs.flatMap(job => job.got), removed: left.map(piece => piece.start), added: jobs.filter(job => !job.got.length).map(job => job.line) };
}

/**
 * matchBagLines' answer for `start` and `edited`, where each piece of gear (`isPiece(stack)`) there are two or more of is a start item of its own (its `ref` the
 * stack, its `qty` 1), paired with a copy of the edited line it is in now (`whole`: the line's own count). Every line of that name takes part: worn, in another bag.
 */
export function matchPiles(start, edited, isPiece) {
  const matched = matchBagLines(start, edited);
  const out = { pairs: [...matched.pairs], removed: [...matched.removed], added: [...matched.added] };
  const byName = new Map();
  for (const item of start) if (item.ref?.stack && isPiece(item.ref.stack)) byName.set(low(item.name), [...(byName.get(low(item.name)) ?? []), item]);
  for (const [name, list] of byName) {
    if (list.length < 2 && !list[0].ref.pile) continue;
    const ours = new Set(list);
    const was = new Map(out.pairs.filter(([from]) => ours.has(from)).map(([from, now]) => [now, from]));
    const lines = [...was.keys(), ...out.added.filter(item => low(item.name) === name)].sort((a, b) => a.line - b.line);
    const shared = share(list, lines, was);
    out.pairs = [...out.pairs.filter(([from]) => !ours.has(from)), ...shared.pairs];
    out.removed = [...out.removed.filter(from => !ours.has(from)), ...shared.removed];
    out.added = [...out.added.filter(item => !lines.includes(item)), ...shared.added];
  }
  out.pairs.sort((x, y) => x[1].line - y[1].line);
  return out;
}
