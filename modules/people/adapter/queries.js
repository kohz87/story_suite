// The adapter's read-only side (src/storysuite-v2.js): Delta's npc.* queries, the npc slice the host holds (src/npc-meters.js) and
// the lookups every other part of the adapter uses (Delta's runtime, its NPC list and dossiers, the host's features), the answers
// Story Director gives about the cast, and the commands Delta sends to the host.
//
// A part of the adapter closure: createQueriesPart(session, deps) gets the adapter's shared state (session) and the adapter's options,
// constants and the parts built before it (deps), and returns what the other parts and the adapter use. Pure apart from the DOM it
// is given: no SillyTavern import.

import { normalizeRelationshipMilestones, normalizeRelationshipProgress } from '../core/core-relationship-model.js';
import { goneTarget, ownerTargets } from '../npc-api/dossier-target.js';
import { createListMemo } from './list-memo.js';
import { pageHandles } from '../runtime/handles.js';
import { FEATURE_SOCIAL, SOCIAL_QUERY, createNpcPart, normalizeSecrets } from '../meters/npc-meters.js';
import { ownersOf } from '../meters/npc-meters-parts/owners.js';
import { normalizeLimits, presetCatalog } from '../meters/npc-meters-presets.js';
import { RELATIONSHIP_KEYS, dossierFields, portraitUrl } from './queries-dossier.js';
import { storyMinuteText } from '../calendar/calendar.js';
import { createDirectorQueriesPart } from './queries-director.js';

const WORLD_EVENTS_FEATURE = 'story-director.world-events';

export { dossierFields, safeImageUrl, portraitUrl } from './queries-dossier.js';

