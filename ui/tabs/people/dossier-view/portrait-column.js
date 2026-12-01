// Builds the dossier sheet's portrait column: the whole portrait (a tap opens it full size) with the name, the role line and the chips over it, then Edit / Refresh / More.
import { h } from '../../../kit/dom.js';
import { isSafePortraitUrl } from '../../../kit/safe-url.js';

/** The role line: "role · species" when a role is stored, else the species, gender and age; an unstated gender is flagged. */
function roleLine(d) {
  const words = d.profile?.role ? [d.profile.role, d.profile.species].filter(Boolean).join(' · ') : (d.idLine ?? '');
  const flag = d.genderUnknown ? h('span', { class: 'gflag' }, `${words ? ' · ' : ''}gender not stated`) : null;
  return words || flag ? h('div', { class: 'drole' }, words || null, flag) : null;
}

/**
 * The chips under the name: ● Present when here, the life word, the Follow button ("Following" once followed), In your party.
 * A dead person shows only the life word. `onFollow()` is the Follow button's tap.
 */
export function dossierChips(d, following = Boolean(d.following), onFollow) {
  const dead = d.life !== 'alive';
  const life = d.life === 'presumed' ? 'Presumed dead' : d.life === 'deceased' ? 'Deceased' : 'Alive';
  return [
    !dead && d.here ? h('span', { class: 'chip pres' }, '● Present') : null,
    h('span', { class: ['chip', d.life === 'presumed' ? 'presumed' : null] }, life),
    dead ? null : h('button', { type: 'button', class: 'fbtn', 'aria-pressed': String(following), dataset: { act: 'follow' }, onClick: () => onFollow?.() },
      h('span', { class: ['chip', following ? 'fol' : null] }, following ? 'Following' : '☆ Follow')),
    d.inParty ? h('span', { class: 'chip' }, 'In your party') : null,
  ].filter(Boolean);
}

/**
 * Builds the column for `d`. opts = { following, canEdit, canRefresh (false leaves the button out), menu (the open More menu, or null), partyButton (the Add to party
 * button, or null), onFollow(), onPortrait(), onEdit(), onRefresh(), onMore() }. The portrait is the image when the URL is safe, else the initial.
 */
export function portraitColumn(d, { following = Boolean(d.following), canEdit = true, canRefresh = true, menu = null, partyButton = null, onFollow, onPortrait, onEdit, onRefresh, onMore } = {}) {
  const src = isSafePortraitUrl(d.portrait) ? d.portrait : null;
  const picture = h('button', { type: 'button', class: 'dpic', 'aria-label': `${d.name ?? ''}, portrait full size`, dataset: { act: 'portrait' }, onClick: () => onPortrait?.() },
    src ? h('img', { src, alt: `${d.name ?? ''}, portrait` }) : h('span', { class: 'dinit' }, String(d.name ?? '?').trim().slice(0, 1).toUpperCase()),
    h('span', { class: 'dzoom', 'aria-hidden': 'true' }, '⤢'));
  const action = (label, act, fn, more = {}) => h('button', { type: 'button', class: 'dbtn', dataset: { act }, onClick: () => fn?.(), ...more }, label);
  return h('section', { class: ['dcol-port', d.life === 'alive' ? null : 'dead'], dataset: { part: 'portrait' } },
    h('div', { class: 'dframe' }, picture,
      h('div', { class: 'dwho' },
        h('div', { class: 'dname' }, d.name ?? ''),
        roleLine(d),
        h('div', { class: 'dchips' }, dossierChips(d, following, onFollow)))),
    partyButton ? h('div', { class: 'dparty' }, partyButton) : null,
    h('div', { class: 'dacts' },
      canEdit ? action('✎ Edit', 'edit', onEdit) : null,
      canRefresh ? action('↻ Refresh', 'refresh', onRefresh) : null,
      h('span', { class: 'anchor' }, action('⋯ More', 'menu', onMore, { 'aria-expanded': String(Boolean(menu)) }), menu)));
}
