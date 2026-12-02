// The dossier library's rows, read from the people list alone: everyone once, with the fields the library sorts, searches and draws by. No per-person query,
// so opening the library (or a dossier) does not ask for each person's dossier, meters or ladder. The rules are selectDossier's, except `now.where` for a present person (a gap, see rowOf).

import { isHere } from './people.js';
import { peopleParts } from './people-parts.js';

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' && value.trim() ? value.trim() : null);
const keyOf = name => String(name ?? '').trim().toLocaleLowerCase();
const labelsOf = row => [row.name, ...(Array.isArray(row.aliases) ? row.aliases : [])].map(keyOf).filter(Boolean);

// One library row: the same fields selectDossier gives (id, name, portrait, life, here, dormant, inParty, following, seenTurn, now, profile).
function rowOf(row, partyKeys, parts) {
  const dead = row.lifeState === 'deceased';
  const here = isHere(row, parts.place, parts.present);
  const inParty = labelsOf(row).some(label => partyKeys.has(label));
  const aliases = (Array.isArray(row.aliases) ? row.aliases : []).map(text).filter(Boolean).join(', ') || null;
  // (known gap: people.list leaves a person's location out while they are in the scene, so a present person's `now.where` is null here,
  // where selectDossier reads the stored location; the library's place search then misses them. See PLAN.md.)
  const where = text(row.location);
  return {
    id: text(row.id) ?? keyOf(row.name),
    name: String(row.name ?? ''),
    portrait: text(row.portrait),
    life: dead ? (row.lifeStateCertainty === 'inferred' ? 'presumed' : 'deceased') : 'alive',
    here,
    dormant: row.dormant === true && !dead && !here && !inParty,
    inParty,
    following: row.followed === true,
    ...(Number.isInteger(row.lastSeenTurn) ? { seenTurn: row.lastSeenTurn } : {}),
    now: here ? { where } : { lastPlace: where },
    profile: { role: text(row.role), aliases },
  };
}

/** The library rows for every person in the people list (the list's order). Read from peopleParts(read) only; `[]` while the chat has no people. */
export function dossierList(read) {
  const parts = peopleParts(read);
  const partyKeys = new Set((Array.isArray(parts.party) ? parts.party : []).filter(isRec).map(row => keyOf(row.name)));
  return (Array.isArray(parts.list) ? parts.list : []).filter(isRec).map(row => rowOf(row, partyKeys, parts));
}
