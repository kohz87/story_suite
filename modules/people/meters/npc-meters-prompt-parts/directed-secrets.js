// The tail's secret lines while Story Director asks for secrets (its switch on): one secret at a time is the Director's to ask for, so no line says a
// secret "may come out", the asked one has no line here, and each present person's first other untold one is listed as not yet told.
import { firstUntold } from '../npc-meters-secrets-parts/open-list.js';

// In a reply with a request the other secrets stay back, whatever the scene earns (owner approved, 20 Dec).
export const KEEP_BACK = 'Lines marked (not yet told) are a person\'s real past: never contradict them or invent another. Keep them back in this reply.';

/** What the Director asks the reply of `view` for: { asked: { person, note } | null }, or null while it asks for nothing (switch off, no Director). */
export function directedBy(view) {
    const length = Number.isInteger(view?.chat?.length) ? view.chat.length : 0;
    try { return view?.query?.('director.ready.now', view.preview ? { preview: true } : view.continued ? {} : { at: length }) ?? null; } catch { return null; }
}

/** The note of `rules` to list as not yet told for the person `id`: their first untold one that is not the asked one; null for none. */
export const listedSecret = (directed, rules, record, id) => firstUntold(rules, record, directed.asked?.person === id ? directed.asked.note : null);

/** npc.secrets.open's rows for the people here: [{ person, name, … }]. */
export const openRows = view => { try { return view.query('npc.secrets.open', {}) ?? []; } catch { return []; } };
