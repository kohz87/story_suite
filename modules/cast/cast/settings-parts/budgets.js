// Cast prompt tail budget and planner call timeout constants.

/** The most tokens the narrator's cue for a meeting may take (the module's tail budget gains this). */
export const TAIL_BUDGET = 560;
/** The limit the planner's model call is given, counted from its turn (milliseconds). No reply waits for it. */
export const CALL_MS = 45000;
