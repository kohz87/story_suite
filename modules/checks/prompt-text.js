// The check line's grammar (fixed: the shape is never a setting) and the narrator's teaching for it (an editable prompt block; the wording here
// is the default). The static prompt golden pins both: tests/suite/static-prompt.golden.json.

/** The one place the check line's shape is said. Unchanged from the line Story Director taught: only its wording is editable. */
export const CHECK_GRAMMAR = '? check <skill or stat> — what is tried | dc: easy|normal|hard|very hard | who: Name | vs: Name (no result: code rolls once, tell its outcome from the tail; one under [Happened] is not rolled again)';

/** When to call a check, how to pick its difficulty, and how to tell each result. Short plain text. */
export const CHECK_TEACHING = [
    'Checks: when what a person tries is uncertain and it matters to the story, write one check line before the words of the reply, and then tell what happened.',
    'Pick the difficulty from the scene: easy for what most people manage, fair for an ordinary try, hard for what few manage, very hard or near impossible for what only the best could do. Leave dc out for the default.',
    'The code rolls the die and works out the result. Never choose the result yourself, and never roll again for the same try.',
    'Tell the result in the words of the reply: great (more than was asked), success (it works), at a cost (it works, and the price shows in the scene), failure (it does not work, and the world moves).',
].join('\n');
