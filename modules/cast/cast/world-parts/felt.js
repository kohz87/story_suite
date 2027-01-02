// Which pack people already know the reader by their feelings, also when they are not in the scene at the end of a reply.

/** The cast keys of the pack people with a dossier whose feelings about the reader the story has moved (`people`: the people domain). */
export function feltKeys(people) {
    const bonds = people?.bonds?.npcs ?? {};
    return new Set(Object.entries(people?.npcs ?? {}).filter(([id, npc]) => npc?.castFrom?.key && bonds[id]?.lastEvent).map(([, npc]) => npc.castFrom.key));
}
