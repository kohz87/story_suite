// Splits a long prose text at its sentence ends into short paragraphs. Pure: no DOM. Abbreviations ("Mr.", "St.") and single initials do not end a sentence.

/** Prose longer than this many characters (about three lines in a box) is split into paragraphs. */
export const PROSE_SPLIT_CHARS = 200;

/** Sentences are grouped into paragraphs of at most this many characters; one longer sentence stays whole. */
export const PARAGRAPH_CHARS = 200;

const NOT_ENDS = new Set(['mr', 'mrs', 'ms', 'dr', 'st', 'jr', 'sr', 'vs', 'etc', 'prof', 'lt', 'sgt', 'capt', 'gen', 'col', 'eg', 'ie']);

/** A sentence end: ., ! or ? (or a run of them), any closing quote or bracket, a space, then a capital, digit or opening quote. */
const SENTENCE_END = /[.!?]+["'”’)\]]*\s+(?=["'“‘(\[]?[A-Z0-9])/g;

/** Where each sentence after the first starts in `text` (already one line, single-spaced). */
function sentenceStarts(text) {
  const starts = [];
  for (const match of text.matchAll(SENTENCE_END)) {
    const word = (text.slice(0, match.index).match(/(\S*)$/)[1] ?? '').replace(/^["'“‘(\[]+/, '').replace(/\.+$/, '').toLowerCase();
    if (word.length <= 1 || NOT_ENDS.has(word)) continue;
    starts.push(match.index + match[0].length);
  }
  return starts;
}

/** True when `text` has a sentence end before its last character (so it is prose, not a short clause). */
export function hasInnerSentenceEnd(text) {
  return sentenceStarts(String(text ?? '').replace(/\s+/g, ' ').trim()).length > 0;
}

/** The paragraphs of a prose text: the text whole when it is short, else its sentences grouped into paragraphs of at most PARAGRAPH_CHARS. */
export function proseParagraphs(text) {
  const body = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!body) return [];
  if (body.length <= PROSE_SPLIT_CHARS) return [body];
  const cuts = [0, ...sentenceStarts(body), body.length];
  const sentences = cuts.slice(0, -1).map((from, i) => body.slice(from, cuts[i + 1]).trim()).filter(Boolean);
  const paragraphs = [];
  let current = '';
  for (const sentence of sentences) {
    if (current && `${current} ${sentence}`.length > PARAGRAPH_CHARS) {
      paragraphs.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) paragraphs.push(current);
  return paragraphs;
}
