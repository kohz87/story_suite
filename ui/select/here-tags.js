// Sorts a person's condition tags so the ones that matter most come first (wounds, then Strain, other states, gear), so a "+N" hides the least.

/** Tone order: red wounds, amber Strain, blue other states, grey gear; an unknown tone sorts last. */
export const TONE_ORDER = Object.freeze({ red: 0, amber: 1, blue: 2, grey: 3 });

/** Tags as { id, label, tone } in tone order, the stored order kept within a tone. Tags without a label are dropped. */
export function conditionTags(tags = []) {
  const rank = tag => (Object.hasOwn(TONE_ORDER, tag?.tone) ? TONE_ORDER[tag.tone] : 4);
  return (Array.isArray(tags) ? tags : [])
    .filter(tag => tag && typeof tag.label === 'string' && tag.label.trim())
    .map((tag, index) => ({ id: String(tag.id ?? tag.label), label: tag.label.trim(), tone: tag.tone ?? null, index }))
    .sort((a, b) => rank(a) - rank(b) || a.index - b.index)
    .map(({ index, ...tag }) => tag);
}
