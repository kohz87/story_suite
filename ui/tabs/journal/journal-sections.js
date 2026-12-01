// Composes the Journal tab as four folding blocks, Quests, Leads, News and Done (Done folded by default); an empty block is left out.
import { h } from '../../kit/dom.js';
import { questsCard, leadsCard, closedCard } from './quests.js';
import { foldBlock } from './fold-block.js';
import { newsList } from './news-list.js';
import { newsRows } from '../../select/journal-news.js';

const DEFAULT_OPEN = Object.freeze({ quests: true, leads: true, news: true, done: false });
const FOLD_KEY = name => `journal.fold.${name}`;

/** Whether a block starts open: the reader's saved choice (prefs.getFold) when there is one, else the default. */
export function startsOpen(name, prefs = null) {
  const fallback = !DEFAULT_OPEN[name];
  return prefs?.getFold ? !prefs.getFold(FOLD_KEY(name), fallback) : DEFAULT_OPEN[name];
}

// A card's own header (its title and count) is the fold's summary now, so only its body goes inside.
const bodyOf = card => (card ? [...card.children].filter(child => !(child.className || '').split(' ').includes('ch')) : []);

/**
 * Builds the Journal tab from `journal` (the journal view-model) and `news` (the world's news items). ctx = { prefs, go, command, editQuest }.
 * Each block remembers its open state per device through prefs.setFold.
 */
export function journalSections(journal = {}, news = [], ctx = {}) {
  const blocks = [
    ['quests', 'Quests', (journal.quests ?? []).length, () => questsCard(journal, ctx)],
    ['leads', 'Leads', (journal.leads ?? []).length, () => leadsCard(journal)],
    ['news', 'News', newsRows(news).length, () => newsList(news)],
    ['done', 'Done', (journal.closed ?? []).length, () => closedCard(journal, ctx)],
  ];
  const folds = blocks.map(([name, title, count, build]) => {
    const built = build();
    if (!built) return null;
    const body = name === 'news' ? built : bodyOf(built);
    return foldBlock({
      title,
      count,
      key: name,
      open: startsOpen(name, ctx.prefs),
      body,
      onToggle: open => ctx.prefs?.setFold?.(FOLD_KEY(name), !open),
    });
  }).filter(Boolean);
  return h('section', { class: 'journal-sections', dataset: { tab: 'journal' } },
    folds.length ? folds : h('p', { class: 'fine' }, 'Nothing in the journal yet.'));
}
