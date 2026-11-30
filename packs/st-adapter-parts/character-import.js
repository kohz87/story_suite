// The job: making a SillyTavern character from a card's JSON the way SillyTavern's own Import does: the characters' names, the upload to
// `/api/characters/import`, reading the new card back and refreshing the character list. No `preserved_name` is ever sent, so the server
// always picks a new file and no card is written over.

import { context } from './shared-context.js';

/**
 * `{ busy(), names(), importCard(json, fileName) → avatar file, read(avatar), refresh() }` over SillyTavern; `fetchImpl` is for tests.
 * `importCard` sends what the page's importCharacter sends (the file in `avatar`, `file_type`, the request headers without a content type);
 * the server answers `{ file_name }`, or `{ error: true }` with status 200 when it failed.
 */
export function stCharacters({ fetchImpl = (...args) => globalThis.fetch(...args) } = {}) {
    const host = () => {
        const ctx = context();
        if (typeof ctx?.getRequestHeaders !== 'function') throw new Error('SillyTavern is not available');
        return ctx;
    };
    const send = async (url, init) => {
        const response = await fetchImpl(url, { method: 'POST', cache: 'no-cache', ...init });
        if (!response?.ok) throw new Error(`the server answered ${response?.status ?? 'nothing'}`);
        return response.json();
    };
    const ask = (url, body) => send(url, { headers: host().getRequestHeaders(), body: JSON.stringify(body) });
    return {
        /** Whether SillyTavern is writing a reply (its own mark on the page): the list is not reloaded under it. */
        busy: () => globalThis.document?.body?.dataset?.generating === 'true',
        /** Every character's name, as the server lists them now. */
        async names() {
            const list = await ask('/api/characters/all', {});
            if (!Array.isArray(list)) throw new Error('the server sent no list');
            return list.map(item => String(item?.name ?? ''));
        },
        async importCard(json, fileName) {
            const form = new FormData();
            form.append('avatar', new Blob([json], { type: 'application/json' }), fileName);
            form.append('file_type', 'json');
            const answer = await send('/api/characters/import', { headers: host().getRequestHeaders({ omitContentType: true }), body: form });
            if (answer?.error || typeof answer?.file_name !== 'string' || !answer.file_name) throw new Error('SillyTavern did not take the card');
            return `${answer.file_name}.png`;
        },
        /** The card as the server has it. */
        read: avatar => ask('/api/characters/get', { avatar_url: avatar }),
        /** SillyTavern's own reload of its character list. */
        async refresh() {
            const ctx = host();
            if (typeof ctx.getCharacters !== 'function') throw new Error('this SillyTavern cannot reload the list');
            await ctx.getCharacters();
        },
    };
}
