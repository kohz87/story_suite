// Story Suite v2: did an edit change a reply's change block? (F1; docs/dev/edit-prose-only.md, docs/dev/edit-reread.md).
// The block is what a read takes for it: each hidden `<!-- STORY_SUITE_V2 … -->` comment, and each bare <Changes>…</Changes>
// block outside them (one left open runs to the end; trailing space ignored). Story text before, between and after them, a
// mention of the tag in the story, and change-looking lines in the prose are not part of it: an edit that leaves the blocks as
// they were does not read the reply again. SillyTavern's edit box shows the hidden comment last, so a sentence added at the
// end of a reply lands after its `-->`.

import { bareBlocks, hiddenPairs } from '../capture/blocks.js';

/** The change blocks of a reply text, in order, one after another (story text left out); '' when it holds none. */
export function blockRegion(text) {
    const source = String(text ?? '');
    return [...hiddenPairs(source), ...bareBlocks(source, 'Changes')]
        .sort((a, b) => a.start - b.start)
        .map(span => source.slice(span.start, span.end).trimEnd())
        .join('\n');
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
