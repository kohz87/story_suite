// Practice from a straining skill the reply names (owner, 3 Dec: Windstep carried a dead run and got nothing, as the narrator wrote no practice
// line): after a reply's own lines, each of the reader's straining skills its words name in backticks (`Windstep`) grows by a practice of gain 1,
// unless a check or a practice line of this reply already grew it. Free skills never count (sensing the air every reply is no practice); under the
// rule mark skillsPass, where a cost means nothing, every skill counts. A skill the reader's own kill was made with counts the same way (kill-practice.js). Only for a reply made with the rule (`namedPractice`): an older reply reads as it did.

import { isRecord } from './shape.js';
import { draftSkills } from './draft.js';
import { practiseOnce } from './use-command.js';
import { killSkills } from './kill-practice.js';
import { skillsOn } from './feature.js';
import { namesOf } from './former.js';

/** The rule mark this step needs on its reply. */
const NAMED_RULE = 'namedPractice';

/** The ids of the straining skills (with `pass`, the rule mark skillsPass: of every skill) in `rows` that `text` names in backticks (the hidden change block left out). Pure. */
export function namedSkills(text, rows, pass = false) {
    const prose = String(text ?? '').replace(/<!--[\s\S]*?-->/g, '');
    const named = new Set([...prose.matchAll(/`([^`\n]{1,60})`/g)].map(match => match[1].trim().toLowerCase()));
    return (rows ?? []).filter(row => (pass || (row?.cost && row.cost !== 'free')) && namesOf(row, rows).some(name => named.has(name.trim().toLowerCase()))).map(row => row.id).sort();
}

/** The afterCapture hook: one `skills.named` step for the reply's named skills that count, or nothing. */
export function namedPracticeStep(view, info = {}) {
    if (!Array.isArray(info?.rules) || !info.rules.includes(NAMED_RULE) || !Number.isInteger(info?.index)) return undefined;
    const auto = info.rules.includes('killPractice');
    // (Skills off: no practice; a Re-read keeps what the reply gave while it was on)
    if (auto && !skillsOn(view) && !info.previous?.some(receipt => receipt?.type === 'skills.named')) return undefined;
    const pass = info.rules.includes('skillsPass');
    const rows = Object.values(view?.state?.domains?.skills?.skills ?? {});
    const skills = [...new Set([...namedSkills(info.text, rows, pass), ...(auto ? killSkills(info.receipts, rows) : [])])].sort();
    // (the reply's rule mark skillsPass goes with the step: its practice numbers are the reply's)
    return skills.length ? { commands: [{ type: 'skills.named', payload: { skills, ...(pass ? { skillsPass: true } : {}), ...(auto ? { auto: true } : {}) } }] } : undefined;
}

/** `skills.named` { skills: [id], skillsPass?, auto? }: a practice of gain 1 for each that has not grown in this reply; the others are passed over. */
export function practiseNamed(ctx, payload) {
    if (!isRecord(payload) || !Array.isArray(payload.skills)) ctx.fail('INVALID', 'skills.named takes { skills: [id] }.');
    if (ctx.cause === 'ui') ctx.fail('REFUSED', 'Practice from use is written by the story.');
    const slice = draftSkills(ctx);
    const done = payload.skills.map(id => slice.skills[id]).filter(Boolean).map(row => practiseOnce(ctx, slice, row, 1, payload.skillsPass === true || undefined, payload.auto === true)).filter(Boolean);
    const lines = done.map(item => item.data.card.line);
    return { summary: done.map(item => item.summary).join(' ') || 'No named skill grew more in this reply.', narrate: false, data: { v2: { key: 'skills.named', result: done.map(item => item.data.v2.result) }, ...(lines.length ? { card: { line: lines.join('; ') } } : {}) } };
}
