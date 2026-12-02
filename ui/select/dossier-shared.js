// The reads every person's dossier shares (the people list, the people away, the party, the ties, the scene's place and present names, NPC State's cast
// rows, open and departed): read once per view, so a single person's dossier never asks for them again for each person.

import { peopleParts } from './people-parts.js';

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** The witnessed story lines of one person, from the Journal (`[]` while its switch is off). */
export function witnessedOf(read, name) {
  const answer = read('journal.witnesses', { name });
  return answer?.on === true && Array.isArray(answer.lines) ? answer.lines : [];
}

/** { parts, casts, departed }: the shared answers of one read. `parts` is peopleParts(read); the cast lists are NPC State's open and departed rows (`[]` when missing). */
export function sharedDossier(read) {
  const list = value => (Array.isArray(value) ? value.filter(isRec) : []);
  return { parts: peopleParts(read), casts: list(read('npc.cast', {})), departed: list(read('npc.cast', { departed: true })) };
}
