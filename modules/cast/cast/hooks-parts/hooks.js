// Story Director v2, part **cast**: creating the `afterReceive`, `beforeGenerate`, and `afterCapture` cast hooks.

import { applyAdvance, applyJourney, applyMeet, applyRumor, applySync, planSync, syncEmpty, syncPayload } from '../apply.js';
import { sha256 } from '../../../world/hash.js';
import { personaName } from '../../../time/tracker/initiative.js';
import { cueLines, hereLine, pinned } from '../note.js';
import { cutPoints, isInt, isMet, slotOf } from '../domain.js';
import { ask, fightOn, linksOf, packName, partyPlace, presentKeys, roadsOf, seenKeys } from '../entries.js';
import { MAX_PEOPLE_ASKED, MAX_SOUGHT, MAX_TOKENS, castRequest, readCast, touches } from '../plan.js';
import { kindWords } from '../sought.js';
import { CALL_MS, FEATURE, castOn } from '../settings.js';
import { bothRequest, splitBoth } from '../plan-parts/both.js';
import { callOnce } from '../plan-parts/call-once.js';
import { readyPlan } from '../plan-parts/ready.js';
import { askedAbout, batchKey, chooseMeetings, chooseRumor, dueMove, feltKeys, fingerprint, judgeKey, meetingAt, metInTheStory, moveReach, movable, paceOf, placedOf, refsOf, seekable, sortComes, unshown } from '../world.js';
import { copyOf, frameOf, placesOf, queryOf } from './frame.js';
import { holdsBack } from '../entries-parts/born.js';
import { regionName, whereText } from './where-text.js';
import { recentStory, shownText, soughtTexts } from './text.js';
import { basedView, keepsBase, pullsFree } from '../world-parts/bases.js';
import { storyBases } from '../world-parts/story-bases.js';
import { worldEventsOn } from '../../../world/chronicle/conditions/feature.js';

// The chat's messages as the part's view gives them (null when it cannot): a meeting finds its reply in them (S2PA B6).
const chatOf = view => { try { return typeof view?.story?.chat === 'function' ? view.story.chat() : null; } catch { return null; } };

const REPLY_TYPES = new Set(['normal', 'regenerate', 'swipe']);
const normalizeType = type => String(type ?? 'normal').toLowerCase();
const byStory = message => Boolean(message) && !message.is_user && !message.is_system;

/** The chat as it stands for the reply being written: a reply being swiped or redone is not part of it. */
const baseOf = (chat, type) => {
    const list = Array.isArray(chat) ? chat : [];
    return list.length && byStory(list.at(-1)) && (type === 'swipe' || type === 'regenerate') ? list.slice(0, -1) : list;
};

/** The chat as the last reply left it (what `afterReceive` saw): the reader's message that came after the last reply is not part of it. */
const afterReply = chat => {
    const list = Array.isArray(chat) ? chat : [];
    const last = list.findLastIndex(byStory);
    return last < 0 ? [] : list.slice(0, last + 1);
};

const soughtKey = (print, texts) => `sought|${print}|${sha256(`${texts.reader}\u0000${texts.reply}`).slice(0, 12)}`;

// Whether a reply still to come can read the answer under `key`: a reply reads what was asked after the last reply or the one before it.
const soughtReadable = (chat, print, key) => {
    if (!Array.isArray(chat)) return true;
    const latest = afterReply(chat);
    return [latest, afterReply(latest.slice(0, -1))].some(story => {
        const texts = soughtTexts(story);
        return Boolean(texts) && soughtKey(print, texts) === key;
    });
};

function chatId() {
    try {
        const id = globalThis.SillyTavern?.getContext?.()?.getCurrentChatId?.();
        return typeof id === 'string' ? id : '';
    } catch {
        return '';
    }
}

const elapsedText = (from, to) => {
    const minutes = to - from;
    if (minutes >= 1440 * 0.75) {
        const days = Math.max(1, Math.round(minutes / 1440));
        return `${days} day${days === 1 ? '' : 's'}`;
    }
    const hours = Math.max(1, Math.round(minutes / 60));
    return `${hours} hour${hours === 1 ? '' : 's'}`;
};

