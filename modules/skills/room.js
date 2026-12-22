// The room a skill's description gives a container of the skill's name: "holds 50" and "20 more per rank", any whole number, read as
// `{ holds?, per? }`, and the number they make at a rank. Only these phrases are room; every other number in a description ("3 times a day",
// "holds 3 breaths", "heals 20 more per rank") is left alone, and a description that says two different numbers for one of them says none.
// And the words a skill's row keeps for it, so words that say no number leave the last one said.

/** The most room a skill gives, as the most a carrier may add (inventory CARRY_MAX). */
const ROOM_MAX = 1000;

const NUM = '(\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+)';
const THINGS = '(?:(?!(?:a|an|the|to|or|of|in|on|at|for|per|and|with|times)\\b)[\\p{L}-]+\\s+){0,2}(?:items?|things?|objects?|units?|pieces?)';
const RANK = '\\s+(?:per|each|every)\\s+rank\\b(?!-)';
const PER = `\\+?\\s*${NUM}(?:\\s+more${RANK}|${RANK}(?=\\s*$))`;

// The clauses of a description: a comma, point or dash inside a number ("1,000", "0.5", "2-20") ends none.
const CLAUSE = /[;:!?()\n]|\.(?!\d)|,(?!\d{3}(?!\d))|\s[—–-]\s|—/u;
// "20 more per rank", "+20 per rank", a clause of its own.
const OWN = new RegExp(`^(?:(?:and|plus)\\s+)?${PER}`, 'iu');
// "holds 20 more per rank", "stores 20 per rank", "room for 20 more per rank".
const HELD = new RegExp(`^(.*?)\\b(?:holds?|stores?|carry|carries|room\\s+for)\\s+(?:up\\s+to\\s+)?${PER}`, 'iu');
// "holds 50", "holds up to 50 small items", at the end of its phrase, and "20 more per rank" right after it.
const BASE = new RegExp(`^(.*?)\\bholds?\\s+(?:up\\s+to\\s+)?${NUM}(?:\\s+${THINGS})?(?:\\s+at\\s+(?:first|novice|(?:every|each|any)\\s+rank|all\\s+ranks))?\\s*(?=$|and\\b|plus\\b|\\+)(.*)$`, 'iu');
const AFTER = new RegExp(`^(?:(?:and|plus)\\s+|(?=\\+))${PER}`, 'iu');
// "does not yet hold 50", "can never hold 50": what the words right before the verb deny.
const DENIED = /\b(?:not|no|never|cannot|without)\b|n['’]t\b/iu;
const denied = before => DENIED.test(before.split(/\b(?:and|but)\b/iu).at(-1));
// A number of something: digits, or a word for one ("ten minutes").
const COUNT = /\d|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|hundred)\b/iu;

const numberOf = text => Math.min(ROOM_MAX, Number(text.replace(/,/g, '')));

/** What `description` says a container of the skill's name holds: `{ holds?, per? }`, or null when it says no such number. */
export function roomPhrase(description) {
    const per = new Set();
    const holds = new Set();
    // (whether the clause before counts something else: "Lasts 10 minutes, 5 more per rank" is minutes)
    let other = false;
    for (const clause of String(description ?? '').split(CLAUSE).map(part => part.trim()).filter(Boolean)) {
        const own = other ? null : OWN.exec(clause);
        const held = HELD.exec(clause);
        const base = BASE.exec(clause);
        let read = Boolean(own);
        if (own) per.add(numberOf(own[1]));
        if (held && !denied(held[1])) { per.add(numberOf(held[2])); read = true; }
        if (base && !denied(base[1])) {
            holds.add(numberOf(base[2]));
            const more = AFTER.exec(base[3]);
            if (more) per.add(numberOf(more[1]));
            read = true;
        }
        other = !read && COUNT.test(clause);
    }
    if (per.size > 1 || holds.size > 1 || !(per.size + holds.size)) return null;
    return { ...(holds.size ? { holds: [...holds][0] } : {}), ...(per.size ? { per: [...per][0] } : {}) };
}

/**
 * What `row` keeps for its room once its description is `description`: `{ said?, first? }`. `said` is the last description that said a number,
 * stored whenever one does, as words: other words with the same number are a change too, so a reply deleted before them never leaves an older
 * one. `first` is the description a row made before `said` was kept had when it was first changed: what is left once every later number is deleted.
 */
export function keptWords(row, description) {
    const first = row?.first ?? (row && row.said === undefined && roomPhrase(row.description) ? row.description : undefined);
    const said = roomPhrase(description) ? description : row?.said;
    return { ...(said === undefined ? {} : { said }), ...(first === undefined ? {} : { first }) };
}

/** The room a skill gives at `rank` (0 Novice … 6 Legend), at most ROOM_MAX: by its description, else by the words it keeps; null for none. */
export function roomOf(row, rank) {
    const phrase = roomPhrase(row?.description) ?? roomPhrase(row?.said) ?? roomPhrase(row?.first);
    if (!phrase) return null;
    const { holds, per = 0 } = phrase;
    return Math.min(ROOM_MAX, holds === undefined ? per * (rank + 1) : holds + per * rank);
}
