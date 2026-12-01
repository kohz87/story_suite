// Story Suite v2: did an edit change a reply's change block? (F1; docs/dev/edit-prose-only.md, docs/dev/edit-reread.md).
// The block is the text from the first `<Changes` (or the hidden `<!-- STORY_SUITE_V2` comment that holds it once read) to the
// end, trailing space ignored: the same cut `payloadText` makes. Story text around the block, and change-looking lines in the
// prose, are not part of it: an edit that leaves the block as it was does not read the reply again.

const MARKER = /<Changes\b|<!--\s*STORY_SUITE_V2\b/i;

/** The change block of a reply text (from its first marker to the end, trailing space ignored); '' when it holds none. */
export function blockRegion(text) {
    const source = String(text ?? '');
    const at = source.search(MARKER);
    return at < 0 ? '' : source.slice(at).trimEnd();
}

/**
 * Whether the edit from `before` to `after` changed the change block. Exact string equality of the two regions, so a block
 * that gains, loses or alters a line counts, and a block that appears or disappears counts too. Anything that is not a
 * string on either side is not known to differ: false (the caller keeps today's behaviour).
 */
export function blockEdited(before, after) {
    if (typeof before !== 'string' || typeof after !== 'string') return false;
    return blockRegion(before) !== blockRegion(after);
}
