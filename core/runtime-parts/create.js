// Builds Story Block v2's runtime once: registry, settings, store, command bus, sdk, turn and the public API wired together (createRuntime).

import { createCommandBus as realBus } from '../commands.js';
import { personaPortrait } from '../persona-portrait.js';
import { CORE_MODULE_ID, createCoreModule } from '../../modules/scene/domains/index.js';
import { SETTING as ASSIST_SETTING, TIMEOUT_MS as ASSIST_TIMEOUT_MS, createAssistPart } from '../../modules/assist/index.js';
import { CORE_FEATURE, GEAR_FEATURE, createFeatureStore } from '../features.js';
import { createCardSettings } from '../../packs/card-settings.js';
import { currencyOffer } from '../../modules/inventory/money.js';
import { skipOf } from '../../modules/rpg/start-notes.js';
import { XP_RATE_SETTING, xpRateFrom, xpRateOf } from '../../modules/rpg/levels.js';
import { connectionFor } from '../model-call/connection-for.js';
import { MODEL_CALL_ERRORS, createCallQueue, createModelCalls, createOwnCalls, profileName, stModelCall } from '../model-call.js';
import { readRecord } from '../persist.js';
import { createRegistry } from '../registry.js';
import { MAX_CHANGE_LINES, announceModules, createEvents, createSdk, createSettings, makeView, runQuery } from '../sdk.js';
import { stateLinesOf } from './state-lines.js';
import { HOST_SETTINGS_DEFAULTS } from '../sdk/constants.js';
import { loadSettings } from '../settings/load.js';
import { createCardNotes } from '../settings/card-notes.js';
import { createPromptHost } from '../prompt-blocks/host.js';
import { createPromptActions } from '../prompt-blocks/actions.js';
import { bindPromptHost } from '../prompt-blocks/bound.js';
import { displayLines } from '../../modules/scene/extras.js';
import { DEFAULT_HIDDEN } from '../../packs/screens/registry.js';
import { SCENE_SCREEN_ID } from '../../packs/screens/defaults/scene.js';
import { createRewind } from '../timeline/rewind.js';
import { createTimeline, withRuleOverlay } from '../timeline/index.js';
import { createStore as realStore } from '../store.js';
import { createTurn, substituteNames } from '../turn.js';
import { flagOn } from '../runtime/flags.js';
import { createRpgLoader, rpgLib } from '../../modules/rpg/rpg-lazy.js';
import { createPublicApi } from '../public-api.js';
import { createPublicPaths } from '../persist/public-paths.js';
import { initialWithStart, packsFor, withPackCurrency } from '../runtime/start.js';
import { pageStorage, saveOnUnload, storeSaving } from '../runtime/saving.js';
import { HOST_VERSION } from './version.js';

/**
 * createRuntime({ ctx, packs?, core = true, modules = [], createStore?, createCommandBus?, notify?,
 * onBlocked?, onSaveError?, onRegister?(def), branch?(index) (src/v2/rewind.js stBranch), callModel?(prompt, { maxTokens,
 * profile, system, signal }) → text (the assist helpers' and sdk.callModel's model call), modelTimeoutMs? (sdk.callModel's default limit),
 * live?() (SillyTavern's live getContext(); default: globalThis.SillyTavern's, else ctx), fetch?, page? (for
 * beforeunload; default: globalThis.window), timelineFaults? ({ at(phase) }, a test seam: called at every phase of a save
 * point, a restore and a native change), rpgLoad?() → the RPG's library (default: import('../lean-rpg/index.js'); the code is fetched only when the
 * feature is on or the chat holds the RPG's records, rpg-lazy.js) }) → { registry, settings, features, store, bus, events, sdk, turn,
 * markReady, initial, packs, setDialog, ownCalls, timeline }. `timeline` is the host's side of sdk.timeline
 * (src/v2/timeline/, docs/v2/TIMELINE.md): `host` (prepare, activate, abort, recover, nativeEvent, registerParticipant, with the
 * host's authority bound) and `capability`; it is never given to a module. `ownCalls` marks Story Suite's own model calls on the chat's connection (model-call.js). `features` is createFeatureStore() (the reader's choices). `ctx` is SillyTavern's context (or the testkit's fake); `packs` a
 * createPacksPart() result (default: one over ctx.extensionSettings).
 */
