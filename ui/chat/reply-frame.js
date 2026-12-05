// Assembles one reply's block in the new frame: on the newest reply the closed card, then (when tapped) the tab row and its open tab; under them the
// folding sections in order Rolls, Changes, What next (What next on the newest reply only); the newest reply's action line ends it.
import { h } from '../kit/dom.js';
import { closedCard } from './closed-card.js';
import { cardTabs } from './card-tabs.js';
import { rollsSection } from './fold-rolls.js';
import { changesSection } from './fold-changes.js';
import { nextSection } from './fold-next.js';
import { foldOpenOf, foldPrefsWith } from '../select/fold-prefs.js';

/**
 * `card`: { index, rolls (rollsOf rows), changes (replyLines), choices }. `opts`: newest (bool); closed (newestTopOf's view-model, newest only);
 * tabs ({ open (bool), tab (id|null), onOpen(bool), onTab(id|null) }, newest only); tabPanel(id) → the open tab's node; folds ({ prefs, onFold(prefs) });
 * actions (the newest reply's action line element or null); handlers ({ onOpenSuite(), onFace(personId), onSetStart(), onChoice(text), onEdit(index), onReread(index) }).
 * → the reply's element.
 */
export function replyFrame(card = {}, opts = {}) {
  const newest = opts.newest === true;
  const on = opts.handlers ?? {};
  const tabs = opts.tabs ?? {};
  const folds = opts.folds ?? {};
  const prefs = folds.prefs ?? null;
  // a section's header tap: the new map (every section's value kept, this one set) goes to the caller to store per user
  const toggle = (id, open) => folds.onFold?.(foldPrefsWith(prefs, id, open));
  const index = Number.isInteger(card.index) ? card.index : -1;
  return h(
    'div',
    { class: ['rframe', newest ? 'newest' : null], dataset: { reply: String(index), newest: newest ? '1' : '0' } },
    newest ? closedCard(opts.closed ?? {}, { open: tabs.open === true, onOpenSuite: () => on.onOpenSuite?.(), onTap: () => tabs.onOpen?.(tabs.open !== true), onFace: id => on.onFace?.(id), onSetStart: () => on.onSetStart?.() }) : null,
    newest && tabs.open === true ? cardTabs({ open: tabs.tab ?? null, onTab: id => tabs.onTab?.(id), panel: tabs.tab ? opts.tabPanel?.(tabs.tab) ?? null : null }) : null,
    rollsSection({ rolls: card.rolls ?? [], open: foldOpenOf(prefs, 'rolls'), onToggle: toggle }),
    changesSection({
      lines: card.changes ?? [],
      open: foldOpenOf(prefs, 'changes'),
      onToggle: toggle,
      onEdit: () => on.onEdit?.(index),
      onReread: () => on.onReread?.(index),
    }),
    newest ? nextSection({ choices: card.choices ?? [], open: foldOpenOf(prefs, 'next'), onToggle: toggle, onChoice: text => on.onChoice?.(text) }) : null,
    newest ? opts.actions ?? null : null,
  );
}
