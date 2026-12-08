// Finding the words a reader puts right after a seeking cue ("looking for", "I need a", "who can").

const CUES = [
    '(?:look(?:s|ed|ing)?|search(?:es|ed|ing)?|ask(?:s|ed|ing)? around|send(?:s|ing)?|sent)\\s+for',
    'seek(?:s|ing)?|sought',
    '(?:need|needs|needed|want|wants|wanted)\\s+(?:a|an|some|someone|somebody|to find)',
    'find(?:ing)?\\s+(?:a|an|some|someone|somebody)',
    '(?:is|are)\\s+there\\s+(?:a|an|any|some|someone|anyone|somebody)',
    'who\\s+(?:can|could|might)',
    'anyone\\s+who',
    "where(?:\\s+is|['’]s|\\s+(?:can|do|might|could|would|should)\\s+(?:i|we|one)\\s+find)",
    'hir(?:e|es|ed|ing)',
];
const CUE = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${CUES.join('|')})(?![\\p{L}\\p{N}_])`, 'giu');

/** How many words after a cue still count as "what is sought". */
export const REACH = 5;

/** The few words (up to `REACH`, to the end of the sentence) that follow each seeking cue in `text`, as one string per cue; none when there is no cue. */
export function afterCues(text) {
    const flat = String(text ?? '').replace(/\s+/g, ' ');
    const found = [];
    for (const match of flat.matchAll(CUE)) {
        const rest = flat.slice(match.index + match[0].length).split(/[.!?;]/)[0];
        found.push((rest.match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, REACH).join(' '));
    }
    return found;
}
