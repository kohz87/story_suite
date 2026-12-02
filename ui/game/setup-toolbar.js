// The search box and the Explain switch at the top of the game screen's Settings page: a search types into the page at once, and Explain shows the row explanations.
import { h } from '../kit/dom.js';

/**
 * Options: `query` and `explain` (the current values, drawn), `onQuery(text)` (every change of the box), `onExplain(on)` (the switch pressed).
 * Returns { el, draw({ query, explain }) }: `draw` sets the box's text and the switch without rebuilding the box, so a reader's typing keeps its focus.
 */
export function createSetupToolbar({ query = '', explain = false, onQuery = () => {}, onExplain = () => {} } = {}) {
  const search = h('input', { type: 'search', class: 'psrch', placeholder: 'Search every setting…', 'aria-label': 'Search settings', value: query });
  search.addEventListener('input', () => onQuery(search.value));
  const toggle = h('button', { type: 'button', class: 'explain', 'aria-pressed': String(explain === true), onClick: () => {
    const on = toggle.getAttribute('aria-pressed') !== 'true';
    toggle.setAttribute('aria-pressed', String(on));
    onExplain(on);
  } }, 'Explain');
  const el = h('div', { class: 'sbar' }, search, toggle);

  function draw(state = {}) {
    if (search.value !== String(state.query ?? '')) search.value = String(state.query ?? '');
    toggle.setAttribute('aria-pressed', String(state.explain === true));
  }

  return { el, draw };
}
