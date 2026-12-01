// The You tab's skill meters as a view-model: every skill the reader has (in the order learned) as a meter toward its next rank, with the rank's
// name and word, the short description and the Strain tag (null when free). The top rank has no next rank to meter. Pure.

const TOP_RANK = 'Legend';
const STRAIN = Object.freeze({ straining: 'straining', 'very straining': 'very straining' });
const COST = Object.freeze(['free', 'straining', 'very straining']);
const whole = (value, fallback) => (Number.isSafeInteger(value) ? value : fallback);

/**
 * `rows` is skills.list (the reader's skill views) → [{ id, name, rank, word, description, cost, strain, progress, pct, label }]. `rank` is the rank's
 * name, `word` its short word, `cost` the Strain cost word (free when none), `strain` the tag (null when free), `progress` the practice (0 to 99), `label`
 * the practice as "x / 100" ("Top rank" at Legend, where `pct` is 100).
 */
export function skillMeters(rows) {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter(row => row && typeof row.id === 'string' && typeof row.name === 'string')
    .map(row => {
      const top = row.rankName === TOP_RANK;
      const next = Math.max(1, whole(row.next, 100));
      const progress = Math.min(next, Math.max(0, whole(row.progress, 0)));
      return {
        id: row.id,
        name: row.name,
        rank: typeof row.rankName === 'string' ? row.rankName : '',
        word: typeof row.rankWord === 'string' ? row.rankWord : '',
        description: typeof row.description === 'string' ? row.description : '',
        cost: COST.includes(row.cost) ? row.cost : 'free',
        strain: STRAIN[row.cost] ?? null,
        progress: top ? 0 : progress,
        pct: top ? 100 : Math.round((progress / next) * 100),
        label: top ? 'Top rank' : `${progress} / ${next}`,
      };
    });
}
