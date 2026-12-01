// Builds the game screen's frame: a left sidebar (PLAY and SETUP pages), a top bar with the page's title and a close button, and one scrolling body that holds the page.
import { h } from '../kit/dom.js';
import { GAME_NAV_GROUPS } from './nav-items.js';

/**
 * Creates the frame. Options: `doc`, `title` (the screen's name, read by assistive tech), `onPick(id)` (a nav item or the Back arrow asked for a page),
 * `onClose()`. Returns { el, body, show(id, node, label), setActive(id) }; `show` puts a page in the body and marks its nav item and the root's data-page.
 */
export function createGameFrame({ doc = globalThis.document, title = 'Game screen', onPick = null, onClose = null } = {}) {
  const items = GAME_NAV_GROUPS.map(group => h('div', { class: 'gnav-group' },
    h('small', null, group.group),
    group.items.map(item => h('button', {
      type: 'button', class: 'gnav-item', dataset: { page: item.id }, onClick: () => onPick?.(item.id),
    }, item.label))));
  const nav = h('nav', { class: 'gnav', 'aria-label': 'Game screen pages' }, items);
  const heading = h('h2', { class: 'gtitle' }, title);
  const back = h('button', {
    type: 'button', class: 'gback', dataset: { act: 'back' }, 'aria-label': 'Back to the game screen home', onClick: () => onPick?.('home'),
  }, '‹');
  const close = h('button', {
    type: 'button', class: 'gx', dataset: { act: 'close' }, 'aria-label': 'Close the game screen', onClick: () => onClose?.(),
  }, '✕');
  const top = h('header', { class: 'gtop' }, back, heading, close);
  const body = h('div', { class: 'gbody gscroll', tabindex: '-1' });
  const side = h('aside', { class: 'gside' }, nav);
  const main = h('div', { class: 'gmain' }, top, body);
  const el = h('div', { class: 'gframe', role: 'dialog', 'aria-label': title, dataset: { page: 'home' } }, side, main);

  function setActive(id) {
    el.dataset.page = id;
    for (const node of el.querySelectorAll('.gnav-item')) {
      const on = node.dataset.page === id;
      node.classList.toggle('on', on);
      if (on) node.setAttribute('aria-current', 'page');
      else node.removeAttribute('aria-current');
    }
  }

  function show(id, node, label) {
    setActive(id);
    if (label) heading.textContent = label;
    body.replaceChildren(...(node ? [node] : []));
    body.scrollTop = 0;
    return body;
  }

  return { el, body, show, setActive, doc };
}
