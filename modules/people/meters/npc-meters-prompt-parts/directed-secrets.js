// The tail's secret lines while Story Director asks for secrets (its switch on): one secret at a time is the Director's to ask for, so no line says a
// secret "may come out", the asked one has no line here, and each present person's first other untold one is listed as not yet told.
import { firstUntold } from '../npc-meters-secrets-parts/open-list.js';

// In a reply with a request the other secrets stay back, whatever the scene earns (owner approved, 20 Dec).
export const KEEP_BACK = 'Lines marked (not yet told) are a person\'s real past: never contradict them or invent another. Keep them back in this reply.';

/**
 * What the Director asks the reply of `view` for: { asked: { person, note } | { event } | null, book? }, or null while it asks for nothing (switch off, no Director).
 * `book`: the secrets notebook's lines for the same reply (director.notebook.lines: { notTold: [{ person, label, text }], known: [{ person, text }], edited: { [note]: text } }), only
 * while the switch is on and the notebook answers; without it the pack's own secrets are listed as before.
 */
export function directedBy(view) {
    if (typeof view?.query !== 'function') return null;
    const length = Number.isInteger(view.chat?.length) ? view.chat.length : 0;
    const args = view.preview ? { preview: true } : view.continued ? {} : { at: length };
    let now = null;
    try { now = view.query('director.ready.now', args) ?? null; } catch { return null; }
    if (!now) return null;
    let book = null;
    try { book = view.query('director.notebook.lines', args) ?? null; } catch { book = null; }
    const list = value => (Array.isArray(value) ? value.filter(item => item && typeof item.person === 'string') : []);
    const edited = book?.edited && typeof book.edited === 'object' ? Object.fromEntries(Object.entries(book.edited).filter(([, text]) => typeof text === 'string' && text)) : {};
    return book && typeof book === 'object' ? { ...now, book: { notTold: list(book.notTold), known: list(book.known), edited } } : now;
}

/** The note of `rules` to list as not yet told for the person `id`: their first untold one that is not the asked one; null for none. */
export const listedSecret = (directed, rules, record, id) => firstUntold(rules, record, directed.asked?.person === id ? directed.asked.note : null);

/** npc.secrets.open's rows for the people here: [{ person, name, … }]. */
export const openRows = view => { try { return view.query('npc.secrets.open', {}) ?? []; } catch { return []; } };
