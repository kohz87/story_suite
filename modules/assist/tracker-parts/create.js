// The tracking runner: after each finished reply one model call writes the people notes, thoughts and choices the narrator was not asked for.

import { assistSections, extractBlock, parseChanges, stripBlock, withoutReasoning } from '../../../core/capture.js';
import { isTrackedKind, isTrackedLine } from '../../../core/tracker/kinds.js';
import { trackerOn, trackerPeople } from '../../../core/tracker/switch.js';
import { BACKGROUND, estimateTokens, normalizeType, withTimeout } from '../common.js';
import { refusedWhy } from '../safety.js';
import { trackerPrompt } from './prompt.js';

export const TRACKER_TIMEOUT_MS = 90000;
// (a thinking model spends most of this before it writes a line)
const TRACKER_TOKENS = 8000;
const TRACKER_LINES = 60;
const WHAT = 'People notes, chatter and choices';

/** The answer's lines of a tracked kind the value wall lets through; null when it holds no block and no line (not an answer). */
function readAnswer(answer) {
    const text = String(answer ?? '');
    const block = extractBlock(text);
    const { lines } = parseChanges(block ?? text);
    if (block === null && !lines.length) return null;
    return lines.filter(line => isTrackedKind(line.kind) && !refusedWhy(line, null, { repair: true })).slice(0, TRACKER_LINES).map(line => line.raw);
}

/**
 * `deps`: { callModel, grammar() (the tracked kinds' lines), meters() (how feelings are written), chat(), chatId(), persona(), log, warn, timer }.
 * Returns { afterReply(reply) }: runs once per reply and swipe; a failed call is told on the reply and asked again by Re-read. Never throws.
 */
export function createTracker({ callModel, grammar, meters = () => '', chat = () => [], chatId, persona = () => '', log, warn, timer, timeoutMs = TRACKER_TIMEOUT_MS }) {
    const done = new Set();

    function note(outcome, entry) {
        let id = '';
        try { id = String(chatId?.() ?? ''); } catch { id = ''; }
        log.add({ helper: 'tracker', outcome, chat: id, ...entry });
    }

    async function afterReply(reply = {}) {
        if (!trackerOn()) return null;
        const type = normalizeType(reply.type);
        const index = Number(reply.index);
        if (BACKGROUND.includes(type) || !Number.isInteger(index) || index < 0 || typeof reply.capture !== 'function') return null;
        const at = { index, swipe: Number.isInteger(reply.swipe) ? reply.swipe : 0 };
        const mes = String(reply.mes ?? '');
        const story = stripBlock(withoutReasoning(mes)).trim();
        if (!story) return null;
        const stored = assistSections(mes);
        const written = [...parseChanges(extractBlock(mes) ?? '').lines.map(line => line.raw), ...stored.now, ...stored.next].filter(isTrackedLine);
        // A Re-read asks only for a reply that has none of these lines yet (its call failed).
        if (type === 'reread' && written.length) return null;
        const key = `${chatId?.() ?? ''}|${index}|${at.swipe}|${reply.sid ?? ''}|${type === 'continue' ? story.length : ''}`;
        if (done.has(key)) return null;
        done.add(key);
        const failed = async (outcome, message) => {
            done.delete(key);
            note(outcome, { ...at, message });
            warn(`the people notes were not written: ${message}`);
            return await reply.capture('', at, { assist: true, tracker: true, refused: [{ line: WHAT, why: `the tracking model did not write them (${message}); Re-read this reply to ask again` }] }) ?? null;
        };
        try {
            const people = trackerPeople() ?? {};
            const before = (chat() ?? []).slice(0, index).findLast(message => message && !message.is_system);
            const prompt = trackerPrompt({
                story, written, message: before?.is_user ? before.mes : '', persona: persona(),
                rules: people.rules, context: people.context, dossiers: people.dossiers, meters: people.rules ? meters() : '', grammar: grammar(),
            });
            let answer;
            try {
                answer = await withTimeout(() => callModel(prompt, { maxTokens: TRACKER_TOKENS, role: 'tracker', helper: 'tracker' }), timeoutMs, timer);
            } catch (error) {
                return await failed(error?.code === 'TIMEOUT' ? 'timeout' : 'failed', error?.message ?? String(error));
            }
            const lines = readAnswer(answer);
            if (lines === null) return await failed('unreadable', 'its answer held no change lines');
            note(lines.length ? 'lines' : 'nothing', { ...at, lines: lines.length, tokens: estimateTokens(prompt) });
            return lines.length ? await reply.capture(lines.join('\n'), at, { assist: true, tracker: true }) ?? null : null;
        } catch (error) {
            done.delete(key);
            note('failed', { ...at, message: error?.message ?? String(error) });
            return null;
        }
    }

    return { afterReply };
}
