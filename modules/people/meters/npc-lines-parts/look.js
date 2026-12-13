// A `~ npc Name | look: …` line: the person's full current look in one sentence, replacing the stored look whole; and `| looks: ~14` (rule mark
// `npcLooks`): the age they look now, replacing the apparent age (a look of its own, so unlike the age it may change; owner, 3 Dec: twins who grew stayed ~10).
import { clean } from '../npc-meters-config.js';
import { normalizeApparentAge } from '../../core/core-identity.js';
import { youngAge } from '../../core/core-identity-parts/age-young.js';
import { unknownWord } from './facts.js';

export const LOOK_MAX = 300;

/** → { set: { appearance?, apparentAge? }, problems } (a look that says nothing, or "Unknown", is a problem and writes nothing). `seed`: the person's key, for a stable estimate of words such as "young teen".
 *  `young`: the reply has the `youngLooks` mark; a child's or a teen's words are kept as a number under 18, from `gender:` too for someone with no apparent age (`held`). */
export function lookField(fields, seed = '', { young = false, held = null } = {}) {
    const set = {};
    const problems = [];
    if (fields.look !== undefined) {
        const text = clean(fields.look, LOOK_MAX);
        if (!text || unknownWord(text)) problems.push(`look: "${clean(fields.look, 40)}" says nothing; not used.`);
        else set.appearance = text;
    }
    if (fields.looks !== undefined) {
        const words = clean(fields.looks, 40);
        // (a number reads as "~14"; plain words the reader keeps too, "early teens", stay as written)
        const age = unknownWord(words) ? '' : (young && youngAge(words)) || normalizeApparentAge(words, seed) || (/^[a-z][a-z ,'-]{2,39}$/i.test(words) ? words : '');
        if (!age) problems.push(`looks: "${clean(fields.looks, 40)}" is not an age someone looks; not used.`);
        else set.apparentAge = age;
    } else if (young && !held?.gender && !held?.apparentAge && youngAge(fields.gender)) set.apparentAge = youngAge(fields.gender);
    return { set, problems };
}
