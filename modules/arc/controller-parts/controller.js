// Creates and shares the page's arc planner controller lifecycle.

import { makeCalendar } from '../../time/calendar.js';
import { browserStore, reveal as pageReveal, stChatId } from '../../director/screens/reveal.js';
import { ACCEPT, END, UPDATE } from '../commands.js';
import { FEATURE, arcQuery, currentArc, threadsWithArc } from '../domain.js';
import { REASON_TEXT, arcMoved, autoPlanReason, noteMark, planText, plannerRequest, readPlan, refuseResolving, trackerSummary, worldBriefText } from '../plan.js';
import { arcSettings } from '../settings.js';
import { ARC_PLANNER_BLOCK } from '../plan/prompt-block.js';
import { promptText } from '../../../core/prompt-blocks/bound.js';
import { judgePlan } from '../judge/run.js';
import { eventWorld } from '../plan/event-world.js';
import { turnNumber } from '../../time/tracker/domain-parts/turn.js';
import { MODULE_ID, NEEDS_TEXT, PLANNER_TIMEOUT_MS } from './constants.js';
import { recentStory } from './story.js';
import { isCarrier, liveSdk, stChat, toast } from './shared-host.js';

const STORE_KEY = 'story-director.arc';
const CHAT_ROOM = 50;

/**
 * The arc planner for one page. `deps` (tests): { sdk () → Story Block's sdk, chat () → the chat's
 * messages, chatId () → its id, store (browserStore), reveal (screens/reveal.js), notify(kind, text) }.
 * Returns { status(), plan({ reason }), accept(text?, { auto }), seen(), discard(), end(), cancel(), onTurn(turn), subscribe(fn) }.
 */
