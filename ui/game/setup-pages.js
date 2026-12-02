// The game screen's Setup page builders (Settings, Diagnostics, Packs): each draws the search and Explain bar over the controller's body, in the right column or on the phone.
import { h } from '../kit/dom.js';
import { createSetupToolbar } from './setup-toolbar.js';

/**
 * `setup` = the controller from ui/game/setup-controller.js; `repaint()` = the game screen's redraw (for a change of page or of Explain, which sets a frame attribute).
 * Returns { settings, diagnostics, packs }, each a `memo => node` builder for the game screen's `pages` option. The builders only draw: the game host calls
 * `setup.open(id)` when the reader picks a Setup page, so a redraw keeps the category they chose. A search redraws only the body under the box, so the typing keeps its focus.
 */
export function setupPageBuilders(setup, { repaint = () => {} } = {}) {
  let live = null;   // the body drawn last: { content, toolbar }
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
      },
      onExplain: on => { setup.setExplain(on); repaint(); },
    });
    live = { content, toolbar };
    return h('div', { class: 'setup-body', dataset: { top: setup.state().top || top } }, toolbar.el, content);
  };
  return { settings: () => body('settings'), diagnostics: () => body('diagnostics'), packs: () => body('packs') };
}
