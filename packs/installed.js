// The installed pack list in `extension_settings.storySuite.packs` (pure apart from the
// injected settings access).
//
// Packs are a reader's library, not chat state: they live in extension settings, shared by
// every chat. What a pack gives a chat is copied into that chat's state when it is used (an
// item def when the story names the item, the start state when the chat begins), so
// switching a pack off later never rewrites a story already told.
//
// Stored entry: `{ id, version, kind?, enabled, source: 'file' | 'lorebook', origin, pack }` (`kind`: 'world' | 'game', format 4 packs only) where
// `pack` is the pack as given (validated). Where SillyTavern's user files can be reached the pack is kept there instead (pack-bodies.js): the entry
// has `file` and `bytes` in place of `pack`, the file is read with the checker (a stored pack waits for both), and a pack still inside the
// settings is moved out once, after the first load. It is checked again on read, so a hand-edited
// settings file cannot slip anything past the validator; a stored pack that no longer
// passes stays listed with its problem and gives no content.
//
// The pack checker (validate.js and its parts, about 1,500 lines) is loaded when it is first needed, not at startup (Story Block 2.23.x,
// "lazy checker"): `ensure()` fetches it when packs are stored (the runtime starts that when it is built) or when `ready()`, `install` or the
// card offer ask for it. Until it is there a stored pack is listed as "still loading" and gives no content, and that answer is never
// kept; the turn awaits `ready()` through `prepare` before a chat is read (runtime.js), so replay never sees the gap.

import { HOST_CAPABILITIES, LIMITS } from './limits.js';
import { HOST_VERSION } from './validate/core.js';
import { findPackEntries } from './lorebook.js';
import { byteLength } from './safety.js';
import { packTag } from './kind.js';
import { isAddOn, readPacks } from './selection.js';
import { deepFreeze } from '../core/ops/freeze.js';
import { createOwn } from './own.js';
import { packPortraitNames } from './portrait-names.js';
import { createPackBodies } from './pack-bodies.js';

const SOURCES = ['file', 'lorebook'];

// The checker, once loaded (shared by every installed list), and the load on its way.
let validator = null;
let pairer = null;
let loading = null;
const loadChecker = () => {
    loading ??= import('./validate.js').then(lib => { pairer = lib.checkPairing; validator = lib.validatePack; return validator; }, error => { loading = null; throw error; });
    return loading;
};
/** Whether the pack checker is loaded (tests). */
export const checkerLoaded = () => validator !== null;
const STILL_LOADING = { ok: false, errors: [{ code: 'LOADING', path: '', message: 'The pack checker is still loading.' }] };

// The selected world and game of format 4 live beside the list: `storySuite.selected = { world, game }`, an id, null (none chosen on purpose) or absent (never chosen).
const KINDS = ['world', 'game'];

const countOf = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
/** What a normalized pack adds beside its content lists, in words: "coins", "a calendar", "3 weather tables"… */
// Whether a calendar's months are the twelve real ones (the Settings line then says just "a calendar").
const REAL = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const realMonths = calendar => Array.isArray(calendar?.months) && calendar.months.length === 12 && calendar.months.every((month, at) => String(month?.name ?? '').toLowerCase() === REAL[at]);

export function extrasOf(pack) {
    const out = [];
    if (pack.currency) out.push(Array.isArray(pack.currency.coins) && pack.currency.coins.length ? `${countOf(pack.currency.coins.length, 'coin')}` : 'a money word');
    if (pack.economy) out.push('a money scale');
    if (pack.calendar) out.push('a calendar');
    if (pack.weather?.tables?.length) out.push(countOf(pack.weather.tables.length, 'weather table'));
    if (pack.screens?.length) out.push(countOf(pack.screens.length, 'screen'));
    if (pack.layouts?.length) out.push(countOf(pack.layouts.length, 'layout'));
    if (pack.theme && Object.keys(pack.theme).length) out.push('a theme');
    return out;
}

/**
 * `settings`: `{ read() → the storySuite settings object (created by the caller), save() }`.
 * `capabilities()`: the capability names this Story Block has, or null when unknown.
 * `hostVersion`: Story Block's version, or a function giving it (read at each install).
 * `portraits`: the pack portraits' store (portraits.js), or null: it takes the images picked with a pack and forgets them with it.
 * `bodies`: where the packs' text is kept (pack-bodies.js); the default keeps it inside the settings.
 */
