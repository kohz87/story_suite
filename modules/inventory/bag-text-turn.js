// A thing you have turned into a carrier in the Bag text (H22 check A): a new carrier header (not a carrier the Bag has, by place or by name)
// named as one of your item lines is that item made a bag or mount, whether its line is deleted or still written; the item keeps its own
// definition (weight, description) and is not made again. A line of more than one thing, or a name two of your lines have, is a line error on
// the header. A keepsake is not yours to turn. Pure over parseBagText's answers.

const low = text => String(text ?? '').toLowerCase();

/**
 * `start` the start carriers, `edited` the edited carriers (parseBagText's `carriers` values), `items` the start item lines with their refs
 * → `{ turned, errors }`: `turned` Map edited carrier key → the start item line it turns; `errors` `[{ line, message }]`.
 */
export function turnedLines(start, edited, items) {
  const turned = new Map();
  const errors = [];
  const fail = (line, message) => errors.push({ line, message: `Line ${line}: ${message}` });
  const had = new Set([...start.map(row => row.key), ...start.map(row => low(row.name))]);
  const taken = new Map();
  for (const e of edited) {
    if (had.has(e.key) || had.has(low(e.name))) continue;
    const lines = items.filter(item => item.ref?.stack && !item.ref.keep && low(item.name) === low(e.name));
    const stacks = new Set(lines.map(item => item.ref.stack));
    if (!stacks.size) continue;
    if (stacks.size > 1) { fail(e.line, `${stacks.size} of your lines are called ${e.name}: rename all but the one to make a bag or mount.`); continue; }
    const [line] = lines;
    if (line.qty !== 1) { fail(e.line, `${line.name} is ${line.qty} things; only one thing can be a bag or mount.`); continue; }
    if (taken.has(line.ref.stack)) { fail(e.line, `${line.name} is already the bag or mount on line ${taken.get(line.ref.stack)}.`); continue; }
    taken.set(line.ref.stack, e.line);
    turned.set(e.key, line);
  }
  return { turned, errors };
}
