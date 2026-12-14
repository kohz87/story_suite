/* NPC State natural-language portrait prose: a look that opens by saying who they are ("Human woman, about 155 cm: slight, lean …") is read as the
   subject, so the prompt does not say it twice. */

const NOUNS = Object.freeze({ woman: 'female', lady: 'female', lass: 'female', girl: 'female', female: 'female', man: 'male', lad: 'male', boy: 'male', male: 'male', person: '', youth: '' });
const OPENING = /^(?:(?:an?|the)\s+)?((?:[\p{L}][\p{L}'’-]*\s+){0,4}?)(woman|man|girl|boy|person|youth|lady|lad|lass|male|female)(?=\s*[,:]|\s*$)\s*[,:]?\s*/iu;
const NOT_A_KIND = /^(?:of|with|the|an?|and|or|who|like|her|his|their|no|not|for|in|to|by|on|as)$/i;
const wordsOf = text => String(text ?? '').toLowerCase().split(/[\s()]+/).filter(Boolean);

/**
 * `clause`: the look's first; `species`: their kind as the prompt says it; `gender`: 'male', 'female' or ''. → null when the clause does not open with
 * them, else { rest (what the clause goes on with, '' for nothing), kind (its words that `species` does not have, "cat-kin", "northern"), noun }.
 */
export function readPortraitOpening(clause, { species = '', gender = '', aged = false } = {}) {
    const text = String(clause ?? '').trim();
    const own = wordsOf(species);
    const match = OPENING.exec(text);
    if (match) {
        const noun = match[2].toLowerCase();
        const words = match[1].trim().split(/\s+/).filter(Boolean);
        if (words.some(word => NOT_A_KIND.test(word)) || (gender && NOUNS[noun] && NOUNS[noun] !== gender)) return null;
        const kind = words.filter(word => !own.includes(word.toLowerCase()) && !(aged && /^adult$/i.test(word))).map(word => word.toLowerCase()).join(' ');
        return { rest: text.slice(match[0].length), kind, noun: ['woman', 'lady', 'lass', 'female'].includes(noun) ? 'woman' : ['man', 'lad', 'male'].includes(noun) ? 'man' : noun === 'youth' ? 'person' : noun };
    }
    // ("Half-elf, about 170 cm": the kind alone)
    const head = /^([^,:]+)(?:[,:]\s*|$)/.exec(text);
    const said = wordsOf(head?.[1]);
    return own.length && said.length === own.length && said.every((word, at) => word === own[at]) ? { rest: text.slice(head[0].length), kind: '', noun: '' } : null;
}