export function createInstalled({ settings, hostVersion = HOST_VERSION, capabilities = () => null, limits = LIMITS, portraits = null, bodies = createPackBodies() } = {}) {
    if (!settings || typeof settings.read !== 'function') throw new Error('createInstalled needs settings.read().');
    const host = () => (typeof hostVersion === 'function' ? hostVersion() : hostVersion) || HOST_VERSION;
    // The capability names this Story Block has: the modules' (still null when unknown) and its own (limits.js HOST_CAPABILITIES).
    const have = () => {
        const names = capabilities();
        return Array.isArray(names) ? [...new Set([...names, ...HOST_CAPABILITIES])] : null;
    };
    // (a stored pack is not held to the strict `when` check of install: an installed pack with one unreadable condition keeps working, that event alone invalid)
    const checked = new WeakMap();  // stored pack object → validatePack result
    const sizes = new WeakMap();    // stored pack object → its size in bytes (the list is asked several times a reply)
    const listeners = new Set();
    // → a promise while the checker is to be fetched (it is wanted: packs are stored, or `force`), else undefined (nothing to wait for).
    // Never rejects: a load that failed leaves the packs unchecked (listed as loading) and asks again at the next call.
    let announced = false, failed = false;
    // stored packs the checker has not yet looked at → 'loading' | 'failed' | null (the turn writes no pack-dependent state while this is set)
    const listed = () => { try { const list = settings.read()?.packs; return Array.isArray(list) ? list.filter(entry => entry && typeof entry === 'object') : []; } catch { return []; } };   // (reading creates nothing)
    const stored = () => listed().length > 0;
    const ensure = ({ force = false } = {}) => {
        const reading = bodies.load(listed());
        const checking = validator || (!force && !stored()) ? undefined
            : loadChecker().then(() => { failed = false; if (!announced) { announced = true; for (const fn of listeners) fn(); } return true; }, () => { failed = true; return false; });
        if (!reading && !checking) { moveOut(); return undefined; }
        return Promise.all([checking, reading]).then(([ok]) => {
            if (reading && told !== reading) { told = reading; for (const fn of listeners) fn(); }   // (once a read, however many asked for it)
            moveOut();
            return ok ?? true;
        });
    };
    let told = null;
    // A pack a chat reads: the selected world, any game (the other games' trackers are read too), a format 3 pack switched on. Only these hold a
    // chat's start while their file is read or cannot be (a pack nobody uses that lost its file only says so in its row).
    const inUse = entry => (entry.kind === 'world' ? picks().world === entry.id : entry.kind === 'game' ? true : entry.enabled !== false);
    // A pack still inside the settings goes to a file, once a page (a failure leaves it where it is, so a server that refuses is asked once).
    let moving = false;
    const moveOut = () => {
        if (moving || !validator || !bodies.available()) return;
        const inside = listed().filter(entry => typeof entry.id === 'string' && entry.pack && typeof entry.pack === 'object');
        if (!inside.length) return;
        moving = true;
        (async () => {
            let moved = 0;
            for (const entry of inside) {
                try {
                    const { file, bytes } = await bodies.store(entry.id, entry.pack);
                    if (!listed().includes(entry) || !entry.pack) continue;   // removed or replaced meanwhile
                    entry.file = file;
                    entry.bytes = bytes;
                    delete entry.pack;
                    moved += 1;
                } catch { /* it stays inside the settings */ }
            }
            if (moved) await changed();
        })();
    };

    const root = () => {
        const value = settings.read();
        if (!Array.isArray(value.packs)) value.packs = [];
        return value;
    };
    const entries = () => root().packs.filter(entry => entry && typeof entry === 'object');
    const picks = () => { const value = root().selected; return value && typeof value === 'object' ? value : {}; };
    // The installed packs that check, with their entries, in list order.
    const valid = () => entries().map(entry => ({ entry, result: check(entry) })).filter(({ result }) => result.ok).map(({ entry, result }) => ({ entry, pack: result.pack }));
    const selectedIn = list => Object.fromEntries(KINDS.map(kind => [kind, list.find(({ pack }) => pack.kind === kind && pack.id === picks()[kind] && !isAddOn(pack))?.pack.id ?? null]));
    const isOn = (entry, pack) => (pack?.kind ? isAddOn(pack) || selectedIn(valid())[pack.kind] === pack.id : entry.enabled !== false);
    // Chooses the world or the game (an id, or null for none / the built-in game); an id that is not an installed pack of that kind, or an add-on, is refused.
    const choose = async (kind, id) => {
        if (!KINDS.includes(kind)) return false;
        if (id !== null && !valid().some(({ pack }) => pack.kind === kind && pack.id === id && !isAddOn(pack))) return false;
        if (picks()[kind] === id) return true;
        root().selected = { ...picks(), [kind]: id };
        await changed();
        return true;
    };
    const check = entry => {
        const body = bodies.body(entry);
        if (body === undefined && typeof entry.file === 'string') {
            const why = bodies.problem(entry);
            if (!why) { ensure(); return STILL_LOADING; }
            return { ok: false, errors: [{ code: 'PACK_FILE', path: '', message: `The pack's file could not be read: ${why}.` }] };
        }
        if (!body || typeof body !== 'object') return { ok: false, errors: [{ code: 'NOT_OBJECT', path: '', message: 'The stored pack is missing.' }] };
        if (!validator) { ensure(); return STILL_LOADING; }
        if (!checked.has(body)) {
            const result = validator(body, { hostVersion: host(), limits, readableConditions: false });
            if (result.ok) deepFreeze(result.pack);   // once here: packs.content hands its records out without copying
            checked.set(body, result);
        }
        return checked.get(body);
    };
    const changed = async () => {
        await settings.save?.();
        for (const fn of listeners) fn();
    };
    const sizeOf = entry => {
        const body = bodies.body(entry);
        if (body === undefined && Number.isInteger(entry.bytes)) return entry.bytes;   // (a file not read yet: its size as written)
        if (!body || typeof body !== 'object') return byteLength(JSON.stringify(body ?? null));
        if (!sizes.has(body)) sizes.set(body, byteLength(JSON.stringify(body)));
        return sizes.get(body);
    };
    // An installed pack as its file writes it (parsed), or null: the checked pack keeps no greetings or card text.
    const written = id => {
        const found = entries().find(entry => entry.id === id);
        const raw = found ? bodies.body(found) : undefined;
        if (typeof raw !== 'string') return raw ?? null;
        try { return JSON.parse(raw); } catch { return null; }
    };
    const greetingsOf = id => written(id)?.content?.start?.greetings;   // (the pairing check reads their dates)
    // A list row's `has.greetings`, only on a world pack that has some (Settings › Packs makes a card from them).
    const greetingCount = pack => { const found = pack.kind === 'world' ? greetingsOf(pack.id) : null; return Array.isArray(found) && found.length ? { greetings: found.length } : {}; };
    // The pack's portraits after an install: `{ portraits: report }` when it names some or images came with it, else nothing.
    const portraitsOf = async (pack, files) => {
        const picked = Array.isArray(files) ? files : [];
        const names = packPortraitNames(pack).length > 0;   // (the cast's and the lore figures' pictures)
        if (!portraits) return picked.length ? { portraits: { stored: [], refused: picked.map(item => ({ file: String(item?.name ?? ''), message: `${item?.name} could not be saved: pack portraits are not available here.` })), missing: [], dropped: 0 } } : {};
        const report = await portraits.apply(pack, picked);
        return names || picked.length || report.dropped ? { portraits: report } : {};
    };

    // The reader's own rank label and start (own.js) count only while a format 4 world or game is installed: that is when the Settings rows that hold them are drawn,
    // so values left over after the last one is removed can neither show nor be cleared. (The stored kind decides, so a pack that no longer checks still counts.)
    const rows = createOwn(() => settings.read() ?? {});   // (not root(): reading creates nothing)
    const hasFormat4 = () => { const list = settings.read()?.packs; return Array.isArray(list) && list.some(entry => entry?.kind === 'world' || entry?.kind === 'game'); };   // (the Packs page draws the rows on the same rule: a list row with a kind)
    const own = { read: () => (hasFormat4() ? rows.read() : { rankLabel: '', money: null, items: [] }), set: rows.set };
    return {
        /** The reader's own rank label and starting money and items (own.js): `own.read()`, and `own.set(key, value)` (the caller saves through `setOwn`). */
        own,
        /** `checkPairing(world, game)` of the selected pair (the checker is there once a pack has been read: no lines while it loads). */
        pair: (world, game) => (pairer ? pairer(world, game, { greetings: greetingsOf(world?.id) }) : { errors: [], warnings: [], info: [] }),
        async setOwn(key, value) {
            if (!own.set(key, value)) return false;
            await changed();
            return true;
        },

        /**
         * Checks a pack (text or parsed) as install would, but for its capabilities, and installs nothing: `{ ok: true, pack, missing }`
         * (`missing`: the capability names it needs that no installed module provides, none while they are unknown) or `{ ok: false, errors }`.
         * The card offer (card-offer.js) uses it to tell "cannot install yet" from "refused".
         */
        inspect(input) {
            if (!validator) { ensure({ force: true }); return STILL_LOADING; }
            const result = validator(input, { hostVersion: host(), capabilities: null, limits });
            if (!result.ok) return result;
            const names = have();
            return { ok: true, pack: result.pack, raw: result.raw, missing: names ? result.pack.requires.capabilities.filter(name => !names.includes(name)) : [], ...(result.warnings ? { warnings: result.warnings } : {}) };
        },

        /** → a promise while the checker is being fetched (stored packs, or it was asked for), else undefined: the turn awaits it before a chat is read. */
        ready: (options = {}) => ensure(options),

        /** → 'loading' | 'failed' while stored packs wait for the checker, 'loading' | 'missing' while a pack in use waits for its file or it cannot be read, else null: nothing that depends on the packs' start is written meanwhile. */
        unchecked: () => {
            if (!validator && stored()) return failed ? 'failed' : 'loading';
            const list = listed().filter(inUse);
            return bodies.waiting(list) ? 'loading' : bodies.failed(list) ? 'missing' : null;
        },

        /** The checked pack (as a chat reads it) of an installed id that checks, or null: a world's lorebook is made from it (lorebook-make/run.js). */
        get: id => valid().find(({ pack }) => pack.id === id)?.pack ?? null,

        /** The pack of an installed id as its file writes it, or null: a character card is made from it (card-make/run.js). Not to be changed. */
        written,

        /** The installed packs for the settings list, in order. */
        list() {
            const names = have();
            return entries().map(entry => {
                const result = check(entry);
                const pack = result.ok ? result.pack : null;
                return {
                    id: String(entry.id ?? ''),
                    version: String(entry.version ?? ''),
                    bytes: sizeOf(entry),
                    name: pack?.name ?? String(entry.id ?? ''),
                    author: pack?.author ?? '',
                    description: pack?.description ?? '',
                    enabled: isOn(entry, pack),
                    // (a format 4 pack that no longer checks keeps its stored kind, so it is listed as a world or game that cannot be used, not as a format 3 pack)
                    ...(!pack && (entry.kind === 'world' || entry.kind === 'game') ? { kind: entry.kind, addOn: false } : {}),
                    ...(pack?.kind ? { kind: pack.kind, addOn: isAddOn(pack), has: { rank: Boolean(pack.content?.you?.rank?.label), months: pack.calendar?.months?.length ?? 0, realMonths: realMonths(pack.calendar), modules: (pack.content?.dataModules ?? []).map(module => String(module?.name || module?.slug || '')).filter(Boolean), ...greetingCount(pack) } } : {}),
                    source: SOURCES.includes(entry.source) ? entry.source : 'file',
                    origin: String(entry.origin ?? ''),
                    counts: pack ? Object.fromEntries(Object.entries(pack.content).map(([kind, list]) => [kind, kind === 'names' ? Object.keys(list).filter(id => id !== 'banned').length : list.length])) : {},
                    hasStart: Boolean(pack?.start),
                    // What else it adds, beside its content lists: its coins, a money scale, a calendar, weather tables, screens, a theme.
                    extras: pack ? extrasOf(pack) : [],
                    // Which module the pack is for, in words (kind.js): "World pack · Story Director", or "Pack" when it says neither.
                    tag: packTag(pack),
                    missing: pack && names ? pack.requires.capabilities.filter(name => !names.includes(name)) : [],
                    problem: result.ok ? '' : result.errors[0].message,
                    // (its file cannot be read: a card's copy of the same version may put it back, card-offer-parts/controller.js)
                    ...(result.errors?.[0]?.code === 'PACK_FILE' ? { fileLost: true } : {}),
                    warnings: result.warnings ?? [],
                };
            });
        },

        /**
         * The normalized packs a chat reads (selection.js): the selected world and game, then the trackers of the other
         * game packs.
         */
        packs() {
            return readPacks(valid(), picks());
        },

        /** `{ world, game }`: the ids of the selected world and game that are installed and valid, else null (no world, the built-in game). */
        selected() {
            return selectedIn(valid());
        },

        /** Selects the world or game (`kind` 'world' | 'game'; `id` null for none): true when done, false when no such installed pack of that kind (an add-on is never selected). */
        select: choose,

        /**
         * Validates and installs a pack (text or parsed). A pack with an installed id replaces
         * it in place, keeping its place and its on/off switch. Nothing is saved on rejection.
         * `files`: the images picked with it, `[{ name, size, read() }]` (portraits.js). They are taken or refused one by one after the
         * pack is in, so a refused image never stops the pack.
         * → `{ ok: true, id, name, action: 'installed' | 'updated' | 'unchanged', portraits }` | `{ ok: false, errors }`, `portraits` being
         * portraits.js apply's report (`{ stored, refused, missing, dropped }`) whenever the pack names portraits or images were picked.
         */
        async install(input, { source = 'file', origin = '', files = [] } = {}) {
            await ensure({ force: true });
            if (!validator) return STILL_LOADING;
            const result = validator(input, { hostVersion: host(), capabilities: have(), limits });
            if (!result.ok) return result;
            const { pack, raw } = result;
            const list = root().packs;
            let index = list.findIndex(entry => entry?.id === pack.id);
            const entry = { id: pack.id, version: pack.version, ...(pack.kind ? { kind: pack.kind } : {}), enabled: index >= 0 ? list[index].enabled !== false : true, source: SOURCES.includes(source) ? source : 'file', origin: String(origin ?? ''), pack: raw };
            if (index >= 0 && JSON.stringify(bodies.body(list[index])) === JSON.stringify(raw)) return { ok: true, id: pack.id, name: pack.name, action: 'unchanged', ...(result.warnings ? { warnings: result.warnings } : {}), ...(await portraitsOf(pack, files)) };
            if (index < 0 && list.length >= limits.installed) return { ok: false, errors: [{ code: 'TOO_MANY', path: '', message: `There are already ${limits.installed} packs installed; remove one first.` }] };
            const others = list.reduce((sum, other, at) => sum + (at === index ? 0 : sizeOf(other)), 0);
            if (others + sizeOf(entry) > limits.installedBytes) return { ok: false, errors: [{ code: 'TOO_LARGE', path: '', message: `Installed packs may take ${Math.round(limits.installedBytes / 1024 / 1024)} MB together; remove one first.` }] };
            checked.set(raw, result);
            // Kept as a file where it can be (pack-bodies.js); a server that will not take it leaves it inside the settings. (An update keeps the old
            // version's file, as a remove does: a page still open on the old list reads it.)
            if (bodies.available()) {
                try { Object.assign(entry, await bodies.store(pack.id, raw)); delete entry.pack; } catch { /* inside the settings */ }
                index = list.findIndex(other => other?.id === pack.id);
            }
            if (index >= 0) list[index] = entry;
            else list.push(entry);
            // A world or game that is the first of its kind to be installed, with nothing chosen on purpose yet, is selected (the old switch started on).
            if (pack.kind && !isAddOn(pack) && picks()[pack.kind] === undefined) root().selected = { ...picks(), [pack.kind]: pack.id };
            await changed();
            return { ok: true, id: pack.id, name: pack.name, action: index >= 0 ? 'updated' : 'installed', ...(result.warnings ? { warnings: result.warnings } : {}), ...(await portraitsOf(pack, files)) };
        },

        /**
         * Installs every pack in tagged lorebook entries (lorebook.js), each on its own: one bad
         * entry does not stop the others.
         * → `{ found, results: [{ origin, title, ok, id?, name?, action?, errors? }] }`
         */
        async importLorebook(entries) {
            const found = findPackEntries(entries);
            const results = [];
            for (const entry of found) {
                const result = await this.install(entry.text, { source: 'lorebook', origin: entry.origin });
                results.push({ origin: entry.origin, title: entry.title, ...result });
            }
            return { found: found.length, results };
        },

        /** Switches a pack on or off. False when no pack has that id. For a format 4 world or game "on" selects it and "off" clears the choice when it is the selected one. */
        async setEnabled(id, enabled) {
            const entry = entries().find(item => item.id === id);
            if (!entry) return false;
            const kind = check(entry).pack?.kind;
            if (kind) return isAddOn(check(entry).pack) ? Boolean(enabled) : enabled ? choose(kind, id) : picks()[kind] === id ? choose(kind, null) : true;
            if ((entry.enabled !== false) === Boolean(enabled)) return true;
            entry.enabled = Boolean(enabled);
            await changed();
            return true;
        },

        /** Removes a pack. False when no pack has that id. */
        async remove(id) {
            const list = root().packs;
            const index = list.findIndex(entry => entry?.id === id);
            if (index < 0) return false;
            list.splice(index, 1);
            if (root().selected) for (const kind of KINDS) if (root().selected[kind] === id) delete root().selected[kind];
            await portraits?.forget(id);
            await changed();   // (its file stays: a page still open on the old list reads it, and SillyTavern's Data Maid lists it as a loose file)
            return true;
        },

        /** Calls `fn` after every change to the list; returns the unsubscribe function. */
        subscribe(fn) {
            listeners.add(fn);
            return () => listeners.delete(fn);
        },
    };
}
