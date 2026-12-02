// Renders the Look section: the font and text size rows and the Backdrop card.
import { h } from '../../kit/dom.js';
import { sectionFrame } from './start.js';
import { renderPanelBg } from '../panel-bg.js';

/** Returns the Look page nodes for `section`; `ctx` is the overlay context. */
export function renderLookSection(section, ctx) {
  return sectionFrame(section, ctx, {
    after: [renderPanelBg({ get on() { return ctx.settings?.panelBg === true; }, set on(v) { if (ctx.settings) ctx.settings.panelBg = v; } }, ctx)],
  });
}
