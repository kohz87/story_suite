// Story Director v2, part **cast**: creating the `afterReceive`, `beforeGenerate`, and `afterCapture` cast hooks.

import { applyAdvance, applyJourney, applyMeet, applyRumor, applySync, planSync, syncEmpty, syncPayload } from '../apply.js';
import { sha256 } from '../../../world/hash.js';
import { personaName } from '../../../time/tracker/initiative.js';
import { cueLines, hereLine, pinned } from '../note.js';
import { cutPoints, isInt, slotOf } from '../domain.js';
import { ask, fightOn, foesLeftover, linksOf, packName, partyPlace, pulseResults, presentKeys, roadsOf, seenKeys } from '../entries.js';
import { MAX_PEOPLE_ASKED, MAX_SOUGHT, MAX_TOKENS, castRequest, readCast, touches } from '../plan.js';
import { kindWords } from '../sought.js';
import { CALL_MS, FEATURE, HOLD_MS, castOn } from '../settings.js';
import { askedAbout, batchKey, chooseMeetings, chooseRumor, dueMove, fingerprint, judgeKey, meetingAt, metInTheStory, moveReach, movable, paceOf, placedOf, refsOf, seekable, sortComes, unshown } from '../world.js';
import { copyOf, frameOf, placesOf, queryOf } from './frame.js';
import { birthOf } from '../entries-parts/born.js';
import { whereText } from './where-text.js';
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

// A planner call whose connection failed (error FAILED) is made once more, but only while the reply's own wait (HOLD_MS) has not run out;
// a refusal or an empty answer is not asked again, an answer that does not parse is no failure at all, and a timeout (CALL_MS is longer
// than HOLD_MS) has already used up the wait, so it is not asked again either. One extra request at most, only after such a failure.
const RETRY_ON = new Set(['FAILED']);
async function callOnce(model, request) {
    const startedAt = Date.now();
    const first = await model.callModel(request);
    if (first?.ok || !RETRY_ON.has(first?.error) || Date.now() - startedAt >= HOLD_MS) return first;
    return model.callModel(request);
}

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

// The meeting cue and rumor, then the world's own unmet people at the scene's place (LA-2: named, so the story uses them and invents no double).
const withHere = (lines, slice, frame) => {
    const here = hereLine(slice, frame, { persona: personaName() });
    return here ? [...lines, here] : lines;
};

