// The most a model call may ask for, and the profile name's limits.

export const MODEL_CALL_TOKENS_MAX = 8_000;

/** A profile name is kept to this many characters (settings and calls alike). */
export const PROFILE_NAME_MAX = 100;

/** What `profile` may say for the chat's own connection (besides ''). */
export const CHAT_PROFILE = 'chat';

/**
 * The fewest tokens any call is sent with: a thinking model spends its budget thinking before it answers, and with less the answer never comes
 * ("upstream stream ended after thinking without content", owner 2 Dec). A model that does not think still stops when its answer is done.
 */
export const MODEL_CALL_TOKENS_FLOOR = 2048;
