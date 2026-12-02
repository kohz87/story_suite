// The Bag Edit draft's named places (H10): a place the reader names to leave things at. Returns a new draft.

/** A place the reader names to leave things at (offered to every item as "Left at <place>"). */
export function addPlaceDraft(draft, name) {
  const cleaned = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned || cleaned.length > 120 || draft.places.includes(cleaned)) return draft;
  return { ...draft, places: [...draft.places, cleaned] };
}
