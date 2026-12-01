// The check line's grammar (fixed: the shape is never a setting) and the narrator's teaching for it (an editable prompt block; the wording here
// is the default). The static prompt golden pins both: tests/suite/static-prompt.golden.json.

/** The one place the check line's shape is said. Unchanged from the line Story Director taught: only its wording is editable. */
export const CHECK_GRAMMAR = '? check <skill or stat> — what is tried | dc: easy|normal|hard|very hard | who: Name | vs: Name (no result: code rolls once, tell its outcome from the tail; one under [Happened] is not rolled again)';

/** When to call a check, how to pick its difficulty, and how to tell each result. Short plain text. */
export const CHECK_TEACHING = [
    'Checks: for an uncertain try that matters, tell it up to the try, leave the outcome open, and write one check line.',
    'Difficulty from the scene: easy (a safe try), fair, hard, very hard, near impossible (almost never works); leave dc out for the default.',
    'Code rolls; the result comes under [Happened]. Never choose it or roll the same try again.',
    'Tell it as given: great success (more than asked), success, success at a cost (it works, the price shows), failure (it fails, the world moves).',
].join('\n');
