// Builds the game screen's frame: a top bar over a left sidebar (PLAY and SETUP pages) and one scrolling body that holds the page.
import { h } from '../kit/dom.js';
import { isSafePortraitUrl } from '../kit/safe-url.js';
import { GAME_NAV_GROUPS } from './nav-items.js';

/**
 * Creates the frame. Options: `title` (the screen's name, read by assistive tech and shown in the top bar on a desktop), `onPick(id)` (a nav item or the phone's Back asked for a page),
 * `onClose()`. Returns { el, body, show(id, node, label), setActive(id), setHead({ portrait, name, sub }) }; `show` puts a page in the body and marks its nav item and the root's data-page.
 */
export function createGameFrame({ title = 'Game screen', onPick = null, onClose = null } = {}) {
  const items = GAME_NAV_GROUPS.map(group => h('div', { class: 'gnav-group' },
    h('small', null, group.group),
    group.items.map(item => h('button', {
      type: 'button', class: 'gnav-item', dataset: { page: item.id }, onClick: () => onPick?.(item.id),
    }, item.label))));
  const nav = h('nav', { class: 'gnav', 'aria-label': 'Game screen pages' }, items);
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
