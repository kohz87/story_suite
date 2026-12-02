// Draws the budgets' current use: one "used / limit" line with its small bar, the same look as the old Tools page's budget bars (settings.css .brow2, .budget).
import { h } from '../kit/dom.js';

/**
 * One budget row from ui/select/budget-use.js budgetUse(): `{ name, pct, color, text }`. `label` overrides the name (Settings › Budgets
 * shows the limit's own label). Returns one `.brow2` node: the name, the bar, and the "used / limit" text.
 */
export function budgetUseBar(row, label = row?.name ?? '') {
  const width = `${Math.min(100, Math.max(0, Number(row?.pct) || 0))}%`;
  return h('div', { class: 'brow2', dataset: { budget: String(row?.key ?? '') } },
    h('span', label),
    h('i', h('b', { style: { width, background: row?.color ?? 'var(--su-soft)' } })),
    h('span', row?.text ?? ''));
}

/** The list of bars for `rows` (budgetUse() output), in their order, inside one `.budget` box. */
export function budgetUseList(rows) {
  return h('div', { class: 'budget', dataset: { card: 'budget-use' }, style: { padding: '6px 0 10px' } }, (Array.isArray(rows) ? rows : []).map(row => budgetUseBar(row)));
}
