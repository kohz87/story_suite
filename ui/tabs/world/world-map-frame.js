// Frames the World map full width: the map element, the +, − and reset zoom buttons, and the you-are-here label over its corner.
import { h } from '../../kit/dom.js';

/**
 * Wraps `mapEl` (the map card's SVG, built by the map module) in the full-width frame. ctx = { youLabel: text or null, onZoom(dir: 1 | -1), onReset() }.
 * The zoom buttons only call the handlers; the map module owns the zoom itself.
 */
export function mapFrame(mapEl, { youLabel = null, onZoom = () => {}, onReset = () => {} } = {}) {
  return h('section', { class: 'world-map', dataset: { part: 'map' } },
    h('div', { class: 'world-map-body' },
      mapEl,
      h('div', { class: 'world-zoom', role: 'group', 'aria-label': 'Zoom' },
        h('button', { type: 'button', 'aria-label': 'Zoom in', onClick: () => onZoom(1) }, '+'),
        h('button', { type: 'button', 'aria-label': 'Zoom out', onClick: () => onZoom(-1) }, '−'),
        h('button', { type: 'button', 'aria-label': 'Reset view', onClick: () => onReset() }, '⟲')),
      youLabel ? h('div', { class: 'world-you', dataset: { part: 'you' } }, youLabel) : null));
}
