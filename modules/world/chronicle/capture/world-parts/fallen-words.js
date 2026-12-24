// Reads whether a world line's words plainly say that a town of the map fell ("confirms the fall of Bluewatch Village", "Hollow Ford has fallen") or was built up again
// ("Hollow Ford has been rebuilt"). A fear, a rumour, a maybe, a threat or a "not" in the same sentence says neither. Pure.

const UNSURE = /\b(?:if|unless|until|before|lest|fear(?:s|ed|ing)?|dread(?:s|ed)?|rumou?r(?:s|ed)?|claims?|claimed|a\s+lie|warn(?:s|ed|ing)?|threat(?:s|en|ens|ened)?|could|would|should|might|may|will|shall|cannot|can't|not|never|no|nearly|almost|prevent(?:s|ed)?|avert(?:s|ed)?|plans?|tr(?:y|ies|ied)|hopes?|wants?|centur(?:y|ies)|years|long ago|legend|anniversary|CY \d+)\b/i;
const FALL_OF = '\\b(?:[Ff]all|[Ll]oss|[Dd]estruction|[Rr]uin|[Rr]azing|[Ss]ack)\\s+of\\s+(?:the\\s+)?';
const FELL = "\\s+(?:(?:has|have|had)\\s+(?:now\\s+)?)?(?:(?:fallen|fell|falls)(?=\\s*(?:$|[.,;:!)—–-])|\\s+(?:to\\s+(?:the|a|an)|and|as|at|after|overnight|in\\s+(?:one|a|the)\\s+night)\\b)|(?:is|was|lies|stands|been)\\s+(?:now\\s+)?(?:overrun|destroyed|razed|in\\s+ruins|no\\s+more|lost(?=\\s*(?:$|[.,;:!)—–-])))(?![\\p{L}]))";
const BUILT = '\\s+(?:(?:is|was|has\\s+been|stands)\\s+(?:now\\s+)?)(?:rebuilt|resettled|retaken|restored)\\b';
const ANY = /\b(?:fall|fell|fallen|falls|loss|destruction|ruins?|razing|razed|sack|overrun|destroyed|lost|no more|rebuilt|resettled|retaken|restored)\b/i;
const quoted = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A town's names as a line writes them: its own, its other names, and "Bluewatch" for "Bluewatch Village" when no other town goes by it.
function namesOf(place, count) {
    const short = place.name.replace(/\s+(?:Village|Town)$/, '');
    return [place.name, ...(Array.isArray(place.aliases) ? place.aliases : []), ...(short !== place.name && count.get(short) === 1 ? [short] : [])].filter(name => typeof name === 'string' && name.length > 3);
}

/**
 * `{ fell: [name], built: [name] }`: the towns among `places` (`[{ name, aliases? }]`; a spot inside a town, "Town / Spot", never counts) the `texts` plainly say fell or stand again,
 * by the map's name; the later sentence wins.
 */
export function townsTold(texts, places) {
    const said = new Map();
    const sentences = texts.flatMap(text => String(text ?? '').split(/(?<=[.;!?])\s+/)).filter(text => ANY.test(text) && !UNSURE.test(text));
    if (!sentences.length) return { fell: [], built: [] };
    const towns = places.filter(place => typeof place?.name === 'string' && !place.name.includes(' / '));
    const count = new Map();
    for (const place of towns) for (const name of new Set([place.name, place.name.replace(/\s+(?:Village|Town)$/, '')])) count.set(name, (count.get(name) ?? 0) + 1);
    for (const sentence of sentences) for (const place of towns) {
        for (const name of namesOf(place, count)) {
            if (!sentence.includes(name)) continue;
            // ("the fall of Bluewatch Reach" is not Bluewatch's)
            const own = `(?<![\\p{L}'’-])${quoted(name)}(?![\\p{L}'’-])`;
            if (new RegExp(`${FALL_OF}${own}(?!\\s+\\p{Lu})`, 'u').test(sentence) || new RegExp(own + FELL, 'u').test(sentence)) said.set(place.name, 'fell');
            else if (new RegExp(own + BUILT, 'u').test(sentence)) said.set(place.name, 'built');
        }
    }
    const of = what => [...said].filter(([, how]) => how === what).map(([name]) => name);
    return { fell: of('fell'), built: of('built') };
}
