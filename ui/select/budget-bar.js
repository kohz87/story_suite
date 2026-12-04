// The persistent budget bar's figures: the last reply's use of each budget as short items for the bar pinned under the game screen (ui/game/budget-bar.js).
// Built on ui/select/budget-use.js, so the numbers are the same ones Settings › Budgets and Diagnostics show.
import { budgetUse } from './budget-use.js';

// The bar's short labels, keyed by the budget's settings key (the order is budgetUse()'s order).
const LABELS = { tailBudget: 'Notes', contextShare: 'Context', maxChangeLines: 'Changes', peopleBlockBudget: 'People' };

// The levels: a bar turns amber from this share of its limit, red over the limit.
const NEAR = 0.8;
const WORDS = { normal: 'within the limit', amber: 'close to the limit', red: 'over the limit', unknown: 'not known yet' };

// Tokens read as thousands ("0.4k", "1.2k", "2k"): one decimal, the zero dropped; zero is "0"; under 0.1k shows as 0.1k.
function tokens(n) {
  if (n === null) return '—';
  if (n === 0) return '0';
  return `${(Math.max(100, n) / 1000).toFixed(1).replace(/\.0$/, '')}k`;
}

// The figure in the bar's own unit: tokens as thousands, the share and the change lines as they are.
function figure(key, n, unit) {
  if (n === null) return '—';
  if (key === 'tailBudget' || key === 'peopleBlockBudget') return tokens(n);
  return `${n}${unit}`;
}

function levelOf(used, limit) {
  if (used === null || limit === null || limit <= 0) return 'unknown';
  const share = used / limit;
  if (share > 1) return 'red';
  return share >= NEAR ? 'amber' : 'normal';
}

/**
 * `sent`, `reply`, `limits`: as for ui/select/budget-use.js budgetUse(); `reply` is the newest story reply's facts (ui/select/diagnostics-reply.js),
 * or null when there is no reply yet.
 * → { empty: 'No reply yet' | null, items: [{ key, label, text, pct, level, words, title }] }. With no reply the bar shows its empty line and no items.
 * `text` is the short figure ("1.2k / 2k", "18%", "6 / 12"); `pct` the bar's width (0 to 100); `level` is normal, amber (80% of the limit or more),
 * red (over it) or unknown (a figure is missing); `words` says the level in plain words for the bar's label; `title` is the full sentence for a tooltip.
 */
export function budgetBar({ sent = null, reply = null, limits = {} } = {}) {
  if (reply === null || reply === undefined) return { empty: 'No reply yet', items: [] };
  const items = budgetUse({ sent, reply, limits }).map(row => {
    const label = LABELS[row.key] ?? row.name;
    const level = levelOf(row.used, row.limit);
    const full = `${figure(row.key, row.used, row.unit)} / ${figure(row.key, row.limit, row.unit)}`;
    // (the share shows the used percentage only; its limit is in the title)
    const text = row.key === 'contextShare' ? figure(row.key, row.used, row.unit) : full;
    return { key: row.key, label, text, pct: row.pct, level, words: WORDS[level], title: `${label}: ${full} (${WORDS[level]})` };
  });
  return { empty: null, items };
}
