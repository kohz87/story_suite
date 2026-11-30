/* NPC State's later fill, what it may write (role: fill-later-scope): which of background and personality a record still lacks, and a Refresh answer cut to
   those fields, so the call can change nothing else (the same answer is cut the same way when a replay reads it again). Pure. */

const FIELD_KEYS = Object.freeze({
    background: ['background', 'backgroundState', 'backgroundReason', 'background_state', 'background_reason'],
    personality: ['personality', 'personalityState', 'personalityReason', 'personality_state', 'personality_reason'],
});
// What a row or profile row keeps whatever is asked: who it is, and how the change developed.
const SHARED_KEYS = ['id', 'name', 'present', 'worldActive', 'relationshipImpact', 'relationshipDelta', 'relationshipChangeReason',
    'developmentScale', 'developmentReason', 'development_scale', 'development_reason'];
const EVIDENCE_KEYS = ['evidence', 'profileEvidence', 'profile_evidence', 'observations'];

/** The fields among background and personality that hold no text and that the reader has not locked. */
export function emptyProfileFields(npc) {
    const locked = Array.isArray(npc?.manualProfileFields) ? npc.manualProfileFields : [];
    return Object.keys(FIELD_KEYS).filter(field => !String(npc?.[field] || '').trim() && !locked.includes(field));
}

function cut(row, fields) {
    const keys = new Set([...SHARED_KEYS, ...fields.flatMap(field => FIELD_KEYS[field])]);
    const next = Object.fromEntries(Object.entries(row).filter(([key]) => keys.has(key)));
    for (const key of EVIDENCE_KEYS) {
        if (row[key] && typeof row[key] === 'object' && !Array.isArray(row[key])) next[key] = Object.fromEntries(fields.filter(field => field in row[key]).map(field => [field, row[key][field]]));
    }
    return next;
}

/** Cuts the (already target-scoped) answer in place to `fields`. Returns whether it still says anything about one of them. */
export function narrowToProfileFields(parsed, fields) {
    const rows = (parsed.npcs || []).slice(0, 1).map(row => cut(row, fields));
    const profiles = (Array.isArray(parsed.profileUpdates) ? parsed.profileUpdates : (Array.isArray(parsed.profile_updates) ? parsed.profile_updates : [])).slice(0, 1).map(row => cut(row, fields));
    for (const key of Object.keys(parsed)) delete parsed[key];
    Object.assign(parsed, { npcs: rows, profileUpdates: profiles, keyRelationshipEdges: [] });
    return [...rows, ...profiles].some(row => fields.some(field => String(row[field] || '').trim()));
}
