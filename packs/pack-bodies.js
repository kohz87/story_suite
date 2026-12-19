// The job: installed packs' text kept as SillyTavern user files, so the settings (which SillyTavern writes whole at every save) hold only a pointer.
//
// An installed entry keeps `file` (the user file's name) and `bytes` in place of `pack`. The file is written once and read back before the entry
// points at it; its name is the pack's id and a hash of the pack, so a new version is a new file and a cached copy is never the wrong one. Where
// SillyTavern's files cannot be reached (tests, the dry run, a page without the host) a pack stays inside the settings, as before.

import { hashJson } from '../core/replay.js';
import { byteLength } from './safety.js';

const PREFIX = 'storysuite-pack-';
const safe = id => String(id ?? '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'pack';
const fileOf = entry => (typeof entry?.file === 'string' && entry.file ? entry.file : null);

/**
 * `files`: `{ ready() → bool, put(name, text), get(name) → text | null (no such file), remove(name) }` (st-adapter-parts/pack-files.js), or null.
 * → `{ available, body, problem, waiting, failed, load, store, forget }` for installed.js.
 */
export function createPackBodies({ files = null } = {}) {
    const held = new Map();     // file name → the pack as read: the same object every time, so the checker's answer for it is kept
    const failed = new Map();   // file name → why it could not be read (tried again at the next load)
    let loading = null;
    const open = entry => fileOf(entry) !== null && entry.pack === undefined && !held.has(fileOf(entry));
    const available = () => { try { return files !== null && files.ready?.() !== false; } catch { return false; } };
    const readOne = async name => {
        try {
            const text = await files.get(name);
            if (text === null || text === undefined) throw new Error(`${name} is missing from SillyTavern's user files; install the pack again`);
            held.set(name, JSON.parse(text));
            failed.delete(name);
        } catch (error) {
            failed.set(name, String(error?.message ?? error));
        }
    };
    return {
        /** Whether packs can be kept as files here. */
        available,
        /** An entry's pack: the one inside it, else the file's as read, else undefined (not read yet, or it failed). */
        body: entry => (entry?.pack !== undefined ? entry.pack : held.get(fileOf(entry))),
        /** Why an entry's file could not be read, or ''. */
        problem: entry => (open(entry) ? failed.get(fileOf(entry)) ?? '' : ''),
        /** Whether some entry's file is still to be read (none failed yet), or failed. */
        waiting: list => list.some(entry => open(entry) && !failed.has(fileOf(entry))),
        failed: list => list.some(entry => open(entry) && failed.has(fileOf(entry))),
        /** Reads the files of `list` not yet held (a failed one again): a promise, or undefined when there is nothing to read. */
        load(list) {
            const names = [...new Set(list.filter(open).map(fileOf))];
            if (!names.length) return undefined;
            if (!available()) { for (const name of names) failed.set(name, 'pack files cannot be read on this page'); return undefined; }
            loading ??= Promise.all(names.map(readOne)).finally(() => { loading = null; });
            return loading;
        },
        /** Writes a pack as a file and reads it back: `{ file, bytes }`; throws when the server did not keep it whole. */
        async store(id, raw) {
            const text = JSON.stringify(raw);
            const name = `${PREFIX}${safe(id)}-${hashJson(raw).slice(0, 16)}.json`;
            await files.put(name, text);
            if (await files.get(name) !== text) throw new Error('the stored file did not read back the same');
            held.set(name, raw);
            failed.delete(name);
            return { file: name, bytes: byteLength(text) };
        },
        /** Deletes a pack's file (a pack removed); a failure leaves the file behind and nothing else. */
        async forget(entry) {
            const name = fileOf(entry);
            if (!name) return;
            held.delete(name);
            failed.delete(name);
            try { await files?.remove(name); } catch { /* left behind: it is only a file */ }
        },
    };
}
