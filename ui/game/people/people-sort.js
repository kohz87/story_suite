// Sorts the People page's cards (pure, never changes its input): Last seen (default: most recently seen first, nobody unseen first among the seen, name as the tie),
// Name (A to Z) or Closeness (trust + affection, highest first, name as the tie).

export const PEOPLE_SORTS = Object.freeze([['last-seen', 'Last seen'], ['name', 'Name'], ['closeness', 'Closeness']]);

const byName = (a, b) => String(a?.name ?? '').localeCompare(String(b?.name ?? ''), undefined, { sensitivity: 'base' });
const seenOf = person => (Number.isInteger(person?.lastSeenTurn) ? person.lastSeenTurn : -Infinity);
const closenessOf = person => (Number(person?.meters?.trust) || 0) + (Number(person?.meters?.affection) || 0);

const COMPARE = Object.freeze({
  'last-seen': (a, b) => seenOf(b) - seenOf(a) || byName(a, b),
  name: byName,
  closeness: (a, b) => closenessOf(b) - closenessOf(a) || byName(a, b),
});

/** A new array of the people in the chosen order; an unknown sort is Last seen. */
export function sortPeople(people = [], sort = 'last-seen') {
  const compare = COMPARE[sort] ?? COMPARE['last-seen'];
  return (Array.isArray(people) ? [...people] : []).sort(compare);
}
