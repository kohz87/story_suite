// Draws a dossier field's text (text-model.js) as DOM: a list of clauses with a small marker, or paragraphs; a label is bold and leads its clause or paragraph. Returns the wrapper (div.dfmt) that box-clamp.js clamps. Styles: ui/css/dossier-text.css.
import { h } from '../../../kit/dom.js';
import { textModel } from './text-model.js';

/** One block's content: the bold label, a colon, then the text (the text alone when there is no label). */
const content = ({ label, text }) => (label ? [h('strong', null, label), ': ', text] : text);

/** A list item: its first paragraph inline, any later paragraphs of a long clause under it. */
const listEntry = item => h('li', null, content(item), (item.more ?? []).map(more => h('p', null, more)));

/** The formatted text of `text` in a div.dfmt (`options` as for textModel; a `tail` node, such as a stage pill, follows the last paragraph's words); an empty text gives an empty wrapper. */
export function formattedText(text, tail = null, options = undefined) {
  const model = textModel(text, options);
  if (!model) return h('div', { class: 'dfmt' });
  if (model.as === 'list') return h('div', { class: 'dfmt' }, h('ul', { class: 'dlist' }, model.items.map(listEntry)));
  return h('div', { class: 'dfmt' }, model.items.map((item, i) => h('p', null, content(item), tail && i === model.items.length - 1 ? [' ', tail] : null)));
}
