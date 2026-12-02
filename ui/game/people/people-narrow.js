// Narrows the collected people (people-collect.js) by the filter row (All · With you · Here · Elsewhere · Dead) and by the search words (pure).
// Elsewhere covers both 'Met elsewhere' and 'Away' (both are alive and not here); the search reads name, aliases, role and the place they were last seen.

export const PEOPLE_FILTERS = Object.freeze([['all', 'All'], ['with-you', 'With you'], ['here', 'Here'], ['elsewhere', 'Elsewhere'], ['dead', 'Dead']]);

const FILTER_STATES = Object.freeze({
  'with-you': ['with-you'],
  here: ['here'],
  elsewhere: ['elsewhere', 'away'],
  dead: ['dead'],
});

/** Whether a collected person's state is shown by a filter ('all' shows everyone). */
export function inFilter(person, filter = 'all') {
  if (!FILTER_STATES[filter]) return true;
  return FILTER_STATES[filter].includes(person?.state);
}

/** Whether the search words (any case, every word must appear) are found in the name, aliases, role or place of a person. */
export function matchesSearch(person, query = '') {
  const words = String(query ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = [person?.name, person?.role, person?.where, person?.lastPlace, ...(Array.isArray(person?.aliases) ? person.aliases : [])]
    .filter(part => typeof part === 'string' && part).join(' ').toLowerCase();
  return words.every(word => text.includes(word));
}

/** The collected people that pass both the filter and the search, in their collected order. */
export function narrowPeople(people = [], { filter = 'all', query = '' } = {}) {
  return (Array.isArray(people) ? people : []).filter(person => inFilter(person, filter) && matchesSearch(person, query));
}
