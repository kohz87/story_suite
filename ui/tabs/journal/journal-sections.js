// Composes the Journal tab: Needs you, then four folding boxes, Quests, Leads, News and Done (Done folded by default); an empty box is left out.
import { h } from '../../kit/dom.js';
import { foldBlock, savedFold } from '../../kit/fold-block.js';
import { needsList } from './needs-list.js';
import { questRows } from './quest-rows.js';
import { leadRows, doneRows } from './lead-rows.js';
import { newsList } from './news-list.js';

const FOLD_KEY = name => `journal.fold.${name}`;

/** Whether a box starts open: the reader's saved choice (prefs.getFold) when there is one, else open for all but Done. */
export function startsOpen(name, prefs = null) {
  return savedFold(prefs, FOLD_KEY(name), name !== 'done').open;
}

/**
 * Builds the Journal tab from `journal` (the journal view-model, with the world's `news` and the `needsYou` rows). ctx = { prefs, go, command, editQuest, editNews, refresh }.
 * Wide, Quests and Leads stand beside News and Done. Each box remembers its open state on this device.
 */
export function journalSections(journal = {}, ctx = {}) {
  const rpg = journal.rpg !== false;
  const box = (name, title, rows, count = rows?.length) => (rows?.length
    ? foldBlock({ title, count, key: name, body: rows, ...savedFold(ctx.prefs, FOLD_KEY(name), name !== 'done') })
    : null);
  const columns = [
    [box('quests', rpg ? 'Quests' : 'Tasks', questRows(journal, ctx), journal.quests?.length), box('leads', 'Leads', leadRows(journal.leads ?? [], { rpg }))],
    [box('news', 'News', newsList(journal.news ?? [], ctx)), box('done', 'Done', doneRows(journal, ctx))],
  ].map(column => column.filter(Boolean)).filter(column => column.length);
  return h('section', { class: 'journal-tab', dataset: { tab: 'journal' } },
    needsList(journal.needsYou, ctx),
    columns.length
      ? h('div', { class: ['journal-boxes', columns.length > 1 ? 'two' : null] }, columns.map(column => h('div', { class: 'journal-col' }, column)))
      : h('p', { class: 'fine' }, 'Nothing in the journal yet.'));
}
