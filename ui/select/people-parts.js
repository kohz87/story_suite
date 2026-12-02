// Reads the People page's parts from Story Block queries: the people come from the store (people.*). Still asked of
// NPC State for now (P7 moves them): npc.next (the ladder: its rungs are NPC State settings, not in the store), npc.cast (the notes' rules: the store's secrets lose `at`; the mood numbers),
// npc.meters ({ name }) (Recent changes: derived from the bonds' lastEvent, no store reader yet); and of the Director: the place and news of people away (director.away.view).

/** Story Block's `scene.present` as a list of names, or null while that query is not there (then the store's own flag and place decide). */
export function presentOf(read) {
  const answer = read('scene.present', {});
  return Array.isArray(answer) ? answer.filter(name => typeof name === 'string') : null;
}

export function peopleParts(read) {
  return { list: read('people.list', {}), away: read('director.away.view', {}), party: read('people.travelling', {}), ties: read('people.ties', {}), place: read('scene.place', {})?.name ?? null, present: presentOf(read) };
}
