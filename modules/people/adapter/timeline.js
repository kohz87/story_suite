// The module definition and the timeline (src/storysuite-v2.js): the module definition Delta
// registers with a v2 host (queries, capture, context, settings, screens, tabs), the story clock and calendar link, what Delta sends
// under its own prompt keys, the diagnostics lines, the host events that redraw Delta's views, Delta's card settings and its public paths.
//
// A part of the adapter closure: createTimelinePart(session, deps) gets the adapter's shared state (session) and the adapter's options,
// constants and the parts built before it (deps), and returns what the other parts and the adapter use. No SillyTavern import.

import { ownersOf } from '../meters/npc-meters-parts/owners.js';
import { FEATURE_STAGES, MILESTONE_KIND, NPC_KIND } from '../meters/npc-meters.js';
import { metersCardScreen } from '../meters/npc-meters-screen.js';
import { createPublicPathsDefinition } from '../public-paths.js';
import { createIdentity } from './identity.js';
import { createCallRedactor } from './call-redact.js';
import { hideSecretWatch } from '../core/core-prompts-capture-parts/secret-watch.js';
import { pageHandles } from '../runtime/handles.js';
import { PEOPLE_PROMPT_BLOCKS } from '../prompt-blocks.js';
import { NPC_LINES_PROMPT_BLOCKS } from '../lines-prompt-blocks.js';
import { NPC_RELATIONSHIP_PROMPT_BLOCKS } from '../relationship-prompt-blocks.js';
import { NPC_GRAMMAR_PROMPT_BLOCKS } from '../grammar-prompt-blocks.js';
import { AWAY_PROMPT_BLOCKS } from '../away/away-prompt-blocks.js';
import { SUITE_VERSION } from '../../../core/version.js';

const EVENTS = Object.freeze({
    settingsMounted: 'people:settings-mounted',
    castRendered: 'people:cast-rendered',
    enabledChanged: 'people:enabled-changed',
});

