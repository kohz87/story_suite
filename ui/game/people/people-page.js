// Builds the People page: a search box, the Here / With you / Everyone met switch, and the portrait grid; a tap calls ctx.openPerson(id) (the dossier opens over the page).
import { h } from '../../kit/dom.js';
import { segmented } from '../../kit/controls.js';
import { pageHead } from '../page-head.js';
import { GAME_PEOPLE_FILTERS, selectGamePeople } from './people-filter.js';
import { portraitCard } from './portrait-card.js';

// NPC State's records made by hand: someone here with no record yet (Manual only makes none by itself), and anyone else by name.
function addLines(unrecorded, add) {
  const names = Array.isArray(unrecorded) ? unrecorded : [];
  const button = (label, name) => h('button', { type: 'button', class: 'glink', dataset: { add: name }, onClick: () => add(name) }, label);
  return [
    names.length ? h('p', { class: 'ghint', dataset: { note: 'unrecorded' } }, `Here with no record yet: ${names.join(', ')}.`) : null,
    add ? h('div', { class: 'gacts' }, names.map(name => button(`+ Add ${name}`, name)), button('+ Add a person', '')) : null,
  ];
}

/** Builds the People page from the People view-model; ctx = { openPerson(id), addPerson(name) (null: it cannot be done), memo (keeps the filter and the search between redraws) }. */
export function buildPeoplePage(vm = {}, ctx = {}) {
  const memo = ctx.memo ?? {};
  memo.filter ??= 'all';
  memo.query ??= '';
  const grid = h('div', { class: 'pgrid', role: 'list', dataset: { grid: 'people' } });

  function draw() {
    const people = selectGamePeople(vm, memo.filter, memo.query);
    grid.replaceChildren(...people.map(person => h('div', { role: 'listitem' },
      portraitCard(person, { onOpen: p => ctx.openPerson?.(p.personId) }))));
    if (!people.length) grid.replaceChildren(h('p', { class: 'ghint', role: 'status' }, memo.query ? 'No one met matches that search.' : memo.filter === 'all' ? 'You have not met anyone yet.' : 'No one to show here.'));
  }

  const search = h('input', {
    type: 'search', class: 'gsearch', placeholder: 'Search name, role, place…', 'aria-label': 'Search people', value: memo.query,
    onInput: event => { memo.query = event.target?.value ?? ''; draw(); },
  });
  const switcher = segmented({
    items: GAME_PEOPLE_FILTERS, value: memo.filter, label: 'Show', className: 'gseg',
    onChange: next => { memo.filter = next; draw(); },
  });
  draw();
  return h('section', { class: 'gpage gpeople', dataset: { page: 'people' } },
    pageHead('People'),
    h('div', { class: 'gfind' }, search, switcher), grid,
    h('p', { class: 'ghint gwide' }, 'Tap anyone to open their dossier over this screen; ✕ on the dossier brings you back here.'),
    addLines(vm.unrecorded, ctx.addPerson ?? null));
}
