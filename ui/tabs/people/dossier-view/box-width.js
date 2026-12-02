// Decides whether a dossier box takes the whole row (a long text or a text with a line break) or half of it (a short field). Pure: no DOM.

/** A text longer than this many characters takes the whole row. */
export const LONG_TEXT_CHARS = 220;

/** True when a box with `text` takes the whole row of the dossier's grid. */
export function isWideBox(text) {
  const body = Array.isArray(text) ? text.join('; ') : String(text ?? '');
  return body.length > LONG_TEXT_CHARS || body.includes('\n');
}
