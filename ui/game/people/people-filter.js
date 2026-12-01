// Picks the people the People page shows: everyone met (never the unmet cast), narrowed by Here / With you / Everyone met, then by the search words.
// The input is the People view-model (here, elsewhere, deceased, dormant lists; a person has id, name, role, aliases, inParty).

export const GAME_PEOPLE_FILTERS = Object.freeze([['here', 'Here'], ['with-you', 'With you'], ['all', 'Everyone met']]);

const LISTS = ['here', 'elsewhere', 'deceased', 'dormant'];

/** Returns the met people for a filter and a search: each entry is the person with `state` ('here', 'with-you' or 'elsewhere') added. */
export function selectGamePeople(vm = {}, filter = 'all', query = '') {
  const hereIds = new Set((vm?.here ?? []).map(p => p?.id));
  const seen = new Set();
  const met = [];
  for (const key of LISTS) {
    for (const person of vm?.[key] ?? []) {
      if (!person || typeof person !== 'object' || seen.has(person.id)) continue;
      seen.add(person.id);
      const state = person.inParty === true ? 'with-you' : hereIds.has(person.id) ? 'here' : 'elsewhere';
      met.push({ ...person, state });
    }
  }
  const words = String(query ?? '').trim().toLowerCase();
  return met
    .filter(p => (filter === 'here' ? p.state === 'here' || p.state === 'with-you' : filter === 'with-you' ? p.inParty === true : true))
    .filter(p => !words || `${p.name} ${p.role ?? ''} ${(p.aliases ?? []).join(' ')}`.toLowerCase().includes(words));
}
