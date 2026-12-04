// The greeting's start line, `<!-- ~ start [era] date [HH:MM] [| place: <place>] -->`: when and where a story that opens with that greeting starts. Finding it,
// reading it against the chat's calendar and world (for a chat's first reply: greetingStartOf), and writing it. Hiding it is capture-parts/strip.js (stripStartLine). Pure.
// Public face: re-exports its parts.

export { isStartText, findStartLines } from './start-line-parts/find.js';
export { parseStartLine } from './start-line-parts/parse.js';
export { resolveStartLine } from './start-line-parts/resolve.js';
export { composeStartLine } from './start-line-parts/compose.js';
export { greetingStartOf } from './start-line-parts/for-view.js';
