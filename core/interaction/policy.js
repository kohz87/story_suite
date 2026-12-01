// The owner's rule for story-action buttons (CLAUDE.md non-negotiable 9). Change it here, nowhere else.

import { travelKey } from './travelling.js';

const own = Object.freeze(['story-block/fight']);

export const STORY_ACTION_POLICY = Object.freeze({
    choosers: 'own',
    travellingKinds: own,
    othersBy: 'code-or-model',
});

const titleOf = kindId => {
    const tail = String(kindId ?? 'interaction').split('/').at(-1).replace(/[-_]+/gu, ' ').trim();
    return tail ? tail[0].toUpperCase() + tail.slice(1) : 'interaction';
};

const refusal = (kindId, detail) => ({ code: 'NOT_YOURS', message: detail || `You cannot choose that in the ${titleOf(kindId)}.` });

/** Null when the reader may choose this input under the supplied or recorded policy. */
export function policyProblem(policy, kindId, actors, input) {
    const list = Array.isArray(actors) ? actors : [];
    const player = list.find(actor => actor?.player === true) ?? null;
    const title = titleOf(kindId);
    if (!player) return refusal(kindId, `Your own character is not on the ${title}.`);
    const wanted = String(input?.actor ?? '');
    const actor = list.find(item => String(item?.id ?? '') === wanted) ?? null;
    if (!actor) return refusal(kindId, `That actor is not on the ${title}.`);
    if (actor.player === true) return null;
    // `policy.travelling`: the keys of everyone travelling with the reader (./travelling.js), read or recorded; it counts only in a kind of `travellingKinds`.
    const shared = Array.isArray(policy?.travellingKinds) && policy.travellingKinds.includes(kindId);
    if (!shared || !Array.isArray(policy.travelling) || !policy.travelling.includes(travelKey(actor.name))) {
        return refusal(kindId, shared
            ? `You can only choose for your own character and for everyone travelling with you in the ${title}.`
            : `You can only choose for your own character in the ${title}.`);
    }
    return null;
}
