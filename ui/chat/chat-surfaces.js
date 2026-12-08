// Keeps one block under every story reply (the folding sections; on the newest also the closed card, its tabs and the action line) and the modules'
// cards under the head reply: draws, moves and removes them as the chat changes, keeps the open tab across redraws and the folds per user.
import { replyFrame } from './reply-frame.js';
import { replyBoxActions } from './reply-box-actions.js';
import { touchedTabOf } from './card-tabs.js';
import { createCardPanels } from './card-panels.js';
import { replyCardStrip } from './reply-cards.js';
import { foldStore } from '../select/fold-prefs.js';

const isUser = el => el.classList.contains('user') || el.getAttribute('is_user') === 'true';
const boxOf = host => host.querySelector('.bx') || host.querySelector('.mes_block') || host;
const SHUT = Object.freeze({ open: false, tab: null });
// The controls a redraw gives the keyboard back to.
const FOCUS_KEYS = ['[data-fold]', '[data-tab]', '[data-closed]'];

/** Returns the newest message element that is not the user's, or null. */
export function latestReplyOf(messagesEl) {
  if (!messagesEl) return null;
  const all = [...messagesEl.querySelectorAll('.mes')].filter(el => !isUser(el));
  return all.length ? all[all.length - 1] : null;
}

/** The indexes (`mesid`) of the reply messages drawn in `messagesEl`, in page order: the ones a block can go under. */
export function drawnReplies(messagesEl) {
  if (!messagesEl) return [];
  return [...messagesEl.querySelectorAll('.mes')].filter(el => !isUser(el)).map(el => Number(el.getAttribute('mesid'))).filter(Number.isInteger);
}

// The focused control of `el` as a selector, or null when the focus is elsewhere.
function focusIn(el) {
  const active = el?.ownerDocument?.activeElement;
  if (!active || !el.contains?.(active)) return null;
  for (const key of FOCUS_KEYS) {
    const name = key.slice(6, -1);
    if (active.dataset?.[name] !== undefined) return `[data-${name}="${active.dataset[name]}"]`;
  }
  return null;
}

/**
 * Creates the controller: refresh(chatVm) redraws. Options: messagesEl (SillyTavern's #chat); `prefs` (ui/runtime/prefs.js: the folds' store);
 * `panels` (card-panels.js: the tabs' contents); handlers: onOpenSuite(tab), onEdit(index), onRereadAt(index), onChoice(text), onCardAction(action)
 * onSetStart() and the action line's.
 */
export function createChatSurfaces({ messagesEl, handlers = {}, prefs = null, panels = null } = {}) {
  const on = handlers || {};
  const folds = foldStore(prefs);
  const content = panels ?? createCardPanels({ onOpenPerson: (id, name) => on.onOpenPerson?.(id, name) });
  const drawn = new Map(); // index → { el, sig } (a block whose view did not change is left as it is: its tab keeps its scroll)
  let tabs = SHUT;         // the newest reply's tab row, until a new reply comes
  let face = null;         // the person whose face was tapped, until Here has shown them
  let faceTaps = 0;        // (so a second tap on the same face draws Here again)
  const takeFace = () => { const id = face; face = null; return id; };
  let head = null;
  let cardsEl = null;
  let vm = null;

  const hostOf = index => messagesEl?.querySelector?.(`.mes[mesid="${index}"]`) ?? null;

  function drawCard(card) {
    const host = hostOf(card.index);
    if (!host || isUser(host)) return;
    const newest = vm?.head?.index === card.index && Boolean(card.closed);
    const actions = vm?.head?.index === card.index ? vm.head.actions : null;
    const prefsNow = folds.read();
    const row = newest ? tabs : SHUT;
    const sig = JSON.stringify([card, newest, actions, prefsNow, row, row.open && row.tab ? content.sig(row.tab) : null]);
    const old = drawn.get(card.index);
    const box = boxOf(host);
    if (old && old.sig === sig && old.el.parentNode === box) return;
    const setTabs = next => { tabs = next; drawCard(card); };
    const el = replyFrame(card, {
      newest,
      closed: card.closed,
      // (a tap on the card opens the part this reply touched, until the reader picks a tab; a second tap shuts the row)
      tabs: { ...row, onOpen: open => setTabs({ open, tab: open ? row.tab ?? touchedTabOf(card.changes) : row.tab }), onTab: tab => setTabs({ open: true, tab }) },
      tabPanel: tab => content.node(tab, takeFace),
      folds: { prefs: prefsNow, onFold: next => { folds.write(next); for (const each of vm?.replies ?? []) drawCard(each); } },
      actions: actions ? replyBoxActions(actions, on) : null,
      handlers: { onFace: id => { face = id; faceTaps += 1; setTabs({ open: true, tab: 'here', faceTaps }); }, onOpenSuite: () => on.onOpenSuite?.('game'), onSetStart: () => on.onSetStart?.(), onChoice: text => on.onChoice?.(text), onEdit: index => on.onEdit?.(index), onReread: index => on.onRereadAt?.(index) },
    });
    if (!el.children.length) { old?.el.remove(); drawn.delete(card.index); return; }
    const focus = old ? focusIn(old.el) : null;
    if (old?.el.parentNode === box) { box.insertBefore(el, old.el); old.el.remove(); }
    else { old?.el.remove(); box.appendChild(el); }
    drawn.set(card.index, { el, sig });
    if (focus) el.querySelector(focus)?.focus?.({ preventScroll: true });
  }

  // The modules' cards go under the head reply (by its index), below its block.
  function drawCards() {
    cardsEl?.remove();
    cardsEl = null;
    const cards = vm?.replyCards;
    const host = cards ? hostOf(cards.index) : null;
    if (!host) return;
    cardsEl = replyCardStrip(cards.list, action => on.onCardAction?.(action));
    if (cardsEl) boxOf(host).appendChild(cardsEl);
  }

  return {
    refresh(next) {
      vm = next || null;
      // a new reply: its tab row rests shut
      const index = vm?.head?.index ?? null;
      if (index !== head) { tabs = SHUT; face = null; head = index; }
      const cards = Array.isArray(vm?.replies) ? vm.replies : [];
      const keep = new Set(cards.map(card => card.index));
      for (const [at, item] of [...drawn]) if (!keep.has(at)) { item.el.remove(); drawn.delete(at); }
      for (const card of cards) drawCard(card);
      drawCards();
    },
    /** Takes every block away (the view turned off). */
    clear() { for (const item of drawn.values()) item.el.remove(); drawn.clear(); cardsEl?.remove(); cardsEl = null; },
  };
}
