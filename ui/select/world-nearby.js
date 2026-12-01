// Works out the Nearby list and the you-are-here place from the world's places, using the map position of each place (no travel times here).

/** The mapped places nearest to `fromId` (not itself), nearest first: [{ id, name, kind, dist }] in map units. Unmapped places are left out. */
export function nearestPlaces(places = [], fromId = null, limit = 3) {
  const mapped = (Array.isArray(places) ? places : []).filter(p => Number.isFinite(p?.x) && Number.isFinite(p?.y));
  const from = mapped.find(p => p.id === fromId) ?? mapped.find(p => p.here === true) ?? null;
  if (!from) return [];
  return mapped
    .filter(p => p.id !== from.id)
    .map(p => ({ id: p.id, name: p.name, kind: p.kind ?? null, dist: Math.hypot(p.x - from.x, p.y - from.y) }))
    .sort((a, b) => a.dist - b.dist || String(a.name).localeCompare(String(b.name)))
    .slice(0, Math.max(0, limit));
}

/** The place marked as where you are (`here`), or null. */
export function youHere(places = []) {
  return (Array.isArray(places) ? places : []).find(p => p?.here === true) ?? null;
}
