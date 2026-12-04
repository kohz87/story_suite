// The game screen's Setup page builders (Settings, Diagnostics, Packs): each draws the search and Explain bar over the controller's body, in the right column or on the phone.
import { h } from '../kit/dom.js';
import { createSetupToolbar } from './setup-toolbar.js';

/**
 * `setup` = the controller from ui/game/setup-controller.js; `repaint()` = the game screen's redraw (for a change of page or of Explain, which sets a frame attribute).
 * Returns { settings, diagnostics, packs }, each a `memo => node` builder for the game screen's `pages` option. The builders only draw: the game host calls
 * `setup.open(id)` when the reader picks a Setup page, so a redraw keeps the category they chose. A search redraws only the body under the box, so the typing keeps its focus.
 */
export function setupPageBuilders(setup, { repaint = () => {} } = {}) {
  let live = null;   // the body drawn last: { el, content, toolbar }
  const body = top => {
    const { query, explain } = setup.state();
    const content = h('div', { class: 'setup-content spage' }, setup.nodes());
    const toolbar = createSetupToolbar({
      query,
      explain,
      onQuery: text => {
        const before = setup.state().top;
        setup.setQuery(text);
        if (setup.state().top !== before) repaint();
        else content.replaceChildren(...setup.nodes());
        live?.toolbar.draw(setup.state());
        live?.el.setAttribute('data-searching', String(setup.state().query !== ''));
      },
      onExplain: on => { setup.setExplain(on); repaint(); },
    });
    const now = setup.state();
    const el = h('div', { class: 'setup-body', dataset: { top: now.top || top, mode: now.mode, searching: String(now.query !== '') } }, toolbar.el, content);
    live = { el, content, toolbar };
    return el;
  };
  return { settings: () => body('settings'), diagnostics: () => body('diagnostics'), packs: () => body('packs') };
}
