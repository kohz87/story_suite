// The People page's open death questions (NPC State's death check, modules/people/death-check/asks.js): only those still about a living
// person and a reply that still stands as it was (its record ID; a middle delete moves it to an earlier index), so a swipe, an edit that
// re-reads it or a delete closes a question by itself.
import { readRecord } from '../../core/persist.js';
import { deathAsks } from '../../modules/people/death-check/asks.js';

// Where the reply with record `sid` is now: at `index`, else earlier (messages before it were deleted); -1 when it is gone.
function whereNow(chat, index, sid) {
    for (let at = Math.min(index, chat.length - 1); at >= 0; at -= 1) if (readRecord(chat[at])?.sid === sid) return at;
    return -1;
}

/** [{ personId, name, index }] from `ctx` (SillyTavern's context, a function) and `list` (people.list rows); [] when there are none. */
export function openDeathAsks(ctx, list) {
    let c = null;
    try { c = typeof ctx === 'function' ? ctx() : ctx; } catch { c = null; }
    const chat = Array.isArray(c?.chat) ? c.chat : [];
    const rows = new Map((Array.isArray(list) ? list : []).filter(row => row && typeof row.id === 'string').map(row => [row.id, row]));
    return deathAsks(c).flatMap(ask => {
        const row = rows.get(ask.id);
        const at = ask.sid && row && row.lifeState !== 'deceased' ? whereNow(chat, ask.index, ask.sid) : -1;
        return at < 0 ? [] : [{ personId: ask.id, name: String(row.name ?? ask.name), index: at }];
    });
}
