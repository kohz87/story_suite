// The words a `skills.learn` or `skills.edit` payload carries, read and checked: a name (required to learn), a strain cost word, a rank name
// and a short description. A refused word is a command failure with the reason. Pure apart from the refusal, which goes through ctx.fail.

import { MAX_DESC, MAX_NAME } from './ids.js';
import { NEXT } from './progress.js';
import { rankIndexOf } from './ranks.js';
import { cleanText } from './shape.js';
import { costOf } from './strain.js';

/**
 * The checked fields of a payload: the keys present are returned (name, cost, rank as a position, progress, description), others left out.
 * `ctx.fail` is called with INVALID for a word that does not read.
 */
export function skillFields(ctx, payload) {
    const out = {};
    if (payload.name !== undefined) {
        const name = cleanText(payload.name, MAX_NAME + 1);
        if (!name || name.length > MAX_NAME) ctx.fail('INVALID', `A skill has a name of 1 to ${MAX_NAME} characters.`);
        out.name = name;
    }
    if (payload.cost !== undefined) {
        const cost = costOf(payload.cost);
        if (cost === null) ctx.fail('INVALID', 'A strain cost is free, straining or very straining.');
        out.cost = cost;
    }
    if (payload.rank !== undefined) {
        const rank = rankIndexOf(payload.rank);
        if (rank === null) ctx.fail('INVALID', 'A rank is Novice, Apprentice, Adept, Expert, Master, Grandmaster or Legend.');
        out.rank = rank;
    }
    if (payload.progress !== undefined) {
        if (!Number.isSafeInteger(payload.progress) || payload.progress < 0 || payload.progress >= NEXT) ctx.fail('INVALID', `Practice toward the next rank is a whole number from 0 to ${NEXT - 1}.`);
        out.progress = payload.progress;
    }
    if (payload.description !== undefined) out.description = cleanText(payload.description, MAX_DESC);
    return out;
}
