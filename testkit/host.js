// createHost(): a whole host on a fake SillyTavern context, the way core/boot wires it (registry, settings,
// store, command bus, sdk, turn), for module tests (docs/v2/SPEC.md §10). The store and the command bus are
// imported lazily from ../core/, so the testkit loads where they are missing; `hostAvailable()` says whether
// they are there, for `test(..., { skip })`. `fakes: true` uses the small stand-ins in fakes.js instead.

import { createFakeContext } from './fake-st.js';
import { createFakeBus, createFakeStore } from './fakes.js';
import { createRuntime } from '../core/runtime.js';
import { SETTINGS_SCHEMA } from '../core/settings/schema.js';
import { setRpgLib } from '../modules/rpg/rpg-lazy.js';
import * as leanRpg from '../modules/rpg/index.js';

const RUNTIME = { store: '../core/store.js', commands: '../core/commands.js' };

async function load(path) {
    try { return { module: await import(path) }; } catch (error) {
        return { error };
    }
}

/**
 * { ok, reason, missing }: whether the real store and command bus are in this checkout.
 * `reason` is a sentence for `test(name, { skip: reason })`.
 */
export async function hostAvailable() {
    const missing = [];
    for (const [name, path] of Object.entries(RUNTIME)) {
        const { module, error } = await load(path);
        if (!module) missing.push(`${name}.js (${error?.code === 'ERR_MODULE_NOT_FOUND' ? 'not in this checkout yet' : error?.message})`);
    }
    return {
        ok: !missing.length,
        missing,
        reason: missing.length ? `the Story Block v2 runtime is incomplete here: ${missing.join(', ')}` : '',
    };
}

/**
 * Builds a host. `options`: { modules?: def[] (registered after the core ones), core?: true
 * (register Story Block's core module: scene, inventory, packs, events, assist), callModel?(prompt, opts)
 * (the model behind sdk.callModel and the assist helpers; createFakeModel in model.js scripts one), storeOptions?: the real store's thresholds, fakes?: false (use fakes.js), st?: options for
 * createFakeContext (plus onBlocked?), settings?: initial extension_settings.storySuite (a partial tree is taken as the current schema; its core bucket is `core`), timelineFaults?: { at(phase) } (the
 * timeline calls it at every phase; a test makes it throw to stop there), lazyRpg?: true (the RPG's code is NOT handed to the host: it is
 * imported by `rpgLoad?()` (default: lean-rpg/index.js) only when the feature is on or the chat holds the RPG's records, as in the real page; by
 * default the host has it at once, so a test may switch the feature on and use the RPG without waiting) }.
 * `realDefaults: true` keeps the real defaults of the repair on a miss and of keeping the last two replies' change blocks in the prompt (both on); the host otherwise starts with both off.
 * Returns { st, ctx, registry, settings, features, store, bus, events, sdk, api (the public API), turn, packs, timeline (the host's side of the
 * timeline: { host, capability, … }, docs/v2/TIMELINE.md), send(text, reply, { stopped }),
 * swipe(reply), regenerate(reply), cont(reply), quiet(), head(), close() }; `st` is the fake
 * SillyTavern (fake-st.js), with `st.notices` = [{ reason, moduleId }] for held-back generations; `features` is the
 * reader's feature choices (createFeatureStore: `features.set('my-module.wear', false)`). Throws when the runtime is missing and `fakes` is not set.
 */
export async function createHost(options = {}) {
    const { modules = [], core = true, fakes = false, st: stOptions = {}, settings: initialSettings = null, callModel = null, storeOptions = null, lazyRpg = false, rpgLoad = undefined, realDefaults = false } = options;
    setRpgLib(lazyRpg ? null : leanRpg);
    let createStore = createFakeStore;
    let createCommandBus = createFakeBus;
    if (!fakes) {
        const available = await hostAvailable();
        if (!available.ok) throw new Error(`testkit: ${available.reason}.`);
        ({ createStore } = await import(RUNTIME.store));
        ({ createCommandBus } = await import(RUNTIME.commands));
    }
    const extensionSettings = stOptions.extensionSettings ?? {};
    // A partial tree is the current schema (a tree without one is an old shape, and the first load would set it aside).
    if (initialSettings) extensionSettings.storySuite = { schema: SETTINGS_SCHEMA, ...structuredClone(initialSettings) };
    // The repair on a miss is ON by default (assist `DEFAULTS`); the tests written before that count model calls and read replies with no block, so the
    // test host starts with it off, unless a test sets it or asks for `realDefaults`.
    if (!realDefaults) {
        const bucket = ((extensionSettings.storySuite ??= { schema: SETTINGS_SCHEMA }).modules ??= {});
        const block = (bucket['story-block'] ??= {});
        block.assistRepair ??= false;
        // Keeping the last two replies' change blocks in the prompt is ON by default (host setting keepRecentBlocks); the tests that pin prompts or repeat lines across replies
        // are written for the history without them, so the test host starts with it off too, unless a test sets it or asks for `realDefaults`.
        (extensionSettings.storySuite.core ??= {}).keepRecentBlocks ??= false;
        // Sealing old history (core/turn/seal-idle.js) is ON by default; the long-chat tests rebuild every carrier from scratch, so the test host starts with it off
        // unless a test sets it or asks for `realDefaults`.
        extensionSettings.storySuite.core.sealHistory ??= false;
    }
    const st = createFakeContext({ ...stOptions, extensionSettings });
    // What the reader was told when a generation was held back (a toastr warning live).
    st.notices = [];
    const ctx = st.ctx;

    // The same wiring as core/boot: the core module with its packs part over the
    // fake extension settings, then the given modules.
    // `storeOptions` (checkpointEvery, receiptKeep, …): the real store's own thresholds, for tests that need checkpoints or trimmed receipts early.
    const makeStore = storeOptions && !fakes ? base => createStore({ ...base, ...storeOptions }) : createStore;
    const runtime = createRuntime({
        ctx, core, modules, createStore: makeStore, createCommandBus, callModel, timelineFaults: options.timelineFaults ?? null, rpgLoad,
        onBlocked: stOptions.onBlocked ?? null,
        notify: (reason, moduleId) => st.notices.push({ reason, moduleId }),
    });
    const { registry, settings, store, bus, events, sdk, api, turn, markReady, timeline } = runtime;
    turn.install({ globalName: null });
    st.interceptor = turn.interceptor;
    await turn.onChatChanged();
    markReady();

    return {
        st, ctx, registry, settings, features: runtime.features, store, bus, events, sdk, api, turn, packs: runtime.packs, timeline, writes: runtime.writes, setGuardRefresh: runtime.setGuardRefresh, rpgLoader: runtime.rpgLoader, cardSettings: runtime.cardSettings,
        send: (text, reply = '', { stopped = false } = {}) => st.send(text, { reply, stopped }),
        swipe: (reply = '') => st.generate('swipe', { reply }),
        regenerate: (reply = '') => st.generate('regenerate', { reply }),
        cont: (reply = '') => st.generate('continue', { reply }),
        quiet: (reply = '') => st.generate('quiet', { reply }),
        head: () => store.head(),
        close: () => turn.uninstall({ globalName: null }),
    };
}
