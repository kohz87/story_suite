// Builds the Past news box: a folded list of the last ten ended news rows (ENDED_LIMIT) and, when older ended news exists, the "Older news is in the Calendar ›" link.
import { h } from '../../kit/dom.js';
import { foldBlock, savedFold } from '../../kit/fold-block.js';

const KEY = 'journal.fold.news-ended';
export const OLDER_WORDS = 'Older news is in the Calendar ›';

/**
 * endedBox(rows, older, ctx) → a folding box titled "Past news" (folded by default, its state kept per device through ctx.prefs), or null when there
 * are no rows and nothing older. rows: built news rows; older: how many ended items the limit left out; ctx = { prefs, go }. The link calls go('calendar').
 */
export function endedBox(rows = [], older = 0, ctx = {}) {
  if (!rows.length && !(older > 0)) return null;
  const link = older > 0
    ? h('button', { type: 'button', class: 'jnl-older', dataset: { go: 'calendar' }, onClick: () => ctx.go?.('calendar') }, OLDER_WORDS)
    : null;
  return foldBlock({ title: 'Past news', count: rows.length, key: 'news-ended', body: [...rows, link], ...savedFold(ctx.prefs, KEY, false) });
}
