// Checking a check line: the difficulty and the line cut to the shape the check kind reads.

import { clip } from '../common.js';
import { CHECK_KIND } from './names.js';
import { LEVEL_WORDS } from '../../checks/difficulty.js';

// (a `vs:` that names nobody: no one opposes the try)
const NOBODY = /^(?:none|nobody|no one|noone|n\/a|-+)\.?$/iu;
const SKILL = /^\p{L}[\p{L}'’ -]{0,39}$/u;
// (easy is not asked for any more; a stored or typed line may still write it. The task levels, rule mark rankTasks: checks/difficulty.js)
const WORD_DC = ['easy', 'fair', 'normal', 'hard', 'very hard', 'near impossible', ...LEVEL_WORDS];

/** The difficulty as the check grammar takes it: a difficulty word (WORD_DC) or '<1-40>', or null. */
export function normalizeDc(value) {
    const text = String(value ?? '').trim().toLowerCase().replace(/\.$/, '').replace(/\s+/g, ' ');
    if (WORD_DC.includes(text)) return text;
    if (/^\d{1,2}$/.test(text)) {
        const number = Number(text);
        return number >= 1 && number <= 40 ? String(number) : null;
    }
    return null;
}

/**
 * A check line in the shape capture hands a module ({ op, kind, name, text, labels, raw }), checked
 * and cut to size, or null. Only the labels the check kind reads are kept (dc, stat, who, and `vs` as `opposed`). A line with
 * no dc is fine (the check uses the default difficulty); a dc that is none of the words or a number is not.
 * A stored `dc: normal` stays as written, so a Re-read of an older line keeps its meaning (checks/difficulty.js).
 */
export function checkLine(line) {
    if (!line || typeof line !== 'object' || line.op !== '?' || String(line.kind ?? '').toLowerCase() !== CHECK_KIND) return null;
    const name = String(line.name ?? '').trim().replace(/\s+/g, ' ');
    if (!SKILL.test(name) || name.split(' ').length > 3) return null;
    const given = String(line.labels?.dc ?? '').trim() !== '';
    const dc = normalizeDc(line.labels?.dc);
    if (given && !dc) return null;
    const text = clip(line.text ?? '', 160);
    const labels = dc ? { dc } : {};
    for (const key of ['stat', 'who']) {
        const value = clip(line.labels?.[key] ?? '', 40);
        if (value) labels[key] = value;
    }
    // (the helper's `vs:`, someone working against the try, is kept as `opposed`: the try always rolls under the rule mark rankTasks, and no
    // person is looked up, so a guard nobody named still rolls; checks/capture.js)
    const opposed = clip(line.labels?.opposed || line.labels?.vs || '', 40);
    if (opposed && !NOBODY.test(opposed)) labels.opposed = opposed;
    const extra = Object.entries(labels).map(([key, value]) => ` | ${key}: ${value}`).join('');
    const raw = `? ${CHECK_KIND} ${name}${text ? ` — ${text}` : ''}${extra}`;
    return { op: '?', kind: CHECK_KIND, name, text, labels, raw };
}

/** The classifier's line with its ordinary word left out (the check then uses the default difficulty, the same as the narrator's). */
export function leaveOrdinary(line) {
    if (line?.labels?.dc !== 'normal') return line;
    const { dc, ...labels } = line.labels;
    return checkLine({ ...line, labels });
}
