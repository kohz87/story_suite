// The game screen's frame around Settings, Diagnostics and Packs: the header, the left column on the desktop, the phone's home list, and the settings search bar.
import { h } from '../kit/dom.js';
import { renderCategoryNav } from './category-nav.js';
import { GAME_NAV_GROUPS } from '../game/nav-items.js';

/** The pages under Setup, in the left column's order. */
export const SETUP = Object.freeze([{ id: 'settings', name: 'Settings' }, { id: 'diagnostics', name: 'Diagnostics' }, { id: 'packs', name: 'Packs' }]);

/**
 * `on` = { play(id) (a Play page picked: the game screen opens on it), top(id) (a Setup page picked), category(id), query(text), explain(bool), back(), close() }; `subtitle` goes beside the title.
 * Returns `{ parts, main, scroller, closeBtn, search, draw(state) }`; `draw` = { top, page: 'home' | 'list' | 'page', current, categories, hints: { [id]: text }, explain, query }
 * marks the open page and redraws the lists. `main` is where the page's nodes go.
 */
export function createGameFrame(subtitle, on) {
  const desk = h('b', { class: 'dk' }, 'Game screen');
  const phone = h('b', { class: 'ph' }, 'Game screen');
  const headBack = h('button', { type: 'button', class: 'hback', 'aria-label': 'Back', onClick: () => on.back() }, '‹');
  const closeBtn = h('button', { type: 'button', class: 'ibtn x', 'aria-label': 'Close settings', onClick: () => on.close() }, '×');
  const head = h('div', { class: 'shd' }, headBack, h('span', { class: 'ttl' }, desk, phone, subtitle ? h('small', ` · ${subtitle}`) : null), closeBtn);

  const side = h('nav', { class: 'gnav', 'aria-label': 'Game screen pages' });
  const home = h('div', { class: 'ghome' });
  const search = h('input', { type: 'search', class: 'psrch', placeholder: 'Search every setting…', 'aria-label': 'Search settings' });
  search.addEventListener('input', () => on.query(search.value));
  const explain = h('button', { type: 'button', class: 'explain', 'aria-pressed': 'false', onClick: () => on.explain(explain.getAttribute('aria-pressed') !== 'true') }, 'Explain');
  const bar = h('div', { class: 'sbar' }, search, explain);
  const list = h('div', { class: 'phonelist' });
  const listHead = h('h2', { class: 'lhead' }, 'Settings');
  const main = h('div', { class: 'spage' });
  const scroller = h('div', { class: 'smain' }, home, listHead, bar, list, main);
  const body = h('div', { class: 'sbody', dataset: { page: 'home', top: 'settings' } }, side, scroller);

  function draw(state) {
    const name = SETUP.find(item => item.id === state.top)?.name ?? 'Game screen';
    phone.textContent = state.page === 'home' ? 'Game screen' : name;
    body.setAttribute('data-page', state.page);
    body.setAttribute('data-top', state.top);
    // (a category page has its own ‹ Settings; every other page but the home list goes back from the header)
    if (state.page === 'home' || (state.page === 'page' && state.top === 'settings' && !state.query)) headBack.setAttribute('hidden', ''); else headBack.removeAttribute('hidden');
    body.setAttribute('data-searching', String(Boolean(state.query)));
    explain.setAttribute('aria-pressed', String(state.explain));
    if (search.value !== state.query) search.value = state.query;
    const pick = id => on.category(id);
    const entry = item => h('button', { type: 'button', class: 'gi', dataset: { top: item.id }, 'aria-current': String(state.top === item.id), onClick: () => on.top(item.id) }, item.name);
    // The mock has one frame: the Play pages stay in the left column here (and on the phone's home list); each one hands the screen back to the game screen.
    const plays = GAME_NAV_GROUPS[0].items;
    const playEntry = item => h('button', { type: 'button', class: 'gi', dataset: { play: item.id }, onClick: () => on.play?.(item.id) }, item.label);
    side.replaceChildren(h('small', 'PLAY'), ...plays.map(playEntry), h('small', { class: 'gsetup' }, 'SETUP'), ...SETUP.flatMap(item => (item.id === 'settings' && state.top === 'settings'
      ? [entry(item), h('div', { class: 'subnav' }, renderCategoryNav(state.categories, { current: state.query ? null : state.current, onPick: pick }))]
      : [entry(item)])));
    home.replaceChildren(...plays.map(item => h('button', { type: 'button', class: 'phrow', dataset: { play: item.id }, onClick: () => on.play?.(item.id) }, h('b', item.label), h('small', '›'))), ...SETUP.map(item => h('button', { type: 'button', class: 'phrow', dataset: { top: item.id }, onClick: () => on.top(item.id) },
      h('b', item.name), h('small', `${state.hints?.[item.id] ?? ''} ›`.trim()))));
    list.replaceChildren(renderCategoryNav(state.categories, { current: state.current, onPick: pick }));
  }

  return { parts: [head, body], body, main, scroller, closeBtn, search, draw };
}
