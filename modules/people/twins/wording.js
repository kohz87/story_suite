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
// Words that turn a statement into a denial, a rumour, a wish or a past one.
const HEDGE = /(?<![\p{L}])(?:not|no|never|if|whether|rumou?r\w*|pretend\w*|claim\w*|think\w*|thought|believe\w*|mistaken|former|formerly|fake|false|supposed\w*|might|may|could|would|like|as|wish\w*|dream\w*|late|half)(?![\p{L}])|n['’]t(?![\p{L}])|\?/iu;

const wordIn = (text, label) => new RegExp(`(?<![\\p{L}\\p{N}])${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);
// The hedge words are looked for with the people's own names taken out (a person called May is no rumour).
function hedged(text, labels) {
    let rest = text;
    for (const label of labels) if (wordIn(rest, label)) rest = rest.split(new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu')).join(' ');
    return HEDGE.test(rest);
}

/**
 * Whether a relationship entry's relation (the words after the name) says only that the named one is this person's twin. A tail after
 * `;`, `,`, `(` or `/` may not point at anyone else ("twin (Ana's)", "twin brother (to Ana)"). `labels`: the names of the people held.
 */
export function twinRelation(relation, labels = []) {
    const text = String(relation ?? '').trim().replace(/\.$/u, '');
    const cut = text.search(/[;,(/]/u);
    if (!RELATION.test((cut < 0 ? text : text.slice(0, cut)).trim())) return false;
    const tail = cut < 0 ? '' : text.slice(cut + 1);
    return !(/['’]s(?![\p{L}])|(?<![\p{L}])(?:of|to)(?![\p{L}])/iu.test(tail) || hedged(tail, []) || labels.some(label => wordIn(tail, label)));
}

// The name a clause that is only "twin of X" or "X's twin" speaks of, or ''.
const clauseName = clause => (OF.exec(clause) ?? POSSESSIVE.exec(clause))?.[1].trim() ?? '';

// A clause after a comma or a dash may describe the person named just before it ("Married to Bren, Ana's twin"), not the one the text is about.
function describesAnother(before, labels, first) {
    const words = before.trim().split(/\s+/u);
    const last = words.at(-1) ?? '';
    if (labels.some(label => labelKey(before).endsWith(labelKey(label)))) return true;
    return /^\p{Lu}/u.test(last) && !(first && words.length === 1);
}

/** The names a role (or an unlabelled relationship entry) says this person is the twin of. */
export function ownTwinClauses(text, labels = []) {
    const out = [];
    for (const segment of String(text ?? '').split(/[;|]|(?<=[.!?])\s+/u)) {
        if (segment.trim().endsWith('?')) continue;
        const clauses = segment.trim().replace(/\.$/u, '').split(/,|\s[—–-]\s|[—–]/u).map(clause => clause.trim()).filter(Boolean);
        clauses.forEach((clause, at) => {
            const name = clauseName(clause);
            if (!name || hedged(clause, labels) || (at > 0 && describesAnother(clauses[at - 1], labels, at === 1))) return;
            // (what follows must not be the twin's own relative: "Ana's twin, whose wife she is")
            if (clauses.slice(at + 1).some(next => /^(?:whose|wife|husband|widow\w*|mother|father|son|daughter)(?![\p{L}])/iu.test(next))) return;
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
    for (const raw of String(text ?? '').split(/(?<=[.!?;|])\s+|[;|\n]/u)) {
        if (raw.trim().endsWith('?')) continue;
        const sentence = raw.trim().replace(/[.!;|]+$/u, '').trim();
        if (!/twin/iu.test(sentence) || hedged(sentence, labels)) continue;
        const both = ARE_TWINS.exec(sentence) ?? APPOSITION.exec(sentence);
        if (both) { out.push([both[1].trim(), both[2].trim()]); continue; }
        const leads = LEADS.exec(sentence);
        const second = leads ? leadingName(leads[2].trim(), labels) : '';
        if (second) out.push([leads[1].trim(), second]);
    }
    return out;
}