/** The line the reply a planner call failed for is told (through the problem channel of the hook's answer). */
export const PLAN_FAILED = Object.freeze({ code: 'CAST_PLAN_FAILED', message: 'cast planner failed for this reply' });
const failedPlan = entry => entry?.status === 'failed' || (entry?.status === 'done' && entry.result?.ok === false);
// A failure belongs to the reply it was first told on (a swipe of that reply has the same `at` and is told again); later replies plan normally.
const toldHere = (entry, at) => {
    if (!failedPlan(entry)) return false;
    entry.toldAt ??= at ?? -1;
    return entry.toldAt === (at ?? -1);
};

// {{user}} / {{char}} in a planner prompt are filled with the names, as the arc planner's are (the chat's host does it; none given: the text as it is).
const filled = (model, text) => (typeof model?.substitute === 'function' ? model.substitute(text) : text);
// A planner call runs in the background (`yields`): a call the reply waits on does not queue behind it, and it still runs to its end. It has a
// caller name of its own: under the module's (story-director) it was refused as busy while the arc planner's call ran, and the reply was told it failed.
const planCall = (model, request) => ({ role: 'quick', module: 'story-director cast', system: filled(model, request.system), prompt: filled(model, request.prompt), maxTokens: MAX_TOKENS, feature: FEATURE, timeoutMs: CALL_MS, yields: true });

// The meeting cue and rumor, then the world's own unmet people at the scene's place (LA-2: named, so the story uses them and invents no double).
const withHere = (lines, slice, frame) => {
    const here = hereLine(slice, frame, { persona: personaName() });
    return here ? [...lines, here] : lines;
};

