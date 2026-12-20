// The model calls of this browser session (owner, 3 Dec: Diagnostics › Model calls, in place of a proxy log): the last MAX_CALLS, each with who
// asked, the connection and model, the limits, how long it took, how it ended, the prompt and the raw answer. Kept in memory only: never saved
// into the chat, never sent anywhere; a reload starts a new list.

const MAX_CALLS = 100;
const MAX_TEXT = 120_000;
const calls = [];
let seq = 0;
// What hides hidden notes in a text: (text, field) → text, given by the host from the modules' `hooks.redactCalls` (setCallRedactor). A text is
// hidden before it is cut to MAX_TEXT, and one the hider cannot read is shown as NOT_SHOWN, never as it came.
let redactor = null;
const NOT_SHOWN = '(not shown)';

/** The function that hides hidden notes in a logged text, `(text, field) → text` (field: system, prompt, answer, message or note); null for none. */
export function setCallRedactor(fn) { redactor = typeof fn === 'function' ? fn : null; }

const cut = value => (typeof value === 'string' ? value.slice(0, MAX_TEXT) : '');
function shown(value, field) {
    if (typeof value !== 'string' || !value || !redactor) return value;
    try {
        const out = redactor(value, field);
        return typeof out === 'string' ? out : NOT_SHOWN;
    } catch { return NOT_SHOWN; }
}
/** `text` as the reader may read it elsewhere (Problems, the Inspector, "Not used"): through the same hider, each time it is shown; the stored text is not changed. A hider that fails shows "(not shown)". */
export function hideForView(text) { return typeof text === 'string' && text ? shown(text, 'note') : text; }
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
            maxTokens: num(entry.maxTokens), timeoutMs: num(entry.timeoutMs), ms: num(entry.ms), outcome: String(entry.outcome ?? 'ok'), message: cut(shown(entry.message, 'message')),
            system: cut(shown(entry.system, 'system')), prompt: cut(shown(entry.prompt, 'prompt')), answer: cut(shown(entry.answer, 'answer')), note: String(shown(String(entry.note ?? ''), 'note')),
        });
        if (calls.length > MAX_CALLS) calls.splice(0, calls.length - MAX_CALLS);
    } catch { /* a log that fails changes nothing */ }
}

/** The kept calls, newest first (copies). `clear`: forget them all. */
export function callLog({ clear = false } = {}) {
    if (clear) { calls.length = 0; return []; }
    return calls.map(row => ({ ...row })).reverse();
}