export function createRuntime({
    ctx, packs = null, core = true, modules = [], createStore = realStore, createCommandBus = realBus,
    notify, onBlocked = null, onSaveError = null, onRegister = null, branch = null, callModel = null, modelTimeoutMs = undefined,
    live = () => globalThis.SillyTavern?.getContext?.() ?? ctx, fetch = null, page = globalThis.window ?? null, timelineFaults = null, rpgLoad = undefined,
} = {}) {
    let features = null;
    let events = null;
    let guardRefresh = null;   // the UI's redraw for a listener that fails late (setGuardRefresh)
    const registry = createRegistry({ hostVersion: HOST_VERSION, featureValue: id => features?.stored(id) });
    features = createFeatureStore({
        root: () => ctx.extensionSettings,
        registry,
        save: () => ctx.saveSettingsDebounced?.(),
        onChange: change => events?.emit('feature', change),
    });
    const packPart = packs ?? packsFor(ctx);
    const base = createSettings({ root: () => ctx.extensionSettings, registry, save: () => ctx.saveSettingsDebounced?.() });
    // The chat's rule settings (a restore sets them, docs/v2/TIMELINE.md) are read in preference to the global ones.
    // The chat's frame (the currency its game had when it began), or null before one is written.
    const frameNow = () => { try { return store.head()?.domains?.frame ?? null; } catch { return null; } };
    const settings = withRuleOverlay(withPackCurrency(base, () => currencyOffer(frameNow(), packPart.startState().currency)), {
        registry, state: () => { try { return store.head(); } catch { return null; } },
    });
    // The settings a card may recommend (packs/card-settings.js); Story Block's own are registered below, the others' through sdk.registerCardSettings.
    const cardSettings = createCardSettings();
    let sdk = null;
    let bus = null;
    let timeline = null;
    // The reader's messages on the line of history (the timeline's `view.lastUser` reader leaves out the faded ones): the starting kit is open at 0.
    const readersOf = () => {
        const list = Array.isArray(ctx.chat) ? ctx.chat : null;
        if (!list) return null;
        const seen = typeof timeline?.active === 'function' ? timeline.active('view.lastUser').messages(list) : list;
        return seen.filter(message => message?.is_user).length;
    };
    // Whether the line of history is still just the opening greetings: at least one message, none from the reader and none that carries a Story Block reply record (null: not known).
    // A narrator or member that spoke on its own, or a reply, ends it, so deleting only the reader's messages does not reopen the starting kit; a group chat's several greetings do not.
    const greetingOnlyOf = () => {
        const list = Array.isArray(ctx.chat) ? ctx.chat : null;
        if (!list) return null;
        const seen = typeof timeline?.active === 'function' ? timeline.active('view.lastUser').messages(list) : list;
        return seen.length > 0 && seen.every(message => {
            if (!message || message.is_user) return false;
            // A captured reply carries `reply: true` (turn.js); a record from before the mark (no `mv`) other than the head greeting's is taken for a reply, so old chats stay closed.
            // A record with `mv` and no mark is the reader's own edits on a greeting (the kit's adds), and stays a greeting.
            const record = readRecord(message);
            if (!record) return true;
            if (record.reply === true) return false;
            // (whatever the mark: a story block or a receipt of the story is a reply's)
            if ((record.spans ?? []).some(span => span?.story !== false) || (record.receipts ?? []).some(receipt => receipt?.cause !== 'ui')) return false;
            return record.mv === 1 || (record.checkpoint !== undefined && message === seen[0]);
        });
    };
    let chatterReaders = null;   // the timeline's readers of earlier messages for the Inner chatter tail line and its two queries
    let assistCall = async () => { throw new Error('Story Block is not ready.'); };
    let turn = null;
    // What a reply's display lines (Choices, Inner chatter; extras.js) show, read from its text with the
    // same cap the capture read it with (the host's maxChangeLines).
    // `message` (optional): the reply itself, for its caretWords mark.
    const display = (mes, message = null) => {
        const cap = settings()?.maxChangeLines;
        // (the mark read directly: turn/rule-marks.js pulls in the RPG's code, which the page start must not load)
        const marks = readRecord(message)?.rules, caret = Array.isArray(marks) && marks.includes('caretWords');
        return displayLines(mes, { entryOf: word => registry.capture(word), max: Number.isInteger(cap) && cap > 0 ? cap : MAX_CHANGE_LINES, caret });
    };
    // Our own calls on the chat's connection (model-call.js): marked for the turn's prompt handlers.
    const ownCalls = createOwnCalls();
    const marked = base => (prompt, options = {}) => (profileName(options?.profile)
        ? base(prompt, options)
        : ownCalls.around(prompt, () => base(prompt, options)));
    if (core) {
        registry.register(createCoreModule({
            hooks: name => registry.hooks(name),
            hookEntries: name => registry.hookEntries(name),
            // A failing item.define hook goes to the Problems list (the turn is made below).
            problem: entry => turn?.report(entry),
            settings: () => settings(CORE_MODULE_ID),
            // The chatter the reader may send back to the story (its setting): the replies and how to read one.
            // The head reply's index too, for `scene.moved` (the store is made below; asked only later).
            // Whether Story Director's World screen is there (it shows the chatter; else Scene does: `scene.chatter`).
            extras: { chatId: () => (typeof ctx.getCurrentChatId === 'function' ? ctx.getCurrentChatId() : ctx.chatId) ?? '', interaction: () => sdk?.interaction ?? null, promptChat: () => chatterReaders.prompt.messages(ctx.chat), headChat: () => chatterReaders.head.messages(ctx.chat), repliesChat: () => ({ chat: ctx.chat, faded: chatterReaders.head.faded() }), sceneChat: () => chatterReaders.scene.messages(ctx.chat), display, headIndex: () => store.headIndex(), stateBefore: index => store.before(index), proofs: () => store.proofs(), receipts: () => store.receipts?.() ?? [], problems: () => store.problems?.() ?? [], readers: () => readersOf(), greetingOnly: () => greetingOnlyOf(), chatEmpty: () => Array.isArray(ctx.chat) && ctx.chat.length === 0, rpgOn: () => registry.featureOn(CORE_FEATURE.leanRpg), gearOn: () => registry.featureOn('story-block.gear') && registry.featureOrReplacementOn(CORE_FEATURE.leanRpg), persona: () => { try { return (live() ?? ctx)?.name1 ?? ''; } catch { return ctx?.name1 ?? ''; } }, portrait: () => personaPortrait(live() ?? ctx), worldShown: () => registry.screens().some(screen => screen.id === DEFAULT_HIDDEN[SCENE_SCREEN_ID]) },
            version: HOST_VERSION,
            interaction: kindId => registry.interaction(kindId),
            flagOn: name => flagOn(() => ctx.extensionSettings, name),
            timeline: () => timeline,
            dataModules: { state: () => store.head(), lifecycle: id => registry.lifecycle(id), restore: () => registry.restore(), boardOn: () => registry.featureOn(CORE_FEATURE.leanRpg), rpgReplaced: () => !registry.featureOn(CORE_FEATURE.leanRpg) && registry.featureOrReplacementOn(CORE_FEATURE.leanRpg), persona: () => { try { return (live() ?? ctx)?.name1 ?? ''; } catch { return ctx?.name1 ?? ''; } } },
            // The RPG's hooks read the chat and its metadata; no model is asked for rolls.
            leanRpg: { callModel: (prompt, options = {}) => assistCall(prompt, options), chat: () => ctx.chat, metadata: () => { try { return (live() ?? ctx)?.chatMetadata ?? null; } catch { return ctx?.chatMetadata ?? null; } }, onPlanning: working => events?.emit('head', { index: store.headIndex(), reason: working ? 'fight-start' : 'fight-start-done' }) },
            packs: packPart,
            // Due events are the host's own system cues: straight to the bus (the public sdk only runs
            // the reader's 'ui' actions), with the same 'committed' event the sdk sends.
            command: (type, payload, options) => {
                if (!bus) return { ok: false, code: 'FAILED', message: 'Story Block is not ready.' };
                const result = bus.command(type, payload, options);
                const tell = value => {
                    if (value?.ok) events.emit('committed', { receipt: value.receipt, standalone: true });
                    return value;
                };
                return typeof result?.then === 'function' ? result.then(tell) : tell(result);
            },
            query: (name, args) => {
                if (!sdk) throw new Error('Story Block is not ready.');
                return sdk.query(name, args);
            },
            // The two optional helpers, off until the reader turns them on (Story Block's features).
            assist: createAssistPart({
                settings: () => ({
                    ...settings(CORE_MODULE_ID),
                    [ASSIST_SETTING.classifier]: registry.featureOn(CORE_FEATURE.preroll),
                    [ASSIST_SETTING.extractor]: registry.featureOn(CORE_FEATURE.extractor),
                }),
                grammar: () => registry.contexts().flatMap(context => context.kinds.map(kind => kind.grammar)).filter(Boolean),
                // The scene's place, the map's places (the atlas's when Story Director is on, else the packs') and the story's date and
                // time, for the safety net (assist/where.js). A query that is not there or throws is none of it.
                where: () => {
                    const ask = (name, args) => { try { return sdk?.query(name, args); } catch { return null; } };
                    const clock = ask('director.time', {});
                    return { here: ask('scene.place', {}), places: [...(ask('atlas.places', {}) ?? []), ...(ask('packs.content', { kind: 'places' }) ?? [])],
                        time: typeof clock?.text === 'string' ? clock.text : '',
                        // The Chronicle's open world events and factions (Story Director), so the safety net reuses a name.
                        world: { events: ask('chronicle.events', { open: true }) ?? [], factions: ask('chronicle.factions', {}) ?? [] } };
                },
                // The story's Place, Present, Wallet and Carried lines as the narrator was given them (for the repair of a reply with no block).
                persona: () => { try { return String((live() ?? ctx)?.name1 ?? ''); } catch { return String(ctx?.name1 ?? ''); } },
                state: () => stateLinesOf(registry, () => makeView({ store, registry, settings, chat: ctx.chat })),
                skip: skipOf(() => chatMetadata()),
                rpgReplaced: () => !registry.featureOn(CORE_FEATURE.leanRpg) && registry.featureOrReplacementOn(CORE_FEATURE.leanRpg),
                chat: () => ctx.chat,
                chatId: () => ctx.getCurrentChatId?.() ?? ctx.chatId ?? '',
                hasKind: kind => {
                    const entry = registry.capture(kind);
                    return Boolean(entry) && !entry.off;
                },
                // Through sdk.callModel's rules and its queue per connection (model-call.js), as the host's
                // own call: no wait for an idle chat (the pre-roll asks while the reply is prepared).
                callModel: (prompt, options = {}) => assistCall(prompt, options),
            }),
        }));
    }
    for (const def of modules) registry.register(def);
    // The one settings tree (B3 F3): an old-shaped one moves to storySuite_legacy, the defaults go in.
    loadSettings({ root: () => ctx.extensionSettings, registry, coreDefaults: HOST_SETTINGS_DEFAULTS, save: () => ctx.saveSettingsDebounced?.() });

    // A replay that moves counts (a reply before them deleted) checks the domains it moved (B3-8).
    const validate = (state, names) => names.flatMap(name => {
        const fn = registry.validator(name);
        if (typeof fn !== 'function') return [];
        try {
            const errors = fn(state?.domains?.[name], state);
            return Array.isArray(errors) ? errors.map(String) : [];
        } catch (error) {
            return [`The ${name} check failed: ${error?.message ?? error}`];
        }
    });
    const saving = storeSaving({ ctx, live, fetch, onSaveError, storage: pageStorage(page) });
    const store = createStore({ ...saving, validate, scratch: name => registry.scratch(name), seed: name => registry.deferredInitial(name), holders: name => registry.holders(name), replayEnv: () => registry.features().map(feature => `${feature.id}${registry.featureOn(feature.id) ? '+' : '-'}`).join(',') + '|' + registry.rulesSignature(), marked: () => { try { return registry.featureOn('story-block.gear') && registry.featureOrReplacementOn(CORE_FEATURE.leanRpg); } catch { return false; } } });
    saveOnUnload(store, page, { fits: saving.keepaliveFits });
    bus = createCommandBus({ store, registry, settings });
    // `turn` is built after the events: a module listener's failure is reported through it when it is called.
    events = createEvents({ flag: name => flagOn(() => ctx.extensionSettings, name), report: entry => turn?.report(entry), problems: id => turn?.problems(id), refresh: () => guardRefresh?.() });
    // The timeline (docs/v2/TIMELINE.md): save points, restores, participants. Its archive is in the open chat's metadata.
    const chatMetadata = () => {
        try { return (live() ?? ctx)?.chatMetadata ?? null; } catch { return ctx?.chatMetadata ?? null; }
    };
    timeline = createTimeline({
        store, registry, metadata: chatMetadata, chat: () => ctx.chat, settings: id => settings(id), faults: timelineFaults,
        // a message a restore hid or showed again is drawn again; a message that could not be hidden is a Problem
        redraw: (index, message) => { try { ctx.updateMessageBlock?.(index, message); } catch { /* drawn from the saved chat later */ } },
        problem: entry => turn?.report(entry),
        query: (name, args, state) => runQuery(registry, state, name, args),
        barrier: (state, reason) => {
            registry.setRestore(state, reason);
            announceModules(registry, events);
        },
        announce: receipt => events.emit('committed', { receipt, standalone: true }),
    });
    chatterReaders = { prompt: timeline.active('prompt.chatter'), head: timeline.active('query.chatter.head'), scene: timeline.active('query.scene.chatter') };
    const rewind = createRewind({ ctx, store, events, ...(branch ? { branch } : {}) });
    let dialogOpener = null;
    let dialogCurrent = null;
    // One model call at a time per connection (the host setting `callQueue`, default on; MODULES §G).
    const callQueue = createCallQueue({ enabled: () => settings()?.callQueue !== false });
    const modelCalls = createModelCalls({
        queue: callQueue,
        roleProfile: role => connectionFor(role, settings()),
        call: marked(callModel ?? stModelCall),
        gate: { whenIdle: () => turn?.whenIdle?.() ?? Promise.resolve() },
        featureOn: id => registry.featureOn(id),
        featureModule: id => (registry.features?.() ?? []).find(feature => feature?.id === id)?.moduleId ?? null,
        ...(modelTimeoutMs !== undefined ? { timeoutMs: modelTimeoutMs } : {}),
    });
    // The assist helpers' call (assist/index.js: (prompt, { maxTokens, profile, helper }) → text, throwing
    // with a code on failure; an empty answer is '' as before).
    assistCall = async (prompt, { maxTokens, profile = '', role = '', helper = 'pre-roll', timeoutMs } = {}) => {
        const result = await modelCalls.callModel({ prompt, maxTokens, profile, role, module: `${CORE_MODULE_ID} (${helper === 'extractor' ? 'safety net' : helper === 'repair' ? 'repair of a missing block' : helper === 'precheck' ? 'fight setup' : helper === 'rolls' ? 'rolls' : 'pre-roll'})`, timeoutMs: (helper === 'rolls' || helper === 'precheck') && Number.isFinite(timeoutMs) ? timeoutMs : ASSIST_TIMEOUT_MS }, { idle: false, urgent: helper === 'pre-roll' || helper === 'precheck' || helper === 'rolls', givesWay: helper === 'extractor' || helper === 'repair' });
        if (result.ok) return result.text;
        if (result.error === MODEL_CALL_ERRORS.EMPTY) return '';
        throw Object.assign(new Error(result.message), { code: result.error });
    };
    // The prompt blocks (Settings: Prompts and card): the registered modules' blocks and the reader's texts, bound for the modules that build prompts.
    const prompts = createPromptHost({
        moduleDefs: () => registry.modules(), core: () => base(), writeCore: (key, value) => base.set(undefined, key, value), moduleSettings: id => base(id), metadata: chatMetadata,
        saveMetadata: () => { try { const c = live() ?? ctx; (c.saveMetadata ?? c.saveMetadataDebounced)?.call(c); } catch { /* saved with the next chat write */ } },
    });
    bindPromptHost(prompts);
    const publicPaths = createPublicPaths();   // the paths modules offer to the public API (sdk.registerPublicPaths)
    const made = createSdk({ prompts, publicPaths, store, bus, registry, settings, events, chat: () => ctx.chat, onRegister: def => onRegister?.(def), rewind,
        substitute: text => substituteNames(text, ctx), dialog: (screenId, opts) => dialogOpener?.(screenId, opts) ?? null,
        dialogCurrent: () => dialogCurrent?.() ?? null, reread: (index, options) => turn?.reread(index, options), callModel: modelCalls.callModel, timeline, seed: () => turn?.seed(), cardSettings,
        flag: name => flagOn(() => ctx.extensionSettings, name),
        interactionDeps: { meta: () => { try { return (live() ?? ctx)?.chatMetadata ?? null; } catch { return ctx?.chatMetadata ?? null; } }, save: () => { try { const c = live() ?? ctx; (c.saveMetadata ?? c.saveMetadataDebounced)?.call(c); } catch { /* the choice lasts this page only */ } }, // (the reader as the party roster finds them: the Character named like the persona, else the only Character, else the first one (as the rolls do), so a persona that is not a Character's name still plays its fight)
            persona: () => { let name = ''; try { name = String((live() ?? ctx)?.name1 ?? ''); } catch { name = String(ctx?.name1 ?? ''); } try { const actors = rpgLib()?.rosterOf(store.head(), name)?.actors ?? []; return (actors.find(actor => actor.pc) ?? actors[0])?.name ?? name; } catch { return name; } } } });
    sdk = made.sdk;
    registerOwnCardSettings();
    // Story Block's own owner of card settings: the RPG, Gear in fights and the XP rate. Applying persists exactly as Settings → RPG does
    // (the feature store's set, the settings' set).
    function registerOwnCardSettings() {
        const onOff = value => (value ? 'on' : 'off');
        // The sections of a game pack Story Block's own settings fill (Tools: Export settings as a game pack); read from the reader's own settings (not the pack currency laid over them).
        const io = { read: key => base(CORE_MODULE_ID)?.[key], write: (key, value) => settings.set(CORE_MODULE_ID, key, value) };
        cardSettings.registerOwn({
            owner: CORE_MODULE_ID,
            label: 'Story Block',
            // (fetched when the export is asked for: the page start reaches neither the RPG's code nor the pack checker)
            loadSections: async () => {
                const [money, rpg] = await Promise.all([import('../../modules/scene/domains/core/game-sections.js'), import('../../modules/rpg/game-sections.js')]);
                return { ...money.moneySections(io), ...rpg.rpgSections(io) };
            },
            keys: {
                rpg: { label: 'RPG', valueText: onOff, valid: value => typeof value === 'boolean' },
                gear: { label: 'Gear', valueText: onOff, valid: value => typeof value === 'boolean' },
                rpgXpRate: { label: 'XP rate', valueText: value => `${value}%`, valid: value => xpRateOf(value) !== null },
            },
            read: key => (key === 'rpg' ? registry.featureOn(CORE_FEATURE.leanRpg) === true
                : key === 'gear' ? registry.featureOn(GEAR_FEATURE) === true
                    : xpRateFrom(settings(CORE_MODULE_ID) ?? {})),
            apply: async values => {
                const applied = [];
                for (const [key, value] of Object.entries(values)) {
                    if (key === 'rpg' || key === 'gear') {
                        if (features.set(key === 'rpg' ? CORE_FEATURE.leanRpg : GEAR_FEATURE, value) !== undefined) applied.push(key);
                    } else if (key === 'rpgXpRate' && xpRateOf(value) !== null) {
                        if (settings.set(CORE_MODULE_ID, XP_RATE_SETTING, value) !== undefined) applied.push(key);
                    }
                }
                return { applied };
            },
        });
    }
    const initial = () => initialWithStart(registry);
    // While stored packs wait for the checker the turn writes no state (their start would be missing): the turn asks `hold`, and `landed` says when to look again.
    initial.hold = () => { try { return packPart?.packs?.unchecked?.() ?? null; } catch { return null; } };
    initial.landed = () => { try { return packPart?.packs?.ready?.(); } catch { return undefined; } };
    // The RPG's code comes in before a chat that needs it is read (the turn awaits `prepare`), and the moment the reader switches the feature on.
    const rpgLoader = createRpgLoader({
        ...(rpgLoad ? { load: rpgLoad } : {}),
        featureOn: () => registry.featureOn(CORE_FEATURE.leanRpg), chat: () => ctx.chat, metadata: chatMetadata, problem: entry => turn?.report(entry),
    });
    events.on('feature', () => { rpgLoader.ensure({ scan: false }); });
    // The pack checker too (packs/installed.js): fetched at once when packs are stored, awaited before a chat is read; undefined when nothing is to be waited for.
    const checkerReady = () => { try { return packPart?.packs?.ready?.(); } catch { return undefined; } };
    const prepareLibs = options => {
        const rpg = rpgLoader.ensure(options), checker = checkerReady();
        return rpg && checker ? Promise.all([rpg, checker]) : rpg ?? checker;
    };
    checkerReady();
    turn = createTurn({ ctx, live, store, bus, timeline, registry, settings, events, onBlocked, initial, prepare: options => prepareLibs(options), ownPrompt: eventData => ownCalls.owns(eventData), ...(notify ? { notify } : {}) });
    // The public API (public-api.js, docs/v2/PUBLIC-API.md): the head state read through the queries and readers that exist, events after the store has written.
    const apiPersona = () => { try { return String((live() ?? ctx)?.name1 ?? ''); } catch { return String(ctx?.name1 ?? ''); } };
    const api = createPublicApi({
        version: HOST_VERSION,
        hostReady: made.sdk.ready,
        state: () => store.head(),
        before: index => { try { return store.before?.(index) ?? null; } catch { return null; } },
        ask: (state, name, args) => runQuery(registry, state, name, args, { receipts: () => store.receipts?.() ?? [] }),
        rpgOn: () => registry.featureOn(CORE_FEATURE.leanRpg),
        persona: apiPersona,
        events,
        publicPaths,
        latestIndex: () => { try { return Math.max(0, (ctx.chat?.length ?? 1) - 1); } catch { return 0; } },
        chatId: () => (typeof ctx.getCurrentChatId === 'function' ? ctx.getCurrentChatId() : ctx.chatId) ?? '',
        // A reply's state is written before its events go out (a reply's idle save is brought forward only while a listener waits for it).
        saved: async () => { try { if (store.dirty?.() === true) await store.saveSoon?.(); } catch { /* a failed save is told and tried again by the store */ } },
    });
    // A view with a dialog mount plugs it in here, for sdk.dialog.open (and .current); none does since B4-4, so open answers null.
    const setDialog = (fn, current = null) => {
        dialogOpener = typeof fn === 'function' ? fn : null;
        dialogCurrent = typeof current === 'function' ? current : null;
    };
    const setGuardRefresh = fn => { guardRefresh = typeof fn === 'function' ? fn : null; };
    /** `writes`: the reader's own stores for the Story Suite view (the public sdk reads settings and has no setter). */
    const notes = createCardNotes({ root: () => ctx.extensionSettings, save: () => ctx.saveSettingsDebounced?.() });
    const writes = Object.freeze({ settings: Object.freeze({ set: (id, key, value) => settings.set(id, key, value), keep: notes.keep, kept: notes.kept }), features: Object.freeze({ set: (id, on) => features.set(id, on) }), prompts: createPromptActions(prompts) });
    return { writes, registry, settings, features, store, bus, events, sdk, api, turn, rpgLoader, setGuardRefresh, markReady: made.markReady, bindPanels: made.bindPanels, initial, packs: packPart, cardSettings, setDialog, display, ownCalls, callQueue, timeline };
}