export function createTimelinePart(session, deps) {
    const {
        CAST_TAB_ID, CAST_WIDGET, castPanels, castScreen, castStillShown, castWidget, doc, DOSSIERS_ICON, DOSSIERS_TITLE,
        deathCheck, enabled, linesMode, MODULE_ID, MODULE_NAME, mountSection, notifyChange, npcList, part, peopleSync, presetsBlock, queries, redrawCastViews, renderDossiers, runtime, settleMs, settlePollMs,
        storedSettings, suiteApi, syncDrawer, V2_HOST_EVENT, warn, sliceEntries, entryFor, ownersNow,
    } = deps;
    const callRedact = createCallRedactor({ cast: () => { try { return session.sdkRef?.query?.('packs.content', { kind: 'cast' }); } catch { return null; } } });   // (Diagnostics › Model calls)

    let listening = false;

    // ---- Diagnostics (Story Block's Settings → Diagnostics) ----

    function diagnosticsLines() {
        const api = runtime();
        if (typeof api?.scannerReport !== 'function') return ['NPC State is still loading (no scanner report yet).'];
        const lines = [...api.scannerReport()];
        try {
            const npcs = suiteApi?.npcs?.() ?? [];
            if (Array.isArray(npcs)) lines.push(`Dossiers in this chat: ${npcs.filter(npc => !npc?.archived).length} active, ${npcs.filter(npc => npc?.archived).length} archived, ${npcs.filter(npc => npc?.present).length} present.`);
        } catch { /* the counts are optional */ }
        lines.push(`Hosted in Story Block: ${session.hosted ? 'yes' : 'no'}. Settings panel in the overlay: ${session.mounted ? 'yes' : 'no'}.`);
        return lines;
    }

    // ---- what Delta sends on its own (Story Block's prompt size; its `ownPrompt` hook, SPEC §5) ----

    // Delta's live dossier and, with one-pass capture on, its instruction go out under Delta's own prompt
    // keys, so the host counts them toward its share of the context and shows them in its prompt size and
    // "Show what's sent". The same texts Delta's own What's sent shows (runtime-entry.js nextReplyTexts); nothing
    // is built twice for the prompt and nothing here changes what is sent.
    function ownPrompt() {
        if (!enabled()) return [];
        let preview = null;
        try { preview = suiteApi?.manage?.preview?.(); } catch { return []; }
        const parts = Array.isArray(preview?.parts) ? preview.parts : [];
        return parts
            .filter(item => typeof item?.text === 'string' && item.text)
            .map(item => ({ label: String(item.label ?? MODULE_NAME), text: item.text }));
    }

    // ---- the story's date (Story Director's clock, read only) ----

    // Story Director's `director.time` minutes and `director.calendar` config while hosted, or null: no
    // host, no Story Director (the queries are unknown), or its clock not set yet. calendar.js turns it
    // into a date on Delta's own calendar (storyClockDate) when the two calendars agree.
    // One read of the clock answers every ask until something can have moved it: a host event (a commit, a head move, a turn, a feature or module
    // change) or the end of the current task (a settings edit sends no event; the next task asks again). Nothing moves the clock inside a synchronous
    // run, as withStoryDateMemo already assumes. Without host events (no `sdk.on`) nothing is kept.
    const HOST_CLOCK_EVENTS = ['committed', 'head', 'turn', 'feature', 'modules'];
    let clockMemo = null;
    let clockWatched = null;
    let clockOffs = [];
    const dropClockMemo = () => { clockMemo = null; };
    function unwatchClock() {
        for (const off of clockOffs) { try { off?.(); } catch { /* gone */ } }
        clockOffs = [];
        clockWatched = null;
        clockMemo = null;
    }
    function watchClock(sdk) {
        if (clockWatched === sdk) return true;
        unwatchClock();
        if (typeof sdk?.on !== 'function') return false;
        try {
            for (const name of HOST_CLOCK_EVENTS) {
                const off = sdk.on(name, dropClockMemo);
                if (typeof off !== 'function') throw new Error('no off');
                clockOffs.push(off);
            }
        } catch { unwatchClock(); return false; }
        clockWatched = sdk;
        return true;
    }
    // A time with no date yet (`fromDefault`: the calendar's default start) is no clock: a year read from it would be made up. `dateless: true`
    // answers it all the same, as 0.1.8 did (the step of a reply without the `ageAnchor` mark, calendar/calendar-clock-parts/clock-source.js).
    const answered = (clock, dateless) => (!clock || (clock.fromDefault && !dateless) ? null : structuredClone({ minutes: clock.minutes, calendar: clock.calendar }));
    function storyClock({ dateless = false } = {}) {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return null;
        const keep = watchClock(session.sdkRef);
        if (keep && clockMemo) return answered(clockMemo.clock, dateless);
        const clock = readClock();
        if (keep) {
            clockMemo = { clock };
            const timer = setTimeout(dropClockMemo, 0);
            timer?.unref?.();
        }
        return answered(clock, dateless);
    }
    // The clock as of reply `index` (a scan of that reply dates by it), else null.
    const storyClockAt = index => (session.hosted && typeof session.sdkRef?.query === 'function' && Number.isInteger(index) && index >= 0 ? answered(readClock({ asOf: index }), false) : null);
    function readClock(args = {}) {
        let time = null;
        let calendar = null;
        try {
            time = session.sdkRef.query('director.time', args);
            if (!Number.isSafeInteger(time?.minutes)) return null;
            calendar = session.sdkRef.query('director.calendar', args);   // (the calendar Director used for that reply, with that reply's time)
        } catch {
            return null;
        }
        if (!calendar || typeof calendar !== 'object' || !Array.isArray(calendar.months)) return null;
        const months = calendar.months.map(month => ({ name: String(month?.name ?? ''), days: Number(month?.days) }));
        return { fromDefault: time.fromDefault === true, minutes: time.minutes, calendar: { era: String(calendar.era ?? ''), months, leapYears: calendar.leapYears === true } };
    }

    // Whether Delta's calendar settings matter: Story Director's calendar answers (`director.calendar`) or not. Read only; the
    // settings panel's Expert note follows it.
    function calendarLink() {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return 'none';
        try {
            const calendar = session.sdkRef.query('director.calendar', {});
            return calendar && typeof calendar === 'object' && Array.isArray(calendar.months) ? 'story-director' : 'none';
        } catch {
            return 'none';
        }
    }

    // ---- the module definition ----

    // The story's one timeline is Story Block's store: Delta registers no timeline participant (no checkpoints, no vault writes, no line of its own). Its
    // working copy of the people is a cache of the store's `people` slice (src/adapter/people-sync.js hydrates it on a head change and commits to it);
    // `npc.identity` is answered from the cache without storing anything (adapter/identity.js).
    // Which of the chat's messages the story stands on: Story Block's one active-history filter, `sdk.timeline.history()`, one entry per message of the
    // chat as it stands when asked (`active: false` for a faded one). Delta asks before it builds any prompt from the chat (src/transcript.js), and
    // after a restore the host hides the faded replies with SillyTavern's own flag as well. Never cached here: a delete or a swipe moves the indexes.
    const activeMessages = async () => {
        try {
            const history = await session.sdkRef?.timeline?.history?.();
            return history?.ok === true && Array.isArray(history.messages) ? history.messages.map(message => message?.active !== false) : null;
        } catch { return null; }
    };
    // Story Block's head-selection barrier (docs/v2/TIMELINE.md, HISTORY.md): after a delete, a swipe or a retraction the host raises its barrier and
    // asks every participant to stand on the checkpoint of the selected head (`prepare`, `activate`: the callbacks of a participant), and lowers
    // it only when they do. Nothing here selects a head. `head()` is the host's own look at it (it raises the barrier when a selection is needed and
    // answers RESTORE_PENDING while it is up), so Delta asks it before it reads or writes the dossiers and waits for it. true once the barrier is
    // down (or when the host has no such barrier), false if it is still up after `settleMs`.
    //
    // The wait is bounded by `settleMs`, and ends at once when the host says the block is permanent: a refused head carries `blockedBy`
    // ({ module, code }, Story Block's answer from the version that classifies it); FAILED and STALE are the transient codes the host tries again
    // itself, any other code (SNAPSHOT_UNAVAILABLE, CONFLICT, ...) will not clear by waiting. A host that gives no `blockedBy` is waited for in full.
    // `wait: false` is one look, no waiting (the second look of a send that already waited).
    const TRANSIENT_BLOCKS = new Set(['FAILED', 'STALE']);
    const permanentBlock = answer => {
        const code = answer?.blockedBy?.code;
        return typeof code === 'string' && code !== '' && !TRANSIENT_BLOCKS.has(code);
    };
    const headSettled = async ({ wait = true } = {}) => {
        const head = session.sdkRef?.timeline?.head;
        if (typeof head !== 'function') return true;
        const until = Date.now() + settleMs;
        for (;;) {
            let answer = null;
            try { answer = await session.sdkRef.timeline.head({}); } catch { return true; }
            if (answer?.ok !== false || answer.code !== 'RESTORE_PENDING') return true;
            if (!wait || permanentBlock(answer) || Date.now() >= until) return false;
            await new Promise(resolve => { const timer = setTimeout(resolve, settlePollMs); timer?.unref?.(); });
        }
    };
    const messageGate = Object.freeze({ refresh: activeMessages, settled: headSettled });
    let offNativeChange = null;
    const timeline = createIdentity({ readState: () => runtime()?.getState?.() ?? null });
    function startTimeline() {
        const api = runtime();
        offNativeChange?.();
        // Every change of Delta's own state goes to the store at once (one `people.write` for the reply the cache stands on); nothing waits for a save point.
        offNativeChange = typeof api?.onNativeChange === 'function' ? api.onNativeChange(() => { void peopleSync.commit(); }) : null;
        try { api?.useMessageGate?.(messageGate); } catch { /* an older runtime */ }
    }
    function stopTimeline() {
        try { offNativeChange?.(); } catch { /* gone */ }
        offNativeChange = null;
        try { runtime()?.useMessageGate?.(null); } catch { /* gone */ }
        unwatchClock();
    }
    const definition = Object.freeze({
        id: MODULE_ID,
        name: MODULE_NAME,
        version: SUITE_VERSION,
        promptBlocks: [...PEOPLE_PROMPT_BLOCKS, ...NPC_LINES_PROMPT_BLOCKS, ...NPC_RELATIONSHIP_PROMPT_BLOCKS, ...NPC_GRAMMAR_PROMPT_BLOCKS, ...AWAY_PROMPT_BLOCKS],
        // The optional mechanics (MODULES §F100); a host without the Features API warns and ignores.
        features: part.features,
        commands: Object.freeze({
            ...part.commands,
            'npc.milestone': Object.freeze({ handler: part.commands['npc.milestone'], feature: FEATURE_STAGES }),
        }),
        queries: Object.freeze({ ...queries, ...timeline.queries, 'npc.secrets.open': (state, args, tools) => (enabled() ? part.queries['npc.secrets.open'](state, args ?? {}, tools) : []) }),
        capture: {
            kinds: {
                [NPC_KIND]: { grammar: part.kinds[NPC_KIND].grammar, heads: part.kinds[NPC_KIND].heads, after: part.kinds[NPC_KIND].after },
                [MILESTONE_KIND]: { grammar: part.kinds[MILESTONE_KIND].grammar, feature: FEATURE_STAGES, after: part.kinds[MILESTONE_KIND].after, afterMarked: part.kinds[MILESTONE_KIND].afterMarked },
                // The notes kinds (lie, know, taste, tie) and the line kinds with no grammar line yet (memory, reveal: `heads` only): each behind the notes feature, all handled by the one apply below. `after: ['time']`: a line runs behind the reply's time line (the day rule).
                ...Object.fromEntries(Object.entries(part.kinds).filter(([kind]) => kind !== NPC_KIND && kind !== MILESTONE_KIND).map(([kind, entry]) => [kind, { grammar: entry.grammar, ...(entry.feature === undefined ? {} : { feature: entry.feature }), ...(entry.heads ? { heads: entry.heads } : {}), after: entry.after, ...(entry.afterMarked ? { afterMarked: entry.afterMarked } : {}) }])),
            },
            apply: (ctx, line) => part.kinds[NPC_KIND].apply(ctx, line),
        },
        context: {
            // Nothing about meters while Delta is off; otherwise the same line until the settings change.
            static: () => (enabled() ? part.context.static() : ''),
            tail: (view, room) => (enabled() ? part.context.tail(view, room) : { lines: [], optional: [] }),
            budget: part.context.budget,
        },
        settings: {
            defaults: part.settings.defaults,
            schema: part.settings.schema,
            section: (el, api) => mountSection(el, presetsBlock(api)),
        },
        // Story Block's Settings → Diagnostics (its optional hooks.diagnostics; an older host ignores it):
        // the scanner's route, profile, call counts and last outcome (runtime-entry.js scannerReport),
        // and what Delta sends under its own prompt keys (`ownPrompt`, Story Block's prompt size). `redactSent` is for
        // "Show what's sent": the text of this module's tail with each locked note's line as "Name: 1 hidden note"
        // (a host that does not call it shows the raw text; SillyTavern's own prompt view always does).
        // canGenerate: sending waits while the dossiers catch up after a fallback (history-replay.js).
        // afterCapture: a person the reply's `+ present` brought in gets a record in the reply's own step (meters/npc-lines-parts/present.js).
        // afterReply: the death check (death-check/hook.js), lines mode only (a died line is a lines-mode line); it never holds the reply up.
        hooks: Object.freeze({ afterReply: reply => (enabled() && linesMode?.() === true ? deathCheck?.afterReply(reply) ?? null : null), diagnostics: () => diagnosticsLines(), ownPrompt: () => ownPrompt(), redactSent: text => part.redact(hideSecretWatch(text)), redactCalls: (text, field, state) => callRedact.redact(text, field, state), canGenerate: () => true, afterCapture: (view, info) => (enabled() ? part.afterCapture(view, info) : undefined) }),
        screens: [metersCardScreen, castScreen],
        widgets: { [CAST_WIDGET]: castWidget },
        tabs: [{
            id: CAST_TAB_ID,
            title: DOSSIERS_TITLE,
            icon: DOSSIERS_ICON,
            render: (el) => {
                try { renderDossiers(el); } catch (error) { warn('Story Suite v2 Dossiers tab failed', error); }
                castPanels.pane(el, renderDossiers, castStillShown);   // (flag on: a people section draws it again while it shows this tab)
            },
        }],
    });

    // ---- host lifecycle ----

    // runtime-entry.js takes back (or offers again) what v1 gave Story Block, and the handle's hosted state (runtime/handles.js) follows.
    function announceHosted(on) {
        pageHandles.hosted = Boolean(on);
        try {
            if (typeof doc?.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
                doc.dispatchEvent(new CustomEvent(V2_HOST_EVENT, { detail: { hosted: on } }));
            }
        } catch (error) {
            warn('Story Suite v2 host event failed', error);
        }
        notifyChange();
    }

    // The chat the dossiers belong to (the revision is "<chat key>|<version>"), and whether they are loaded. Older Delta: always loaded.
    function chatKeyOf() {
        try {
            const revision = String(runtime()?.dossierRevision?.() ?? '');
            const at = revision.lastIndexOf('|');
            return at < 0 ? '' : revision.slice(0, at);
        } catch { return ''; }
    }
    function dossiersReady() {
        try { return runtime()?.dossiersReady?.() !== false; } catch { return true; }
    }
    // The values of a chat just opened are the host's baseline, not changes: registering again tells the host the paths came, not that values moved.
    function rebaselinePublicPaths() {
        const sdk = session.sdkRef;
        if (!session.hosted || !sdk || typeof session.offPublicPaths !== 'function') return;
        try { session.offPublicPaths(); } catch (error) { warn('Story Block public paths could not be released', error); }
        session.offPublicPaths = registerPublicPaths(sdk);
    }

    function listen() {
        if (listening || typeof doc?.addEventListener !== 'function') return;
        listening = true;
        doc.addEventListener(EVENTS.settingsMounted, () => {
            if (!session.hosted) return;
            if (session.pendingSection?.isConnected) mountSection(session.pendingSection);
            else syncDrawer();
        });
        // Delta's own page events (a cast drawn in the chat, Delta turned on or off) redraw the Cast
        // tab only while the pane still shows it; once the reader has moved to another tab the pane
        // is let go until the host renders the Cast tab again.
        const rerender = (coalesce = false) => {
            if (!session.hosted) return;
            // A scan that finished late moved moods and presence: the host compares and tells `story:changed`.
            // The first render of a chat's loaded dossiers is no news: its values are the baseline (a quiet re-registration).
            try {
                const key = chatKeyOf();
                if (key !== session.baselineKey) {
                    if (dossiersReady()) { session.baselineKey = key; rebaselinePublicPaths(); void peopleSync.hydrate(); }
                } else session.offPublicPaths?.changed?.();
            } catch (error) { warn('Story Block public paths change failed', error); }
            // Story Director's World screen (the page API's subscribers) redraws its cards too.
            notifyChange(coalesce);   // only a render caused by the streaming message's growth is coalesced/held; everything else goes out at once
            redrawCastViews();
            if (!session.castEl || castPanels.paneCovered(session.castEl)) return;   // (a pane the flag's section draws is not drawn here)
            if (!session.castEl.isConnected || !castStillShown(session.castEl)) {
                session.castEl = null;
                return;
            }
            try { renderDossiers(session.castEl); } catch (error) { warn('Story Suite v2 Dossiers tab failed', error); }
        };
        doc.addEventListener(EVENTS.castRendered, event => rerender(event?.detail?.streaming === true));
        doc.addEventListener(EVENTS.enabledChanged, () => rerender(false));
    }

    // Delta's card settings (src/card-settings.js), for a Story Block that has sdk.registerCardSettings (2.21.0); an older one
    // has none and nothing happens. A refusal is logged and never stops Delta being hosted. Returns the unregister function.
    function registerCardSettings(sdk, definition) {
        if (typeof sdk?.registerCardSettings !== 'function' || !definition) return null;
        try {
            const off = sdk.registerCardSettings(definition);
            return typeof off === 'function' ? off : (typeof off?.unregister === 'function' ? () => off.unregister() : null);
        } catch (error) {
            warn('Story Block card settings were not registered', error);
            return null;
        }
    }

    // The people behind `npc.<name>.<meter>` (src/public-paths.js): the slice's meters at the head, only the meters the reader shows, and the dossier's
    // mood and presence. A tracked person with no entry in the slice yet reads from the dossier's relationship numbers (where the entry would start).
    // An archived person is left out. Nothing while Delta is off or the host is gone.
    function publicPeople() {
        if (!session.hosted || !enabled() || typeof session.sdkRef?.query !== 'function') return [];
        const rows = session.sdkRef.query('npc.meters', {});
        if (!Array.isArray(rows)) return [];
        const defs = part.defs();
        const shown = defs.filter(def => def.show !== false);
        const hiddenMeters = defs.filter(def => def.show === false).map(def => def.id);
        const list = npcList();   // once: the list already carries names, aliases, presence and archived
        const owners = ownersOf(list);   // whose row is whose: NPC State's ownership rule, never a match through another person's alias
        const fold = value => String(value ?? '').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
        const here = new Set(list.filter(npc => npc.present === true && npc.archived !== true).map(npc => fold(npc.name)));
        // Mood and the seed numbers are read without copying the dossier (portraits and notes stay where they are).
        const fieldsOf = entry => {
            if (!entry) return null;
            try {
                const given = runtime()?.publicFields?.(entry.id);
                if (given) return given;
                const full = runtime()?.getNpc?.(entry.id);
                return full && typeof full === 'object' ? { mood: typeof full.mood === 'string' ? full.mood : null, relationship: full.relationship } : null;
            } catch { return null; }
        };
        const byKey = Object.fromEntries(rows.map(row => [row.key, row]));
        // Each row with its owner and the name it goes out under: the owner's, when the row's old name is now another dossier's or no longer one of theirs.
        const paired = rows.map(row => {
            const owner = owners.ownerOf(byKey, row.key);
            const moved = owner && !owners.sameName(owner.name, row.name)
                && (owners.named(row.name).length > 0 || !owners.aliased(row.name).some(npc => npc.id === owner.id));
            return { row, owner, name: moved ? owner.name : row.name };
        });
        const owned = new Set(paired.filter(item => item.owner && item.owner.archived !== true).map(item => fold(item.name)));
        // An entry that is nobody's (left over after a merge) is present when the one dossier that has its name as an alias is.
        const aliasHere = name => {
            if (owners.named(name).length) return false;
            const holders = owners.aliased(name).filter(npc => npc.archived !== true);
            return holders.length === 1 && holders[0].present === true;
        };
        const people = [];
        const taken = new Set();
        const shownIds = new Set();
        for (const { row, owner, name } of paired) {
            if (owner ? owner.archived === true : owned.has(fold(name)) || owners.named(name).some(npc => npc.archived === true)) continue;
            const fields = fieldsOf(owner);
            const meters = {};
            for (const def of shown) if (Number.isFinite(row.meters?.[def.id])) meters[def.id] = row.meters[def.id];
            people.push({
                name, meters, hiddenMeters, present: owner ? owner.present === true : here.has(fold(name)) || aliasHere(name),
                ...(typeof fields?.mood === 'string' ? { mood: fields.mood } : {}),
            });
            taken.add(fold(name));
            if (owner) shownIds.add(owner.id);
        }
        for (const npc of list) {
            if (npc.archived === true || shownIds.has(npc.id) || taken.has(fold(npc.name))) continue;
            const fields = fieldsOf(npc);
            const given = fields?.relationship && typeof fields.relationship === 'object' ? fields.relationship : {};
            const meters = {};
            for (const def of shown) {
                const seed = Number.isFinite(given[def.id]) ? Math.round(given[def.id]) : def.start;
                meters[def.id] = Math.min(def.max, Math.max(def.min, seed));
            }
            people.push({
                name: String(npc.name ?? '').trim(), meters, hiddenMeters, present: here.has(fold(npc.name)),
                ...(typeof fields?.mood === 'string' ? { mood: fields.mood } : {}),
            });
        }
        return people.filter(person => person.name);
    }

    // The names in Story Block's scene (`scene.present`), or null when it cannot answer; also the adapter's scenePresent().
    function scenePresentNames() {
        if (!session.hosted || typeof session.sdkRef?.query !== 'function') return null;
        try {
            const list = session.sdkRef.query('scene.present');
            return Array.isArray(list) ? list.map(name => String(name ?? '').trim()).filter(Boolean) : null;
        } catch {
            return null;
        }
    }

    // A cheap token of what publicPeople() reads: the slice's rows, the dossier revision, who is present, the meter settings and Delta's switch. While it is
    // the same the table built for one synchronous read is reused (src/public-paths.js); any change reads fresh.
    function publicVersion() {
        if (!session.hosted || !enabled() || typeof session.sdkRef?.query !== 'function') return 'off';
        let revision = '';
        try { revision = String(runtime()?.dossierRevision?.() ?? ''); } catch { revision = ''; }
        return JSON.stringify([revision, session.sdkRef.query('npc.meters', {}), scenePresentNames(), storedSettings()]);
    }

    // Delta's public paths, for a Story Block that has sdk.registerPublicPaths (2.22.0); an older one has none and nothing happens.
    // A refusal is logged and never stops Delta being hosted. Returns the unregister function (with `.changed` when the host gives one) or null.
    function registerPublicPaths(sdk) {
        if (typeof sdk?.registerPublicPaths !== 'function') return null;
        try {
            const off = sdk.registerPublicPaths(createPublicPathsDefinition({ people: publicPeople, version: publicVersion }));
            return typeof off === 'function' ? off : null;
        } catch (error) {
            warn('Story Block public paths were not registered', error);
            return null;
        }
    }

    return {
        ownPrompt, storyClock, storyClockAt, calendarLink, timeline, headSettled, startTimeline, stopTimeline, definition, announceHosted, chatKeyOf,
        dossiersReady, listen, registerCardSettings, scenePresentNames, registerPublicPaths,
    };
}
