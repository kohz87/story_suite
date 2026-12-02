// Splits a dossier field's text into its lines and its clauses: NPC State stores a field as one text whose parts are joined by "; " (and some fields by line breaks). Pure: no DOM.

/** The text as a string: a list is joined with "; " the way the dossier joins one. */
const asText = text => (Array.isArray(text) ? text.join('; ') : String(text ?? ''));

/** The non-empty lines of `text` (split at line breaks), each trimmed, in order. */
export function splitLines(text) {
  return asText(text).split(/\r?\n+/).map(line => line.trim()).filter(Boolean);
}

/** The clauses of `text`: each line split at its semicolons ("; "), trimmed, empty parts dropped, in order. */
export function splitClauses(text) {
  return splitLines(text).flatMap(line => line.split(/;\s*/)).map(part => part.trim()).filter(Boolean);
}