/** The plans the hooks share (in memory), and the counters tests read. */
export function createCastHooks({ plans }) {
    // Asks the planner for `mode` over `people`, keeping the answer under `key`.
    function askPlanner(view, frame, key, mode, list, due) {
        const model = view?.model;
        if (typeof model?.callModel !== 'function') return null;
        const asked = list.slice(0, MAX_PEOPLE_ASKED);
        const refs = refsOf(asked);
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
        return plans.start(key, async () => {
            const result = await callOnce(model, { role: 'quick', system: filled(model, request.system), prompt: filled(model, request.prompt), maxTokens: MAX_TOKENS, feature: FEATURE, timeoutMs: CALL_MS });
            if (!result?.ok) return { ok: false };
            const read = readCast(result.text, { refs, allow });
            return mode === 'judge' ? { ok: true, moves: [], comes: read.comes, died: [] } : { ok: true, ...read };
        });
    }

    // Asks the planner whether the reader's message (or the story's last reply) looks for the kind of person one of `list` is.
    function askSought(view, frame, key, list, texts) {
        const model = view?.model;
        if (typeof model?.callModel !== 'function') return null;
        const asked = list.slice(0, MAX_SOUGHT);
        const refs = refsOf(asked);
        const request = castRequest({
            mode: 'sought', now: frame.calendar?.text ?? '', place: whereText(frame), texts,
            people: asked.map(item => ({ ref: item.ref, name: item.person.name, goal: item.entry.goal, routine: item.entry.routine, where: item.person.where, kind: kindWords(item.entry), met: false })),
        });
        const allow = { seek: new Set(asked.map(item => item.key)), kind: new Map(asked.map(item => [item.key, item.entry])) };
        return plans.start(key, async () => {
            const result = await model.callModel({ role: 'quick', system: filled(model, request.system), prompt: filled(model, request.prompt), maxTokens: MAX_TOKENS, feature: FEATURE, timeoutMs: CALL_MS });
            if (!result?.ok) return { ok: false };
            // The cited words must stand in the reader's message or the reply as they were when the planner read them (readCast refuses others).
            return { ok: true, moves: [], comes: [], died: [], sought: readCast(result.text, { refs, allow, texts: [texts.reader, texts.reply] }).sought ?? [] };
        });
    }

    // The sought people for the reply being written: asked of the reader's newest message now when the planner has a connection of its own
    // (it can be waited for), else what was asked after the last reply (the chat's own connection is free only then). Null-safe: [] for none.
    async function soughtFor(view, frame, world, print, type, waitMs = HOLD_MS) {
        if (typeof view?.model?.callModel !== 'function') return [];
        const chat = view.model.chat?.();
        const base = baseOf(chat, type);
        const gate = texts => seekable(world, frame.cast, { present: frame.present, pinned: frame.pinned, text: texts.reader });
        const now = soughtTexts(base);
        if (now && frame.settings.profile) {
            const list = gate(now);
            const key = soughtKey(print, now);
            if (list.length) {
                const entry = plans.peek(key) ?? askSought(view, frame, key, list, now);
                const settled = entry ? await plans.settled(key, waitMs) : null;
                if (settled?.status === 'done' && settled.result?.ok && settled.result.sought.length) return settled.result.sought;
            }
        }
        const before = soughtTexts(afterReply(base));
        const entry = before ? plans.peek(soughtKey(print, before)) : null;
        return entry?.status === 'done' && entry.result?.ok ? entry.result.sought : [];
    }

    function batchPeople(slice, frame, due) {
        return movable(slice, frame.cast, { to: due.to, present: frame.present, pinned: frame.pinned, unmetDie: frame.settings.unmetDie });
    }

    /** `afterReceive(view)`: asks the planner in the background when the cast is due to move or a goal may have been touched. */
    function afterReceive(view) {
        if (!castOn(view)) return undefined;
        if (typeof view?.model?.callModel !== 'function') return undefined;
        const frame = frameOf(view);
        if (frame.cast.listed && frame.cast.entries.length && !frame.settings.profile) {
            // The reader may be looking for a kind of person: asked of the planner now, used by the next reply. (A named connection is asked
            // in `beforeGenerate` instead, about the message that is going out, and waited for.)
            const texts = soughtTexts(view?.model?.chat?.());
            const list = texts ? seekable(frame.slice, frame.cast, { present: frame.present, pinned: frame.pinned, text: texts.reader }) : [];
            if (list.length) askSought(view, frame, soughtKey(fingerprint(frame.slice, chatId()), texts), list, texts);
        }
        if (!frame.cast.listed || !frame.cast.entries.length || !isInt(frame.now)) return undefined;
        const slice = frame.slice;
        const print = fingerprint(slice, chatId());
        const due = dueMove(slice, frame.now);
        if (due && !due.reset) {
            const list = batchPeople(slice, frame, due);
            if (list.length) askPlanner(view, frame, batchKey(print, due), 'batch', list, due);
            return undefined;
        }
        // Between two moves: a goal the story just came near.
        // The planner is asked as before when the story came near a goal; whether it may act is the code's (`sortComes`: a real link, within reach).
        const recent = recentStory(view?.model?.chat?.());
        const eligible = movable(slice, frame.cast, { present: frame.present, pinned: frame.pinned }).filter(item => !item.met && item.entry.drawnTo.length);
        const touched = eligible.filter(item => touches(item.entry.drawnTo, recent));
        if (touched.length) askPlanner(view, frame, judgeKey(print, frame.now), 'judge', touched, null);
        return undefined;
    }

    /** `beforeGenerate(view, info)`: `{ commands }` or nothing. */
    async function beforeGenerate(view, info = {}) {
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
        const startedAt = Date.now();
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
            // A chat under `prologueStart` whose cast names birth years holds the unborn back from here on (the flag is sent once).
            const prologue = world.prologue !== true && view?.rule?.('prologueStart') === true && frame.cast.entries.some(entry => birthOf(entry));
            const payload = { ...syncPayload(plan), ...(prologue ? { prologue: true } : {}), names, ...(at !== null ? { at } : {}) };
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
            if (list.length && typeof view?.model?.callModel === 'function') {
                const key = batchKey(print, due);
                let entry = plans.peek(key);
                const fresh = !entry;
                // A named connection answers at once; the chat's own only once the reply is over, so it is asked after the last reply
                // (afterReceive) and used now; when it was not, it is asked now and used by the next reply.
                if (!entry) entry = askPlanner(view, frame, key, 'batch', list, due);
                entry = entry && (!fresh || frame.settings.profile) ? await plans.settled(key, HOLD_MS) : null;
                if (entry && entry.status !== 'pending') {
                    planFailed = toldHere(entry, at);
                    const result = entry.status === 'done' && entry.result?.ok ? entry.result : { moves: [], comes: [], died: [] };
                    const allowedDeaths = new Set(list.filter(item => item.mayDie).map(item => item.key));
                    const died = result.died.filter(item => allowedDeaths.has(item.key)).map(item => ({ key: item.key }));
                    // A place the planner names that is one of the pack's goes by the pack's own name for it.
                    // A move the road trip does not fit in the time since they were placed, or since they left their last known place, is left out,
                    // as is one with no road towards the party's place, town or region (the town by the atlas's ids and parent links); one with no road elsewhere keeps that last known place (`from`).
                    // Someone on a journey towards the party is not moved (their landing time is the trip's from where they set out).
                    const reach = { party: frame.party, to: due.to, travel: roadsOf(frame.query), placed: placedOf(world) };
                    // With world events on, a move away from someone's base (an event's, the story's, a stays record) is dropped by code.
                    const moves = result.moves.map(move => ({ ...move, where: frame.cast.places.match(move.where) ?? move.where })).filter(move => keepsBase(world.people[move.key], move, worldEventsOn(view))).flatMap(move => {
                        const person = world.people[move.key];
                        if (!person) return [move];
                        const fit = slotOf(person.coming) ? null : moveReach(person, move.where, reach);
                        return fit ? [fit.from ? { ...move, from: fit.from } : move] : [];
                    });
                    const payload = { from: due.from, to: due.to, ...(at !== null ? { at } : {}), ...(moves.length ? { moves } : {}), ...(died.length ? { died } : {}) };
                    commands.push({ type: 'cast.advance', payload });
                    applyAdvance(world, payload, { rev });
                    comes = pullsFree(result.comes ?? [], world.people, worldEventsOn(view));
                }
            }
        } else if (frame.now !== null) {
            let entry = plans.peek(judgeKey(print, frame.now));
            if (entry?.status === 'pending') entry = await plans.settled(judgeKey(print, frame.now), HOLD_MS);
            if (entry?.status === 'done' && entry.result?.ok) comes = pullsFree(entry.result.comes ?? [], world.people, worldEventsOn(view));
            planFailed = toldHere(entry, at);
        }

        // 3. Paths cross.
        if (at !== null) {
            // A Foes slot that has not moved over the last replies (the pulse's records) is a leftover, not a fight (the pulse's own rule).
            const leanOn = (typeof view?.feature !== 'function' || view.feature('story-block.rpg') !== false) && !foesLeftover(view?.state, pulseResults(view?.state, at));
            const fight = fightOn(frame.query, view?.state, { leanOn });
            const sought = await soughtFor(view, frame, world, print, normalizeType(info?.type), Math.max(0, HOLD_MS - (Date.now() - startedAt)));
            // (The hook as a whole has HOOK_MS: the planner's batch and the sought answer share the one wait, so a slow connection cannot time the step out.)
            // A goal pulls only with a real link and only from within reach; from far it is a journey (landing after the real trip), not an arrival.
            const roads = roadsOf(frame.query);
            const sorted = sortComes(world, frame.cast, { comes, party: frame.party, now: frame.now, travel: roads, links: linksOf(frame.query, view?.state), present: frame.present, pinned: frame.pinned });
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
            picks.push(...metInTheStory(world, frame.cast, { present: frame.present, party: frame.party, persona: personaName() }));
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

    // The `cast.story` step for this reply ([] when nothing changed): dossier places from NPC State, the party from `party.levels`.
    function storyStep(view, slice) {
        const query = queryOf(view);
        const party = ask(query, 'party.levels', {}, null);
        const payload = storyBases(slice, { npcs: view?.state?.domains?.people?.npcs, party: Array.isArray(party) ? party : [], place: partyPlace(query, view?.state)?.place ?? '' });
        return payload ? [{ type: 'cast.story', payload }] : [];
    }

    return { afterReceive, afterCapture, beforeGenerate };
}
