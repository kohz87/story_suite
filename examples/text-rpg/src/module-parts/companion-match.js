// Whether a companion's roll names one of their strengths or NPC State abilities by a shared meaningful word (rule mark `companionMatch`), and the abilities read for it.

import { askKnown, tiersOf } from './person-lookup.js';

// Words of three letters or more that say nothing about what is done.
const STOP = new Set(('about above across after again against along among around away back before behind being below beneath beside between beyond both down during each ' +
    'even ever every from have here into just like more most much near only onto other over same some such than that their them then there these they thing this those ' +
    'through toward towards under until upon very well what when where which while whom whose will with within without your yourself good great ' +
    'the and for are but not nor yet too via per any all one two six ten its his her him she our you out off own who why how now can may has had was did does don get got ' +
    'put let use way new old few lot bit big try set').split(' '));

// What a word can be read as: itself, without a plural s ("axes" is "axe"; a word ending in "ss" stays), and without the es after x, z, ch, sh or ss ("boxes" is
// "box", "ambushes" is "ambush"). Only forms of three letters or more that are no stop word.
function formsOf(word) {
    if (STOP.has(word)) return [];
    const forms = [word];
    if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) forms.push(word.slice(0, -1));
    if (/(?:x|z|ch|sh|ss)es$/.test(word)) forms.push(word.slice(0, -2));
    return forms.filter(form => form.length >= 3 && !STOP.has(form));
}
const wordsOf = text => String(text ?? '').normalize('NFKC').toLowerCase().split(/[^\p{L}]+/u).flatMap(formsOf);

/** True when `target` shares a meaningful word (3+ letters, whole, simple plurals folded, no stop word) with any of `texts`. */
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