export function createQueriesPart(session, deps) {
    const {
        delta, doc, headReply, linesMode, levelOn, host, logger, MODULE_ID, panelId, PRESET_KIND, suiteApi, timeline, timers, WORLD_FEATURE,
    } = deps;

    // Delta's own commands on their way to the host, by type and payload: npc.adjust takes a reader's
    // action at the top only when it is one of these (the scanner's), never a button that names it.
    const ownSends = new Map();
    const sendKey = (type, payload) => {
        try { return `${type}\n${JSON.stringify(payload)}`; } catch { return null; }
    };

    const warn = (message, error) => {
        try { logger?.warn?.(`[NPC State] ${message}`, error); } catch { /* logging only */ }
    };
    const runtime = () => {
        try { return delta?.() || null; } catch { return null; }
    };
    const enabled = () => runtime()?.isEnabled?.() !== false;
    const panel = () => {
        try { return doc?.getElementById?.(panelId) || null; } catch { return null; }
    };

    // ---- queries (read-only; fresh plain copies; empty while Delta is off or still loading) ----

    // (inside a view read one list answers each person's query: ./list-memo.js; the UI opens the scope through pageHandles.readScope)
    const memo = createListMemo();
    pageHandles.readScope = memo.scope;
    const npcList = () => {
        if (!enabled()) return [];
        return memo.list(() => {
            try { const list = suiteApi?.npcs?.(); return Array.isArray(list) ? list.filter(npc => npc && typeof npc === 'object') : []; } catch (error) { warn('Story Suite v2 query failed', error); return []; }
        });
    };
    const names = list => list.map(npc => String(npc.name ?? '').trim()).filter(Boolean);
    const presentList = () => npcList().filter(npc => npc.present === true && npc.archived !== true);
    // Delta's own record for a name, alias or id (as npc.dossier finds it), or null. A dossier's own name never reaches another person who has it as an alias.
    const dossierOf = name => {
        const id = memo.per(npcList(), ownerTargets)(name);
        const npc = id ? runtime()?.getNpc?.(id) : null;
        return npc && typeof npc === 'object' ? npc : null;
    };
    // The same by name, else by the first of `labels` that finds one; for a dossier's own name (namesakes), only a dossier with that same own name.
    const holderOf = (name, labels) => {
        const found = dossierOf(name);
        if (found) return found;
        const owners = ownersOf(npcList());
        return labels.map(dossierOf).find(owners.named(name).length ? npc => npc && owners.sameName(npc.name, name) : Boolean);
    };
    // The dossier a note hook is asked about: as holderOf, else the dead or archived one whose id was asked (their own notes, nobody else's).
    const noteHolder = (name, labels = []) => holderOf(name, labels) ?? (goneTarget(npcList(), name) ? runtime()?.getNpc?.(name) : null);
    const storedSettings = () => {
        try { return session.sdkRef?.settings?.(MODULE_ID) ?? {}; } catch { return {}; }
    };

    // ---- the npc slice (src/npc-meters.js) ----

    // A feature's switch from the host (MODULES §F100), or undefined when the host has no Features
    // API yet (the part then uses the feature's default).
    const hostFeature = id => {
        try {
            if (typeof session.sdkRef?.feature === 'function') return session.sdkRef.feature(id);
            if (typeof session.sdkRef?.features?.isOn === 'function') return session.sdkRef.features.isOn(id);
        } catch { /* the default */ }
        return undefined;
    };
    // Whether the world-events switch is on (a pack's spec secrets are then seeded, gated and withheld from the narrator until their gate opens).
    const worldSecretsOn = () => hostFeature(WORLD_EVENTS_FEATURE) === true;
    // The presets the reader may use: the built-in ones and the enabled packs' `meterPresets`.
    const catalog = () => {
        let records = [];
        if (session.hosted && typeof session.sdkRef?.query === 'function') {
            try {
                const list = session.sdkRef.query('packs.content', { kind: PRESET_KIND });
                records = Array.isArray(list) ? list : [];
            } catch { records = []; }
        }
        return presetCatalog(records);
    };
    // One dossier's meter setup (the editor's): { track, limits }.
    const setupOf = npc => {
        const setup = npc?.meterSetup && typeof npc.meterSetup === 'object' ? npc.meterSetup : {};
        return { track: typeof setup.track === 'string' ? setup.track : '', limits: normalizeLimits(setup.limits) };
    };
    // The same for the stage logic: a person made from the cast also brings their own stages (castFrom.stages), which the
    // editor's setup never holds (so saving the editor cannot lose them).
    const stageSetupOf = npc => ({ ...setupOf(npc), ladder: Array.isArray(npc?.castFrom?.stages) ? npc.castFrom.stages : [] });

    // What a pack secret's gate is read against besides the person's record: their pack stages, the anchors the world has recorded, the scene's place.
    const gateInputs = name => {
        const npc = noteHolder(name);
        let anchors = [];
        let place = '';
        try { const list = session.sdkRef?.query?.('chronicle.world.anchors', {}); anchors = Array.isArray(list) ? list : []; } catch { anchors = []; }
        try { const here = session.sdkRef?.query?.('scene.place', {}); place = typeof here === 'string' ? here : here?.name ?? ''; } catch { place = ''; }
        return { stages: Array.isArray(npc?.castFrom?.stages) ? npc.castFrom.stages : [], anchors, place };
    };

    const part = createNpcPart({
        resolve: name => {
            const npc = dossierOf(name);
            return npc ? { ...(typeof npc.id === 'string' ? { id: npc.id } : {}), name: npc.name, aliases: Array.isArray(npc.aliases) ? npc.aliases : [], relationship: npc.relationship } : null;
        },
        baseline: () => runtime()?.relationshipBaseline?.() ?? {},
        caps: () => runtime()?.relationshipCaps?.() ?? null,
        allowance: () => runtime()?.relationshipAllowance?.() ?? null,
        // The day belongs to the state before this reply, even if its own time line ran first.
        startTime: index => {
            if (!Number.isInteger(index) || index < 1) return null;
            try {
                const time = session.sdkRef?.query?.('director.time', { asOf: index - 1 });
                return Number.isInteger(time) ? time : time?.minutes ?? null;
            } catch { return null; }
        },
        dateAt: minutes => { try { return Number.isInteger(minutes) ? storyMinuteText(minutes, director.directorCalendar()) : ''; } catch { return ''; } },
        startDate: index => {
            if (!Number.isInteger(index) || index < 1) return '';
            try {
                const time = session.sdkRef?.query?.('director.time', { asOf: index - 1 });
                const minutes = Number.isInteger(time) ? time : time?.minutes;
                return Number.isInteger(minutes) ? storyMinuteText(minutes, director.directorCalendar()) : '';
            } catch { return ''; }
        },
        // Only the rules (and the titles screens show while locked) leave the dossier for the
        // handlers and screens; the texts go to the tail and to an unlocked note's screen line alone.
        // A pack's gated secrets (`gate`, no meter or event) are only read with the world-events switch on; with it off they are not there.
        secretRules: (name, labels = []) => {
            const npc = noteHolder(name, labels);
            const gatedOn = worldSecretsOn();
            return normalizeSecrets(npc?.secrets).filter(note => gatedOn || !note.gate).map(({ id, meter, at, when, title, gate, packId }) => ({ id, ...(meter ? { meter, at } : {}), ...(when ? { when } : {}), ...(gate ? { gate, packId } : {}), ...(title ? { title } : {}) }));
        },
        secretTexts: (name, ids = []) => {
            const npc = noteHolder(name);
            const gatedOn = worldSecretsOn();
            return normalizeSecrets(npc?.secrets).filter(secret => ids.includes(secret.id) && (gatedOn || !secret.gate)).map(({ id, text }) => ({ id, text }));
        },
        gateInputs,
        sentText: () => (suiteApi?.manage?.preview?.()?.parts ?? []).map(item => item?.text ?? '').join('\n'),
        setup: (name, labels = []) => stageSetupOf(holderOf(name, labels)),
        presets: catalog,
        feature: hostFeature,
        // The lines switch (the adapter's option; N7 wires its setting, until then it is off) and the names a stub is never made for.
        linesMode: () => (typeof linesMode === 'function' ? linesMode() === true : false),
        levelOn: () => (typeof levelOn === 'function' ? levelOn() === true : false),
        playerNames: () => { try { return runtime()?.playerNames?.() ?? []; } catch { return []; } },
        present: () => names(presentList()),
        settings: storedSettings,
        ownCommand: (type, payload) => (ownSends.get(sendKey(type, payload)) ?? 0) > 0,
        headReply: () => headReply?.(),
    });
    // The slice entries at the head, by key (null when the host cannot answer).
    const sliceEntries = () => {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return null;
        try {
            const list = session.sdkRef.query('npc.meters', {});
            return Array.isArray(list) ? list : null;
        } catch {
            return null;
        }
    };
    // The stored dossiers at the head, dead ones too (people.list): whose entry is whose. One per call that maps people to entries.
    const ownersNow = () => {
        try { return ownersOf(session.sdkRef?.query?.('people.list', {})); } catch { return ownersOf(null); }
    };
    // The entry of a person the caller holds the dossier of ({ id?, name, aliases? }): never found through another person's alias.
    const entryFor = (entries, npc, owners = ownersNow()) => {
        if (!entries?.length || !npc) return null;
        const byKey = Object.fromEntries(entries.map(entry => [entry.key, entry]));
        const key = owners.entryKey(byKey, npc);
        return key && Object.hasOwn(byKey, key) ? byKey[key] : null;
    };
    // The built-in meters of a slice entry as Delta's `relationship`.
    const relationshipOf = (entry, fallback = {}) => Object.fromEntries(RELATIONSHIP_KEYS.map(key => [key, Number.isInteger(entry?.meters?.[key]) ? entry.meters[key] : (Number(fallback?.[key]) || 0)]));

    // What the host's ss.meter widget takes. Story Block's view work adds `ceiling`, `ticks` and
    // `delta`; a host that lists its widgets' props says whether it has them (null: it does not say,
    // and the props are passed as they are: ss.meter reads only the props it knows).
    const meterProps = () => {
        try {
            const widgets = typeof session.sdkRef?.widgets === 'function' ? session.sdkRef.widgets() : host()?.widgets;
            const props = widgets?.['ss.meter']?.props;
            return props && typeof props === 'object' ? new Set(Object.keys(props)) : null;
        } catch {
            return null;
        }
    };
    // npc.cast for a host whose ss.meter has no ceiling or delta yet: they go into the bar's text. Of the tools it gets only the queries (the notebook's rows), never `reply`.
    const castFor = (state, args, tools = null) => {
        const list = part.queries['npc.cast'](state, args ?? {}, tools ? { query: tools.query, hasQuery: tools.hasQuery } : null);
        const props = meterProps();
        if (!props || ['ceiling', 'ticks', 'delta'].every(prop => props.has(prop))) return list;
        const fold = bar => {
            const out = { ...bar };
            if (!props.has('ceiling')) {
                if (Number.isInteger(out.ceiling)) out.text = `${out.text} · max ${out.ceiling}`;
                delete out.ceiling;
                delete out.floor;
            }
            if (!props.has('ticks')) delete out.ticks;
            if (!props.has('delta')) {
                if (Number.isInteger(out.delta) && out.delta) out.text = `${out.text} ${out.delta > 0 ? '▲' : '▼'}${Math.abs(out.delta)}`;
                delete out.delta;
            }
            return out;
        };
        return list.map(entry => ({ ...entry, bars: entry.bars.map(fold), still: entry.still.map(fold) }));
    };

    const queries = Object.freeze({
        /**
         * Names of the NPCs present in the current scene, in dossier order. With { meters: true },
         * [{ name, meters, stages }] instead (the slice's values; null meters for someone it has no entry for).
         */
        'npc.present': (state, args) => {
            const list = presentList();
            if (args?.meters !== true) return names(list);
            return list.map(npc => {
                const entry = part.queries['npc.meters'](state, { id: npc.id, name: npc.name, aliases: npc.aliases });
                return { name: String(npc.name ?? '').trim(), meters: entry?.meters ?? null, stages: entry?.stages ?? {} };
            }).filter(item => item.name);
        },
        /** The reader's "Dormant after" (replies unseen), or null when Delta cannot say; people.list asks it. */
        'npc.dormantAfter': () => { try { return runtime()?.dormantAfter?.() ?? null; } catch { return null; } },
        /** Names of every tracked (not archived) NPC, in dossier order. */
        'npc.known': () => names(npcList().filter(npc => npc.archived !== true)),
        /**
         * One NPC's dossier fields by name, alias or id (case-insensitive, exact), or null. While the
         * slice has an entry for them, `relationship` is the slice's and `meters`, `stages` and
         * `unlocked` (note ids) are added. Hidden notes are never part of it.
         */
        'npc.dossier': (state, args) => {
            try {
                // A native dependency uses the stable np_ identity, including a terminal-death dossier
                // archived from the ordinary cast. Name-based browsing keeps its existing visibility rule.
                const byId = args?.id !== undefined;
                const identity = byId ? timeline.queries['npc.identity'](state, { id: args.id }) : null;
                const npc = byId ? (identity && runtime()?.getNpc?.(identity.nativeKey)) : dossierOf(args?.name);
                if (!npc) return null;
                const names = runtime()?.customFieldNames?.();
                const out = dossierFields(npc, { customFieldNames: Array.isArray(names) ? names : undefined });
                const entry = part.queries['npc.meters'](state, { id: npc.id, name: npc.name, aliases: npc.aliases });
                if (entry) {
                    out.relationship = relationshipOf(entry, out.relationship);
                    out.meters = entry.meters;
                    out.stages = entry.stages;
                    out.unlocked = entry.unlocked;
                }
                return out;
            } catch (error) {
                warn('Story Suite v2 dossier query failed', error);
                return null;
            }
        },
        /** One NPC's portrait URL by name, alias or id (as npc.dossier finds them), or null (§F11). */
        'npc.portrait': (state, args) => {
            try {
                const id = memo.per(npcList(), ownerTargets)(args?.name);
                if (!id) return null;
                const api = runtime();
                const npc = api?.getNpc?.(id);
                if (!npc) return null;
                let forms = {};
                try { forms = api?.formPortraits?.(id) || {}; } catch { forms = {}; }
                return portraitUrl(npc, forms);
            } catch (error) {
                warn('Story Suite v2 portrait query failed', error);
                return null;
            }
        },
        /** npc.meters({ name }) → { key, name, meters, stages, unlocked, … } | null; no name: every entry. */
        'npc.meters': (state, args) => part.queries['npc.meters'](state, args ?? {}),
        /** npc.cast() → the slice's NPCs with their bars, ladder line and locked-note teasers, present first (the NPC card). */
        'npc.cast': (state, args, tools) => castFor(state, args, tools),
        /** npc.next({ name }) → the NPC's ladder from here: { rank, step, next, risk, text } ("what's missing"), or null. */
        'npc.next': (state, args) => part.queries['npc.next'](state, args ?? {}),
        /** npc.awayMemory() → the memory of the last absences (the slice's `keyAway`: { [name key]: { name, aliases, away, returnedAt, presentReplies } }), {} when none. */
        'npc.awayMemory': (state, args) => part.queries['npc.awayMemory'](state, args ?? {}),
        /** npc.replySid({ asOf: index }) → the record ID of the reply at `index`, or null: without it a reply keeps no journal entry, so no automatic Refresh is counted. */
        'npc.replySid': (state, args, tools) => part.queries['npc.replySid'](state, args ?? {}, tools),
        /** npc.castMade() → the people Delta made a dossier for from the cast (the slice's `cast`: { [castKey]: { name, rungs? } }), {} when none. */
        'npc.castMade': (state, args) => part.queries['npc.castMade'](state, args ?? {}),
        /**
         * npc.socialModifier({ name, skill }) → { mod, name, skill, reasons: [{ text, value }] } | null:
         * what an NPC's meters, stage and disposition do to a social check against them (src/social-check.js).
         * Null while Delta is off, for a skill that is not social, an unknown name, or the feature off
         * (the host answers null itself then). Reads the state it is given; never calls the model.
         */
        [SOCIAL_QUERY]: Object.assign((state, args) => {
            if (!enabled()) return null;
            try {
                return part.queries[SOCIAL_QUERY](state, args ?? {});
            } catch (error) {
                warn('Story Suite v2 social check query failed', error);
                return null;
            }
        }, { feature: FEATURE_SOCIAL }),
    });

    const director = createDirectorQueriesPart(session, deps, { hostFeature });

    // ---- what runtime-entry.js asks while hosted (each a no-op answer without a host) ----

    // A command to the host as Delta's own action (cause ui; the host keeps other causes for itself).
    // `own`: the command is one npc.adjust takes only from Delta itself (ownSends, while it runs).
    // `background`: a change Delta's own scan makes on its own (not the reader's action): Story Block saves it in its late window, one
    // write for a burst instead of one per command. A Story Block that does not know the option ignores it and saves as before.
    // `guard`: () => whether the scan's reply is still the head (a swipe, a delete or another chat takes it back). A scan's command the host refused
    // only because a native change is finishing (RESTORE_PENDING, live run 4: 30 moods and 20 meetings lost) is kept in `held`, in order, and sent
    // again once the change settles; the caller is told ok (queued), so nothing sends it a second time. Bounded: HELD_MAX commands, HELD_RETRY_MS tries.
    const HELD_RETRY_MS = [1000, 2000, 4000, 8000, 15000, 30000], HELD_MAX = 64;
    const held = [];
    let heldTimer = null, heldBusy = false;
    const settling = out => out?.ok === false && out.code === 'RESTORE_PENDING';
    const raw = (type, payload, background) => (background ? session.sdkRef.command(type, payload, { background: true }) : session.sdkRef.command(type, payload));
    async function sendOnce(type, payload, background, own) {
        const key = own ? sendKey(type, payload) : null;
        if (key) ownSends.set(key, (ownSends.get(key) ?? 0) + 1);
        try {
            return await raw(type, payload, background);
        } finally {
            if (key) {
                const left = (ownSends.get(key) ?? 1) - 1;
                if (left > 0) ownSends.set(key, left);
                else ownSends.delete(key);
            }
        }
    }
    function drainHeld() {
        heldTimer = null;
        if (heldBusy || !held.length) return;
        heldBusy = true;
        void (async () => {
            try {
                while (held.length) {
                    const item = held[0];
                    let wanted = false;
                    try { wanted = session.hosted && item.guard() !== false; } catch { wanted = false; }
                    if (!wanted) { held.shift(); continue; }   // the reply was taken back (or the chat left): never applied
                    let out = null;
                    try { out = await sendOnce(item.type, item.payload, true, true); } catch (error) { warn(`Story Suite v2 ${item.type} failed`, error); }
                    if (settling(out)) {
                        item.tries += 1;
                        if (item.tries >= HELD_RETRY_MS.length) { held.shift(); warn(`Story Suite v2 ${item.type} was not kept: the native change did not settle`); continue; }
                        heldTimer = timers?.setTimeout?.(drainHeld, HELD_RETRY_MS[item.tries]) ?? null;
                        return;   // later commands wait behind it (order)
                    }
                    held.shift();   // kept, or refused for another reason (not retried)
                    if (out?.ok === false && out.code !== 'REFUSED' && out.code !== 'NOT_FOUND') warn(`Story Suite v2 ${item.type} was not kept: ${out.message ?? out.code}`);
                }
            } finally { heldBusy = false; }
        })();
    }
    function hold(type, payload, guard) {
        if (held.length >= HELD_MAX) return false;
        held.push({ type, payload, guard, tries: 0 });
        if (!heldTimer && !heldBusy) heldTimer = timers?.setTimeout?.(drainHeld, HELD_RETRY_MS[0]) ?? null;
        return true;
    }
    async function send(type, payload, { own = false, background = false, guard = null } = {}) {
        if (!session.hosted || typeof session.sdkRef?.command !== 'function') return null;
        const holdable = own && background && typeof guard === 'function';
        if (holdable && held.length && hold(type, payload, guard)) return { ok: true, queued: true };   // behind the ones already waiting
        try {
            const out = await sendOnce(type, payload, background, own);
            if (holdable && settling(out) && hold(type, payload, guard)) return { ok: true, queued: true };
            if (out && out.ok === false && out.code !== 'REFUSED' && out.code !== 'NOT_FOUND') warn(`Story Suite v2 ${type} was not kept: ${out.message ?? out.code}`);
            return out ?? null;
        } catch (error) {
            warn(`Story Suite v2 ${type} failed`, error);
            return null;
        }
    }

    /**
     * `npcs` (Delta's records) with each one's relationship read from the v2 slice where the slice has an entry: the four numbers,
     * the part-points, and the earned milestones that still hold at those numbers (the scorer infers the rest from the numbers).
     * The same array when not hosted or when nothing differs. Read time only: `npcs` is never changed and nothing is written back,
     * so whatever the sidecar holds for these is not read while hosted (a person with no entry yet keeps their own record).
     */
    function sliceView(npcs) {
        if (!Array.isArray(npcs) || !session.hosted) return npcs;
        const entries = sliceEntries();
        if (!entries?.length) return npcs;
        let changed = false;
        const owners = ownersNow();
        const out = npcs.map(npc => {
            const entry = npc && typeof npc === 'object' ? entryFor(entries, npc, owners) : null;
            if (!entry) return npc;
            const relationship = relationshipOf(entry, npc.relationship);
            const holds = item => item.inferred !== true && Math.sign(relationship[item.axis]) === item.polarity && Math.abs(relationship[item.axis]) > item.threshold;
            const next = {
                relationship, relationshipProgress: normalizeRelationshipProgress(entry.progress),
                relationshipMilestones: normalizeRelationshipMilestones(npc.relationshipMilestones, relationship, { inferFromRelationship: false }).filter(holds),
            };
            if (Object.keys(next).every(key => JSON.stringify(npc[key]) === JSON.stringify(next[key]))) return npc;
            changed = true;
            return { ...npc, ...next };
        });
        return changed ? out : npcs;
    }

    // The story's date after reply `index` (the reply a memory was recorded in), "Icewane 27"; '' without a clock. A replay's scoped
    // adapter forces asOf to the replayed reply, which is this same index, so live and replay agree.
    function storyDateText(index) {
        if (!Number.isInteger(index) || index < 0) return '';
        try {
            const time = session.sdkRef?.query?.('director.time', { asOf: index });
            const minutes = Number.isInteger(time) ? time : time?.minutes;
            return Number.isInteger(minutes) ? storyMinuteText(minutes, director.directorCalendar()) : '';
        } catch { return ''; }
    }

    // The same clock as a whole story day after reply `index` (minutes / 1440; same asOf rules as storyDateText), null without a clock.
    function storyDayNumber(index) {
        if (!Number.isInteger(index) || index < 0) return null;
        try {
            const time = session.sdkRef?.query?.('director.time', { asOf: index });
            const minutes = Number.isInteger(time) ? time : time?.minutes;
            return Number.isSafeInteger(minutes) && minutes >= 0 ? Math.floor(minutes / 1440) : null;
        } catch { return null; }
    }

    return {
        warn, storyDateText, storyDayNumber, runtime, enabled, panel, npcList, presentList, dossierOf, storedSettings, catalog, setupOf, part, sliceEntries,
        entryFor, ownersNow, queries, ...director, send, sliceView, worldSecretsOn, gateInputs,
    };
}
