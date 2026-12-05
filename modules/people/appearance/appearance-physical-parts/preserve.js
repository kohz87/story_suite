/* Carrying enduring physical traits through an update that omits them. A part of appearance-physical.js (same owner, moved without change). */
import { CONCEALED_MENTION } from './trait-patterns.js';
import { addressedTraitKeys, physicalTraitKeys, presentationSegments } from './segments.js';
import { physicalPieces } from './pieces.js';
import { agesIn, saysAge } from './age-said.js';
import { describesIdentity, identityPhrase } from './identity.js';
import { DURABLE_PROFILE_LIMITS } from '../../core/core-relationship.js';
import { normalizeName } from '../../core/core-text.js';
import { appearanceText, sameAppearance } from '../appearance-text.js';

export function preserveOmittedPhysicalTraits(previous, next, { alsoPresent = '', outgrown = false } = {}) {
    const incoming = appearanceText(next);
    const prior = appearanceText(previous);
    if (!incoming || !prior || sameAppearance(prior, incoming)) return incoming;
    const incomingNormalized = normalizeName(incoming);
    const presentNormalized = normalizeName(alsoPresent);
    const addressed = new Set(presentationSegments(incoming)
        .filter(segment => !CONCEALED_MENTION.test(segment))
        .flatMap(physicalPieces)
        .flatMap(addressedTraitKeys));
    // A person who grew (the update states another age: owner, 3 Dec, Ys from thirteen to eighteen): no older piece that says the age is carried, only
    // its "with …" traits the update leaves out ("long blue hair"), and neither is the build or height they outgrew ("Tall", "Lean"). The last holds
    // too for growth the story states without an age (`outgrown`, ./stated-growth.js).
    const ageNow = agesIn(incoming);
    const ageBefore = agesIn(prior);
    const grew = ageNow.size > 0 && ageBefore.size > 0 && ![...ageBefore].some(age => ageNow.has(age));
    const pieces = presentationSegments(prior).flatMap(physicalPieces)
        .map(piece => (grew && saysAge(piece) ? (/\bwith\s+(.+)$/i.exec(piece)?.[1] ?? '') : piece))
        .filter(piece => piece && !(grew && agesIn(piece).size));
    const kept = pieces.filter(piece => {
        if (physicalTraitKeys(piece).some(key => addressed.has(key))) return false;
        if ((grew || outgrown) && physicalTraitKeys(piece).some(key => key === 'build' || key === 'height')) return false;
        const normalized = normalizeName(piece);
        return normalized && !incomingNormalized.includes(normalized) && !(presentNormalized && presentNormalized.includes(normalized));
    });
    // What the NPC is survives an update that only changes outfit or condition ("Dusted with ash"),
    // unless the update opens with its own description of what she is.
    const identity = identityPhrase(prior);
    const identityKey = normalizeName(identity);
    if (identity && !describesIdentity(incoming) && !incomingNormalized.includes(identityKey)
        && !(presentNormalized && presentNormalized.includes(identityKey))
        && !kept.some(piece => normalizeName(piece) === identityKey)) {
        kept.unshift(identity);
    }
    const limit = DURABLE_PROFILE_LIMITS?.appearance || 800;
    // The incoming presentation is authoritative; if the budget is tight, drop carried traits whole
    // from the end (the identity phrase, first, goes last).
    while (kept.length && `${kept.join(', ')}; ${incoming}`.length > limit) kept.pop();
    return kept.length ? appearanceText(`${kept.join(', ')}; ${incoming}`) : incoming;
}