/** The plans the hooks share (in memory), and the counters tests read. */
export function createCastHooks({ plans }) {
    // What a move-mode call (batch or judge) is asked and how its answer is read.
    function moveBits(view, frame, mode, list, due) {
        const asked = list.slice(0, MAX_PEOPLE_ASKED);
        const allow = {
            come: new Set(asked.filter(item => !item.met && item.entry.drawnTo.length).map(item => item.key)),
            die: new Set(mode === 'batch' ? asked.filter(item => item.mayDie).map(item => item.key) : []),
        };
        const request = castRequest({
            // With world events on, someone held at a base is told as there, with its routine (world-parts/bases.js).
            mode, people: asked.map(item => basedView(askedAbout(item), item.person, worldEventsOn(view))),
            now: frame.calendar?.text ?? '', elapsed: due ? elapsedText(due.from, due.to) : '',
            place: whereText(frame),
            places: placesOf(frame.query), recent: recentStory(view?.model?.chat?.()),
        });
        return { request, refs: refsOf(asked), allow };
    }
    const moveResult = (mode, text, bits) => {
        const read = readCast(text, { refs: bits.refs, allow: bits.allow });
        return mode === 'judge' ? { ok: true, moves: [], comes: read.comes, died: [] } : { ok: true, ...read };
    };

    // What a 'sought' call is asked and how its answer is read.
    function soughtBits(frame, list, texts) {
        const asked = list.slice(0, MAX_SOUGHT);
        const request = castRequest({
            mode: 'sought', now: frame.calendar?.text ?? '', place: whereText(frame), texts,
            people: asked.map(item => ({ ref: item.ref, name: item.person.name, goal: item.entry.goal, routine: item.entry.routine, where: item.person.where, kind: kindWords(item.entry), met: false })),
        });
        const allow = { seek: new Set(asked.map(item => item.key)), kind: new Map(asked.map(item => [item.key, item.entry])) };
        return { request, refs: refsOf(asked), allow };
    }
    // The cited words must stand in the reader's message or the reply as they were when the planner read them (readCast refuses others).
    const soughtResult = (text, bits, texts) => ({ ok: true, moves: [], comes: [], died: [], sought: readCast(text, { refs: bits.refs, allow: bits.allow, texts: [texts.reader, texts.reply] }).sought ?? [] });

    // Asks the planner for `mode` over `people`, keeping the answer under `key`.
    function askPlanner(view, frame, { key, mode, list, due }) {
        const model = view?.model;
        if (typeof model?.callModel !== 'function') return null;
        const bits = moveBits(view, frame, mode, list, due);
        const entry = plans.start(key, async () => {
            const result = await callOnce(model, planCall(model, bits.request));
            return result?.ok ? moveResult(mode, result.text, bits) : { ok: false };
        });
        // The story minute a batch was asked up to: the clock may be further on by the time its answer is used.
        if (due) entry.to ??= due.to;
        return entry;
    }

    // Asks the planner whether the reader's message (or the story's last reply) looks for the kind of person one of `list` is.
    function askSought(view, frame, { key, print, list, texts }) {
        const model = view?.model;
        if (typeof model?.callModel !== 'function') return null;
        const bits = soughtBits(frame, list, texts);
        return plans.start(key, async () => {
            // The calls run one after another: a question whose turn comes after the story has left it behind is not sent.
            if (!soughtReadable(view.model.chat?.(), print, key)) return { unasked: true };
            const result = await callOnce(model, planCall(model, bits.request));
            return result?.ok ? soughtResult(result.text, bits, texts) : { ok: false };
        });
    }

    // Both are due on this reply: one call answers both, each answer kept under its own key (so neither is asked again). A sought question
    // the story has left behind by the time the call's turn comes is left out of it (the cast's question goes as it would alone).
    function askBoth(view, frame, move, seek) {
        const model = view?.model;
        if (typeof model?.callModel !== 'function') return null;
        const mine = moveBits(view, frame, move.mode, move.list, move.due);
        const theirs = soughtBits(frame, seek.list, seek.texts);
        const shared = { joined: false, parts: null };
        const entry = plans.start(move.key, async () => {
            shared.joined = soughtReadable(view.model.chat?.(), seek.print, seek.key);
            const result = await callOnce(model, planCall(model, shared.joined ? bothRequest(mine.request, theirs.request) : mine.request));
            if (!result?.ok) return { ok: false };
            if (!shared.joined) return moveResult(move.mode, result.text, mine);
            shared.parts = splitBoth(result.text);
            return shared.parts.move === null ? { ok: false } : moveResult(move.mode, shared.parts.move, mine);
        });
        if (move.due) entry.to ??= move.due.to;
        plans.start(seek.key, async () => {
            if (!shared.joined) return { unasked: true };
            return shared.parts?.sought == null ? { ok: false } : soughtResult(shared.parts.sought, theirs, seek.texts);
        });
        return entry;
    }

    // The sought people for the reply being written: what the planner has answered, as asked after the last reply. Never asked or waited for
    // here. An answer that was not ready for its own reply is used by the next one (once: `readAt` keeps it to that reply and its swipes).
    function soughtFor(view, print, type, at) {
        const answerTo = story => {
            const texts = soughtTexts(story);
            return texts ? readyPlan(plans, soughtKey(print, texts)) : null;
        };
        const latest = afterReply(baseOf(view?.model?.chat?.(), type));
        let entry = answerTo(latest);
        if (!entry) {
            const earlier = answerTo(afterReply(latest.slice(0, -1)));
            if (earlier && (earlier.readAt ?? at) === at) entry = earlier;
        }
        if (entry) {
            entry.readAt ??= at;
            entry.used = true;
        }
        return entry?.status === 'done' && entry.result?.ok ? entry.result.sought : [];
    }

    function batchPeople(slice, frame, due) {
        return movable(slice, frame.cast, { to: due.to, present: frame.present, pinned: frame.pinned, unmetDie: frame.settings.unmetDie });
    }

    // The sought question this reply raises (the reader may be looking for a kind of person), or null.
    function soughtDue(view, frame) {
        if (!frame.cast.listed || !frame.cast.entries.length) return null;
        const texts = soughtTexts(view?.model?.chat?.());
        const list = texts ? seekable(frame.slice, frame.cast, { present: frame.present, pinned: frame.pinned, text: texts.reader }) : [];
        if (!list.length) return null;
        const print = fingerprint(frame.slice, chatId());
        return { key: soughtKey(print, texts), print, list, texts };
    }

    // The cast's own question this reply raises (a batch when the story day changed, else a judge of goals the story touched), or null.
    function moveDue(view, frame) {
        if (!frame.cast.listed || !frame.cast.entries.length || !isInt(frame.now)) return null;
        const slice = frame.slice;
        const print = fingerprint(slice, chatId());
        const due = dueMove(slice, frame.now);
        if (due && !due.reset) {
            const list = batchPeople(slice, frame, due);
            const key = batchKey(print, due);
            // An answer about a later minute than the clock now says (the reply that moved it was redone) is asked again, once it
            // is in: a call still out is left to finish (it is used if the clock gets that far again).
            const held = plans.peek(key);
            if (held?.to > due.to && plans.drop(key)) console.info('[Story Suite] cast: a planner answer about a later time than the story now says is not used; asking again');
            return list.length ? { key, mode: 'batch', list, due } : null;
        }
        // Between two moves: a goal the story just came near.
        // The planner is asked as before when the story came near a goal; whether it may act is the code's (`sortComes`: a real link, within reach).
        const recent = recentStory(view?.model?.chat?.());
        const eligible = movable(slice, frame.cast, { present: frame.present, pinned: frame.pinned }).filter(item => !item.met && item.entry.drawnTo.length);
        const touched = eligible.filter(item => touches(item.entry.drawnTo, recent));
        return touched.length ? { key: judgeKey(print, frame.now), mode: 'judge', list: touched, due: null } : null;
    }

    /** `afterReceive(view)`: asks the planner in the background when the cast is due to move or a goal may have been touched (both due: one call). */
    function afterReceive(view) {
        if (!castOn(view)) return undefined;
        if (typeof view?.model?.callModel !== 'function') return undefined;
        const frame = frameOf(view);
        // The reader's question is asked of the planner now, used by the next reply.
        const seek = soughtDue(view, frame);
        const move = frame.cast.listed && frame.cast.entries.length && isInt(frame.now) ? moveDue(view, frame) : null;
        if (seek && move && !plans.peek(seek.key) && !plans.peek(move.key)) askBoth(view, frame, move, seek);
        else {
            if (seek) askSought(view, frame, seek);
            if (move) askPlanner(view, frame, move);
        }
        return undefined;
    }

    /** `beforeGenerate(view, info)`: `{ commands }` or nothing. */
    function beforeGenerate(view, info = {}) {
        if (!castOn(view)) return undefined;
        // A Continue (the same reply goes on) commits nothing but is told the same cue again (from the state it has).
        if (info?.commit === false) {
            if (normalizeType(info?.type) !== 'continue') return undefined;
            const frame = frameOf(view);
            const at = isInt(view?.chat?.length) ? view.chat.length : null;
            const slice = view?.state?.domains?.cast;
            const lines = withHere(cueLines(slice, frame.cast, at, chatOf(view)), slice, frame);
            return lines.length ? { lines: pinned(lines) } : undefined;
        }
        if (!REPLY_TYPES.has(normalizeType(info?.type))) return undefined;
        const frame = frameOf(view);
        if (!frame.cast.listed) return undefined;
        const commands = [];
        const rev = isInt(view?.state?.meta?.rev) ? view.state.meta.rev + 1 : 0;
        // The index the reply about to be written lands at: the cards of these steps go under it.
        const at = isInt(view?.chat?.length) ? view.chat.length - (normalizeType(info?.type) === 'swipe' ? 1 : 0) : null;
        const world = copyOf(frame.slice);
        const print = fingerprint(frame.slice, chatId());
        const names = Object.fromEntries(Object.keys(frame.cast.packs).slice(0, 8).map(pack => [pack, cutPoints(packName(frame.cast, pack), 80)]));

        // 1. The packs' cast: who joined, changed or left.
        const plan = planSync(world, frame.cast, { now: frame.now });
        if (!syncEmpty(plan)) {
            // A chat under `prologueStart` whose cast names birth years holds the unborn back from here on (the flag is sent once). First days (`appears`) count
            // only in a chat that began with them: that flag goes with its first sync or never, so a pack that gains the field changes no older chat.
            const named = field => view?.rule?.('prologueStart') === true && frame.cast.entries.some(entry => holdsBack(entry, field));
            const appears = !Object.keys(world.people).length && !world.day && named('appears');
            const prologue = world.prologue !== true && (appears || named('birthday'));
            const payload = { ...syncPayload(plan), ...(prologue ? { prologue: true } : {}), ...(appears ? { appears: true } : {}), names, ...(at !== null ? { at } : {}) };
            commands.push({ type: 'cast.sync', payload });
            applySync(world, payload, { now: frame.now, rev });
        }
        if (!frame.cast.entries.length && !Object.keys(world.people).length) return commands.length ? { commands } : undefined;

        // 2. A day change or a time skip: the planner's answer (or only the clock, when it went back).
        let comes = [];
        let planFailed = false;
        const due = dueMove(world, frame.now);
        if (due?.reset) {
            commands.push({ type: 'cast.advance', payload: { from: due.from, to: due.to, ...(at !== null ? { at } : {}) } });
            applyAdvance(world, { from: due.from, to: due.to }, { rev });
        } else if (due) {
            const list = batchPeople(world, frame, due);
            // Only what the planner has answered by now: while it is still out nothing is written, and a later reply applies it.
            const entry = list.length && typeof view?.model?.callModel === 'function' ? readyPlan(plans, batchKey(print, due)) : null;
            if (entry && !(entry.to > due.to)) {
                entry.used = true;
                planFailed = toldHere(entry, at);
                // The batch moves the cast up to the minute it was asked about; time that has passed since is the next batch's.
                const to = entry.to ?? due.to;
                const result = entry.status === 'done' && entry.result?.ok ? entry.result : { moves: [], comes: [], died: [] };
                // Replies may have gone by since the question: only someone who can still move off-screen does.
                const free = new Set(list.map(item => item.key));
                const allowedDeaths = new Set(list.filter(item => item.mayDie).map(item => item.key));
                const died = result.died.filter(item => allowedDeaths.has(item.key)).map(item => ({ key: item.key }));
                // A place the planner names that is one of the pack's goes by the pack's own name for it.
                // A move the road trip does not fit in the time since they were placed, or since they left their last known place, is left out,
                // as is one with no road towards the party's place, town or region (the town by the atlas's ids and parent links); one with no road elsewhere keeps that last known place (`from`).
                // Someone unmet on a journey towards the party is not moved (their landing time is the trip's from where they set out); a meeting ends it.
                const reach = { party: frame.party, to, travel: roadsOf(frame.query), placed: placedOf(world) };
                // With world events on, a move away from someone's base (an event's, the story's, a stays record) is dropped by code.
                const moves = result.moves.filter(move => free.has(move.key)).map(move => ({ ...move, where: frame.cast.places.match(move.where) ?? move.where })).filter(move => keepsBase(world.people[move.key], move, worldEventsOn(view))).flatMap(move => {
                    const person = world.people[move.key];
                    if (!person) return [move];
                    const fit = !isMet(person) && slotOf(person.coming) ? null : moveReach(person, move.where, reach);
                    return fit ? [fit.from ? { ...move, from: fit.from } : move] : [];
                });
                const payload = { from: due.from, to, ...(at !== null ? { at } : {}), ...(moves.length ? { moves } : {}), ...(died.length ? { died } : {}) };
                commands.push({ type: 'cast.advance', payload });
                applyAdvance(world, payload, { rev });
                comes = pullsFree(result.comes ?? [], world.people, worldEventsOn(view));
            }
        } else if (frame.now !== null) {
            const entry = readyPlan(plans, judgeKey(print, frame.now));
            if (entry) entry.used = true;
            if (entry?.status === 'done' && entry.result?.ok) comes = pullsFree(entry.result.comes ?? [], world.people, worldEventsOn(view));
            planFailed = toldHere(entry, at);
        }

        // 3. Paths cross.
        if (at !== null) {
            // No module runs fights now (it was the RPG's), so a Foes block never holds back meetings and rumours.
            const fight = fightOn(frame.query, view?.state, { leanOn: false });
            const sought = soughtFor(view, print, normalizeType(info?.type), at);
            // A goal pulls only with a real link and only from within reach; from far it is a journey (landing after the real trip), not an arrival.
            const roads = roadsOf(frame.query);
            const sorted = sortComes(world, frame.cast, { comes, party: frame.party, now: frame.now, travel: roads, links: { ...linksOf(frame.query, view?.state), region: regionName(frame.query, frame.party.region) }, present: frame.present, pinned: frame.pinned });
            if (sorted.start.length || sorted.stop.length || sorted.land.length) {
                const payload = { ...(sorted.start.length ? { start: sorted.start } : {}), ...(sorted.stop.length ? { stop: sorted.stop } : {}), ...(sorted.land.length ? { land: sorted.land } : {}) };
                commands.push({ type: 'cast.journey', payload });
                applyJourney(world, payload, { now: frame.now, rev });
            }
            const picks = chooseMeetings(world, frame.cast, {
                now: frame.now, party: frame.party, comes: sorted.meet, sought, fight, pace: paceOf(frame.settings), present: frame.present, pinned: frame.pinned, travel: roads, persona: personaName(),
            });
            // Someone sought who is elsewhere is heard of, with no name (no meeting in this reply to share the cue with).
            const rumor = chooseRumor(world, frame.cast, { party: frame.party, sought, fight, met: picks, present: frame.present, pinned: frame.pinned });
            // Someone the story already has in the scene is met at once, as they are (no cue, no pace).
            picks.push(...metInTheStory(world, frame.cast, { present: frame.present, known: feltKeys(view?.state?.domains?.people), party: frame.party, persona: personaName() }));
            if (picks.length) {
                const payload = { at, who: picks, names };
                commands.push({ type: 'cast.meet', payload });
                applyMeet(world, payload, { now: frame.now, rev });
            }
            if (rumor) {
                const payload = { at, who: [rumor], names };
                commands.push({ type: 'cast.rumor', payload });
                applyRumor(world, payload, { now: frame.now, rev });
            }
        }
        // The cue and the rumor go as pinned lines of this reply (Story Block keeps a `keep` cue whatever the tail budget says).
        const now = isInt(view?.chat?.length) ? view.chat.length : null;
        const lines = pinned(withHere(cueLines(world, frame.cast, now, chatOf(view)), world, frame));
        const problems = planFailed ? [PLAN_FAILED] : [];
        return commands.length || lines.length || problems.length ? { ...(commands.length ? { commands } : {}), ...(lines.length ? { lines } : {}), ...(problems.length ? { problems } : {}) } : undefined;
    }

    /**
     * `afterCapture(view, info)` (once the reply's change lines have run, and again on a Re-read): a person the meeting brought into this reply
     * who the reply does not show (their name or an alias in its words, or a `+ present` line) has their meeting taken back, as one
     * `cast.withdraw` step on the reply. It runs before NPC State's step after the reply, so no dossier is made for them.
     */
    function afterCapture(view, info = {}) {
        if (!castOn(view)) return undefined;
        const slice = view?.state?.domains?.cast;
        // With world events on: the story's own moves and stays records (world-parts/story-bases.js), after this reply's lines.
        const moved = worldEventsOn(view) ? storyStep(view, slice) : [];
        if (!slice?.meeting || !isInt(info?.index)) return moved.length ? { commands: moved } : undefined;
        const chat = typeof view?.story?.chat === 'function' ? view.story.chat() : null;
        const message = Array.isArray(chat) ? chat[info.index] : null;
        if (!message || typeof message.mes !== 'string') return moved.length ? { commands: moved } : undefined;
        // The meeting's reply as found now (S2PA B6: after a middle delete the recorded index is an old one).
        const at = meetingAt(slice.meeting, chat);
        const keys = unshown(slice, { index: info.index, text: shownText(message.mes), present: presentKeys(queryOf(view), view?.state), seen: seenKeys(info.receipts), at });
        const commands = [...(keys.length ? [{ type: 'cast.withdraw', payload: { at: info.index, keys } }] : []), ...moved];
        return commands.length ? { commands } : undefined;
    }

    // The `cast.story` step for this reply ([] when nothing changed): dossier places from NPC State, the people travelling with the reader from `people.travelling`.
    function storyStep(view, slice) {
        const query = queryOf(view);
        const party = ask(query, 'people.travelling', { withAway: true }, null);
        const payload = storyBases(slice, { npcs: view?.state?.domains?.people?.npcs, party: Array.isArray(party) ? party : [], place: partyPlace(query, view?.state)?.place ?? '' });
        return payload ? [{ type: 'cast.story', payload }] : [];
    }

    return { afterReceive, afterCapture, beforeGenerate };
}
