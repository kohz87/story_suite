// Story Suite v2: the `chatStart` step, before any `beforeGenerate` hook: what the chat's first reply has to start from (the greeting's start line: the
// clock and the scene's place), so every beforeGenerate hook plans on it. Every `chatStart(view, info)` is asked on the same view and answers
// `{ commands?, problems? }`; their commands are then committed as `system` receipts that the bus marks `ctx.chatStart`, the clock's before the others:
// when a clock command is refused, the rest of the answers are dropped, so a start is never half applied. With no clock command asked, the rest go.

import { CLOCK_COMMANDS } from '../timeline/boundary.js';
import { TIMED_OUT, within } from './text.js';
import { takeBackStart } from './start-takeback.js';

// A swipe of a reply written before the rule: while the new swipe is empty, view.rule finds no record of the reply and takes the chat for a new one
// (persist chatMarked), so the records of the swipes it already has decide.
const swipedUnmarked = (type, message) => type === 'swipe' && (message?.swipe_info ?? []).some(slot => {
    const record = slot?.extra?.storySuite;
    // (a captured reply's record, as sdk/queries-parts/view.js latestReply knows one)
    const captured = Boolean(record) && (record.reply === true || record.foeCap !== undefined || Array.isArray(record.rules));
    return captured && !(Array.isArray(record.rules) && record.rules.includes('greetingStart'));
});

/**
 * Runs the step for one reply. `info` is what beforeGenerate is told (`{ type, dryRun, commit, again, writesGreeting }`); a reply that does not commit
 * runs nothing. Each hook has its own time limit (`hookTimeout`). A start made from an earlier text of the greeting's line is first taken back
 * (start-takeback.js; the hooks are then told `restart`). → true when the record changed.
 */
export async function runChatStart({ registry, view, bus, events, problem, hookTimeout, chat, store }, info) {
    if (info.commit !== true || swipedUnmarked(info.type, chat?.at(-1))) return false;
    const hooks = registry.hookEntries('chatStart');
    if (!hooks.length) return false;
    const restart = takeBackStart({ store, view, chat, problem }, info);
    const asking = restart ? { ...info, restart } : info;
    const now = view();
    const asked = [];
    for (const { moduleId, fn } of hooks) {
        const limit = hookTimeout(fn);
        let out;
        try { out = await within(fn(now, asking), limit); } catch (error) {
            problem({ module: moduleId, code: 'FAILED', message: `chatStart failed: ${error?.message ?? error}` });
            continue;
        }
        if (out === TIMED_OUT) {
            problem({ module: moduleId, code: 'TIMEOUT', message: `chatStart did not answer within ${limit / 1000} s; the chat started without it.` });
            continue;
        }
        for (const entry of Array.isArray(out?.problems) ? out.problems : []) problem({ module: moduleId, code: entry.code, message: entry.message });
        for (const command of Array.isArray(out?.commands) ? out.commands : []) asked.push({ moduleId, command });
    }
    let committed = restart;
    let clockRefused = false;
    const isClock = ({ command }) => CLOCK_COMMANDS.includes(command?.type);
    for (const entry of [...asked.filter(isClock), ...asked.filter(other => !isClock(other))]) {
        if (clockRefused && !isClock(entry)) break;
        const { moduleId, command } = entry;
        const result = await bus.command(command?.type, command?.payload ?? {}, { cause: 'system', chatStart: true });
        if (!result?.ok && isClock(entry)) clockRefused = true;
        if (result?.ok) {
            committed = true;
            events?.emit('committed', { receipt: result.receipt });
        } else problem({ module: moduleId, code: result?.code ?? 'FAILED', message: `The cue "${command?.type}" was not committed: ${result?.message ?? 'unknown error'}` });
    }
    return committed;
}
