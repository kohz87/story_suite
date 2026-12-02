// A thing you have turned into a carrier in the Bag text (H22 check A): a new carrier header (not a carrier the Bag has, by place or by name)
// named as one of your item lines is that item made a bag or mount when its line is deleted; the item keeps its own definition (weight,
// description) and is not made again. A line of more than one thing, or a name two of your lines have, is a line error on the header; the
// item's line still written is a line error on it (H22 check 2: the header is the thing now), and a renamed header that names a thing you
// have asks which is meant. A keepsake is not yours to turn. Pure over parseBagText's answers.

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

/**
 * The turned lines still written in the edited text, each a line error (never a guess): `turned` turnedLines' map (the ones in error are
 * taken out of it when the header is a rename too), `guesses` Map edited key → the start carrier the header would be a rename of (the only
 * gone and the only new header under one owner and parent), `pairs` the item lines matched `[[start, edited]]`, `edited` the edited carriers
 * → `[{ line, message }]`. A kept line of a thing a header turns stays the carrier (shown once); a renamed header that is also the name of a
 * thing you have asks which is meant, and both stay shown.
 */
export function keptTurns(turned, guesses, pairs, edited) {
  const errors = [];
  for (const [key, line] of [...turned]) {
    const kept = pairs.find(([start]) => start === line)?.[1];
    if (!kept) continue;
    const header = edited.find(row => row.key === key);
    const was = guesses.get(key);
    if (was) {
      turned.delete(key);
      errors.push({ line: header.line, message: `Line ${header.line}: is this ${was.name} renamed, or your ${line.name} (line ${kept.line}) made the bag or mount? Rename that ${line.name} and Save first, or delete its line to make it the ${header.kind === 'mount' ? 'mount' : 'bag'}.` });
      continue;
    }
    errors.push({ line: kept.line, message: `Line ${kept.line}: ${line.name} is the ${header.kind === 'mount' ? 'mount' : 'bag'} on line ${header.line} now: delete this line, or change the header.` });
  }
  return errors;
}
