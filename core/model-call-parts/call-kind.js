// What a helper call is called and how much thinking it asks for (one small table, read by profile-override.js).

/** The request header that names a call's kind to the provider (the value is always one of KINDS, never a label). */
export const CALL_HEADER = 'X-Story-Suite-Call';

const KINDS = Object.freeze(['preroll', 'repair', 'safety-net', 'cast', 'arc', 'judge', 'open-events', 'npc-fillin', 'npc-refresh', 'npc-scan', 'npc-relationship', 'other']);

/** The kind of a module call: from the request's `module` (the runtime's helper names, the Director parts) and its `feature`. */
export function callKind({ module = '', feature = '' } = {}) {
    const text = String(module ?? '').toLowerCase();
    if (text.includes('safety net')) return 'safety-net';
    if (text.includes('repair')) return 'repair';
    if (text.includes('pre-roll')) return 'preroll';
    if (text.includes('judge')) return 'judge';
    if (text.includes('open templates')) return 'open-events';
    if (text.includes('cast')) return 'cast';
    if (String(feature ?? '') === 'story-director.arc') return 'arc';
    return 'other';
}

/** The kind of an NPC State call, from the words of its label (a name in the label is never read or sent). */
export function npcCallKind(label) {
    const text = String(label ?? '').toLowerCase();
    if (text.includes('relationship')) return 'npc-relationship';
    if (text.includes('refresh')) return 'npc-refresh';
    if (text.includes('backfill') || text.includes('import') || text.includes('fill')) return 'npc-fillin';
    if (text.includes('scan')) return 'npc-scan';
    return KINDS.includes(text) ? text : 'other';
}

// 'low' for every role for now (8 Dec): the level the helper profiles already use, so no endpoint refuses the word; the quick role can
// take 'min' (sent as 'minimal') once the endpoint is known to accept it.
const QUICK_EFFORT = 'low';

/** The effort a role asks for, in SillyTavern's words ('min' is its lowest): the quick role QUICK_EFFORT, every other call 'low'. */
export const effortFor = role => (role === 'quick' ? QUICK_EFFORT : 'low');
