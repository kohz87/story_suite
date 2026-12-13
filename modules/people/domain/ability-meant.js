// Which of a person's abilities a practice line means by a name they no longer have (rule mark abilityRenamed, owner 13 Dec: "Spark jolt" was edited into
// "Lightning-Manipulation" and the narrator went on writing the old name). Only with something to go by, and never for an ordinary skill or a language, which
// nobody renames into a power; any other name stays an ability they do not have. Pure.

import { ordinaryDescription } from '../../skills/ordinary.js';

const low = text => String(text ?? '').trim().toLowerCase();
// Words many abilities share say nothing about which one is meant.
const COMMON = new Set(['ability', 'aura', 'body', 'control', 'craft', 'gift', 'greater', 'lesser', 'magic', 'manipulation', 'mastery', 'power', 'sense', 'skill', 'soul', 'spell', 'strike', 'style', 'technique', 'touch', 'weapon', 'with', 'from']);
const wordsOf = text => low(text).split(/[^\p{L}\p{M}]+/u).filter(word => word.length > 3 && !COMMON.has(word));
const ORDINARY = name => ordinaryDescription(name) !== ordinaryDescription('');
const LANGUAGE = /(?:^|[^\p{L}])(?:languages?|speech|speaking|tongue)(?:$|[^\p{L}])/u;

/** Whether person `id` ever practised an ability called `name`: its count (`skillGain`, keyed as ./skill-grow.js does) stays when the reader renames the ability. */
export const oncePractised = (slice, id, name) => Object.hasOwn(slice?.skillGain ?? {}, `${id} ${low(name)}`);

/**
 * The place in `abilities` of the one `name` means, or -1. Its name starts with the same distinctive word ("Frost spikes", "Frost-Manipulation"), or, when they
 * once practised `name` (`had`), its description holds a distinctive word of it; two such are no answer, and for a name they never practised it must be their
 * only ability. With none such, a name they practised means the only ability they have left.
 */
export function abilityMeant(abilities, name, had) {
    const rows = Array.isArray(abilities) ? abilities : [];
    const words = wordsOf(name);
    if (ORDINARY(name) || LANGUAGE.test(low(name)) || (rows.length !== 1 && !had)) return -1;
    const alike = row => words.length > 0 && (wordsOf(row?.name)[0] === words[0] || (had && wordsOf(row?.description).some(word => words.includes(word))));
    const found = rows.flatMap((row, at) => (alike(row) ? [at] : []));
    if (found.length) return found.length === 1 ? found[0] : -1;
    return had && rows.length === 1 ? 0 : -1;
}
