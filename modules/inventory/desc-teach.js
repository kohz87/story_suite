// The grammar teaching for an item line's description label (B1, bag-engine item 3): one sentence, added to the item line's
// grammar in the prompt. The wording is pinned by the static prompt golden once it is in the prompt (WRITE_GOLDEN=1 on a reviewed change).

/** The item line's `| desc:` label, taught in one sentence. */
export const DESC_TEACH = 'An item line may end with "| desc: a few words on what the item is", at most 120 characters; write it the first time the story names the item, and leave it out after that.';
