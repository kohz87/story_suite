// Builds the dossier library at the foot of a dossier: folded to a slim bar (the count and a few faces), or open with a search and portrait cards between ‹ and ›.
import { h } from '../../../kit/dom.js';
import { portraitDisc } from '../person-card.js';
import { searchPeople, stepPerson } from './library-sets.js';

const FACES = 5;
const statusOf = p => (p.life !== 'alive' ? ['gone', p.life === 'presumed' ? 'Presumed dead' : 'Deceased'] : p.here ? ['here', '● Present'] : ['away', '● Off-screen']);

/**
 * Builds it for `people` (dossier view-models in libraryPeople's order). opts = { currentId, open, query, onToggle(), onQuery(text), onStep(delta), onPick(id) }.
 * The open person's card is outlined; a followed person has a star. Tapping a card calls onPick with that person's id.
 * ‹ › and the arrow keys (focus in the library, outside the search box) call onStep. Typing redraws only the cards, so the search box keeps the focus.
 */
export function dossierLibrary(people = [], { currentId = null, open = false, query = '', onToggle, onQuery, onStep, onPick } = {}) {
  const lone = stepPerson(people, people, currentId, 1) === null;
  const head = h('button', { type: 'button', class: 'lhd', 'aria-expanded': String(open), dataset: { act: 'library' }, onClick: () => onToggle?.() },
    h('span', { class: 'lt' }, h('span', { class: 'lcap' }, 'Dossier library'), ' · ', h('span', { class: 'ln' }, String(people.length)), h('span', { class: 'lw' }, people.length === 1 ? ' person' : ' people'), h('span', { class: open ? 'lopen' : null }, open ? ' ▼' : ' ▲')),
    open ? null : h('span', { class: 'faces', 'aria-hidden': 'true' }, people.slice(0, FACES).map(p => portraitDisc(p, 'face'))));
  const onKeydown = (event) => {
    const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    if (!delta || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || String(event.target?.tagName).toUpperCase() === 'INPUT') return;
    // (the host page swipes replies on these keys: they stop here)
    event.preventDefault?.();
    event.stopPropagation?.();
    onStep?.(delta);
  };
  const nav = (cls, ...kids) => {
    const el = h('nav', { class: cls, 'aria-label': 'Dossier library' }, h('span', { class: 'grip', 'aria-hidden': 'true' }), ...kids);
    el.addEventListener('keydown', onKeydown);
    return el;
  };
  if (!open) return nav('dlib', head);
  const row = h('div', { class: 'lrow' });
  let typed = query;
  const card = (p) => {
    const [tone, word] = statusOf(p);
    return h('button', {
      type: 'button', class: ['lp', p.id === currentId ? 'on' : null, p.following ? 'fol' : null, p.life !== 'alive' ? 'dead' : null],
      'aria-current': p.id === currentId ? 'true' : null, dataset: { personId: p.id }, onClick: () => onPick?.(p.id),
    }, portraitDisc(p, 'pf'),
    h('span', { class: 'lo' }, h('b', null, p.name), p.profile?.role ? h('small', null, p.profile.role) : null, h('em', { class: tone }, word)));
  };
  const fill = () => {
    const shown = searchPeople(people, typed);
    row.replaceChildren(...(shown.length ? shown.map(card) : [h('p', { class: 'fine' }, typed.trim() ? 'Nobody found.' : 'No one here.')]));
  };
  const search = h('input', {
    class: 'lsearch', type: 'search', placeholder: 'Search name, role, place…', 'aria-label': 'Find in the dossier library', dataset: { act: 'libsearch' },
    onInput: (event) => { typed = String(event.target.value ?? ''); onQuery?.(typed); fill(); },
  });
  search.value = query;
  fill();
  const step = (delta, act, text, label) => h('button', { type: 'button', class: 'lst', 'aria-label': label, title: label, disabled: lone, dataset: { act }, onClick: () => onStep?.(delta) }, text);
  return nav('dlib open', h('div', { class: 'hd' }, head, search),
    h('div', { class: 'lr' }, step(-1, 'libprev', '‹', 'Previous person'), row, step(1, 'libnext', '›', 'Next person')));
}
