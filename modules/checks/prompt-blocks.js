// The checks module's prompt blocks: the `? check` line's shape (a format block the code reads) and the narrator's four teaching paragraphs
// (wording the reader may edit). The static prompt sends the teaching paragraphs one per line, in this order, as checks/prompt-text.js does now.
// Text is the default; step (b) makes the static prompt read these blocks. Pure data.

const block = (id, title, kind, text) => Object.freeze({ id, module: 'checks', title, kind, text });

export const CHECKS_PROMPT_BLOCKS = Object.freeze([
    block('checks.line.check', 'Check line (read by the code)', 'format',
        '? check <skill or stat> — what is tried | dc: easy|normal|hard|very hard | who: Name | vs: Name (no result: code rolls once, tell its outcome from the tail; one under [Happened] is not rolled again)'),
    block('checks.teach.when', 'Checks: when to call one', 'wording',
        'Checks: for an uncertain try that matters, tell it up to the try, leave the outcome open, and write one check line.'),
    block('checks.teach.difficulty', 'Checks: how hard the try is', 'wording',
        'Difficulty from the scene: easy (a safe try), fair, hard, very hard, near impossible (almost never works); leave dc out for the default.'),
    block('checks.teach.roll', 'Checks: who rolls', 'wording',
        'Code rolls; the result comes under [Happened]. Never choose it or roll the same try again.'),
    block('checks.teach.tell', 'Checks: how to tell a result', 'wording',
        'Tell it as given: great success (more than asked), success, success at a cost (it works, the price shows), failure (it fails, the world moves).'),
]);
