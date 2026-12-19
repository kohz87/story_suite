// Builds the People page: a search box, the All / With you / Here / Elsewhere / Dead switch, a sort choice, and the sections (With you, Here, Met elsewhere, Away, Dead) of portrait cards; a tap calls ctx.openPerson(id) (the dossier opens over the page).
import { h } from '../../kit/dom.js';
import { segmented } from '../../kit/controls.js';
import { pageHead } from '../page-head.js';
import { collectPeople } from './people-collect.js';
import { narrowPeople, PEOPLE_FILTERS } from './people-narrow.js';
import { groupPeople } from './people-sections.js';
import { peopleSection } from './people-section-view.js';
import { sortSelect } from './people-sort-select.js';
import { portraitCard } from './portrait-card.js';
import { deathAsksBlock } from './death-asks-view.js';

// NPC State's records made by hand: someone here with no record yet (Manual only makes none by itself), and anyone else by name.
function addLines(unrecorded, add) {
  const names = Array.isArray(unrecorded) ? unrecorded : [];
  const button = (label, name) => h('button', { type: 'button', class: 'glink', dataset: { add: name }, onClick: () => add(name) }, label);
  return [
    names.length ? h('p', { class: 'ghint', dataset: { note: 'unrecorded' } }, `Here with no record yet: ${names.join(', ')}.`) : null,
    add ? h('div', { class: 'gacts' }, names.map(name => button(`+ Add ${name}`, name)), button('+ Add a person', '')) : null,
  ];
}

/** Builds the People page from the People view-model; ctx = { openPerson(id), addPerson(name) (null: it cannot be done), answerDeath(personId, dead) (the death questions' Mark dead / Not dead; null: none shown), memo (keeps the filter, sort, search and the Dead fold between redraws) }. */
export function buildPeoplePage(vm = {}, ctx = {}) {
  const memo = ctx.memo ?? {};
  memo.filter ??= 'all';
  memo.query ??= '';
  memo.sort ??= 'last-seen';
  memo.deadOpen ??= false;
  const list = h('div', { class: 'gsections', dataset: { grid: 'people' } });
  const everyone = collectPeople(vm);

  function draw() {
    const sections = groupPeople(narrowPeople(everyone, { filter: memo.filter, query: memo.query }), memo.sort);
    list.replaceChildren(...sections.map(({ key, title, count, people }) => peopleSection({
      key, title, count,
      open: key !== 'dead' || memo.filter === 'dead' || memo.deadOpen,
      onToggle: key === 'dead' ? now => { memo.deadOpen = now; } : null,
      cards: people.map(person => portraitCard(person, { onOpen: p => ctx.openPerson?.(p.personId) })),
    })));
    if (!sections.length) list.replaceChildren(h('p', { class: 'ghint', role: 'status' }, memo.query ? 'No one met matches that search.' : memo.filter === 'all' ? 'You have not met anyone yet.' : 'No one to show here.'));
  }

  const search = h('input', {
    type: 'search', class: 'gsearch', placeholder: 'Search name, role, place…', 'aria-label': 'Search people', value: memo.query,
    onInput: event => { memo.query = event.target?.value ?? ''; draw(); },
  });
  const switcher = segmented({
    items: PEOPLE_FILTERS, value: memo.filter, label: 'Show', className: 'gseg',
    onChange: next => { memo.filter = next; draw(); },
  });
  const sorter = sortSelect({ value: memo.sort, onChange: key => { memo.sort = key; draw(); } });
  draw();
  return h('section', { class: 'gpage gpeople', dataset: { page: 'people' } },
    pageHead('People'),
    deathAsksBlock(vm.deathAsks, ctx.answerDeath ?? null),
    h('div', { class: 'gfind' }, search, switcher, sorter), list,
    h('p', { class: 'ghint gwide' }, 'Tap anyone to open their dossier over this screen; ✕ on the dossier brings you back here.'),
    addLines(vm.unrecorded, ctx.addPerson ?? null));
}
