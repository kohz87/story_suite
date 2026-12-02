// Reads a clause that starts with a short label and a colon ("Loyalty: high - you are her adventurer"): the label and the rest of the clause. Pure: no DOM.

/** A label is at most this many characters and this many words; longer text before a colon is prose. */
const MAX_LABEL_CHARS = 24;
const MAX_LABEL_WORDS = 2;
/** A name of three or four words (a keepsake such as "The Small Ledger") is a label only when every word is capitalised (small joining words excepted). */
const MAX_NAME_WORDS = 4;
const JOINERS = new Set(['of', 'the', 'and', 'de', 'in', 'on', 'a', 'to']);

/** A capital letter, then words of letters (with "/", "'" or "-"), a colon, a space and the rest. Digits never make a label, so a time such as "6:15" is not one. */
const LABELLED = /^([A-Z][A-Za-z/'’-]*(?: [A-Za-z][A-Za-z/'’-]*)*):\s+(\S[\s\S]*)$/;

/** The { label, text } of a labelled clause, or null when the clause has no short label before its colon. */
export function clauseLabel(clause) {
  const match = LABELLED.exec(String(clause ?? '').trim());
  if (!match) return null;
  const [, label, text] = match;
  const words = label.split(' ');
  if (label.length > MAX_LABEL_CHARS + 12 || words.length > MAX_NAME_WORDS) return null;
  if (words.length > MAX_LABEL_WORDS && !words.every(w => /^[A-Z]/.test(w) || JOINERS.has(w))) return null;
  if (label.length > MAX_LABEL_CHARS && words.length <= MAX_LABEL_WORDS) return null;
  return { label, text };
}
