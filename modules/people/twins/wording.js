// The wordings that name two people as twins of each other, and nothing else: a relationship entry whose relation is only "twin [sister]", a role
// clause "twin sister of X" / "X's twin", and the pair sentences "X and Y are twins", "X's twin Y" and "Y, X's twin sister". Every one is read whole,
// so a relative's twin ("wife of Ana's twin brother"), a parent's "twin son", "twin blades" or a title never counts. When in doubt: no.
import { labelKey } from '../dossier/cast-dossier-parts/shared-text.js';

const ADJECTIVES = '(?:(?:older|younger|elder|identical|fraternal|big|little) )*';
const TWIN = `${ADJECTIVES}twin(?: (?:sister|brother|sibling))?`;
const RELATION = new RegExp(`^(?:(?:her|his|their|my) )?${TWIN}$`, 'iu');
const OF = new RegExp(`^(?:the )?${TWIN} of (.+)$`, 'iu');
const POSSESSIVE = new RegExp(`^(.+?)(?:['’]s|(?<=s)['’]) ${TWIN}$`, 'iu');
const ARE_TWINS = /^(.+?) and (.+?) are (?:(?:identical|fraternal) )?twins(?: (?:sisters|brothers|siblings))?$/iu;
const APPOSITION = new RegExp(`^(.+?), (.+?)(?:['’]s|(?<=s)['’]) ${TWIN}(?:,.*)?$`, 'iu');
const LEADS = new RegExp(`^(.+?)(?:['’]s|(?<=s)['’]) ${TWIN},? (.+)$`, 'iu');
// Words that turn a statement into a denial, a rumour, a wish or a past one. DOUBTS are also read in the segment after the statement; LOOSE only
// beside it, since a plain next sentence uses them too ("Works as a smith", "A former soldier").
const DOUBTS = 'not|no|never|rumou?r\\w*|pretend\\w*|claim\\w*|believe\\w*|mistaken|fake|false|supposed\\w*|presum\\w*|reportedly|deceased|by marriage|say|says|saying|said|adopt\\w*|foster\\w*|alleged\\w*|apparent\\w*|perhaps|maybe|nominal\\w*|honorary|metaphoric\\w*|figurative\\w*|impost[eo]r\\w*|lies|name only|in looks|all but blood|according to gossip|or so|in (?:appearance|spirit)|by (?:oath|reputation)|in (?:\\w+ )?dreams';
const LOOSE = 'if|whether|think\\w*|thought|former|formerly|might|may|could|would|like|as|wish\\w*|dream\\w*|late|half|song\\w*|story|stories|legend\\w*|reput\\w*|appearance|spirit\\w*|oath\\w*|swor[en]\\w*';
const doubt = words => new RegExp(`(?<![\\p{L}])(?:${words})(?![\\p{L}])|n['’]t(?![\\p{L}])|\\?`, 'iu');
const HEDGE = doubt(`${DOUBTS}|${LOOSE}`);
const NEXT_HEDGE = doubt(DOUBTS);
// A next segment with one of these speaks of a tie of its own.
const KIN_NOUN = /(?<![\p{L}])(?:wife|husband|spouse|widow\w*|partner|consort|lover|bride\w*|groom|fianc\p{L}*|mother|father|parent|mum|mom|dad|son|daughter|child|children|brother|sister|sibling|aunt|uncle|niece|nephew|cousin|grand\w+|heir|guardian|ward)s?(?![\p{L}])|in[- ]law/iu;

