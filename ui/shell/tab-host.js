// Builds the tab host: tab strip, phone bottom bar, scrolling panel and the mini bar shown after the card scrolls away; the card, the strip and the page are one column at every width.

import { h } from '../kit/dom.js';
import { glyph } from '../kit/glyphs.js';

const TAB_ORDER = ['party', 'bag', 'here', 'people', 'world', 'journal', 'story', 'scene', 'fight'];
const LABELS = {
  party: 'Party', bag: 'Bag', here: 'Here', people: 'People',
  world: 'World', journal: 'Journal', story: 'Story', scene: 'Activity', fight: 'Fight',
};
const TITLE_MAX = 16;

/** The tab's label: the open activity's own title (cut to 16 characters) on its tab, "Activity" when it has none; the fixed words on the rest. */
export function tabLabel(id, flags = {}) {
  if (id !== 'scene') return LABELS[id];
  const title = typeof flags.sceneTitle === 'string' ? flags.sceneTitle.trim() : '';
  return title.length > TITLE_MAX ? `${title.slice(0, TITLE_MAX - 1).trimEnd()}…` : title || LABELS.scene;
}

// The red count on a tab (only the Journal's, from `flags.needsCount`: the rows of Needs you); null at 0.
function badge(id, flags) {
  const n = id === 'journal' ? Number(flags.needsCount) || 0 : 0;
  return n > 0 ? h('span', { class: 'su-badge', role: 'img', 'aria-label': `${n} ${n === 1 ? 'thing needs' : 'things need'} you` }, String(n)) : null;
}

/** Returns the tab ids to show: Party only when the RPG is on, Fight only during a fight, the activity tab (an open interaction, named after it) only while one is open. */
export function visibleTabs({ rpg = true, fightOpen = false, sceneOpen = false } = {}) {
  return TAB_ORDER.filter((id) => (id !== 'party' || rpg) && (id !== 'fight' || fightOpen) && (id !== 'scene' || sceneOpen));
}

/**
 * Creates the tab host. Options: `doc`, `flags` ({ rpg, fightOpen, needsCount }), `initial`, `onSelect(id)`,
 * `onChat()`, `onSettings()`. Returns `el` plus the `scroll`, `cardSlot`, and `panel` elements to fill. A first tab that is not listed (Party with the RPG off, or the retired 'now') becomes the first one listed.
 */
export function createTabHost(options = {}) {
  const { flags: startFlags = {}, initial = 'party', onSelect = null, onChat = null, onSettings = null } = options;
  let flags = { rpg: true, fightOpen: false, sceneOpen: false, sceneTitle: '', ...startFlags };
  let current = visibleTabs(flags).includes(initial) ? initial : visibleTabs(flags)[0];

  const strip = h('nav', { class: 'su-strip', role: 'tablist', 'aria-label': 'Story Suite tabs' });
  const bar = h('nav', { class: 'su-bar su-glass', 'aria-label': 'Story Suite tabs' });
  const cardSlot = h('div', { class: 'su-card-slot' });
  const panel = h('div', { class: 'su-panel', role: 'tabpanel', 'data-tab': current });
  const scroll = h('div', { class: 'su-scroll' }, cardSlot, strip, panel);
  const mini = h(
    'div',
    { class: 'su-mini', role: 'toolbar', 'aria-label': 'Shortcuts' },
    h('button', { type: 'button', class: 'su-mini-btn', 'data-act': 'chat', onClick: () => onChat?.() }, '‹ Chat'),
    h('button', {
      type: 'button', class: 'su-mini-btn', 'data-act': 'settings', 'aria-label': 'Settings', onClick: () => onSettings?.(),
    }, '⚙'),
  );
  const el = h('div', { class: 'su-host' }, mini, scroll, bar);

  function updateMini() {
    const limit = cardSlot.offsetTop + cardSlot.offsetHeight;
    mini.classList.toggle('on', current !== 'fight' && current !== 'scene' && scroll.scrollTop > limit);
  }

  function pick(id) {
    if (!visibleTabs(flags).includes(id)) return false;
    const changed = id !== current;
    current = id;
    panel.setAttribute('data-tab', id);
    scroll.scrollTop = 0;
    render();
    if (changed && typeof onSelect === 'function') onSelect(id);
    return true;
  }

  function move(from, key) {
    const ids = visibleTabs(flags);
    const i = ids.indexOf(from);
    if (key === 'Home') return ids[0];
    if (key === 'End') return ids[ids.length - 1];
    const step = key === 'ArrowRight' ? 1 : -1;
    return ids[(i + step + ids.length) % ids.length];
  }

  function render() {
    if (!visibleTabs(flags).includes(current)) {
      current = visibleTabs(flags)[0];
      panel.setAttribute('data-tab', current);
    }
    const ids = visibleTabs(flags);
    strip.replaceChildren(...ids.map((id) => h('button', {
      type: 'button',
      role: 'tab',
      class: 'su-tab',
      'aria-selected': String(id === current),
      tabindex: id === current ? '0' : '-1',
      'data-tab': id,
      onClick: () => pick(id),
      onKeydown: (event) => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault?.();
        const next = move(id, event.key);
        pick(next);
        strip.querySelector(`[data-tab="${next}"]`)?.focus();
      },
    }, glyph(id), tabLabel(id, flags), badge(id, flags))));
    bar.replaceChildren(...ids.map((id) => h('button', {
      type: 'button',
      class: 'su-bar-btn',
      'aria-current': String(id === current),
      'data-tab': id,
      onClick: () => pick(id),
    }, glyph(id), h('span', { class: 'su-bar-label' }, tabLabel(id, flags)), h('span', { class: 'su-bar-dot' }), badge(id, flags))));
    updateMini();
  }

  scroll.addEventListener('scroll', updateMini);
  render();

  return {
    el,
    scroll,
    cardSlot,
    panel,
    select: pick,
    current: () => current,
    tabs: () => visibleTabs(flags),
    setFlags(next) {
      flags = { ...flags, ...next };
      render();
      return visibleTabs(flags);
    },
  };
}
