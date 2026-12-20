// `~ held Name | why: danger` (`~ held news` for world news): the narrator kept what was asked back, and why. Read only in a reply that was asked, about the
// person asked or the news. It
// stores nothing of its own: the line's receipt carries the row and the reason, and settle.js reads them. It says nothing a page could show.

import { HOLDS, readReady } from './domain.js';

const words = text => String(text ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

// The line names the person asked: every word of it is in their name or another name of theirs ("Temiwa" for "Sister Temiwa").
function names(person, written) {
    const own = new Set([person?.name, ...(Array.isArray(person?.aliases) ? person.aliases : [])].flatMap(words));
    const said = words(written);
    return said.length > 0 && said.every(word => own.has(word));
}

/** The line's applier. The grammar line is in the request itself, so the kind has none of its own in the prompt. */
export function heldLine(ctx, line) {
    const read = name => { try { return ctx.read(name) ?? null; } catch { return null; } };
    const { now, rows } = readReady(read('ready'));
    const row = now && now.sid && now.sid === ctx.reply?.sid ? rows.find(item => item.id === now.row) : null;
    if (!row) return ctx.fail('REFUSED', '~ held: nothing was asked for in this reply.');
    if (row.event ? !['news', row.event.toLowerCase()].includes(String(line?.name ?? '').trim().toLowerCase()) : !names(read('people')?.npcs?.[row.person], line?.name)) return ctx.fail('REFUSED', '~ held: that is not what was asked for.');
    const why = words(Object.entries(line?.labels ?? {}).find(([label]) => words(label)[0] === 'why')?.[1]).find(word => HOLDS.includes(word));
    if (!why) return ctx.fail('INVALID', `~ held: why: is one of ${HOLDS.join(', ')}.`);
    return { summary: '', narrate: false, data: { held: why, row: row.id } };
}
