// The one capture handler the skills module gives the host (a module has one apply for its kinds): it runs a skills line by its kind (`skill`,
// `train` or `lesson`), and refuses any other kind. Public face: applySkillsLine.

import { applySkillLine } from './skill-line.js';
import { applyTrainLine } from './train-line.js';
import { applyLessonLine } from './lesson-line.js';

/** Runs one skills change line by `line.kind`. */
export function applySkillsLine(ctx, line) {
    if (line?.kind === 'skill') return applySkillLine(ctx, line);
    if (line?.kind === 'train') return applyTrainLine(ctx, line);
    if (line?.kind === 'lesson') return applyLessonLine(ctx, line);
    return ctx.fail('INVALID', 'That is not a skills line.');
}
