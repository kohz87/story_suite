// The death check (owner, 16 Dec: "both"): after a reply that names a living person beside a death word and writes no line for them
// (flags.js), one quick call asks who died. A sure death is written as that reply's own `~ npc Name | died` line through the host's
// safety-net capture (kept in the reply's hidden <Changes-assist> block, so a swipe, a delete, a Re-read and a reload decide it the
// same way and never ask the model again); anyone it is unsure of, or everyone flagged when the call fails or the check is off,
// becomes a question on the People page (asks.js). The reply never waits for it.
import { deathFlags } from './flags.js';
import { DEATH_SYSTEM, deathPrompt, readDeathAnswer } from './ask.js';
import { addDeathAsks } from './asks.js';
import { FEATURE_DEATH_CHECK } from '../meters/npc-meters-config-parts/feature-ids-more.js';

// The quick model may think first (side calls need room and time): 2048 tokens, 45 s.
export const DEATH_TOKENS = 2048;
export const DEATH_TIMEOUT_MS = 45000;
const TRIES = 3;
const WAIT_MS = 2000;
// Replies the check never reads: a Continue's text was read with its reply, a Re-read reads the stored lines, background writes are not story.
const SKIP = new Set(['continue', 'reread', 'quiet', 'impersonate']);

/**
 * `deps`: ask(request) → the host's callModel answer { ok, text, error }; people() → people.list rows; chat() → SillyTavern's context (the
 * questions' store; null: none kept); wait(ms) → a promise (retries while NPC State's own call is in flight). Returns { afterReply(reply) },
 * the host's afterReply hook: resolves to the capture's answer, or null when nothing was written. Never throws.
 */
export function createDeathCheck({ ask, people, chat = () => null, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
    const done = new Set();
    async function call(request) {
        let out = null;
        for (let tries = 0; tries < TRIES; tries += 1) {
            try { out = await ask(request); } catch { out = null; }
            if (out?.error !== 'BUSY') break;
            await wait(WAIT_MS);
        }
        return out;
    }
    async function afterReply(reply = {}) {
        try {
            const index = Number(reply.index);
            // (a reply with no block: the repair writes it, and NPC State's own scan reads such a reply; the Problems row about it stays)
            if (!Number.isInteger(index) || index < 1 || reply.missing === true || SKIP.has(String(reply.type ?? '').toLowerCase())) return null;
            let rows = null;
            try { rows = people(); } catch { rows = null; }
            const flags = deathFlags(reply.mes, rows, reply.lines);
            const swipe = Number.isInteger(reply.swipe) ? reply.swipe : 0;
            // Once per reply record (a reply with no record ID is not remembered: it is asked about each time it comes).
            const key = typeof reply.sid === 'string' && reply.sid ? `${index}|${swipe}|${reply.sid}` : null;
            if (!flags.length || (key && done.has(key))) return null;
            if (done.size > 500) done.clear();
            if (key) done.add(key);
            const out = await call({ feature: FEATURE_DEATH_CHECK, role: 'quick', system: DEATH_SYSTEM, prompt: deathPrompt(flags), maxTokens: DEATH_TOKENS, timeoutMs: DEATH_TIMEOUT_MS, yields: true });
            const verdicts = out?.ok ? readDeathAnswer(out.text, flags) : flags.map(flag => ({ id: flag.id, name: flag.name, verdict: 'unsure', how: '' }));
            const dead = verdicts.filter(item => item.verdict === 'dead');
            let result = null;
            if (dead.length && typeof reply.capture === 'function') {
                // `read: check` marks the line as the check's (death.js: it never counts as the reader's own kill for practice).
                const lines = dead.map(item => `~ npc ${item.name} | died | how: ${item.how || 'Died in the story.'} | read: check`);
                try { result = await reply.capture(lines.join('\n'), { index, swipe }, { assist: true }); } catch { result = null; }
            }
            // A death the store does not hold now (the next reply came first, the line was refused or kept for the next reply) is asked about
            // too; a question whose reply was swiped or deleted meanwhile is never shown (ui/select/death-asks.js), and one whose death lands later closes.
            let after = null;
            try { after = people(); } catch { after = null; }
            const deadNow = new Set((Array.isArray(after) ? after : []).filter(row => row?.lifeState === 'deceased').map(row => row.id));
            const unsure = verdicts.filter(item => item.verdict === 'unsure' || (item.verdict === 'dead' && !deadNow.has(item.id)));
            if (unsure.length) addDeathAsks(chat, unsure.map(item => ({ id: item.id, name: item.name, index, sid: typeof reply.sid === 'string' ? reply.sid : null })));
            return result;
        } catch {
            return null;
        }
    }
    return { afterReply };
}
