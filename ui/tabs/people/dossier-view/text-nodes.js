// Draws a dossier field's text (text-model.js) as DOM: a list of clauses with a small marker, or paragraphs; a label is bold and leads its clause or paragraph. Returns the wrapper (div.dfmt) that box-clamp.js clamps. Styles: ui/css/dossier-text.css.
import { h } from '../../../kit/dom.js';
import { textModel } from './text-model.js';

/** One block's content: the bold label, a colon, then the text (the text alone when there is no label). */
const content = ({ label, text }) => (label ? [h('strong', null, label), ': ', text] : text);

/** The formatted text of `text` in a div.dfmt; an empty text gives an empty wrapper. */
export function formattedText(text) {
  const model = textModel(text);
  if (!model) return h('div', { class: 'dfmt' });
  if (model.as === 'list') return h('div', { class: 'dfmt' }, h('ul', { class: 'dlist' }, model.items.map(item => h('li', null, content(item)))));
  return h('div', { class: 'dfmt' }, model.items.map(item => h('p', null, content(item))));
}
