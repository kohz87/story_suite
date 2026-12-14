// What a place is, in one short line (`about` of an atlas place: the narrator's for a new place, or the reader's own): how it is kept.

/** The most characters a place's line has (as a pack's note), and the most a narrator's line keeps. */
export const MAX_ABOUT = 500;
export const STORY_ABOUT = 200;

// A line that says nothing ("none", "unknown", "…").
const EMPTY = /^(?:none|unknown|n\/?a|same(?: as before)?|as before)?[^\p{L}\p{N}]*$/iu;

/** The line as it is kept: invisible marks and markdown marks dropped, spaces folded, cut at a whole word within `max`; '' when it says nothing. */
export function cleanAbout(value, max = MAX_ABOUT) {
    const text = String(value ?? '').replace(/\p{Cf}+/gu, '').normalize('NFC').replace(/\*\*|__|[*`]/g, '').replace(/\s+/g, ' ').trim();
    const cut = text.slice(0, max + 1);
    // (at the last space near the limit; text written without spaces is cut at the limit itself, never through an emoji)
    const at = cut.lastIndexOf(' ');
    const kept = text.length <= max ? text : cut.slice(0, at > max * 0.6 ? at : max).replace(/\p{Cs}$/u, '').replace(/[\s,;:–—-]+$/u, '');
    return EMPTY.test(kept) ? '' : kept;
}
