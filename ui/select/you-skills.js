// The You tab's skill meters as a view-model: every skill the reader has (in the order learned) as a meter toward its next rank, with the rank's
// name and word and the short description. The top rank has no next rank to meter. Pure.

const TOP_RANK = 'Legend';
const COST = Object.freeze(['free', 'straining', 'very straining']);
const whole = (value, fallback) => (Number.isSafeInteger(value) ? value : fallback);

/**
 * `rows` is skills.list (the reader's skill views) → [{ id, name, rank, word, description, cost, progress, pct, label }]. `rank` is the rank's
 * name, `word` its short word, `cost` the stored Strain cost word (free when none; kept for Export, not shown), `progress` the practice (0 to 99), `label`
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
        progress: top ? 0 : progress,
        pct: top ? 100 : Math.round((progress / next) * 100),
        label: top ? 'Top rank' : `${progress} / ${next}`,
      };
    });
}
