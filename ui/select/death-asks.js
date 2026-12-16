// The People page's open death questions (NPC State's death check, modules/people/death-check/asks.js): only those still about a living
// person and a reply that still stands as it was (its record ID), so a swipe, an edit that re-reads it or a delete closes a question by itself.
import { readRecord } from '../../core/persist.js';
import { deathAsks } from '../../modules/people/death-check/asks.js';

/** [{ personId, name, index }] from `ctx` (SillyTavern's context, a function) and `list` (people.list rows); [] when there are none. */
export function openDeathAsks(ctx, list) {
    let c = null;
    try { c = typeof ctx === 'function' ? ctx() : ctx; } catch { c = null; }
    const chat = Array.isArray(c?.chat) ? c.chat : [];
    const rows = new Map((Array.isArray(list) ? list : []).filter(row => row && typeof row.id === 'string').map(row => [row.id, row]));
    return deathAsks(c).filter(ask => {
        const row = rows.get(ask.id);
        const message = chat[ask.index];
        if (!row || row.lifeState === 'deceased' || !message) return false;
        return ask.sid ? readRecord(message)?.sid === ask.sid : true;
    }).map(ask => ({ personId: ask.id, name: String(rows.get(ask.id).name ?? ask.name), index: ask.index }));
}
