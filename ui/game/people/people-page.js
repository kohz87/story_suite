// Builds the People page: a search box, the Here / With you / Everyone met switch, and the portrait grid; a tap calls ctx.openPerson(id) (the dossier opens over the page).
import { h } from '../../kit/dom.js';
import { segmented } from '../../kit/controls.js';
import { pageHead } from '../page-head.js';
import { GAME_PEOPLE_FILTERS, selectGamePeople } from './people-filter.js';
import { portraitCard } from './portrait-card.js';

/** Builds the People page from the People view-model; ctx = { openPerson(id), filter?, query? (starting values) }. */
export function buildPeoplePage(vm = {}, ctx = {}) {
  let filter = ctx.filter ?? 'all';
  let query = ctx.query ?? '';
  const grid = h('div', { class: 'pgrid', role: 'list', dataset: { grid: 'people' } });
  const count = h('small', { class: 'fine', 'aria-live': 'polite' });

  function draw() {
    const people = selectGamePeople(vm, filter, query);
    count.textContent = `${people.length} ${people.length === 1 ? 'person' : 'people'}`;
    grid.replaceChildren(...people.map(person => h('div', { role: 'listitem' },
      portraitCard(person, { onOpen: p => ctx.openPerson?.(p.id) }))));
    if (!people.length) grid.replaceChildren(h('p', { class: 'fine' }, query ? 'No one met matches that search.' : 'No one here yet.'));
  }

  const search = h('input', {
    type: 'search', class: 'gsearch', placeholder: 'Search people', 'aria-label': 'Search people', value: query,
    onInput: event => { query = event.target?.value ?? ''; draw(); },
  });
  const switcher = segmented({
    items: GAME_PEOPLE_FILTERS, value: filter, label: 'Show', className: 'gseg',
    onChange: next => { filter = next; draw(); },
  });
  draw();
  return h('section', { class: 'gpage gpeople', dataset: { page: 'people' } },
    pageHead('People', 'Everyone you have met. A tap opens their dossier.'),
    h('div', { class: 'grow' }, search, switcher), count, grid);
}
