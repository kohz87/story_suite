// Whom a name on a record of young means: a mount (by its name now or one it had), a person (by name or alias) or the reader's character.

import { nameKey } from '../mounts-parts/shared-keys.js';

const list = value => (Array.isArray(value) ? value : []);
const ask = (query, name, args = {}) => { try { return query(name, args) ?? null; } catch { return null; } };

/** `{ type: 'you' | 'mount' | 'person' | 'other', name, kind, row }` for `name`: `mounts` the scene's rows, `query` the host's. */
export function carrierOf(name, { mounts = {}, query, you = false } = {}) {
    const key = nameKey(name);
    if (you || key === 'you' || key === '{{user}}') return { type: 'you', name: '{{user}}', kind: '', row: null };
    const rows = Object.values(mounts ?? {});
    const person = list(ask(query, 'people.list')).find(row => [row?.name, ...list(row?.aliases)].some(label => nameKey(label ?? '') === key));
    const mount = rows.find(row => nameKey(row.name) === key) ?? (person ? null : rows.find(row => list(row.was).some(label => nameKey(label) === key)));
    if (mount) return { type: 'mount', name: mount.name, kind: mount.kind || mount.name, row: mount };
    if (person) return { type: 'person', name: person.name, kind: String(ask(query, 'people.dossier', { id: person.id })?.species ?? ''), row: person };
    return { type: 'other', name, kind: '', row: null };
}

// (a number of years, never "3 centuries")
const YEARS = /(?<!\d)(\d{1,2})(?!\d)(?!\s*(?:centur|decade|hundred|thousand|millenn))/iu;
const YOUNG = /\b(?:child|infant|toddler|newborn|baby|teen|teenage|teenager|adolescent)\b/iu;

/** True when a person (or the reader's character) is known to be under 18: nothing is kept for them. */
export function isMinor(who, query) {
    if (who.type === 'you') { const age = ask(query, 'scene.age')?.age; return Number.isInteger(age) && age < 18; }
    if (who.type !== 'person') return false;
    const kept = ask(query, 'people.dossier', { id: who.row.id }) ?? {};
    return [kept.age, kept.apparentAge].some(text => { const said = String(text ?? ''); return YOUNG.test(said) || Number(YEARS.exec(said)?.[1] ?? 99) < 18; });
}
