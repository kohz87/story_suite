// The form controls for one skill's words (name, rank, practice, Strain cost, description), shared by the Edit row and the Add form. The choices
// are the skill ladder's own words (modules/skills/ranks.js and strain.js), so the form and the engine cannot disagree.
import { h } from '../../kit/dom.js';
import { RANK_NAMES } from '../../../modules/skills/ranks.js';
import { COSTS } from '../../../modules/skills/strain.js';

/** A labelled text input (`field` is its data-field name). */
export function textField(label, field, value = '', { max = 120, required = false } = {}) {
  return h('label', { class: 'you-f' },
    h('span', null, label),
    h('input', { type: 'text', value: String(value ?? ''), maxlength: String(max), required: required ? true : null, dataset: { field } }));
}

/** A labelled select of `options` with `value` chosen (a value it has no option for keeps the first). */
function choiceField(label, field, options, value) {
  const select = h('select', { dataset: { field } }, options.map(option => h('option', { value: option }, option)));
  if (options.includes(value)) select.value = value;
  return h('label', { class: 'you-f' }, h('span', null, label), select);
}

/** The rank choice (Novice to Legend). */
export const rankField = rank => choiceField('Rank', 'rank', RANK_NAMES, rank);

/** The Strain cost choice (free, straining, very straining). */
export const costField = cost => choiceField('Strain cost', 'cost', COSTS, cost);

/** The practice number, 0 to 99 (toward the next rank). */
export function practiceField(progress = 0) {
  return h('label', { class: 'you-f' },
    h('span', null, 'Practice, of 100'),
    h('input', { type: 'number', min: '0', max: '99', step: '1', value: String(Number.isSafeInteger(progress) ? progress : 0), dataset: { field: 'progress' } }));
}
