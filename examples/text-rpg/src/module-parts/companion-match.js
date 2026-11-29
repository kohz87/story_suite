// Whether a companion's roll names one of their strengths or NPC State abilities by a shared meaningful word (rule mark `companionMatch`), and the abilities read for it.

import { askKnown, tiersOf } from './person-lookup.js';

// Words of four letters or more that say nothing about what is done.
const STOP = new Set(('about above across after again against along among around away back before behind being below beneath beside between beyond both down during each ' +
    'even ever every from have here into just like more most much near only onto other over same some such than that their them then there these they thing this those ' +
    'through toward towards under until upon very well what when where which while whom whose will with within without your yourself good great').split(' '));

// A simple plural folded: "pounces" is "pounce", "axes" is "axe"; a word ending in "ss" stays.
const single = word => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);
const wordsOf = text => String(text ?? '').normalize('NFKC').toLowerCase().split(/[^\p{L}]+/u).filter(word => !STOP.has(word)).map(single)
    .filter(word => word.length >= 4 && !STOP.has(word));

/** True when `target` shares a meaningful word (4+ letters, simple plurals folded, no stop word) with any of `texts`. */
export function sharesWord(target, texts) {
    const asked = new Set(wordsOf(target));
    return asked.size > 0 && (Array.isArray(texts) ? texts : []).some(text => wordsOf(text).some(word => asked.has(word)));
}

/** The names of the abilities in the NPC State dossier of the person `name` means: [] with no dossier, or when two people answer to it. */
export function abilitiesOf(query, name) {
    for (const { people, cast } of tiersOf(query, name)) {
        if (!people.length && !cast.length) continue;
        if (people.length !== 1) return [];
        const abilities = askKnown(query, 'people.dossier', { id: people[0].id })?.abilities;
        return (Array.isArray(abilities) ? abilities : []).map(entry => String(entry?.name ?? entry ?? '').trim()).filter(Boolean);
    }
    return [];
}