export function createArcController({ sdk = liveSdk, chat = stChat, chatId = stChatId, store = browserStore(), reveal = pageReveal, notify = toast } = {}) {
    const listeners = new Set();
    let busy = null;          // { chat, controller } while the planner is asked
    let error = '';
    let errorChat = '';

    const host = () => {
        try {
            return sdk() ?? null;
        } catch {
            return null;
        }
    };
    const emit = () => {
        for (const fn of [...listeners]) {
            try { fn(); } catch { /* a widget that is gone */ }
        }
    };
    const featureOn = api => (typeof api?.feature === 'function' ? api.feature(FEATURE) !== false : true);
    const settingsOf = api => {
        try {
            return arcSettings(api?.settings?.(MODULE_ID));
        } catch {
            return arcSettings(null);
        }
    };

    // ---- what is kept per chat (the browser's storage) -----------------------------------------
    const all = () => {
        const value = store.get(STORE_KEY);
        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    };
    const chatEntry = id => {
        const entry = all()[String(id ?? '')];
        return entry && typeof entry === 'object' ? entry : {};
    };
    function keep(id, change) {
        const key = String(id ?? '');
        const every = all();
        const next = { ...(every[key] ?? {}), ...change };
        for (const name of Object.keys(next)) if (next[name] === null || next[name] === undefined) delete next[name];
        delete every[key];
        if (Object.keys(next).length) every[key] = next;
        const keys = Object.keys(every);
        for (const old of keys.slice(0, Math.max(0, keys.length - CHAT_ROOM))) delete every[old];
        store.set(STORE_KEY, every);
    }
    const draftOf = id => {
        const draft = chatEntry(id).draft;
        return draft && typeof draft === 'object' && typeof draft.text === 'string' ? draft : null;
    };

    // ---- the story as the planner reads it -------------------------------------------------------
    function worldBrief(api) {
        try { return api.query?.('chronicle.world.brief', {}) ?? null; } catch { return null; }
    }

    function situation(api) {
        let view = null;
        try { view = api.view?.() ?? null; } catch { view = null; }
        const state = view?.state ?? null;
        const director = state?.domains?.director ?? null;
        let calendar = null;
        try {
            const config = api.query?.('director.calendar', {});
            calendar = config ? makeCalendar(config) : null;
        } catch {
            calendar = null;
        }
        const minutes = director?.time?.minutes;
        let nowText = '';
        try { nowText = String(api.query?.('director.time', {})?.text ?? ''); } catch { nowText = ''; }
        const fights = false;   // no module runs fights
        const current = currentArc(state?.domains?.arc);
        return {
            state,
            threads: threadsWithArc(director, state),
            arc: arcQuery(state),
            current,
            moved: arcMoved(director, current?.id),
            turn: turnNumber(director),
            calendar,
            now: Number.isSafeInteger(minutes) ? minutes : null,
            nowText,
            place: String(state?.domains?.scene?.place?.name ?? ''),
            fights,
        };
    }
    const substitute = (api, text) => {
        try {
            const out = api.substitute?.(text);
            return typeof out === 'string' ? out : text;
        } catch {
            return text;
        }
    };
    const replyCount = (messages, from) => messages.slice(Math.min(from, messages.length - 1) + 1).filter(isCarrier).length;

    // ---- what the panel shows ------------------------------------------------------------------------
    function status() {
        const api = host();
        const id = chatId();
        const available = Boolean(api) && typeof api.callModel === 'function';
        return {
            available,
            needs: available ? '' : NEEDS_TEXT,
            on: featureOn(api),
            busy: Boolean(busy) && busy.chat === id,
            error: errorChat === id ? error : '',
            draft: draftOf(id),
            hidden: reveal?.hidden?.() ?? false,
            began: begunOf(id, api),
            arc: api ? arcQuery((() => { try { return api.view?.()?.state ?? null; } catch { return null; } })()) : { current: null, previous: null, count: 0 },
        };
    }

    function fail(id, text) {
        error = text;
        errorChat = id;
        emit();
        return { ok: false, message: text };
    }

    /** Asks the planner for the next arc (`note`: the reader's note for this plan); the plan waits for review (or is used at once). */
    async function plan({ reason = 'manual', note = '' } = {}) {
        const api = host();
        const id = chatId();
        if (!api || typeof api.callModel !== 'function') return fail(id, NEEDS_TEXT);
        if (!featureOn(api)) return { ok: false, message: 'Arc planning is turned off (Features).' };
        if (busy) return { ok: false, message: 'The next arc is already being planned.' };
        const messages = chat();
        // A note typed on the Arc card goes with this plan (the setting's own note is used when the box is empty).
        const typed = String(note ?? '').trim();
        const settings = typed ? { ...settingsOf(api), note: typed } : settingsOf(api);
        const seen = situation(api);
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        busy = { chat: id, controller };
        error = '';
        errorChat = id;
        // Asked for, whatever comes of it: a failed or discarded plan waits too before "running low" asks again.
        keep(id, { asked: { index: Math.max(0, messages.length - 1) } });
        emit();
        try {
            const mark = noteMark(settings.note);
            // Used once by the plans that come by themselves (v1 0.8.7), unless the reader keeps the note for every plan. A plan the reader asks for
            // always goes by the note in the box (owner, 14 Dec: a second one left it out and said nothing).
            const noteUsed = Boolean(mark) && (reason === 'manual' || settings.keepNote || seen.current?.note !== mark);
            const previous = seen.current ?? null;
            const brief = worldBrief(api);
            const request = plannerRequest({
                template: promptText(ARC_PLANNER_BLOCK.id, settings.prompt),
                genre: settings.genre,
                now: seen.nowText,
                place: seen.place,
                note: noteUsed ? settings.note : '',
                previousArc: previous ? `${previous.key}${previous.desc ? ` — ${previous.desc}` : ''}` : '',
                // With world events on, the engine's mirror follows the tracker's threads (the query is null while the switch is off).
                tracker: [trackerSummary(seen.threads), worldBriefText(brief)].filter(Boolean).join('\n'),
                recent: recentStory(messages, settings.recent),
                fights: seen.fights,
            });
            const answer = await api.callModel({
                role: 'background',
                system: substitute(api, request.system),
                prompt: substitute(api, request.prompt),
                maxTokens: settings.maxTokens,
                signal: controller?.signal,
                feature: FEATURE,
                // A plan reads a long stretch of the story: more time than a short call.
                timeoutMs: PLANNER_TIMEOUT_MS,
                // No reply waits on a plan: a call the reply does wait on does not queue behind it.
                yields: true,
            });
            if (controller?.signal?.aborted) return fail(id, 'Planning was cancelled.');
            if (!answer?.ok) return fail(id, `Planning failed: ${String(answer?.message || answer?.error || 'no answer came back')}`);
            // With world events on, EVENT lines are read too: their place and causes checked against the world (plan/event-world.js).
            const world = eventWorld({ brief, query: (name, args) => api.query?.(name, args), threads: seen.threads });
            const options = { calendar: seen.calendar, now: seen.now, fights: seen.fights, userName: substitute(api, '{{user}}'), ...(world ? { world } : {}) };
            const first = readPlan(String(answer.text ?? ''), options);
            // With world events on: a beat, clock or agenda that decides an Active event is left out, with the adopted note (arc card; the accept receipt).
            const guarded = refuseResolving(first, brief?.guard);
            // Then one Quick call judges what is left (accept / reshape / refuse) and writes the arc's world note; stored with the arc, never asked again. No answer: the guard's result stands.
            const judged = await judgePlan({ api, read: guarded.read, brief, ask: (name, args) => api.query?.(name, args), place: seen.place, options, signal: controller?.signal });
            if (controller?.signal?.aborted) return fail(id, 'Planning was cancelled.');
            const { read } = judged;
            const refused = [...guarded.refused, ...judged.refused];
            const errors = read.findings.filter(entry => entry.severity === 'error');
            if (errors.length) return fail(id, `The plan could not be used: ${errors.map(entry => entry.text).join(' ')}`);
            const draft = { text: planText(read), findings: read.findings, reason, note: mark, noteUsed, ...(refused.length ? { refused } : {}), ...(judged.judge ? { judge: judged.judge } : {}), ...(judged.world ? { world: judged.world } : {}) };
            keep(id, { draft });
            // Accept planned arcs automatically: the same strict reading and the same commands as Accept.
            if (settings.autoAccept && chatId() === id) return await accept(draft.text, { auto: true });
            if (reason !== 'manual') notify('info', `A new arc plan is ready on the game screen’s Story page (${REASON_TEXT[reason] ?? reason}).`);
            return { ok: true, draft };
        } catch (thrown) {
            return fail(id, `Planning failed: ${thrown?.message ?? thrown}`);
        } finally {
            busy = null;
            emit();
        }
    }

    /**
     * Accepts the waiting plan (or `text`, the reader's edit of it): the arc and its threads, as commands.
     * `auto`: accepted by itself (setting `arc.autoAccept`): the controller notes that an arc
     * began (the arc's id, kept per chat in this browser), and the toast names nothing of the plan.
     * `fresh`: `text` is a new arc of the reader's own, not an edit of the waiting plan.
     */
    async function accept(text = null, { auto = false, fresh = false } = {}) {
        const api = host();
        const id = chatId();
        if (!api) return fail(id, NEEDS_TEXT);
        // `fresh`: an arc the reader wrote by hand (+ New arc): the waiting plan is not its source and stays waiting.
        const draft = fresh ? null : draftOf(id);
        const given = typeof text === 'string' ? text : draft?.text ?? '';
        const settings = settingsOf(api);
        // (an arc written by hand was planned with no note: the note in the box still waits, unless an arc before this one used it)
        const mark = noteMark(settings.note);
        const note = draft?.note ?? (situation(api).current?.note === mark ? mark : '');
        const result = await api.command(ACCEPT, { plan: given, reason: draft?.reason ?? 'manual', note, ...(Array.isArray(draft?.refused) && draft.refused.length ? { refused: draft.refused } : {}), ...(draft?.judge ? { judge: draft.judge } : {}), ...(draft?.world ? { world: draft.world } : {}) });
        if (!result?.ok) return fail(id, result?.message ?? 'The plan could not be accepted.');
        const { arc, pending = [] } = result.receipt?.data ?? {};
        const skipped = [];
        for (const line of pending) {
            const out = await api.command(UPDATE, { arc, line });
            if (!out?.ok) skipped.push(out?.message ?? line);
        }
        keep(id, { ...(fresh ? {} : { draft: null }), began: auto && typeof arc === 'string' ? { arc } : null });
        error = skipped.length ? `The arc is tracked, but ${skipped.length === 1 ? 'one change' : `${skipped.length} changes`} could not be made: ${skipped.join(' ')}` : '';
        errorChat = id;
        emit();
        notify(auto ? 'info' : 'success', auto ? 'A new arc began (accepted without review). See the Story page on the game screen.' : 'The new arc is being tracked.');
        return result;
    }

    // The arc accepted by itself that the panel still notes: `{ arc }` while it is the current arc (a swipe
    // or delete that took the plan's reply away takes the note with it), else null.
    function begunOf(id, api) {
        const began = chatEntry(id).began;
        if (!began || typeof began.arc !== 'string') return null;
        let current = null;
        try { current = currentArc(api?.view?.()?.state?.domains?.arc); } catch { current = null; }
        return current?.id === began.arc ? { arc: began.arc } : null;
    }

    /** The reader read the note that an arc began by itself. */
    function seen() {
        keep(chatId(), { began: null });
        emit();
        return { ok: true };
    }

    function discard() {
        keep(chatId(), { draft: null });
        error = '';
        emit();
        return { ok: true };
    }

    /** Ends the current arc; with planning by itself on, plans the next. */
    async function end({ reason = 'the arc ended', plan: next = null } = {}) {
        const api = host();
        const id = chatId();
        if (!api) return fail(id, NEEDS_TEXT);
        const result = await api.command(END, { reason });
        if (!result?.ok) return fail(id, result?.message ?? 'The arc could not be ended.');
        emit();
        const again = next ?? settingsOf(api).trigger === 'auto';
        if (again && typeof api.callModel === 'function') await plan({ reason: 'arc-end' });
        return result;
    }

    function cancel() {
        busy?.controller?.abort?.();
    }

    /** After a reply (Story Block's `turn` event): plans by itself when the reader chose it and the story calls for it. */
    async function onTurn(turn = {}) {
        if (turn?.type === 'reread' || turn?.type === 'late') return null;
        const api = host();
        if (!api || typeof api.callModel !== 'function' || !featureOn(api) || busy) return null;
        const settings = settingsOf(api);
        if (settings.trigger !== 'auto') return null;
        const id = chatId();
        if (draftOf(id)) return null;
        const messages = chat();
        const asked = chatEntry(id).asked;
        const since = Number.isSafeInteger(asked?.index) ? replyCount(messages, asked.index) : Infinity;
        const seen = situation(api);
        const reason = autoPlanReason({
            threads: seen.threads,
            arc: seen.current ? { id: seen.current.id, active: seen.current.active } : null,
            now: seen.now,
            calendar: seen.calendar,
            stallDays: settings.stallDays,
            lowThreads: settings.lowThreads,
            repliesSincePlan: since,
            moved: seen.moved,
            turn: seen.turn,
        });
        if (!reason) return null;
        if (reason === 'arc-end') {
            const ended = await api.command(END, { reason: 'every beat played out' });
            if (!ended?.ok) return null;
        }
        return plan({ reason });
    }

    return {
        status,
        plan,
        accept,
        seen,
        discard,
        end,
        cancel,
        onTurn,
        /** Behind the scenes shown (true) or hidden again for the open chat (Review). */
        reveal(on = true) {
            reveal?.set?.(on, chatId());
        },
        subscribe(fn) {
            listeners.add(fn);
            const off = reveal?.subscribe?.(fn);
            return () => {
                listeners.delete(fn);
                off?.();
            };
        },
    };
}

let shared = null;
/** The page's planner (the arc panel and index.js share it). */
export function arcController() {
    shared ??= createArcController();
    return shared;
}
