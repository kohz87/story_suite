// The tracking runner: after each finished reply one model call writes the people notes, thoughts and choices the narrator was not asked for.

import { assistSections, extractBlock, parseChanges, stripBlock, withoutReasoning } from '../../../core/capture.js';
import { isTrackedKind, isTrackedLine } from '../../../core/tracker/kinds.js';
import { itemsTracked, trackerOn, trackerPeople } from '../../../core/tracker/switch.js';
import { BACKGROUND, estimateTokens, normalizeType, withTimeout } from '../common.js';
import { refusedWhy } from '../safety.js';
import { placeLines } from './map.js';
import { movesAllowed, movesWanted } from './moves.js';
import { choicesMissing, choicesPrompt, trackerPrompt } from './prompt.js';

export const TRACKER_TIMEOUT_MS = 90000;
// (a thinking model spends most of this before it writes a line)
const TRACKER_TOKENS = 8000;
const TRACKER_LINES = 60;
const TRACKER_LINES_ITEMS = 100;
const CHOICES_TIMEOUT_MS = 30000;
const WHAT = 'People notes, chatter and choices';
const WHAT_ITEMS = 'Items, mounts, people notes, chatter, choices and map places';

/** The answer's lines of a tracked kind the value wall lets through, and with `things` (the Bag's rows) its moves of things already owned; `map` (map.js) and the reply's own lines `written` turn the scene's new place into its place line; null when it holds no block and no line (not an answer). */
function readAnswer(answer, things = null, map = null, written = []) {
    const text = String(answer ?? '');
    const block = extractBlock(text);
    const { lines } = parseChanges(block ?? text);
    if (block === null && !lines.length) return null;
    const moves = things ? movesAllowed(lines, things) : [];
    const mine = lines.filter(line => (isTrackedKind(line.kind) || moves.includes(line)) && (map || String(line.kind).toLowerCase() !== 'landmark') && !refusedWhy(line, null, { repair: true }));
    return placeLines(mine, map, written).slice(0, itemsTracked() ? TRACKER_LINES_ITEMS : TRACKER_LINES).map(line => line.raw);
}

/**
 * `deps`: { callModel, grammar() (the tracked kinds' lines), meters() (how feelings are written), expecting() (who is known to be with young), chat(), chatId(), persona(), bag(all) (the reader's things, moves.js, or with `all` everyone's, things.js; null: never asked about), map(story) (the scene's place and the places near it, map.js; null: never asked about), log, warn, timer }.
 * Returns { afterReply(reply) }: runs once per reply and swipe; a failed call is told on the reply and asked again by Re-read. Never throws.
 */
export function createTracker({ callModel, grammar, meters = () => '', expecting = () => [], bag = () => null, map = () => null, chat = () => [], chatId, persona = () => '', log, warn, timer, timeoutMs = TRACKER_TIMEOUT_MS }) {
    const done = new Set();

    function note(outcome, entry) {
        let id = '';
        try { id = String(chatId?.() ?? ''); } catch { id = ''; }
        log.add({ helper: 'tracker', outcome, chat: id, ...entry });
    }

    /** The choices the first answer left out, asked for once on their own; a failure is only noted (the notes are already saved). */
    async function askChoices(reply, at, input) {
        try {
            const answer = await withTimeout(() => callModel(choicesPrompt(input), { maxTokens: TRACKER_TOKENS, role: 'tracker', helper: 'tracker' }), Math.min(timeoutMs, CHOICES_TIMEOUT_MS), timer);
            const lines = (readAnswer(answer) ?? []).filter(line => !choicesMissing(input.grammar, [line]));
            note(lines.length ? 'choices' : 'no choices', { ...at, lines: lines.length });
            return lines.length ? await reply.capture(lines.join('\n'), at, { assist: true, tracker: true }) ?? null : null;
        } catch (error) {
            note('no choices', { ...at, message: error?.message ?? String(error) });
            return null;
        }
    }

    function ownThings(all = false) {
        try { return bag(all) ?? null; } catch { return null; }
    }

    function knownYoung() {
        try { return expecting() ?? []; } catch { return []; }
    }

    function theMap(story) {
        try { return map(story) ?? null; } catch { return null; }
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
        const raw = [...parseChanges(extractBlock(mes) ?? '').lines.map(line => line.raw), ...stored.now, ...stored.next];
        // (with the items its own, it is shown the coin and place lines too: they say what was paid for and where the scene went)
        const written = raw.filter(line => isTrackedLine(line) || (itemsTracked() && /^\s*(?:[+-]\s*coin|[~+]\s*place)\b/i.test(line)));
        // A Re-read asks only for a reply that has none of these lines yet (its call failed).
        if (type === 'reread' && raw.some(isTrackedLine)) return null;
        const key = `${chatId?.() ?? ''}|${index}|${at.swipe}|${reply.sid ?? ''}|${type === 'continue' ? story.length : ''}`;
        if (done.has(key)) return null;
        done.add(key);
        const failed = async (outcome, message) => {
            done.delete(key);
            note(outcome, { ...at, message });
            warn(`${itemsTracked() ? 'the items, mounts and people notes' : 'the people notes'} were not written: ${message}`);
            return await reply.capture('', at, { assist: true, tracker: true, refused: [{ line: itemsTracked() ? WHAT_ITEMS : WHAT, why: `the tracking model did not write them (${message}); Re-read this reply to ask again` }] }) ?? null;
        };
        try {
            const people = trackerPeople() ?? {};
            const before = (chat() ?? []).slice(0, index).findLast(message => message && !message.is_system);
            // (a reply that wrote an item line, itself or by a repair, has said what moved)
            const all = itemsTracked() ? ownThings(true) : null;
            const things = all ? null : ownThings();
            const around = all ? theMap(story) : null;
            const input = {
                story, written, things: movesWanted(raw, things) ? things : null, all, map: around, message: before?.is_user ? before.mes : '', persona: persona(),
                rules: people.rules, context: people.context, dossiers: people.dossiers, meters: people.rules ? meters() : '', grammar: grammar(), expecting: knownYoung(),
            };
            const prompt = trackerPrompt(input);
            let answer;
            try {
                answer = await withTimeout(() => callModel(prompt, { maxTokens: TRACKER_TOKENS, role: 'tracker', helper: 'tracker' }), timeoutMs, timer);
            } catch (error) {
                return await failed(error?.code === 'TIMEOUT' ? 'timeout' : 'failed', error?.message ?? String(error));
            }
            const lines = readAnswer(answer, input.things, around, raw);
            if (lines === null) return await failed('unreadable', 'its answer held no change lines');
            note(lines.length ? 'lines' : 'nothing', { ...at, lines: lines.length, tokens: estimateTokens(prompt) });
            const saved = lines.length ? await reply.capture(lines.join('\n'), at, { assist: true, tracker: true }) ?? null : null;
            if (saved?.dropped || !choicesMissing(input.grammar, [...written, ...lines])) return saved;
            return await askChoices(reply, at, input) ?? saved;
        } catch (error) {
            done.delete(key);
            note('failed', { ...at, message: error?.message ?? String(error) });
            return null;
        }
    }

    return { afterReply };
}
