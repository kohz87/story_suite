// The job: installed packs' text as SillyTavern user files (write, read back, delete), for pack-bodies.js.

import { context } from './shared-context.js';

// base64 of a text's UTF-8 bytes, in slices so a long pack does not overflow the argument list.
function base64Of(text) {
    const bytes = new TextEncoder().encode(text);
    let out = '';
    for (let at = 0; at < bytes.length; at += 0x8000) out += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
    return btoa(out);
}

/**
 * `{ ready, put, get, remove }` over SillyTavern's user files: written to `/api/files/upload`, read from `/user/files/<name>` (never from the
 * browser's cache). `ready()` is false where there is no SillyTavern to ask (Node), and the packs then stay inside the settings.
 */
export function stPackFiles({ fetchImpl = (...args) => globalThis.fetch(...args) } = {}) {
    const headers = () => {
        const ctx = context();
        if (typeof ctx?.getRequestHeaders !== 'function' || typeof fetchImpl !== 'function') throw new Error('SillyTavern is not available');
        return ctx.getRequestHeaders();
    };
    const post = (url, body) => fetchImpl(url, { method: 'POST', headers: headers(), body: JSON.stringify(body) });
    const fail = response => new Error(`the server answered ${response?.status ?? 'nothing'}`);
    return {
        ready: () => typeof context()?.getRequestHeaders === 'function' && typeof fetchImpl === 'function',
        async put(name, text) {
            const response = await post('/api/files/upload', { name, data: base64Of(text) });
            if (!response?.ok) throw fail(response);
        },
        async get(name) {
            const response = await fetchImpl(`/user/files/${name}`, { cache: 'no-store' });
            if (response?.status === 404) return null;
            if (!response?.ok) throw fail(response);
            return response.text();
        },
        async remove(name) {
            const response = await post('/api/files/delete', { path: `user/files/${name}` });
            if (!response?.ok && response?.status !== 404) throw fail(response);
        },
    };
}
