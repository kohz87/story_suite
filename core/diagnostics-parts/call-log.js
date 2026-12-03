// The model calls of this browser session (owner, 3 Dec: Diagnostics › Model calls, in place of a proxy log): the last MAX_CALLS, each with who
// asked, the connection and model, the limits, how long it took, how it ended, the prompt and the raw answer. Kept in memory only: never saved
// into the chat, never sent anywhere; a reload starts a new list.

export const MAX_CALLS = 100;
const MAX_TEXT = 120_000;
const calls = [];
let seq = 0;

const cut = value => (typeof value === 'string' ? value.slice(0, MAX_TEXT) : '');
const num = value => (Number.isFinite(value) ? Math.round(value) : null);

// The model a connection uses, as SillyTavern says it now (a profile by its name or id, else the chat's own connection); '' when it cannot tell.
function modelOf(profile) {
    try {
        const ctx = globalThis.SillyTavern?.getContext?.();
        if (!ctx) return '';
        if (profile) {
            const found = (ctx.extensionSettings?.connectionManager?.profiles ?? []).find(row => row?.name === profile || row?.id === profile);
            return String(found?.model ?? '');
        }
        return String(ctx.getChatCompletionModel?.() ?? ctx.mainApi ?? '');
    } catch { return ''; }
}

/**
 * Keeps one finished call: `{ who, feature?, profile?, maxTokens?, timeoutMs?, ms, outcome ('ok' | 'empty' | 'timeout' | 'failed' | 'cancelled' | 'busy'),
 * message?, system?, prompt, answer? }`. Never throws.
 */
export function logCall(entry = {}) {
    try {
        const profile = typeof entry.profile === 'string' ? entry.profile : '';
        calls.push({
            id: ++seq, at: Date.now(), who: String(entry.who ?? '') || 'A model call', feature: String(entry.feature ?? ''), profile, model: String(entry.model ?? '') || modelOf(profile),
            maxTokens: num(entry.maxTokens), timeoutMs: num(entry.timeoutMs), ms: num(entry.ms), outcome: String(entry.outcome ?? 'ok'), message: cut(entry.message),
            system: cut(entry.system), prompt: cut(entry.prompt), answer: cut(entry.answer), note: String(entry.note ?? ''),
        });
        if (calls.length > MAX_CALLS) calls.splice(0, calls.length - MAX_CALLS);
    } catch { /* a log that fails changes nothing */ }
}

/** The kept calls, newest first (copies). `clear`: forget them all. */
export function callLog({ clear = false } = {}) {
    if (clear) { calls.length = 0; return []; }
    return calls.map(row => ({ ...row })).reverse();
}
