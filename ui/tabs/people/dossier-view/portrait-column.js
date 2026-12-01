// Builds the dossier sheet's portrait column: the whole portrait (a tap opens it full size), the name, the role line, the chips and Edit / Refresh / More.
import { h } from '../../../kit/dom.js';
import { isSafePortraitUrl } from '../../../kit/safe-url.js';
import { portraitDisc } from '../person-card.js';

/** The chips under the name: ● Present when here, the life word, ★ Following, In your party. A dead person shows only the life word. */
export function dossierChips(d, following = Boolean(d.following)) {
  const dead = d.life !== 'alive';
  const life = d.life === 'presumed' ? 'Presumed dead' : d.life === 'deceased' ? 'Deceased' : 'Alive';
  return [
    !dead && d.here ? h('span', { class: 'chip pres' }, '● Present') : null,
    h('span', { class: 'chip' }, life),
    !dead && following ? h('span', { class: 'chip fol' }, '★ Following') : null,
    d.inParty ? h('span', { class: 'chip' }, 'In your party') : null,
  ].filter(Boolean);
}

/**
 * Builds the column for `d`. opts = { following, onPortrait(), onEdit(), onRefresh(), onMore() }.
 * The portrait is the image when the URL is safe, else the initial disc; the three buttons are 44 px tall.
 */
export function portraitColumn(d, { following = Boolean(d.following), onPortrait, onEdit, onRefresh, onMore } = {}) {
  const src = isSafePortraitUrl(d.portrait) ? d.portrait : null;
  const picture = h('button', { type: 'button', class: 'dpic', 'aria-label': `${d.name ?? ''}, portrait full size`, dataset: { act: 'portrait' }, onClick: () => onPortrait?.() },
    src ? h('img', { src, alt: `${d.name ?? ''}, portrait` }) : portraitDisc(d, 'ph'));
  const action = (label, act, fn) => h('button', { type: 'button', class: 'dbtn', dataset: { act }, onClick: () => fn?.() }, label);
  return h('section', { class: 'dcol-port', dataset: { part: 'portrait' } },
    picture,
    h('div', { class: 'dwho' },
      h('div', { class: 'dname' }, d.name ?? ''),
      d.idLine ? h('div', { class: 'drole' }, d.idLine) : null,
      h('div', { class: 'dchips' }, dossierChips(d, following))),
    h('div', { class: 'dacts' }, action('✎ Edit', 'edit', onEdit), action('↻ Refresh', 'refresh', onRefresh), action('⋯ More', 'more', onMore)));
}
