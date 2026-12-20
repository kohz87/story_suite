// Builds the view modules read, and tells whether a feature is on.

import { headReply } from '../../commands.js';
import { chatMarked, readRecord } from '../../persist/records.js';
import { runQuery } from './run.js';
import { stripBlock, stripStartLine } from '../../capture-parts/strip.js';

/**
 * What modules read (§6): { state (frozen head), query(name, args), settings(id), feature(id), chat:
 * { length, lastUser, lastReply (the narrator's message before that one, the reply the reader answers, without its change blocks or start lines: the story as told), greeting (message 0 as
 * shown when it is not the reader's or a system message, else ''), readers (how many messages are the reader's) } }. `chat`: SillyTavern's chat array (or nothing). `feature(id)`: whether the
 * reader has that feature on (MODULES §F100); false for an id no module declares. `state` and `reply`
 * (optional): another state than the head and the reply it stands for (`tools.reply`), for a Re-read's
 * afterCapture hook, which reads the reply's state after its new story lines (turn.js). `continued`: while a Continue's prompt is built,
 * `{ rules }`, the rule marks of the reply that goes on (its new lines are read under those, a new reply's under every rule); else null.
 * `preview`: true only while the next prompt is merely shown (What's sent): no beforeGenerate hook ran, so what a prelude writes for the
 * reply being written is still the last reply's.
 */
export function makeView({ store, registry, settings, chat = [], active = null, state = store.head(), reply = headReply(store), pendingProofs = null, interactionStop = null, continued = null, preview = false }) {
    const messages = Array.isArray(chat) ? chat : [];
    // (`active`: the timeline's reader of earlier messages, so a faded message of the reader's is not the last one a module sees)
    const seen = active ? active.messages(messages) : messages;
    const lastUser = [...seen].reverse().find(message => message?.is_user);
    const userAt = lastUser ? seen.lastIndexOf(lastUser) : seen.length;
    const lastReply = seen.slice(0, userAt).reverse().find(message => message && !message.is_user && !message.is_system);
    // Message 0 as shown, when it is the story's own: where a start line is read (core/start-line.js).
    const first = messages[0];
    const greeting = first && !first.is_user && !first.is_system ? String(first.mes ?? '') : '';
    return Object.freeze({
        state,
        // How the board fight this reply carries ended (won / fled / lost / open), or null: set only while a reply's prompt is built.
        interactionStop,
        continued,
        preview: preview === true,
        query: (name, args) => runQuery(registry, state, name, args, { receipts: () => store.receipts?.() ?? [], reply, pendingProofs }),
        settings,
        feature: id => featureOn(registry, id),
        // Whether feature `id` or one that replaces it is on (the gear switch counts with the RPG or what stands in for it).
        featureOrReplacement: id => typeof registry?.featureOrReplacementOn === 'function' ? registry.featureOrReplacementOn(id) === true : featureOn(registry, id),
        // Whether the chat is under rule mark `name` (persist/records.js chatMarked): what a static prompt text that follows a rule asks.
        rule: name => chatMarked(messages, name),
        chat: Object.freeze({ length: messages.length, lastUser: String(lastUser?.mes ?? ''), lastReply: stripStartLine(stripBlock(String(lastReply?.mes ?? '')), { first: lastReply === first }), greeting, readers: seen.filter(message => message?.is_user).length }),
        // The state before the reply this view stands for (the one its lines start from), or null: asked by a step that compares the reply with it (the RPG's fight XP).
        before: () => { try { return Number.isInteger(reply?.index) ? store.before?.(reply.index) ?? null : null; } catch { return null; } },
        // The state before the latest reply that was written and captured, or null. During a swipe the new swipe's record may already hold the
        // steps taken before the send, so `before()` (the head carrier's) is not it.
        beforeLatestReply: () => { try { const at = latestReply(seen); return at ? store.before?.(messages.indexOf(at)) ?? null : null; } catch { return null; } },
    });
}

// A captured reply's record carries the marks its first live capture gave it (turn/capture-each.js).
const latestReply = list => list.findLast(message => {
    const record = message && !message.is_user ? readRecord(message) : null;
    return Boolean(record) && (record.reply === true || record.foeCap !== undefined || Array.isArray(record.rules));
});

/** Whether feature `id` is on (registry.featureOn); false for an unknown id or a registry without features. */
export const featureOn = (registry, id) => typeof registry?.featureOn === 'function' && registry.featureOn(id) === true;
