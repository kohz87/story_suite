// Decides whether a dossier box takes the whole row (a paragraph field, a long text or a text with a line break) or half of it (a short field). Pure: no DOM.

/** A text longer than this many characters takes the whole row. */
export const LONG_TEXT_CHARS = 220;

/** The profile's paragraph fields: they take the whole row whatever their length. */
const PARAGRAPH_LABELS = Object.freeze(['Personality', 'Voice', 'Background', 'Habits', 'Appearance']);

/** True when the box labelled `label` with `text` takes the whole row of the dossier's grid. */
export function isWideBox(label, text) {
  const body = Array.isArray(text) ? text.join('; ') : String(text ?? '');
  return PARAGRAPH_LABELS.includes(label) || body.length > LONG_TEXT_CHARS || body.includes('\n');
}
