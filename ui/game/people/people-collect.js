// Collects the met people for the People page (pure): one entry per person from the People view-model's lists, each with the state that picks their section.
// States, in precedence order: 'dead' (listed under deceased), 'with-you' (in the party, alive), 'here' (in the scene), 'away' (marked away), 'elsewhere' (met, alive, not here: dormant ones too).
// Never adds anyone: the view-model lists only people already met, so the unmet cast stays out.

const LISTS = ['here', 'elsewhere', 'deceased', 'dormant'];
const keyOf = person => person.personId ?? person.name ?? null;

/**
 * `vm` = { here, elsewhere, deceased, dormant } (each a list of cards: personId, name, role, aliases, inParty, away?, lastSeenTurn?, lastPlace?, where?, meters?).
 * Returns [{ ...card, state, lastSeenTurn (number or null), meters ({} when missing) }], first list order kept, each person once.
 */
export function collectPeople(vm = {}) {
  const hereIds = new Set((Array.isArray(vm?.here) ? vm.here : []).filter(p => p && typeof p === 'object').map(keyOf));
  const deadIds = new Set((Array.isArray(vm?.deceased) ? vm.deceased : []).filter(p => p && typeof p === 'object').map(keyOf));
  const seen = new Map();
  for (const list of LISTS) {
    for (const card of Array.isArray(vm?.[list]) ? vm[list] : []) {
      if (!card || typeof card !== 'object') continue;
      const key = keyOf(card);
      if (key === null || seen.has(key)) continue;
      const alive = !deadIds.has(key);
      const state = !alive ? 'dead' : card.inParty === true ? 'with-you' : hereIds.has(key) ? 'here' : card.away === true ? 'away' : 'elsewhere';
      seen.set(key, { ...card, state, lastSeenTurn: Number.isInteger(card.lastSeenTurn) ? card.lastSeenTurn : null, meters: card.meters ?? {} });
    }
  }
  return [...seen.values()];
}
