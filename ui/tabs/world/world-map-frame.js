// Frames the World map full width: the map element, the +, − and reset zoom buttons, and the you-are-here label over its corner.
import { h } from '../../kit/dom.js';
import { zoomButtons } from './zoom-buttons.js';

/**
 * Wraps `mapEl` (the map card's SVG, built by the map module) in the full-width frame. ctx = { youLabel: text or null, onZoom(dir: 1 | -1), onReset(), onExpand() or null }.
 * The zoom buttons only call the handlers; the map module owns the zoom itself.
 */
export function mapFrame(mapEl, { youLabel = null, onZoom = () => {}, onReset = () => {}, onExpand = null } = {}) {
  return h('section', { class: 'world-map', dataset: { part: 'map' } },
    h('div', { class: 'world-map-body' },
      mapEl,
      zoomButtons({ onZoom, onReset, onExpand }),
      youLabel ? h('div', { class: 'world-you', dataset: { part: 'you' } }, youLabel) : null));
}
