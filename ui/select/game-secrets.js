// The Story page's Secrets section view-model, from `director.notebook.rows` (null while Let people tell their secrets is off: no section). Everything here is
// plan content: while the plan is hidden only counts leave this file, never a name, a secret or a clue.

const text = value => (typeof value === 'string' ? value.trim() : '');
const STATES = new Set(['live', 'waiting', 'told', 'aside']);

/** → null (no section), or `{ shown, count, live, unmet, items }`; `items` is empty unless `planShown`. Only the people the story has met are rows;
 * `unmet` counts the secrets of the rest (a row with `met: false`). */
export function selectGameSecrets(read, { planShown = false } = {}) {
  let rows = null;
  try { rows = read('director.notebook.rows', {}); } catch { rows = null; }
  if (!Array.isArray(rows)) return null;
  const all = rows.filter(row => row && typeof row === 'object' && text(row.key) && STATES.has(row.state));
  const list = all.filter(row => row.met !== false);
  const base = { shown: planShown === true, count: list.length, live: list.filter(row => row.state === 'live').length, unmet: all.length - list.length };
  if (planShown !== true) return { ...base, items: [] };
  return {
    ...base,
    items: list.map(row => ({
      key: text(row.key), person: text(row.person), name: text(row.name), target: text(row.target) || text(row.name),
      kind: row.kind === 'made' ? 'made' : 'pack', state: row.state, text: text(row.text),
      clues: (Array.isArray(row.clues) ? row.clues : []).filter(clue => text(clue?.text)).map(clue => ({ text: text(clue.text), shown: clue.shown === true })),
    })),
  };
}
