// Whether a `~ told` or `~ clue` line's quote stands in the reply's own text: as NPC State's quotes are read (eight letters or more, without case, spacing
// or punctuation; "..." joins parts that each stand), or as two spoken pieces the narrator joined across a short dialogue tag ("…," he says, "…"): each
// piece eight letters or more, standing in the reply in that order, with at most TAG_LETTERS letters (LONG_TAG_LETTERS for a reply with the rule mark
// `longTag`: one long sentence of a tag, "…," comes a thread-thin whisper against your throat, … along your neck. "…"), exactly two quote marks (one closing,
// one opening) and no sentence stop between them but one closing the tag (so speech, a new sentence and more speech, or two speakers, are not one quote);
// a tag past TAG_LETTERS letters also says at most one speech verb ("…," Ys whispers, and Brannock … answers her …, "…": two speakers).
// Only letters and digits are compared, so the marks at the join may differ ("…, " in the reply, "…. " in the quote, or none).

import { secretEventsShown } from '../../people/core/core-prompts-capture.js';

const PIECE_MIN = 8;
const TAG_LETTERS = 50;
const LONG_TAG_LETTERS = 200;
const MARKS = /["'“”‘’«»„]/gu;
const APOSTROPHE = /(?<=\p{L})['’](?=\p{L})/gu;   // (inside a word, "Tib's": no quote mark)
// (a verb of speech as one speaker says it, "whispers", "said", "you answer"; a noun, "a thread-thin whisper", "in a low growl", is none)
const SPEAKS = /(?<![\p{L}])(?:(?:say|whisper|murmur|mutter|answer|repl(?:y|ie)|ask|add|call|cr(?:y|ie)|shout|yell|growl|hiss|snap|rasp|croak|tell|speak|insist|explain|retort|bark|snarl|plead|warn|grunt|drawl|breathe)(?:s|es|d|ed|ing)|said|told|spoke|you (?:say|whisper|murmur|mutter|answer|reply|ask|add|call|tell|speak))(?![\p{L}])/gu;

// The text's letters and digits, lowercased, and where each stands in the text as lowercased and normalized (`text`).
function lettersOf(value) {
    const text = String(value ?? '').toLowerCase().normalize('NFKC');
    let letters = '';
    const at = [];
    for (const { 0: char, index } of text.matchAll(/[\p{L}\p{N}]/gu)) { letters += char; at.push(index); }
    return { text, letters, at };
}

// The text between two spoken pieces is a dialogue tag: exactly two quote marks and no sentence stop; `long` (past TAG_LETTERS letters): one speech verb at most.
// (one stop may close the tag just before the opening mark: "…," he says, hardly more than breath. "…")
const tagBetween = (gap, long) => {
    const plain = gap.replace(APOSTROPHE, '');
    if (long && (plain.match(SPEAKS) ?? []).length > 1) return false;
    if ((plain.match(MARKS) ?? []).length !== 2) return false;
    const opening = Math.max(...[...plain.matchAll(MARKS)].map(m => m.index));
    return !/[.!?…]/u.test(plain.slice(0, opening).trimEnd().replace(/[.!?…]$/u, ''));
};

// A quote of two pieces with the reply's tag between them: a split whose left piece is followed, a short tag on, by the right one, both spoken.
function acrossTag(quote, reply, most) {
    const { letters: said } = lettersOf(quote);
    const { text, letters, at } = lettersOf(reply);
    for (let cut = PIECE_MIN; cut <= said.length - PIECE_MIN; cut += 1) {
        const [left, right] = [said.slice(0, cut), said.slice(cut)];
        for (let from = letters.indexOf(left); from >= 0; from = letters.indexOf(left, from + 1)) {
            const end = from + left.length;
            const next = letters.indexOf(right, end);
            if (next > end && next - end <= most && tagBetween(text.slice(at[end - 1] + 1, at[next]), next - end > TAG_LETTERS)) return true;
        }
    }
    return false;
}

/**
 * Whether `quote` stands in `reply` (the reply's own story text): whole, or across one dialogue tag. `key` names the line in NPC State's debug log; `long`:
 * the reply has the rule mark `longTag` (a tag of up to LONG_TAG_LETTERS letters).
 */
export function quoteStands(quote, reply, key = 'quote', { long = false } = {}) {
    if (secretEventsShown({ secretEvents: [key], secretEventEvidence: { [key]: quote } }, reply).length) return true;
    return typeof quote === 'string' && acrossTag(quote, reply, long ? LONG_TAG_LETTERS : TAG_LETTERS);
}
