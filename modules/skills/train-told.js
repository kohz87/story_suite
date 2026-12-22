// What a training line's receipt says: the points it added and the rank it reached, and, when it added nothing or less, why (rule mark trainMonths:
// training alone stops at Expert; a skip under a week pays one point in all). Pure.

const plus = (name, verb, step, reached) => `${name} ${verb}+${step.gained}${reached}`;

/** `step` is progressStep's answer, `points` what the skip paid the line (undefined on an older reply), `given` that an earlier part of the reply had a short skip's one point. → { summary, line }: the receipt's sentence and its card line. */
export function trainTold(name, step, points, given = false) {
    if (points === 0) {
        const why = given ? 'a skip under a week pays one point in all, and this skip\'s one point is already given' : 'a skip under a week pays one point in all, to the skill trained most';
        return { summary: `${name} trained: nothing gained (${why}).`, line: `${name}: no training gain, ${why}` };
    }
    if (step.stopped && !step.gained) {
        const why = 'training alone stops at Expert, only real use takes it further';
        return { summary: `${name} trained: nothing gained (${why}).`, line: `${name}: no training gain, ${why}` };
    }
    const why = step.stopped ? 'cut short: training alone stops at Expert' : '';
    return {
        summary: `${plus(name, 'trained: ', step, step.rankUp ? ` (reaches ${step.rankUp})` : '')}${why ? ` (${why})` : ''}.`,
        line: `${plus(name, '', step, '')} training${step.rankUp ? `, reaches ${step.rankUp}` : ''}${why ? `, ${why}` : ''}`,
    };
}
