/* Asks the quick model for a person's written picture description, one call at a time, and puts the style after its answer. Nothing is stored. */
import { readDescription } from './describe-request.js';

// A thinking model spends the room before it answers; the limit counts from the call's turn in the queue.
const MAX_TOKENS = 8000;
const TIMEOUT_MS = 90_000;
const STOPPED = Object.freeze({ ok: false, why: 'stopped' });
const stopped = signal => new Promise(resolve => {
    if (signal?.aborted) resolve(STOPPED);
    else signal?.addEventListener?.('abort', () => resolve(STOPPED), { once: true });
});

/**
 * `ask(request)` is the host's model call (sdk.callModel: { ok, text, error }), or answers null when there is none. The returned `jobFor(description)`
 * (mix-prompts.js) gives null without a description, else { key, write(signal) }: `key` changes with anything the text is made from, and write answers
 * { ok: true, positive } or { ok: false, why: 'stopped' | 'missing' | 'empty' | 'body', said? } (`said`: the host's own message), never throwing.
 */
export function createDescriber(ask) {
    let last = Promise.resolve();
    return description => {
        if (!description) return null;
        const { system, prompt, standing, ending } = description;
        const call = async signal => {
            if (signal?.aborted) return STOPPED;
            let answer = null;
            try {
                answer = await ask({ role: 'quick', module: 'npc-state portrait description', system, prompt, maxTokens: MAX_TOKENS, timeoutMs: TIMEOUT_MS, yields: true, signal });
            } catch { /* told as no answer */ }
            if (signal?.aborted) return STOPPED;
            if (!answer?.ok) return { ok: false, why: answer?.error === 'EMPTY' ? 'empty' : 'missing', said: answer?.error === 'EMPTY' ? '' : String(answer?.message ?? '') };
            const read = readDescription(answer.text, { standing });
            return read.ok ? { ok: true, positive: `${read.text} ${ending}` } : read;
        };
        return {
            key: JSON.stringify([system, prompt, ending]),
            write(signal) {
                // (the host takes one call of ours at a time: a new one waits until the stopped one is over)
                const mine = last.then(() => call(signal));
                last = mine;
                return Promise.race([mine, stopped(signal)]);
            },
        };
    };
}
