// Reads the labels of one `~ npc` line: meter moves (+N, -N, =N or the words up / down), impact, why, the anti-lever approach, disposition, and the
// dossier labels (goal, status, condition under its rule mark, where, look, gender, age, birthday, mood, level while the RPG is on, learns and keepsake, with you (../../travel/), aka and memory in lines mode, and toward, name, form and role each under its rule mark). Unknown labels become problems; the rest of the line still applies.
import { normalizeApproachKind } from '../npc-meters-gate.js';
import { DISPOSITION_MAX, REASON_LABELS, clean, isObject, parseMeterValue, slug, tierOf } from '../npc-meters-config.js';
import { directionOf } from './direction.js';
import { MOOD_AXES, moodDirection } from './mood-line.js';

const FIELD_LABELS = Object.freeze(['goal', 'status', 'where', 'look', 'gender', 'age', 'birthday', 'mood', 'learns', 'keepsake']);

/** → { changes, words, tier, via, reason, disposition, fields, memory?, problems }; `words` are { def, dir } to price once the tier is known. */
export function readLabels(labels, { byLabel, defs, gateOn, levelOn = false, linesOn = false, towardOn = false, renameOn = false, looksOn = false, formOn = false, conditionOn = false, roleOn = false, moodOn = false }) {
    const out = { changes: [], words: [], tier: 'ordinary', via: null, reason: '', disposition: undefined, fields: {}, problems: [] };
    for (const [label, raw] of Object.entries(isObject(labels) ? labels : {})) {
        const key = slug(label);
        if (REASON_LABELS.has(key)) { out.reason ||= clean(raw, 500); continue; }   // 240 at a word where it is kept (reasonKept)
        if (key === 'impact' && !byLabel.has(key)) { out.tier = tierOf(raw); continue; }
        // The anti-lever approach label (a feature, off: "not a meter" as before); an unknown word is no approach, quietly.
        if (key === 'via' && !byLabel.has(key) && gateOn) { out.via = normalizeApproachKind(String(raw ?? '').trim().toLowerCase()); continue; }
        if (key === 'stage' || key === 'stages') { out.problems.push(`Stages are set by code from the meters; "stage: ${clean(raw, 60)}" was not used.`); continue; }
        if (key === 'disposition') { out.disposition = clean(raw, DISPOSITION_MAX); continue; }
        const def = byLabel.get(key);
        // Level (the built-in field, RPG on, lines mode only): off, it is an unknown label as before.
        if (!def && key === 'level' && levelOn) { out.fields.level = clean(raw, 40); continue; }
        // aka (another name, ./aka.js; lines mode only): off, it is an unknown label as before.
        if (!def && key === 'aka' && linesOn) { out.fields.aka = clean(raw, 120); continue; }
        // memory (one thing they will remember from this reply, ./memory.js saves it; lines mode only): off, it is an unknown label as before.
        if (!def && key === 'memory' && linesOn) { out.memory = clean(raw, 400); continue; }
        // toward (who the reader is to them, ./toward.js; lines mode, a reply with the npcToward mark): without it, an unknown label as before.
        if (!def && key === 'toward' && towardOn) { out.fields.toward = clean(raw, 600); continue; }
        // name (a new name they go by, ./rename.js; lines mode, a reply with the npcRename mark): without it, an unknown label as before.
        if (!def && key === 'name' && renameOn) { out.fields.name = clean(raw, 120); continue; }
        // looks (the apparent age they look now, ./look.js; lines mode, a reply with the npcLooks mark): without it, an unknown label as before.
        if (!def && key === 'looks' && looksOn) { out.fields.looks = clean(raw, 80); continue; }
        // form (the form they are in now, ./form.js; lines mode, a reply with the npcForm mark): without it, an unknown label as before.
        if (!def && key === 'form' && formOn) { out.fields.form = clean(raw, 120); continue; }
        // condition (how they are, a few words, ./live-fields.js; lines mode, a reply with the npcCondition mark): without it, an unknown label as before.
        if (!def && key === 'condition' && conditionOn) { out.fields.condition = clean(raw, 300); continue; }
        // role (their place in the story now, two or three words, ./live-fields.js; lines mode, a reply with the npcRole mark): without it, an unknown label as before.
        if (!def && key === 'role' && roleOn) { out.fields.role = clean(raw, 120); continue; }
        // feeling, energy, control (which way their mood moved, ./mood-line.js; lines mode, a reply with the moodMoves mark): without it, an unknown label as before.
        if (!def && moodOn && Object.hasOwn(MOOD_AXES, key)) {
            const dir = moodDirection(raw);
            if (dir) out.moodSaid = { ...out.moodSaid, [MOOD_AXES[key]]: dir };
            else out.problems.push(`${key}: "${clean(raw, 40)}" is not up or down.`);
            continue;
        }
        // with you (whether they travel with the reader, ../../travel/travel-field.js).
        if (!def && key === 'with-you') { out.fields.withYou = clean(raw, 40); continue; }
        if (!def && FIELD_LABELS.includes(key)) { out.fields[key] = clean(raw, key === 'learns' || key === 'keepsake' ? 400 : 300); continue; }
        if (!def) { out.problems.push(`"${clean(label, 40)}" is not a meter (meters: ${defs.map(item => item.id).join(', ')}).`); continue; }
        const dir = directionOf(raw);
        if (dir) { out.words.push({ def, dir }); continue; }
        const parsed = parseMeterValue(raw);
        if (!parsed) { out.problems.push(`${def.label}: "${clean(raw, 40)}" is not up, down, +N, -N or =N.`); continue; }
        out.changes.push({ meter: def.id, ...parsed });
    }
    // (the axes said win over a mood word on the same line; one field, so the receipt and the problems call it mood)
    if (out.moodSaid) { out.fields.mood = { said: out.moodSaid, tier: out.tier, reason: out.reason }; delete out.moodSaid; }
    else if (moodOn && out.fields.mood !== undefined) out.fields.mood = { word: out.fields.mood, tier: out.tier, reason: out.reason };
    return out;
}
