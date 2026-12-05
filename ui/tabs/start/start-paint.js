// The colours of one line of the Set start window's text: the key (`place:`, `date:`, `time:`) and what follows it, as the Bag text colours its words.

import { h } from '../../kit/dom.js';

/** The nodes of one raw line, together exactly its characters. */
export function paintStartLine(raw) {
  const part = /^(\s*[a-z]+\s*:)(.*)$/i.exec(raw);
  if (!part) return [h('span', { class: 'bt-it' }, raw)];
  return [h('span', { class: 'bt-rc' }, part[1]), h('span', { class: 'bt-it' }, part[2])];
}
