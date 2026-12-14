// The one capture handler the skills module gives the host (a module has one apply for its kinds): it runs a skills line by its kind (`skill`,
// `train`, `practice`, `lesson`, `hit`, `heal` or `rest`), and refuses any other kind. Public face: applySkillsLine.

import { applySkillLine } from './skill-line.js';
import { applyRewordLine } from './reword-line.js';
import { applyTrainLine } from './train-line.js';
import { applyPracticeLine } from './practice-line.js';
import { applyLessonLine } from './lesson-line.js';
import { applyHitLine } from './hit-line.js';
import { applyHealLine } from './heal-line.js';
import { applyRestLine } from './rest-line.js';

/** Runs one skills change line by `line.kind`. */
export function applySkillsLine(ctx, line) {
    // (a reply without the rule mark reads a ~ skill line as it did, as a + skill line)
    if (line?.kind === 'skill') return line.op === '~' && ctx.carrier?.rules?.includes('skillReword') ? applyRewordLine(ctx, line) : applySkillLine(ctx, line);
    if (line?.kind === 'train') return applyTrainLine(ctx, line);
    if (line?.kind === 'practice') return applyPracticeLine(ctx, line);
    if (line?.kind === 'lesson') return applyLessonLine(ctx, line);
    if (line?.kind === 'hit') return applyHitLine(ctx, line);
    if (line?.kind === 'heal') return applyHealLine(ctx, line);
    if (line?.kind === 'rest') return applyRestLine(ctx, line);
    return ctx.fail('INVALID', 'That is not a skills line.');
}
