// The map's zoom group: + and − step the zoom, ⟲ restores the opening view, and ⤢ opens the map in its own window (left out when no onExpand is given).
import { h } from '../../kit/dom.js';

/**
 * → the zoom group (role group, labelled Zoom) for the map's corner. Options: `onZoom(dir: 1 | -1)`, `onReset()`, `onExpand()` (null leaves the expand button out).
 * The buttons only call the handlers; the map module owns the zoom and the window owns the expansion.
 */
export function zoomButtons({ onZoom = () => {}, onReset = () => {}, onExpand = null } = {}) {
  return h('div', { class: 'world-zoom', role: 'group', 'aria-label': 'Zoom' },
    h('button', { type: 'button', 'aria-label': 'Zoom in', onClick: () => onZoom(1) }, '+'),
    h('button', { type: 'button', 'aria-label': 'Zoom out', onClick: () => onZoom(-1) }, '−'),
    h('button', { type: 'button', 'aria-label': 'Reset view', onClick: () => onReset() }, '⟲'),
    onExpand ? h('button', { type: 'button', 'aria-label': 'Expand map', dataset: { act: 'expand' }, onClick: () => onExpand() }, '⤢') : null);
}
