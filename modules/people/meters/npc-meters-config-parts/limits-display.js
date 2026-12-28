// The milestone and description length limits, the tail secret count and the context budget.

export const MILESTONE_MAX = 60;
export const DESCRIBE_MAX = 100;
export const TAIL_SECRETS_PER_NPC = 3;
// About 325 tokens for the notes and meters lines (the required not-yet-told line and its two once-said sentences among them), plus about 55 for the kept Changes cue
// (npc-meters-prompt.js), which is always sent. 305 until 26 Nov, 380 until 28 Dec. The budget is fixed: with Dossier notes off (no cue) the section has those 55 tokens more.
// 28 Dec: 180 more for the moods of up to six people (npc-meters-prompt-parts/mood-line.js), so a busy scene's meters line never pushes them out.
export const CONTEXT_BUDGET = 560;
