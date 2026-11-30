// The Party tab's new names: a companion's Character block keeps the name they joined under, so a member a story line has since renamed (NPC State `~ npc … | name:`)
// is shown by the dossier's name. Only such a rename counts (the dossier's `name` stamp, with the member's name kept among its other names): a member who merely
// goes by a nickname stays as the block names them. Display only; commands and matching keep the block's name.

const keyOf = value => String(value ?? '').trim().toLocaleLowerCase();

/** { [actor id]: the new name } for the members a story line renamed. */
export function partyRenamed(read, actors) {
  const out = {};
  for (const actor of Array.isArray(actors) ? actors : []) {
    if (!actor?.id || !keyOf(actor.name)) continue;
    const dossier = read('people.dossier', { name: actor.name });
    if (!Number.isInteger(dossier?.fieldChangeMessages?.name) || keyOf(dossier.name) === keyOf(actor.name)) continue;
    if ((Array.isArray(dossier.aliases) ? dossier.aliases : []).some(alias => keyOf(alias) === keyOf(actor.name))) out[actor.id] = String(dossier.name);
  }
  return out;
}
