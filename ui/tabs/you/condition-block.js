// The condition block at the top of the You tab: the story's sentence about the reader's condition, then the tags (wounds red, Strain amber,
// other states blue, gear damage grey). Draws the view-model `conditionBlock` (ui/select/you-condition.js) gives.
import { h } from '../../kit/dom.js';

/** → the section, or the note "Nothing to report." when there is no sentence and no tag. */
export function conditionSection(cond = { sentence: '', tags: [] }) {
  const tags = Array.isArray(cond?.tags) ? cond.tags : [];
  const sentence = typeof cond?.sentence === 'string' ? cond.sentence : '';
  if (!sentence && tags.length === 0) {
    return h('section', { class: 'you-cond', dataset: { part: 'condition' } }, h('h3', { class: 'you-sct' }, 'Condition'), h('p', { class: 'you-note' }, 'Nothing to report.'));
  }
  return h('section', { class: 'you-cond', dataset: { part: 'condition' } },
    h('h3', { class: 'you-sct' }, 'Condition'),
    sentence ? h('p', { class: 'you-sent' }, sentence) : null,
    tags.length ? h('div', { class: 'you-tags' }, tags.map(tag => h('span', { class: `you-tag tone-${tag.tone}`, dataset: { kind: tag.kind } }, tag.text))) : null);
}
