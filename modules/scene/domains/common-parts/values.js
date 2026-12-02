// Plain-value helpers: the owner pattern, the plain-object test and a deep copy. Pure.

// The party, an actor ID (`ac_` + 8 base36, as check.js's RECORD_ID) or a person of NPC State (`npc_…`, a companion who carries things).
export const OWNER_RE = /^(?:party|ac_[0-9a-z]{8}|npc_[\p{L}\p{N}_-]{1,100})$/u;

export const isPlainObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export const clone = value => JSON.parse(JSON.stringify(value));
