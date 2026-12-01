// Composes the Here tab: the people present as a carousel (travelling first, just-arrived tags), with root.jumpTo(personId) for faces elsewhere.
import { h } from '../../kit/dom.js';
import { orderHere } from '../../select/here-order.js';
import { hereCard } from './here-card.js';
import { carousel } from './here-carousel.js';

/**
 * Builds the Here tab from `vm` = { people: the cards (ui/contract/here.js), arrived?: person ids that came in this reply }.
 * ctx = { openPerson(id) | go(tab, args), focusPerson?(): one-shot person id to show first (the reply's face tap) }.
 */
export function hereTab(vm = {}, ctx = {}) {
  const people = orderHere(vm.people, { arrived: vm.arrived ?? [] });
  if (!people.length) {
    return h('section', { class: 'here-tab', dataset: { tab: 'here', count: '0' } }, h('p', { class: 'here-fine' }, 'No one is here yet.'));
  }
  const car = carousel(people.map(person => hereCard(person, ctx)));
  const root = h('section', { class: 'here-tab', dataset: { tab: 'here', count: String(people.length) } }, car.el);
  root.jumpTo = personId => car.jumpTo(personId);
  const first = ctx.focusPerson?.() ?? null;
  // The tab is not in the page yet, so there is nothing to scroll until the next frame.
  if (first) {
    if (typeof globalThis.requestAnimationFrame === 'function') globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(() => car.jumpTo(first)));
    else car.jumpTo(first);
  }
  return root;
}