const wordIn = (text, label) => new RegExp(`(?<![\\p{L}\\p{N}])${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);
// The hedge words are looked for with the people's own names taken out (a person called May is no rumour).
function hedged(text, labels) {
    let rest = text;
    for (const label of labels) if (wordIn(rest, label)) rest = rest.split(new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu')).join(' ');
    return HEDGE.test(rest);
}

// A full stop or "..." ends a segment as a semicolon does: before a space, before a capital after a small letter, and (dots) before anything.
// The one full stop of a common title ("Dr.", "dr.Ana") or of a capital initial ("J.") ends nothing; "1st." and a year's era ("591 C.Y.") are neither.
const TITLES = 'dr mr mrs ms st sr jr lt capt col gen rev prof fr sgt mt maj cmdr adm hon gov sen pres cpl pvt det insp supt mme mlle'.split(' ')
    .map(title => [...title].map(letter => `[${letter}${letter.toUpperCase()}]`).join('')).join('|');
const ERA = String.raw`(?<![\p{L}\p{N}])\p{N}{3,4} \p{Lu}\.\p{Lu}\.`;
const TITLE_DOT = String.raw`(?<![\p{L}])(?!(?<=\p{N})[sS][tT]\.)(?:${TITLES}|\p{Lu})\.`;
const NO_TITLE = `(?:(?<=${ERA})|(?<!${TITLE_DOT}))`;
// Older code stored a background (never rewritten here) cut at such a stop ("Dr.; Bren"): the twin readers take that ";" out again.
const STORED_CUT = new RegExp(`(?<=${TITLE_DOT})(?<!${ERA});(?=\\s)`, 'gu');
const STOP = String.raw`(?<=[.!?…])${NO_TITLE}\s+|(?<=\.\.|…)(?![.…?!\s])|(?<=\p{Ll}\.)${NO_TITLE}(?=\p{Lu})`;
const ROLE_BREAK = new RegExp(`[;|]|${STOP}`, 'u');
const SENTENCE_BREAK = new RegExp(`(?<=[;|])\\s+|[;|\n]|${STOP}`, 'u');

// A tail naming another tie ("twin / sister-in-law").
const TAIL_KIN = /in[- ]law|(?<![\p{L}])(?:wife|husband|spouse|widow\w*|mother|father|son|daughter)(?![\p{L}])/iu;

/**
 * Whether a relationship entry's relation (the words after the name) says only that the named one is this person's twin. A tail after
 * `;`, `,`, `(`, `/`, a full stop or "..." may not point at anyone else ("twin (Ana's)", "twin brother (to Ana)"). `labels`: the names of the people held.
 */
export function twinRelation(relation, labels = []) {
    const text = String(relation ?? '').trim().replace(/[.…]+$/u, '');
    const cut = text.search(/[;,(/…]|\.(?=[\s.]|\p{Lu})/u);
    if (!RELATION.test((cut < 0 ? text : text.slice(0, cut)).trim())) return false;
    const tail = cut < 0 ? '' : text.slice(cut + 1);
    return !(/['’]s(?![\p{L}])|(?<![\p{L}])(?:of|to)(?![\p{L}])/iu.test(tail) || TAIL_KIN.test(tail) || hedged(tail, []) || labels.some(label => wordIn(tail, label)));
}

// The name a clause that is only "twin of X" or "X's twin" speaks of, or ''.
const clauseName = clause => (OF.exec(clause) ?? POSSESSIVE.exec(clause))?.[1].trim() ?? '';

// A word by which an earlier clause points at someone else: a preposition or determiner before a person, a kin or carer word, or a possessive.
const ELSEWHERE = new RegExp(`(?<![\\p{L}])(?:${[
    'of|to|for|with|by|after|under|a|an|the|his|her|their|my',
    'wife|husband|widow\\w*|spouse|partner|consort|lover|loves?|loved|married|marry|marries|wed\\w*|betrothed|bride\\w*|groom|fianc\\p{L}*',
    'mother|father|parent|mum|mom|dad|son|daughter|child|brother|sister|sibling|aunt|uncle|niece|nephew|cousin|grand\\w+|heir|in-law',
    'guardian|guard\\w*|ward|nurs\\w*|care[sdr]?|caring|caretaker|keeper|keeps|tend\\w*|rais\\w*|serv\\w*|squire|page|apprentice|master|mistress|maid|valet|steward',
    'tutor|teacher|mentor|pupil|student|friend|companion|ally|rival',
].join('|')})(?![\\p{L}])|['’]s(?![\\p{L}])|s['’](?![\\p{L}])`, 'iu');

// A clause after a comma or a dash may describe someone named earlier ("Married to the smith, Ana's twin"), not the one the text is about.
function describesAnother(before, labels, first) {
    const words = before.trim().split(/\s+/u);
    const last = words.at(-1) ?? '';
    if (labels.some(label => labelKey(before).endsWith(labelKey(label)))) return true;
    return /^\p{Lu}/u.test(last) && !(first && words.length === 1);
}

// A lone "?" stays a segment, so that it takes the statement before it back.
const segmentsOf = (text, pattern) => String(text ?? '').replace(STORED_CUT, '').split(pattern).map(segment => segment.trim()).filter(segment => /[\p{L}?]/u.test(segment));
// Whether the next segment takes the statement back ("twin. Presumed.", "twins... not really"): one that names nobody held and no relation.
const takenBack = (next = '', labels) => !labels.some(label => wordIn(next, label)) && !KIN_NOUN.test(next) && NEXT_HEDGE.test(next);

/** The names a role (or an unlabelled relationship entry) says this person is the twin of. */
export function ownTwinClauses(text, labels = []) {
    const out = [];
    const segments = segmentsOf(text, ROLE_BREAK);
    for (const [index, segment] of segments.entries()) {
        if (segment.endsWith('?') || takenBack(segments[index + 1], labels)) continue;
        const clauses = segment.replace(/[.…]+$/u, '').split(/,|\s[—–-]\s|[—–]/u).map(clause => clause.trim()).filter(Boolean);
        clauses.forEach((clause, at) => {
            const name = clauseName(clause);
            if (!name || hedged(clause, labels)) return;
            if (at > 0 && (clauses.slice(0, at).some(before => ELSEWHERE.test(before)) || describesAnother(clauses[at - 1], labels, at === 1))) return;
            // What follows may not give the twin to someone else ("Ana's twin, Corin, is his master"; "…, whose wife she is") or take it back.
            if (/^\p{Lu}/u.test(clauses[at + 1] ?? '')) return;
            if (clauses.slice(at + 1).some(next => hedged(next, labels) || /^(?:is|whose|wife|husband|widow\w*|mother|father|son|daughter)(?![\p{L}])/iu.test(next))) return;
            out.push(name);
        });
    }
    return out;
}

// The held name `text` starts with, ended by punctuation, the end, or a lower-case word ("Bea Vell runs..."), never by a possessive or more name.
function leadingName(text, labels) {
    const fits = [...labels].sort((a, b) => b.length - a.length).find(label => text.toLowerCase().startsWith(label.toLowerCase()));
    return fits && /^(?:$|\s*[,:(—–]|\s+(?!(?:and|or|of)(?![\p{L}]))\p{Ll})/u.test(text.slice(fits.length)) ? text.slice(0, fits.length) : '';
}

/** The `[nameA, nameB]` pairs the sentences of `text` state outright. */
export function twinSentences(text, labels = []) {
    const out = [];
    const segments = segmentsOf(text, SENTENCE_BREAK);
    for (const [index, raw] of segments.entries()) {
        if (raw.endsWith('?')) continue;
        const sentence = raw.replace(/[.!;|…]+$/u, '').trim();
        if (!/twin/iu.test(sentence) || hedged(sentence, labels) || takenBack(segments[index + 1], labels)) continue;
        const both = ARE_TWINS.exec(sentence) ?? APPOSITION.exec(sentence);
        if (both) { out.push([both[1].trim(), both[2].trim()]); continue; }
        const leads = LEADS.exec(sentence);
        let second = leads ? leadingName(leads[2].trim(), labels) : '';
        // After a comma the name must be set off: "Ana's twin, Zed learned, had fled" is about someone else.
        if (second && /twin(?: (?:sister|brother|sibling))?,/iu.test(sentence) && !/^(?:$|\s*[,:(—–])/u.test(leads[2].trim().slice(second.length))) second = '';
        if (second) out.push([leads[1].trim(), second]);
    }
    return out;
}
