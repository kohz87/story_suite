// Finding the words a reader puts right after a seeking cue ("looking for", "I need a", "who can").

const CUES = [
    '(?:look(?:s|ed|ing)?(?:\\s+out)?|send(?:s|ing)?|sent|call(?:s|ed|ing)?)\\s+for',
    '(?:ask(?:s|ed|ing)?|search(?:es|ed|ing)?)(?:\\s+[\\p{L}’\x27]+){0,3}?\\s+(?:for|about)',
    'in\\s+(?:need|search)\\s+of',
    'seek(?:s|ing)?|sought',
    'need(?:s|ed)?|want(?:s|ed)?|requir(?:e|es|ed)',
    'find(?:s|ing)?',
    '(?:get|fetch|bring)\\s+(?:me|us)(?:\\s+to)?|fetch|(?:take|bring|lead)\\s+(?:me|us)\\s+to',
    '(?:know|knows)\\s+(?:a|an|any|of a|of any|someone|anyone)',
    "(?:i['’]m|we['’]re|i am|we are)\\s+after",
    '(?:is|are)\\s+there\\s+(?:a|an|any|some|someone|anyone|somebody)',
    'who\\s+(?:can|could|might|is)',
    'anyone\\s+(?:who|here)',
    "where(?:\\s+(?:is|are|do|does)|['’]s|\\s+(?:can|do|might|could|would|should)\\s+(?:i|we|one)\\s+(?:find|get))",
    'hir(?:e|es|ed|ing)',
];
const CUE = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${CUES.join('|')})(?![\\p{L}\\p{N}_])`, 'giu');

const MAX_TEXT = 4000;
const QUESTION_WORDS = 8;

/** How many words after a cue still count as "what is sought". */
export const REACH = 5;

/** The few words (up to `REACH`, to the end of the sentence) that follow each seeking cue in `text`, as one string per cue; none when there is no cue. */
export function afterCues(text) {
    // a reader message is short; the cap keeps a pasted wall of text cheap
    const flat = String(text ?? '').slice(0, MAX_TEXT).replace(/\s+/g, ' ');
    const found = [];
    for (const match of flat.matchAll(CUE)) {
        const rest = flat.slice(match.index + match[0].length).split(/[.!?;]/)[0];
        found.push((rest.match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, REACH).join(' '));
    }
    // a short question asks for whoever it names ("Any healers nearby?", "Please, a healer or a sister?")
    for (const [question] of flat.matchAll(/[^.!?;]*\?/g)) {
        const said = question.match(/[\p{L}\p{N}]+/gu) ?? [];
        if (said.length && said.length <= QUESTION_WORDS) found.push(said.join(' '));
    }
    return found;
}
