// Builds Check numbers: the difficulty words and the other numbers the code rolls against (the reader sets them, the code rolls). From lane C1's rows when they are given;
// otherwise the existing words (DIFFICULTY_WORDS). ctx = { setSetting(key, value), onReset() }.
import { h } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';
import { buildSettingRow } from '../setting-row.js';

export const DIFFICULTY_WORDS = Object.freeze([['easy', 10], ['fair', 12], ['hard', 14], ['very hard', 17], ['near impossible', 20]]);

/** Builds the numbers section: one number row per difficulty word (or the given rows), and Reset all to default. */
export function buildCheckNumbers(rows = null, ctx = {}) {
  const shown = Array.isArray(rows) && rows.length > 0 ? rows
    : DIFFICULTY_WORDS.map(([word, dc]) => ({ key: `checks.difficulty.${word.replace(/\s+/g, '-')}`, label: word, type: 'num', value: dc, default: dc, unit: 'DC' }));
  return h('section', { class: 'gcard', dataset: { card: 'check-numbers' } },
    h('div', { class: 'gsh' }, 'Check numbers', h('small', { class: 'gsh-note' }, 'the code rolls; you set the numbers')),
    h('div', { class: 'gsteer-rows' }, shown.map(row => buildSettingRow(row, ctx))),
    h('div', { class: 'gplan-acts' }, button({ label: 'Reset all to default', dataset: { act: 'checks-reset' }, onClick: () => ctx.onReset?.() })));
}
