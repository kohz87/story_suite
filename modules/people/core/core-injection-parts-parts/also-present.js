/* NPC State injection: one short look line for each present person the dossier limit leaves out, so the narrator does not guess their hair or eyes. */
import { cleanText } from '../core-text.js';
import { isTerminalNpcDeath } from '../terminal-lifecycle.js';

const LOOK_CHARS = 240;
const LINE_LIMIT = 9;
const ALSO_HEADER = 'ALSO PRESENT, LOOKS ONLY: no room for their full dossier. These looks are established: keep their hair, eyes and build as written.';
// A sentence that names a lasting body trait (the words a narrator most often guesses wrong).
const TRAIT = /\b(?:hair|haired|braids?|ponytail|locks|bald|beard|moustache|mustache|eyes?|eyed|skin|skinned|fur|furred|scales?|horns?|tails?|wings?|ears?|antlers?|tusks?|fangs?|freckles?|scars?|scarred)\b/i;
// Kept first when room is short: hair, then eyes, then what their kind has (ears, tail, scales, wings), then the rest (scars, freckles).
const TIERS = [/\b(?:hair|haired|braids?|ponytail|locks|bald|beard|moustache|mustache)\b/i, /\b(?:eyes?|eyed)\b/i, /\b(?:skin|skinned|fur|furred|scales?|horns?|tails?|wings?|ears?|antlers?|tusks?|fangs?)\b/i, TRAIT];
const SENTENCE_WHOLE = 140;
const ended = text => (/[.!?…]$/.test(text) ? text : `${text}.`);

/** The body they are in now: a form's own look while they are in one, else their own body (overallAppearance), else what is stored. */
function bodyText(npc) {
    const formed = Boolean(npc.currentForm || npc.currentFormUnknown);
    return cleanText(formed ? (npc.appearance || npc.overallAppearance) : (npc.overallAppearance || npc.appearance), 1200);
}

/** A sentence's parts: the whole sentence when it is short (and `split` is not asked, as it is for the first, whose opening words lead), else its clauses (a lone word joins the next: "Long, straight silver hair"). */
function units(sentence, split = false) {
    if (!split && sentence.length <= SENTENCE_WHOLE) return [sentence.replace(/[.!?…]+$/, '')];
    const parts = sentence.replace(/[.!?…]+$/, '').split(/[,;:]\s+|\s+(?=with\s|whose\s)/).map(part => part.trim()).filter(Boolean);
    const out = [];
    for (const part of parts) {
        if (out.length && !/\s/.test(out[out.length - 1])) out[out.length - 1] = `${out[out.length - 1]}, ${part}`;
        else out.push(part);
    }
    return out;
}

/**
 * A look cut to `max` characters: the whole text when it fits; else its opening words ("Dwelf woman"), then the sentences, or clauses of
 * a long sentence, that name a body trait, hair first, then eyes, then their kind's marks, then the rest, while they fit, shown in their own order. Sentences end with a full stop; clauses of one sentence join with commas.
 */
export function shortLook(value, max = LOOK_CHARS) {
    const text = cleanText(value, 1200);
    if (!text || text.length <= max) return text;
    const sentences = text.split(/(?<=[.!?])\s+/).map(part => part.trim()).filter(Boolean).map((sentence, i) => units(sentence, i === 0));
    const all = sentences.flatMap((list, i) => list.map((unit, j) => ({ i, j, unit })));
    const chosen = new Set([all[0]]);
    const size = () => sentences.map((list, i) => all.filter(u => u.i === i && chosen.has(u)).map(u => u.unit).join(', ')).filter(Boolean).reduce((sum, line) => sum + line.length + 2, 0);
    for (const tier of TIERS) for (const u of all) {
        if (chosen.has(u) || !tier.test(u.unit)) continue;
        chosen.add(u);
        if (size() > max) chosen.delete(u);
    }
    return sentences.map((list, i) => all.filter(u => u.i === i && chosen.has(u)).map(u => u.unit).join(', ')).filter(Boolean).map(ended).join(' ');
}

/**
 * The ALSO PRESENT block: `present` people (confirmed in the scene, living, not archived) outside `castIds` (the dossiers sent), each
 * "- Name (present, looks only): look", at most nine, as many as `room` characters hold; '' when none. `shownIds` collects the ids listed.
 */
export function alsoPresentBlock(present = [], castIds = new Set(), room = 0, shownName = npc => npc.name, shownIds = null) {
    const lines = [];
    let used = ALSO_HEADER.length;
    for (const npc of Array.isArray(present) ? present : []) {
        if (lines.length >= LINE_LIMIT) break;
        if (!npc?.name || !npc.present || npc.archived || castIds.has(npc.id) || isTerminalNpcDeath(npc)) continue;
        const look = shortLook(bodyText(npc));
        if (!look) continue;
        const line = `- ${shownName(npc)} (present, looks only): ${look}`;
        if (used + 1 + line.length > room) continue;
        lines.push(line);
        used += 1 + line.length;
        shownIds?.add(npc.id);
    }
    return lines.length ? [ALSO_HEADER, ...lines].join('\n') : '';
}
