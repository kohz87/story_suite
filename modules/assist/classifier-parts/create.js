// The classifier runner: its answer size, the tail line that goes with a pre-roll and the factory that asks the model.

import { BACKGROUND, SETTING, TIMEOUT_MS, estimateTokens, hashText, normalizeType, withTimeout } from '../common.js';
import { CHECK_KIND, PRECHECK } from './names.js';
import { classifierPrompt } from './prompt.js';
import { parseClassifierAnswer } from './answer.js';
import { partyOf } from './party.js';
import { sceneOf } from './scene-line.js';
import { claimed } from './precheck.js';

// (the answer is a line or two, but a thinking model spends its budget on thinking first: with 60 it "ended after thinking without content", and 1024 failed at the proxy; 13 Dec: empty answers again at 2048 for a message with many tries, so it may use the most a model call may ask)
export const ANSWER_TOKENS = 8000;

// The tail line that goes with a pre-roll: the static instruction asks for a check line on every
// uncertain action (F16), so the reply is told this one is done. Worded so it holds even when the
// pre-roll could not be committed.
export const ROLLED_LINE = 'If [Happened] already shows a check for the reader\'s latest attempt, tell that result in the scene and write no new check line for it.';

// The line that goes with a pre-roll under the rule mark rollChain (owner's wording, 5 Dec): [Happened] numbers its rolls.
export const CHAIN_LINE = '[Happened] numbers the rolls made for the reader\'s message. Tell the message in order, each rolled try as its roll says, even where the message wrote another ending, and write no new check line for those tries. After a failure, go on to the next try only if it still makes sense; if it cannot, or the reader would now want to choose, stop there and write `- check <number> — not reached` for each roll left untold.';

/**
 * The classifier. `deps`: { callModel(prompt, { maxTokens, profile }) → text, settings(view) → the
 * module's settings, chat() → SillyTavern's chat array, chatId() → the open chat's id,
 * hasKind(kind) → whether a module keeps that change-line kind, skip.peek() → whether the reader chose "Send without the RPG for now" (no dice for the next reply), log (createRunLog), warn(text),
 * timeoutMs, timer }. Returns { beforeGenerate(view, info?) }.
 */
export function createClassifier({ callModel, settings, chat, chatId, hasKind, log, warn, timeoutMs = TIMEOUT_MS, timer, skip: noDice = { peek: () => false } }) {
    // Messages already asked about in this session, by chat, key and the skills the prompt listed, so a swipe or a regenerate never asks
    // again, but a reader who has added a skill since is asked about anew. A call that timed out, failed or came back unreadable is
    // forgotten (owner, 21 Dec: a rerun after a time-out stopped at the dice every time), so the rerun asks again.
    const asked = new Map();
    // Messages sent with "Send without the RPG for now", by chat and key: their swipes stay quiet whatever the skills are now.
    const quiet = new Set();

    function note(outcome, entry = {}) {
        const item = log.add({ helper: 'classifier', outcome, ...entry });
        if (['failed', 'timeout', 'unreadable'].includes(outcome)) warn(`the pre-roll check was skipped: ${entry.message}`);
        return item;
    }

    /**
     * beforeGenerate(view, info?): { lines, commands: [{ type: 'assist.precheck', payload }] } when the
     * reader's new message holds uncertain attempts, else null. `info.type` (when the host passes it) is
     * the generation type. A swipe or regeneration reuses a successful classification, but rolls anew
     * when the old reply's claim was retracted.
     */
    async function beforeGenerate(view, info = {}) {
        const values = settings(view);
        if (values?.[SETTING.classifier] !== true) return null;
        const type = normalizeType(info?.type);
        if (BACKGROUND.includes(type) || !['normal', 'regenerate', 'swipe'].includes(type)) return null;
        // A swipe reuses the reader message before its reply; a Continue never prepares a roll.
        const messages = chat() ?? [];
        const index = type === 'swipe' ? messages.length - 2 : messages.length - 1;
        const last = messages[index];
        if (!last?.is_user) return null;
        const text = String(last.mes ?? '').trim();
        if (!text) return null;
        const key = `${index}-${hashText(text)}`;
        const base = `${chatId() ?? ''}|${key}`;
        if (claimed(view?.state, key)) {
            return null;
        }
        // "Send without the RPG for now" promises no dice: no model call and no roll. The message is remembered as asked, so the swipe of that
        // reply (the flag is gone by then) stays as quiet as the send was.
        if (type === 'normal' && noDice.peek()) {
            quiet.add(base);
            return null;
        }
        if (quiet.has(base)) return null;
        if (!hasKind(CHECK_KIND)) {
            note('skipped', { key, message: 'no module keeps checks' });
            return null;
        }
        // (rankFromTwo, skillsPass, normalWord, rollTeaches, rankTasks and rollChain: the checks read today's numbers and rules; a pre-roll stored before a mark keeps the old ones on Re-read)
        const prepared = lines => ({ lines: [CHAIN_LINE], commands: [{ type: PRECHECK, payload: { key, lines, rollChain: true, rankFromTwo: true, skillsPass: true, normalWord: true, rollTeaches: true, rankTasks: true } }] });
        // The reader's own skills, so a check names one when it fits (its rank, gear and practice then count).
        let skills = [];
        try { skills = (view?.query?.('skills.list', {}) ?? []).map(row => String(row?.name ?? '').trim()).filter(Boolean).slice(0, 40); } catch { skills = []; }
        // (the lasting note, so a strength that is always on counts without being named)
        let always = '';
        try { always = String(view?.query?.('scene.you', {})?.always ?? ''); } catch { always = ''; }
        const { companions, readerNames } = partyOf(view);
        const memo = `${base}|${hashText(JSON.stringify([skills, companions, always]))}`;
        if (asked.has(memo)) return asked.get(memo) ? prepared(asked.get(memo)) : null;
        asked.set(memo, null);
        const prompt = classifierPrompt(text, skills, companions, sceneOf(view, messages, index), always);
        let answer;
        try {
            answer = await withTimeout(() => callModel(prompt, { maxTokens: ANSWER_TOKENS, role: 'quick' }), timeoutMs, timer);
        } catch (error) {
            asked.delete(memo);
            note(error?.code === 'TIMEOUT' ? 'timeout' : 'failed', { key, message: error?.message ?? String(error) });
            return null;
        }
        const parsed = parseClassifierAnswer(answer, { readerNames, companions: companions.map(person => person.name) });
        if (parsed.none) {
            note('none', { key, tokens: estimateTokens(prompt) });
            return null;
        }
        if (parsed.error) {
            asked.delete(memo);
            note('unreadable', { key, message: `the model's answer was not used: ${parsed.error}` });
            return null;
        }
        // (a who naming nobody travelling here is dropped, so the reply is never told of rolls that were not made)
        const here = new Set(companions.map(person => person.name.toLowerCase()));
        parsed.lines = parsed.lines.filter(line => !line.labels.who || here.has(line.labels.who.trim().toLowerCase()));
        if (!parsed.lines.length) {
            note('none', { key, tokens: estimateTokens(prompt) });
            return null;
        }
        note('check', { key, line: parsed.lines.map(line => line.raw).join(' / '), tokens: estimateTokens(prompt) });
        asked.set(memo, parsed.lines);
        return prepared(parsed.lines);
    }

    return { beforeGenerate };
}
