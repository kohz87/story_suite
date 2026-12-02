// The You tab's condition block as a view-model: the sentence the story gave for the reader's condition, and the card's tags in the order the
// tab wants them: wounds (red), Strain (amber), other states (blue), gear damage (grey). Pure.

const ORDER = Object.freeze(['wounds', 'strain', 'other', 'gear']);
const TONE = Object.freeze({ wounds: 'red', strain: 'amber', other: 'blue', gear: 'grey' });

/**
 * `view` is skills.condition (or people.condition) → { sentence, tags: [{ kind, text, tone }] }. `sentence` is the condition line's text ('' when
 * none). A tag of an unknown kind or with no text is left out; a view that is null gives no tags.
 */
export function conditionBlock(view, sentence = '') {
  const tags = (Array.isArray(view?.tags) ? view.tags : [])
    .filter(tag => tag && TONE[tag.kind] && typeof tag.text === 'string' && tag.text.trim() !== '')
    .map(tag => ({ kind: tag.kind, text: tag.text.trim(), tone: TONE[tag.kind] }))
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  return { sentence: typeof sentence === 'string' ? sentence.trim() : '', tags };
}
