// The skills line grammars and the narrator's teaching (an editable prompt block; the wording here is the default). The static prompt golden
// pins the taught text (tests/suite/static-prompt.golden.json). The lesson line is read when written but not taught (grammar ''), to keep
// the prompt within its budget. Pure.

/** The `+ skill` line: a story teaches the reader a skill with its strain cost; the rank and the description are optional. */
export const SKILL_GRAMMAR = '+ skill <name> | cost: free|straining|very straining | rank: <rank> | desc: <a few words>';

/** The `~ train` line: downtime practice for a skill the reader has, one point a session, at most the days that passed. */
export const TRAIN_GRAMMAR = '~ train <skill> | sessions: <n>';

/** The `~ lesson` line is not taught (grammar ''): the host leaves the kind out of the prompt. */
export const LESSON_GRAMMAR = '';

/** The narrator's teaching for skills (short; the lead's wording, adjusted to the grammar above). */
export const SKILL_TEACHING = [
    'Skills grow only from use. Name the skill on every check. A new skill appears when the story teaches it: write it with its strain cost (free, straining or very straining).',
    `Downtime practice: ${TRAIN_GRAMMAR}, at most the days that passed.`,
].join('\n');
