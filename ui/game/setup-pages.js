// The game screen's Setup page builders (Settings, Diagnostics, Packs): each draws the body the controller holds, in the right column (or the phone's page).
import { h } from '../kit/dom.js';

/**
 * `setup` = the controller from ui/game/setup-controller.js. Returns { settings, diagnostics, packs }, each a `memo => node` builder for the game screen's
 * `pages` option. The builders only draw: the game host calls `setup.open(id)` when the reader picks a Setup page, so a redraw keeps the category they chose.
 */
export function setupPageBuilders(setup) {
  const body = () => h('div', { class: 'setup-body', dataset: { top: setup.state().top } }, setup.nodes());
  return { settings: () => body(), diagnostics: () => body(), packs: () => body() };
}
