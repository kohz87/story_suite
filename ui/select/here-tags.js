// Reads a person's condition tags for the Here portrait and the dossier: those of a people.condition answer, or those with a label, in the stored order.

// The tag colours of a condition's kinds (modules/skills/condition-tags.js): wounds red, Strain amber, other states blue, gear damage grey.
const TONE_OF = Object.freeze({ wounds: 'red', strain: 'amber', other: 'blue', gear: 'grey' });

/** The tags of a people.condition answer, in its order, as { id, label, tone }; null without an answer. */
export function tagsOfView(view) {
  if (!Array.isArray(view?.tags)) return null;
  return view.tags.filter(tag => String(tag?.text ?? '').trim()).map(tag => ({ id: `${tag.kind}:${tag.text}`, label: String(tag.text).trim(), tone: TONE_OF[tag.kind] ?? null }));
}

/** Tags as { id, label, tone } in the stored order (the first two show, the rest wait behind "+N"). Tags without a label are dropped. */
export function conditionTags(tags = []) {
  return (Array.isArray(tags) ? tags : [])
    .filter(tag => tag && typeof tag.label === 'string' && tag.label.trim())
    .map(tag => ({ id: String(tag.id ?? tag.label), label: tag.label.trim(), tone: tag.tone ?? null }));
}
