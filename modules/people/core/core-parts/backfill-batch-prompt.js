// One backfill prompt for the new people of one reply: today's single prompt with six small edits, the people after the story window, an answer key each.
// Built from the real single prompt, so every line it does not change is today's text. A text that no longer fits the edits answers null (each person then takes their own call).
import { buildBackfillPrompt } from './scanner-prompts.js';
import { appendBirthdayRule } from './shared-birthday-rules.js';

const HEADER = '\nRecent story history:\n';
const STAGE4 = '\nSTAGE 4 APPEARANCE';
const EDITS = [
    ['The player EXPLICITLY chose to keep one NPC. Do not decide whether the NPC is important or dossier-worthy. Your only task is to find that requested individual in', 'The player EXPLICITLY chose to keep each requested NPC listed after the story history. Do not decide whether an NPC is important or dossier-worthy. Your only task is to find each requested individual in'],
    ['1. Search the ENTIRE supplied history for the requested NPC.', '1. Search the ENTIRE supplied history for each requested NPC.'],
    ['3. If the requested NPC is found, RETURN EXACTLY ONE NPC object. Do not return other NPCs. If the target genuinely does not occur and cannot be linked to a role/alias in this history, return {"npcs":[]}.', '3. If a requested NPC is found, RETURN EXACTLY ONE NPC object in that NPC\'s answer. Do not return other NPCs, and never put one requested NPC\'s facts in another\'s answer. If a target genuinely does not occur and cannot be linked to a role/alias in this history, its answer is {"npcs":[]}.'],
    ['Set present=true only if the requested NPC physically appears', 'Set present=true only if that requested NPC physically appears'],
    ['\nReturn shape (write it as JSON;', '\nAnswer with ONE JSON object that has one entry per requested NPC, keyed by its answer key: {"<answer key>":<that NPC\'s answer>,...}. Each NPC\'s answer has exactly this shape:\nReturn shape (write it as JSON;'],
];
const HIDDEN = ['HIDDEN NOTES: this dossier is NEW: also return "secrets" in the npcs[] row of the target:', 'HIDDEN NOTES: each requested dossier is NEW: also return "secrets" in the npcs[] row of each target:'];

function replaceOnce(text, from, to) {
    const at = text.indexOf(from);
    return at < 0 || text.indexOf(from, at + 1) >= 0 ? null : text.slice(0, at) + to + text.slice(at + from.length);
}

/** The prompt for `people` ([{ id, name, existingNpc, fillLooks }], two or more) over one story window, or null when today's text does not fit the edits.
 *  Every other option is today's single-prompt option (transcript, names, memoryCriteria, customFieldNames, quoteFacts, layeredSecrets). */
export function buildBackfillBatchPrompt({ people = [], ...shared } = {}) {
    if (!Array.isArray(people) || people.length < 2 || shared.eventWatch?.length) return null;
    const window = String(shared.transcript || '').trim();
    const single = person => {
        const prompt = buildBackfillPrompt({ ...shared, targetName: person.name, existingNpc: person.existingNpc, fillLooks: person.fillLooks === true });
        const at = prompt.indexOf(HEADER);
        const after = prompt.slice(at + HEADER.length + window.length);
        return at < 0 || !prompt.startsWith(window, at + HEADER.length) || !after.includes(STAGE4) ? null : { head: prompt.slice(0, at), after };
    };
    const parts = people.map(single);
    // The part of the prompt that is the same for everyone (rules, return shape, Stage 4, custom fields, hidden notes): the single prompt of nobody, over no history.
    const bare = buildBackfillPrompt({ ...shared, transcript: '', targetName: '', existingNpc: null, fillLooks: false });
    const bareTail = bare.slice(bare.indexOf(HEADER) + HEADER.length);
    if (parts.some(part => !part) || !bareTail.startsWith(STAGE4)) return null;
    const line = (text, pattern) => text.match(pattern)?.[0] || '';
    let head = parts[0].head.replace(line(parts[0].head, /\nRequested NPC: [^\n]*/), '').replace(line(parts[0].head, /\nExisting dossier \(identity hint;[^\n]*/), '');
    for (const [from, to] of EDITS) head = head && replaceOnce(head, from, to);
    const tail = shared.layeredSecrets ? replaceOnce(bareTail, HIDDEN[0], HIDDEN[1]) : bareTail;
    if (!head || !tail) return null;
    const sections = parts.map((part, index) => `\n\nRequested NPC ${index + 1} (answer key "${people[index].id}"): ${line(part.head, /\nRequested NPC: ([^\n]*)/).slice('\nRequested NPC: '.length)}`
        + line(part.head, /\nExisting dossier \(identity hint;[^\n]*/) + part.after.slice(0, part.after.indexOf(STAGE4))
        + line(part.after, /\nEstablished Stage 4 appearance forms[^\n]*/) + line(part.after, /\nEstablished custom fields:[^\n]*/));
    return `${head}${tail}\n${HEADER}${window}${appendBirthdayRule('', shared)}${sections.join('')}\n\nAnswer keys: ${people.map(person => `"${person.id}"`).join(', ')}. Output that one JSON object only.`;
}
