// Builds one person's dossier view-model: the selectDossier answer for that person, from the shared reads and only that person's own queries.

import { selectDossier } from './dossier.js';
import { sharedDossier, witnessedOf } from './dossier-shared.js';

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * The view-model of the person whose people.list `row` is, given the answers of `sharedDossier(read)` (`shared`). Reads people.dossier, npc.meters, npc.next,
 * people.condition and journal.witnesses for this person alone. Null when the store has no dossier for them.
 */
export function dossierFor(read, row, shared) {
  const { parts, casts, departed } = shared;
  const dossier = read('people.dossier', { id: row.id });
  const who = { id: row.id, name: row.name, aliases: row.aliases };   // (by id: a namesake's page never reads the other's entry)
  return selectDossier({
    dossier, meters: read('npc.meters', who), next: read('npc.next', who),
    cast: casts.find(item => item.key === row.id),
    portrait: dossier?.portrait,
    condition: read('people.condition', { id: row.id }),
    departed: departed.find(item => item.key === row.id),
    away: parts.away, party: parts.party, people: parts.list, place: parts.place, present: parts.present, witnessed: witnessedOf(read, row.name),
  });
}

/** The view-model of one person by store id (`personId`), or null when nobody has that id or they have no dossier. */
export function dossierOne(read, personId) {
  const shared = sharedDossier(read);
  const row = (Array.isArray(shared.parts.list) ? shared.parts.list : []).find(item => isRec(item) && item.id === personId);
  const vm = row ? dossierFor(read, row, shared) : null;
  const expecting = vm ? (read('scene.expecting', {}) ?? []).find(item => item.type === 'person' && item.name === row.name) : null;
  return expecting ? { ...vm, expecting } : vm;
}
