// The People page's open death questions: a person the death check flagged in a reply but did not mark dead (unsure, the call failed,
// or the check is off). Kept in the chat's metadata (a reader's to-do, never story state: nothing replays from it); the page shows a question
// only while that reply still stands (same record ID) and the person is still alive, so a swipe or a delete takes it away by itself.

export const ASKS_KEY = 'storySuiteDeathAsks';
const MAX_ASKS = 20;

const live = ctx => { try { const c = typeof ctx === 'function' ? ctx() : ctx; return c?.chatMetadata && typeof c.chatMetadata === 'object' ? c : null; } catch { return null; } };
const isAsk = item => item && typeof item.id === 'string' && item.id && typeof item.name === 'string' && Number.isInteger(item.index);
const save = c => { try { (c.saveMetadataDebounced ?? c.saveMetadata)?.call(c); } catch { /* lasts this page only */ } };

/** This chat's open questions: [{ id, name, index, sid }] (newest last); [] when there is no chat. `ctx`: SillyTavern's context or a function giving it. */
export function deathAsks(ctx) {
    const list = live(ctx)?.chatMetadata?.[ASKS_KEY];
    return Array.isArray(list) ? list.filter(isAsk).map(item => ({ id: item.id, name: item.name, index: item.index, sid: typeof item.sid === 'string' ? item.sid : null })) : [];
}

/** Adds questions (a person asked again keeps only the newest); true when stored. */
export function addDeathAsks(ctx, items) {
    const c = live(ctx);
    const fresh = (Array.isArray(items) ? items : []).filter(isAsk).map(item => ({ id: item.id, name: item.name, index: item.index, sid: typeof item.sid === 'string' ? item.sid : null }));
    if (!c || !fresh.length) return false;
    const ids = new Set(fresh.map(item => item.id));
    c.chatMetadata[ASKS_KEY] = [...deathAsks(c).filter(item => !ids.has(item.id)), ...fresh].slice(-MAX_ASKS);
    save(c);
    return true;
}

/** Removes the question about person `id` (answered on the People page); true when one was there. */
export function dropDeathAsk(ctx, id) {
    const c = live(ctx);
    const before = deathAsks(c);
    const after = before.filter(item => item.id !== id);
    if (!c || after.length === before.length) return false;
    c.chatMetadata[ASKS_KEY] = after;
    save(c);
    return true;
}
