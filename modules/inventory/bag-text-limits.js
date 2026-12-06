// The limits a Bag text Save writes (H22, Bag v4): a number on a person's own header is their base limit, a number on a place's header its
// cap. A person or place whose header is written with no number goes back to the default (your load setting, 30 for a companion,
// unlimited for a place) when the text opened with one; a header not written at all changes nothing. Pure.

import { PERSON_BASE } from './load-people.js';
import { takesLimit } from './bag-text-roots.js';

const low = text => String(text ?? '').toLowerCase();

// The owners and the places that have a header of their own (no carrier, no category) in `parsed`: a person's Inventory (or the old Equipment).
function rootHeaders(parsed) {
  const owners = new Set();
  const places = new Map();
  for (const group of parsed.groups) {
    if (group.chain.length || group.path.length) continue;
    if (takesLimit(group.root)) owners.add(group.owner);
    if (group.root.kind === 'asset' && !group.root.person) places.set(low(group.root.place), group.root.place);
  }
  return { owners, places };
}

/**
 * `model` (with `limits` and `caps` as the chat holds them), `before` and `parsed` (parseBagText's answers for the start and the edited text)
 * → `{ limits: [{ owner, value }], caps: [{ place, value }] }`, `value` null to go back to the default.
 */
export function limitOps(model, before, parsed) {
  const limits = [];
  const caps = [];
  const stored = model?.limits ?? {};
  const { owners, places } = rootHeaders(parsed);
  for (const owner of owners) {
    const now = parsed.limits.get(owner)?.value ?? null;
    const was = stored[owner] ?? null;
    if (now !== null && now !== (was ?? (owner === 'party' ? null : PERSON_BASE))) limits.push({ owner, value: now });
    else if (now === null && was !== null && before.limits.has(owner)) limits.push({ owner, value: null });
  }
  const storedCaps = new Map(Object.entries(model?.caps ?? {}).map(([place, value]) => [low(place), { place, value }]));
  for (const [key, written] of places) {
    const now = parsed.caps.get(key)?.value ?? null;
    const was = storedCaps.get(key);
    const place = was?.place ?? written;
    if (now !== null && now !== was?.value) caps.push({ place, value: now });
    else if (now === null && was && before.caps.has(key)) caps.push({ place, value: null });
  }
  return { limits, caps };
}
