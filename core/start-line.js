// The greeting's start line, `<!-- ~ start [era] date [HH:MM] [| place: <place>] [| age, body, always, outfit, money, skill, item] -->`: when, where and how a story that opens with that greeting starts. Finding it,
// reading it against the chat's calendar and world (for a chat's first reply: greetingStartOf), writing it, and the Set start window's three lines. Hiding it is capture-parts/strip.js (stripStartLine). Pure.
// Public face: re-exports its parts.

export { isStartText, findStartLines } from './start-line-parts/find.js';
export { parseStartLine } from './start-line-parts/parse.js';
export { resolveStartLine } from './start-line-parts/resolve.js';
export { composeStartLine } from './start-line-parts/compose.js';
export { greetingStartOf, startUnmade } from './start-line-parts/for-view.js';
export { startInputs } from './start-line-parts/inputs.js';
export { readStartForm } from './start-line-parts/form.js';
export { startFormTexts } from './start-line-parts/form-text.js';
export { withStartLine } from './start-line-parts/rewrite.js';