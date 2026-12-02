// The Bag Edit window's frame (H10): the game screen's box (a centred frame on the desktop, the phone's full screen), a title and close, the body
// (scrolling inside, no scrollbar) and Save / Cancel pinned at the bottom. The only file that knows the frame; the body is bag-edit-body.js.

import { h, clear } from '../../kit/dom.js';
import { button } from '../../kit/controls.js';

/**
 * → `{ el, setBody(body), setMessage(text) }`. `onSave()` and `onCancel()` are the window's; Escape and the close button cancel.
 */
export function bagEditFrame({ title, body, onSave, onCancel }) {
  const scroll = h('div', { class: 'be-scroll' }, body);
  const message = h('p', { class: 'fine err', role: 'alert', hidden: true });
  const el = h('div', { class: 'gframe be-win', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, dataset: { bagEditWindow: '' } },
    h('header', { class: 'gtop be-head' },
      h('span', { class: 'gnames' }, h('b', { class: 'gtitle' }, title)),
      h('button', { type: 'button', class: 'gx be-x', 'aria-label': 'Close', onClick: () => onCancel?.() }, '✕')),
    scroll,
    h('footer', { class: 'be-foot' },
      message,
      h('div', { class: 'be-brow' },
        button({ label: 'Cancel', className: 'be-cancel', onClick: () => onCancel?.() }),
        button({ label: 'Save', tone: 'primary', className: 'be-save', onClick: () => onSave?.() }))),
  );
  return {
    el,
    setBody(next) {
      clear(scroll);
      scroll.appendChild(next);
    },
    setMessage(text) {
      message.textContent = text ?? '';
      if (text) message.removeAttribute('hidden');
      else message.setAttribute('hidden', '');
    },
  };
}
