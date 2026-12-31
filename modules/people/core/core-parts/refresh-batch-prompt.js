// One Refresh prompt for several people of one reply (owner, 31 Dec): the single prompt's rules and story window once, then each person's own part, an answer key each.
// Built from the real single prompts, so every line it does not change is the single one's. A text that no longer fits the edits answers null (each person then takes their own call).
import { buildProfileRefreshPrompt } from './scanner-prompts.js';

const HEADER = 'Recent story window (EVIDENCE ONLY; preserve [mN] order):\n';
const EDITS = [
    ['Reconcile exactly one EXISTING NPC dossier against the supplied recent-story window.', 'Reconcile each EXISTING NPC dossier listed after the recent-story window against that window, one person at a time.'],
    ['1. Return ONLY the target NPC named below.', '1. Return ONLY the target NPCs listed below, each in their own answer. Never put one person\'s facts, habits, words or quotes in another\'s answer: a quote is evidence only for the person who says or does it. Give each person the whole check they would get alone: go through all their fields (looks, clothes, personality, speech, behaviorProfile, mannerisms, ties, live fields, memories) before the next person.'],
    ['\nReturn shape (JSON;', '\nAnswer with ONE JSON object that has one entry per target NPC, keyed by their answer key: {"<answer key>":<that NPC\'s answer>,...}. Someone with nothing to change gets {"npcs":[]}. Each NPC\'s answer has exactly this shape:\nReturn shape (JSON;'],
];
const TARGET = 'Target NPC: ';
const LAST = '\nUse the exact id/name above in returned rows; reconcile only this target.';

function replaceOnce(text, from, to) {
    const at = text.indexOf(from);
    return at < 0 || text.indexOf(from, at + 1) >= 0 ? null : text.slice(0, at) + to + text.slice(at + from.length);
}

/** The prompt for `people` (each the single prompt's own options: targetNpc, storedReads, eventWatch, ...), two or more, over one window; `shared`: the options that are the same for all. Null when the text does not fit. */
export function buildRefreshBatchPrompt({ people = [], ...shared } = {}) {
    if (!Array.isArray(people) || people.length < 2) return null;
    const window = String(shared.transcript || '').trim();
    const parts = people.map(person => {
        const prompt = buildProfileRefreshPrompt({ ...shared, ...person });
        const at = prompt.indexOf(HEADER);
        const after = prompt.slice(at + HEADER.length + window.length).trimStart();
        return at < 0 || !prompt.startsWith(window, at + HEADER.length) || !after.startsWith(TARGET) || !after.includes(LAST) ? null : { head: prompt.slice(0, at), after };
    });
    if (parts.some(part => !part)) return null;
    // (a birthday told about one person adds its rule to that person's prompt only: the fullest rules serve all, when they hold everyone's)
    let head = parts.map(part => part.head).sort((a, b) => b.length - a.length)[0];
    const lines = new Set(head.split('\n'));
    if (parts.some(part => part.head.split('\n').some(line => !lines.has(line)))) return null;
    for (const [from, to] of EDITS) head = head && replaceOnce(head, from, to);
    if (!head) return null;
    // The custom-field rule is the same for everyone: written once, before the people.
    const rule = parts[0].after.split('\n').find(line => line.startsWith('CUSTOM FIELDS (')) ?? '';
    const once = rule && parts.every(part => part.after.includes(`\n\n${rule}`)) ? rule : '';
    const sections = parts.map((part, index) => {
        const own = (once ? part.after.replace(`\n\n${once}`, () => '') : part.after).replace(LAST, () => '');
        return `${TARGET.replace(': ', '')} ${index + 1} (answer key "${people[index].targetNpc.id}"): ${own.slice(TARGET.length)}`;
    });
    const keys = people.map(person => `"${person.targetNpc.id}"`).join(', ');
    return `${head}${HEADER}${window}\n\n${once ? `${once}\n\n` : ''}${sections.join('\n\n')}\n\nUse the exact id/name of each target in their returned rows. For every target in turn, compare the stored personality, each behaviorProfile line, the key relationships and the relationship summary with what the window shows, and return the changed FULL field where it has moved on: a new memory or status alone is not the whole check. Quote the story word for word. Answer keys: ${keys}. Output that one JSON object only.`;
}
