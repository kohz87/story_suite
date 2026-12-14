// Story Director v2, part **arc**: when the Director plans by itself. Pure.
// Public face: re-exports its parts.

export { DEFAULT_STALL_DAYS, DEFAULT_LOW_THREADS, LOW_THREADS_REPLIES } from './auto-parts/thresholds.js';
export { arcMoved } from './auto-parts/moved.js';
export { arcBeats, openThreads, autoPlanReason, REASON_TEXT } from './auto-parts/reason.js';
