// Builds the game screen's frame: a top bar over a left sidebar (PLAY and SETUP pages) and one scrolling body that holds the page.
import { h } from '../kit/dom.js';
import { isSafePortraitUrl } from '../kit/safe-url.js';
import { GAME_NAV_GROUPS } from './nav-items.js';
import { renderCategoryNav } from '../settings/category-nav.js';

/**
 * Creates the frame. Options: `title` (the screen's name, read by assistive tech and shown in the top bar on a desktop), `onPick(id)` (a nav item or the phone's Back asked for a page),
 * `setup` (the Setup controller or null: its categories nest under Settings in the left column, and its Explain switch marks the frame), `onCategory(id)` (a category picked there), `onClose()`. Returns { el, body, show(id, node, label), setActive(id), setHead({ portrait, name, sub }) }; `show` puts a page in the body and marks its nav item and the root's data-page.
 */
export function createGameFrame({ title = 'Game screen', onPick = null, setup = null, onCategory = null, onClose = null } = {}) {
  const items = GAME_NAV_GROUPS.map(group => h('div', { class: 'gnav-group' },
    h('small', null, group.group),
    group.items.map(item => h('button', {
      type: 'button', class: 'gnav-item', dataset: { page: item.id }, onClick: () => onPick?.(item.id),
    }, item.label))));
  const nav = h('nav', { class: 'gnav', 'aria-label': 'Game screen pages' }, items);
  const subnav = h('div', { class: 'subnav' });
  const face = h('span', { class: 'gface', 'aria-hidden': 'true' });
  const wide = h('b', { class: 'gtitle gtitle-wide' }, title);
  const narrow = h('b', { class: 'gtitle gtitle-narrow' }, title);
  const sub = h('small', { class: 'gsub' });
  const back = h('button', {
    type: 'button', class: 'gback', dataset: { act: 'back' }, 'aria-label': 'Back to the game screen home', onClick: () => onPick?.('home'),
  }, '‹');
  const close = h('button', {
    type: 'button', class: 'gx', dataset: { act: 'close' }, 'aria-label': 'Close the game screen', onClick: () => onClose?.(),
  }, '✕');
  const top = h('header', { class: 'gtop' }, back, face, h('span', { class: 'gnames' }, wide, narrow, sub), close);
  const body = h('div', { class: 'gbody', tabindex: '-1' });
  const side = h('aside', { class: 'gside' }, nav);
  const el = h('div', { class: 'gframe', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, dataset: { page: 'home' } }, top, side, body);

  function setActive(id) {
    el.dataset.page = id;
    for (const node of el.querySelectorAll('.gnav-item')) {
      const on = node.dataset.page === id;
      node.classList.toggle('on', on);
      if (on) node.setAttribute('aria-current', 'page');
      else node.removeAttribute('aria-current');
    }
    drawSetupNav(id);
  }

  // Settings' categories sit under its item in the left column (the phone's list is drawn in the page itself); Explain marks the frame for the rows' own notes.
  function drawSetupNav(id) {
    const on = setup?.state();
    if (on) { if (on.explain) el.setAttribute('data-explain', ''); else el.removeAttribute('data-explain'); }
    if (!on || id !== 'settings' || on.top !== 'settings') { subnav.remove(); return; }
    subnav.replaceChildren(renderCategoryNav(on.categories, { current: on.query ? null : on.current, onPick: pick => onCategory?.(pick) }));
    const item = el.querySelector('.gnav-item[data-page="settings"]');
    item?.parentNode?.insertBefore(subnav, item.nextSibling ?? null);
  }

  function show(id, node, label) {
    setActive(id);
    if (label) narrow.textContent = label;
    body.replaceChildren(...(node ? [node] : []));
    body.scrollTop = 0;
    return body;
  }

  function setHead({ portrait = null, name = '', sub: line = '' } = {}) {
    const safe = isSafePortraitUrl(portrait);
    face.style.setProperty('background-image', safe ? `url("${portrait}")` : 'none');
    face.textContent = safe ? '' : String(name).trim().charAt(0).toUpperCase();
    sub.textContent = line ? `· ${line}` : '';
  }

  return { el, body, show, setActive, setHead };
}
