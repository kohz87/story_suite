// After a reply, with "Let people tell their secrets" on: asks the background model for one made-up secret for someone the story has met, and stores it as an op on the
// reply the call ran after (`director.notebook.made`). Never on the reply path: the hook answers at once and the call runs beside it. One call a reply; never twice for the
// same reply and person (a swipe does not ask again); a failure or a bad answer lets the person rest, and two end it for the session; a store refused because a
// newer reply came (STALE) lets them rest and is no failure.

import { stripBlock, withoutReasoning } from '../../../core/capture.js';
import { personaName } from '../../time/tracker/initiative.js';
import { readNotebookAnswer } from './answer.js';
import { REST_REPLIES, pickPerson, replyEligible } from './due.js';
import { NOTEBOOK_SYSTEM, notebookPrompt } from './prompt.js';

export const MODULE = 'story-director notebook';
export const NOTEBOOK_TOKENS = 1500;
export const NOTEBOOK_TIMEOUT_MS = 45000;
const DONE_MAX = 200;

const asked = (tools, name, args) => { try { return tools?.query?.(name, args) ?? null; } catch { return null; } };

// The last two replies' story text, change blocks removed (the reply itself is `reply.mes`; the one before it is the chat's nearest earlier reply).
function recentStory(reply, chat) {
    const list = Array.isArray(chat) ? chat : [];
    const before = list.slice(0, reply.index).filter(row => row && row.is_user !== true && row.is_system !== true && typeof row.mes === 'string').at(-1);
    return [before?.mes, reply.mes].filter(text => typeof text === 'string')
        .map(text => stripBlock(withoutReasoning(text)).trim()).filter(Boolean).join('\n\n');
}

/**
 * `{ afterReply(tools, reply), idle(), busy(), stats() }`. `tools`: { settings(), query(name, args), command(type, payload, options), model: { callModel, chat, substitute } } (the Director's,
 * module/create.js). `afterReply` resolves null at once; `idle()` waits for the call it started (tests); `stats()` → { calls, stored, failed } (Diagnostics counts).
 */
export function createCallHook() {
    const done = new Set();
    const fails = new Map();
    const counts = { calls: 0, stored: 0, failed: 0 };
    let tick = 0;
    let running = null;

    // (`failed` false: the head moved, which is no failure: the rest alone)
    const rest = (person, failed = true) => {
        if (failed) counts.failed += 1;
        fails.set(person, { count: (fails.get(person)?.count ?? 0) + (failed ? 1 : 0), until: tick + REST_REPLIES });
    };

    async function run(reply, tools, row) {
        const model = tools.model;
        const dossier = asked(tools, 'npc.dossier', { name: row.name }) ?? {};
        const subst = text => { try { return model.substitute?.(text) ?? text; } catch { return text; } };
        // (the made-up secrets already in the story, so the new one is of another kind)
        const others = (asked(tools, 'director.notebook.texts', {}) ?? []).map(item => item?.text);
        const prompt = subst(notebookPrompt({ person: { ...dossier, name: row.name }, persona: personaName() || subst('{{user}}'), story: recentStory(reply, model.chat?.()), others }));
        counts.calls += 1;
        let out = null;
        try { out = await model.callModel({ role: 'background', module: MODULE, system: subst(NOTEBOOK_SYSTEM), prompt, maxTokens: NOTEBOOK_TOKENS, timeoutMs: NOTEBOOK_TIMEOUT_MS, yields: true }); } catch { out = null; }
        const made = out?.ok ? readNotebookAnswer(out.text, row.name) : null;
        if (!made) return rest(row.person);
        let stored = null;
        try { stored = await tools.command('director.notebook.made', { sid: reply.sid, person: row.person, ...made }, { background: true }); } catch { stored = null; }
        if (stored?.ok === false || stored === null) return rest(row.person, stored?.code !== 'STALE');   // (the head moved, or the store refused: the secret is not kept)
        counts.stored += 1;
        return undefined;
    }

    function afterReply(tools, reply) {
        try {
            if (!tools?.model || typeof tools.model.callModel !== 'function' || tools.settings?.()?.on !== true || !replyEligible(reply) || running) return Promise.resolve(null);
            tick += 1;
            const row = pickPerson(asked(tools, 'director.notebook.due', {}), { index: reply.index, done, fails, tick });
            if (!row) return Promise.resolve(null);
            if (done.size > DONE_MAX) done.clear();
            done.add(`${reply.index}|${row.person}`);
            running = run(reply, tools, row).catch(() => rest(row.person)).finally(() => { running = null; });
        } catch { /* nothing is asked of this reply */ }
        return Promise.resolve(null);
    }
    // (`wanted(settings)`, the part's settings reader: with the switch off the host does not run it at all; module/create.js)
    afterReply.wanted = settings => settings?.()?.on === true;
    return { afterReply, idle: () => running ?? Promise.resolve(), busy: () => running !== null, stats: () => ({ ...counts }) };
}
