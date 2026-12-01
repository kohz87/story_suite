// Orders the Here cards: people travelling with you first, the rest in the order the store lists them; also works out who just arrived this reply.

/**
 * Whether a person is travelling with you. Until the NPC State travelling mark reaches the view-model (`travelling`, lane G1), a person
 * counts as travelling when they are followed or in the party.
 */
export function isTravelling(person) {
  if (typeof person?.travelling === 'boolean') return person.travelling;
  return person?.followed === true || person?.inParty === true;
}

/**
 * Person ids present in this reply that were not present in the reply before. `beforeIds` null (no earlier reply, or its presence unknown)
 * means nobody is marked as just arrived, so the first reply never tags the whole cast.
 */
export function justArrived(nowIds = [], beforeIds = null) {
  if (!Array.isArray(beforeIds)) return [];
  const before = new Set(beforeIds);
  return (Array.isArray(nowIds) ? nowIds : []).filter(id => !before.has(id));
}

/**
 * Here cards in display order: each gets `travelling` and `arrived` flags; travelling people first, the others keep their stored order.
 * `arrived` is a list of person ids from justArrived.
 */
export function orderHere(people = [], { arrived = [] } = {}) {
  const came = new Set(Array.isArray(arrived) ? arrived : []);
  const cards = (Array.isArray(people) ? people : [])
    .filter(person => person && typeof person === 'object')
    .map(person => ({ ...person, travelling: isTravelling(person), arrived: came.has(person.personId) }));
  return [...cards.filter(card => card.travelling), ...cards.filter(card => !card.travelling)];
}
