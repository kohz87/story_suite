// The death check's question to the quick model (NPC State wording, owner, 16 Dec: "both") and the reading of its answer. Pure.
import { withoutReasoning } from '../../../core/capture.js';

export const DEATH_SYSTEM = 'You read lines from a story and say, for each named person, whether the lines show that person died. Answer only with the lines asked for.';
const HOW_MAX = 300;

/** The prompt for `flags` (deathFlags' answer): the flagged sentences, then one line to write per person. */
export function deathPrompt(flags) {
    const said = [...new Set(flags.flatMap(flag => flag.sentences))].map(text => `- ${text}`).join('\n');
    const people = flags.map(flag => `- ${flag.name}`).join('\n');
    return [
        'Lines from the latest story reply:',
        said,
        '',
        'For each person below, write exactly one line:',
        'Name: dead | how: one sentence on how they died, naming who did it and with what when the lines say',
        'Name: alive',
        'Name: unsure',
        'Write dead only when the lines show that this person died, or report their death as fact (the body was found). A threat, a wound, "almost", a rumour, a plan, a fear, a killing they did, or someone else\'s death is not their death: write alive. Write unsure when the lines do not make it clear.',
        '',
        'People:',
        people,
    ].join('\n');
}

const fold = text => String(text ?? '').trim().toLocaleLowerCase();

/**
 * The verdicts in `text` for `flags`: [{ id, name, verdict: 'dead' | 'alive' | 'unsure', how }] in the flags' order; a person the answer
 * has no line for, or two different lines for, is 'unsure'. `how` is cut to HOW_MAX and has no | (it becomes a change line's label).
 */
export function readDeathAnswer(text, flags) {
    const found = new Map();
    for (const raw of withoutReasoning(String(text ?? '')).split('\n')) {
        const match = raw.replace(/^[\s>*•-]+/, '').replace(/^\d+[.)]\s*/, '').replace(/\*\*/g, '').match(/^(.+?)\s*:\s*(dead|alive|unsure)\b(.*)$/i);
        if (!match) continue;
        const flag = flags.find(item => fold(item.name) === fold(match[1]));
        if (!flag) continue;
        const how = (match[3].match(/\|\s*how\s*:\s*(.+)$/i)?.[1] ?? '').replace(/\s*\|\s*/g, ', ').replace(/\s+/g, ' ').trim();
        const verdict = match[2].toLowerCase();
        const before = found.get(flag.id);
        found.set(flag.id, before && before.verdict !== verdict ? { verdict: 'unsure', how: '' } : { verdict, how: how.length > HOW_MAX ? `${how.slice(0, HOW_MAX - 1)}…` : how });
    }
    return flags.map(flag => ({ id: flag.id, name: flag.name, verdict: found.get(flag.id)?.verdict ?? 'unsure', how: found.get(flag.id)?.how ?? '' }));
}
