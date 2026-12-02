// Builds one News row: the title and the day it was last heard; a tap shows what happened, how it was heard and Edit.
import { h } from '../../kit/dom.js';
import { journalRow } from './journal-row.js';
import { heardLine } from '../../select/journal-news.js';

/** One News row from a split row ({ id, title, when }) and its world item (the news as the world gives it); ctx = { editNews(item) }. */
export function newsRow(row, item = {}, ctx = {}) {
  const heard = Array.isArray(item.heard) ? item.heard : [];
  return journalRow({
    id: row.id, title: row.title, value: row.when,
    detail: [
      item.summary,
      [item.state, heardLine(heard), heard.length > 1 ? `first heard ${heard[0].when}` : ''].filter(Boolean).join(' · '),
      ctx.editNews ? h('button', { type: 'button', class: 'jnl-act', 'aria-label': `Edit ${row.title}`, onClick: () => ctx.editNews(item) }, 'Edit') : null,
    ],
  });
}
