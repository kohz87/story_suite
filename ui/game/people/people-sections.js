// Groups the narrowed people into the People page's sections, in order: With you, Here, Met elsewhere, Away, Dead (pure).
// Each section gets its count and its people sorted by sortPeople; a section with nobody is left out. Dead is folded by default (the view decides that).

import { sortPeople } from './people-sort.js';

export const PEOPLE_SECTIONS = Object.freeze([
  { key: 'with-you', title: 'With you', state: 'with-you' },
  { key: 'here', title: 'Here', state: 'here' },
  { key: 'elsewhere', title: 'Met elsewhere', state: 'elsewhere' },
  { key: 'away', title: 'Away', state: 'away' },
  { key: 'dead', title: 'Dead', state: 'dead' },
]);

/**
 * `people` = narrowed collected people (each with `state`); `sort` = a PEOPLE_SORTS key.
 * Returns [{ key, title, count, people }] for the sections that have anyone.
 */
export function groupPeople(people = [], sort = 'last-seen') {
  const list = Array.isArray(people) ? people : [];
  return PEOPLE_SECTIONS
    .map(section => ({ key: section.key, title: section.title, people: sortPeople(list.filter(person => person?.state === section.state), sort) }))
    .filter(section => section.people.length > 0)
    .map(section => ({ ...section, count: section.people.length }));
}
