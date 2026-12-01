// Picks the people the People page shows: everyone met (never the unmet cast), narrowed by Here / With you / Everyone met, then by the search words.
// The input is the People view-model (here, elsewhere, deceased, dormant lists; a person has personId, name, role, aliases, inParty, where or lastPlace).

export const GAME_PEOPLE_FILTERS = Object.freeze([['here', 'Here'], ['with-you', 'With you'], ['all', 'Everyone met']]);

const LISTS = ['here', 'elsewhere', 'deceased', 'dormant'];
const ORDER = ['with-you', 'here', 'elsewhere', 'deceased'];

/** Returns the met people for a filter and a search, with you first, then here: each entry is the person with `state` ('with-you', 'here', 'elsewhere' or 'deceased') added. */
export function selectGamePeople(vm = {}, filter = 'all', query = '') {
  const hereIds = new Set((vm?.here ?? []).map(p => p?.personId));
  const dead = new Set((vm?.deceased ?? []).map(p => p?.personId));
  const seen = new Set();
  const met = [];
  for (const key of LISTS) {
    for (const person of vm?.[key] ?? []) {
      if (!person || typeof person !== 'object' || seen.has(person.personId)) continue;
      seen.add(person.personId);
      const state = dead.has(person.personId) ? 'deceased' : person.inParty === true ? 'with-you' : hereIds.has(person.personId) ? 'here' : 'elsewhere';
      met.push({ ...person, state });
    }
  }
  const words = String(query ?? '').trim().toLowerCase();
  return met
    .filter(p => (filter === 'here' ? p.state === 'here' || (p.state === 'with-you' && hereIds.has(p.personId)) : filter === 'with-you' ? p.state === 'with-you' : true))
    .filter(p => !words || [p.name, p.role, p.where, p.lastPlace, ...(p.aliases ?? [])].filter(Boolean).join(' ').toLowerCase().includes(words))
    .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
}
