/* What a new look line keeps of the body it does not restate (rule mark keepsBody; owner, 12 Dec: dressing two people took their build out of their
   look, and a clothes-only line blanked a companion's whole Look). A line that says only clothes keeps the whole body and swaps the outfit; one that
   restates part of the body keeps the traits it leaves out; a line that says they grew, or another age, is the whole look, as before (owner, 3 Dec). */
import { splitLook } from './appearance-fill-parts/split-look.js';
import { appearanceText } from './appearance-text.js';
import { CHANGEABLE_PRESENTATION, SIZE_ONLY, physicalTraitKeys, presentationSegments, preserveOmittedPhysicalTraits } from './appearance-physical.js';
import { agesIn } from './appearance-physical-parts/age-said.js';

const GREW = /\b(?:grown|grew|aged|older|younger|taller|bigger|larger|smaller|heavier|thinner|leaner|longer-limbed|no longer)\b/i;
const BARE = /\b(?:(?:stark|half)[- ])?(?:naked|nude|undressed|unclothed)\b,?\s*/gi;
// ("In a grey smock": clothes by how the line starts, whatever the garment is called)
const DRESSED = /^(?:(?:now|still|freshly|newly)\s+)?(?:(?:dressed|clad|garbed|wrapped|bundled)\s+)?(?:in|wearing)\s/i;
const PERSON = /\b(?:woman|girl|man|boy|lad|lass|maiden|youth)\b/i;
const PERSON_IN = /^(?:(?:an?|the)\s+)?(?:[a-z-]+\s+){0,2}(?:woman|girl|man|boy|lad|lass|maiden|youth)\s+(?=(?:in|wearing|dressed|clad|wrapped)\s)/i;
// (the figure's parts are no trait of the shared list: one the new line does not name is carried here)
const FIGURE = /\b(?:breasts?|bust|bosom|chest(?:ed)?|hips?|waist|thighs?|shoulders?|legs?|limbs?|hands?|feet|talons?|paws?)\b/i;
const MAX = 800;
// (a size word alone, "a tiny brass harness", is no height)
const traitsOf = piece => physicalTraitKeys(piece.replace(new RegExp(SIZE_ONLY.source, 'gi'), ''));
const upper = text => text.replace(/^[a-z]/, letter => letter.toUpperCase());

/** Whether a look line says clothes, gear or condition and nothing of the body. */
export function clothesOnly(text) {
    const said = appearanceText(text);
    return Boolean(said) && !presentationSegments(said).some(piece => traitsOf(piece).length || (FIGURE.test(piece) && !CHANGEABLE_PRESENTATION.test(piece) && !DRESSED.test(piece))) && (DRESSED.test(said) || CHANGEABLE_PRESENTATION.test(said));
}

// The body words of a look (its clothes left out); a look that names no clothes is all body.
function bodyOf(look) {
    const split = splitLook({ overallAppearance: '', appearance: look });
    if (split.moved) return split.overall;
    return CHANGEABLE_PRESENTATION.test(look) || DRESSED.test(look) ? '' : look;
}

/** The look `said` with what it leaves out of the body in `held`. `aged`: the line also gives another age they look. */
export function keepBody(held, said, { aged = false } = {}) {
    const next = appearanceText(said);
    const before = upper(appearanceText(String(held ?? '').replace(BARE, '')));
    if (!next || !before || aged || GREW.test(next)) return next;
    const was = agesIn(before);
    const now = [...agesIn(next)];
    if (now.length && !now.some(age => was.has(age))) return next;
    if (clothesOnly(next)) {
        const body = bodyOf(before).replace(/[\s.;,]+$/, '');
        const outfit = PERSON.test(body) ? next.replace(PERSON_IN, '') : next;
        const whole = `${body}; ${outfit}`;
        return body && whole.length <= MAX ? whole : next;
    }
    // (what they are is in the new line: only the traits left out are carried, "… woman with slim waist" as "slim waist")
    const traits = before.replace(/^(?:an?|the)\s+/i, '').replace(/^[^,;]*?\bwith\s+(?=[^,;]+)/i, lead => (physicalTraitKeys(lead).length ? lead : ''));
    const kept = preserveOmittedPhysicalTraits(traits, next);
    const words = text => new Set((text.match(new RegExp(FIGURE.source, 'gi')) ?? []).map(word => word.toLowerCase().replace(/s$/, '')));
    const named = words(kept);
    const figure = presentationSegments(traits).filter(piece => FIGURE.test(piece) && !traitsOf(piece).length && !CHANGEABLE_PRESENTATION.test(piece)
        && ![...words(piece)].some(word => named.has(word)));
    const whole = figure.length ? `${figure.join(', ')}${kept === next ? '; ' : ', '}${kept}` : kept;
    return whole.length <= MAX ? upper(whole) : kept;
}
