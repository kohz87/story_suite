// Which place a mount's `where` names when the animal is with nobody (rule mark `mountPlace`; owner, 23 Dec: "rested and strong inside the west-wall
// grass-pen in Shorn" was a place of its own for each horse). A place the story knows wins (known-spots.js): its name in the words, or a town's name with a
// telling word of one spot there; else the words after the last fitting at, in, inside or outside. How the animal is never makes a place. `known.cuts` false (a
// reply without the `mountWhole` mark) reads as it was before that mark. Pure.

import { spotWords } from './known-spots.js';
import { placeWords } from './mount-load.js';
import { saidAt } from './said-at.js';
import { trimText } from '../scene/names.js';
import { WHERE_SHOWN } from '../scene/mounts-parts/caps-told.js';
import { namesMember } from '../scene/mounts-parts/riders.js';

const COMPASS = new Set(['north', 'south', 'east', 'west', 'northern', 'southern', 'eastern', 'western', 'upper', 'lower', 'outer', 'inner', 'old', 'new', 'great', 'little', 'main', 'back', 'front', 'side']);
const COMMON = new Set(['gate', 'wall', 'yard', 'stable', 'square', 'market', 'street', 'lane', 'road', 'house', 'hall', 'inn', 'tavern', 'camp', 'dock', 'quay', 'wharf', 'bridge', 'tower', 'mill', 'farm', 'shop', 'shed', 'barn', 'pen', 'paddock', 'field', 'green', 'post', 'court', 'room']);
const SMALL = new Set(['and', 'of', 'at', 'in', 'by', 'with', 'for', 'on', 'to', 'its', 'their', 'his', 'her']);
const one = word => (word.length > 3 ? word.replace(/s$/, '') : word);
const wordsOf = text => spotWords(text).map(one).filter(word => word.length > 1);
const telling = word => !COMPASS.has(word) && !COMMON.has(word) && !SMALL.has(word);

const LINK = /^\s*,?\s*(?:in|at|inside|within|of)?\s*(?:the\s+)?$/iu;
const LINK_OUT = /^\s*,?\s*(?:in|at|inside|outside|within|of)?\s*(?:the\s+)?$/iu;
const PREP = /(?<![\p{L}-])(?:at|in|inside|outside|within|on|by|beside|behind|under|across|near|of)(?![\p{L}-])/giu;
// A town of another name right after a spot's: "the South Gate of Lockswell".
const ELSEWHERE = /^\s*,?\s*(?:of|in|at|near|outside)\s+(?:the\s+)?\p{Lu}/u;
const FIRM = /(?:^|[,;(]|(?<![\p{L}])(?:at|in|inside|within|on|of))\s*(?:the\s+)?$/iu;

// Whether the place `name` is the town `town` (its key) or, not for an older reply, one called after it: "Coinwater West Lock" for a spot of Coinwater.
const ofTown = (name, town, known) => { const key = spotWords(name).join(' '); return key === town || (known.cuts !== false && key.startsWith(`${town} `)); };

// The known places said in `text`, in order: `[{ name, key, town, start, end }]` (`town`: the town's key when only the spot of a "Town / Spot" is said).
function mentions(text, known) {
    const words = [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].map(match => ({ word: match[0].toLowerCase(), start: match.index, end: match.index + match[0].length })).filter(({ word }) => word !== 'the');
    const out = [];
    for (let from = 0; from < words.length; from += 1) {
        if (!known.starts(words[from].word)) continue;
        for (let to = Math.min(words.length, from + 10); to > from; to -= 1) {
            const [start, end] = [words[from].start, words[to - 1].end];
            // (one plain word is a place's name only when it is written as one: "the mill" is any mill)
            if ((to - from === 1 && !/^\p{Lu}/u.test(text.slice(start))) || !saidAt(text, start, end, { outside: true })) continue;
            const key = words.slice(from, to).map(({ word }) => word).join(' ');
            const full = known.named(key);
            const spots = full === null && wordsOf(key).some(telling) ? known.spots(key) : [];
            if (full === null && spots.length !== 1) continue;
            const name = full ?? spots[0];
            out.push({ name, start, end, town: full === null ? spotWords(name.split(' / ')[0]).join(' ') : null });
            from = to - 1;
            break;
        }
    }
    // (the town's own name may go on, known or not: "The Drop-Hammer outside Coinwater West Lock")
    const goesOn = each => { const link = known.cuts === false ? null : LINK_OUT.exec(text.slice(each.end).match(/^[^\p{Lu}]*/u)[0]); return link !== null && spotWords(text.slice(each.end + link[0].length)).join(' ').startsWith(`${each.town} `); };
    return out.filter((each, n) => each.town === null || !ELSEWHERE.test(text.slice(each.end)) || ofTown(out[n + 1]?.name, each.town, known) || goesOn(each));
}

/** The known places written as names anywhere in `text`, also only as a direction ("east of Watch Stores", "the Tarn road"): `[{ names, start }]`, every spot so called. */
export function loosePlaces(text, known) {
    const words = [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].filter(match => match[0].toLowerCase() !== 'the');
    const out = [];
    for (let from = 0; from < words.length; from += 1) {
        if (!known.starts(words[from][0].toLowerCase()) || !/^\p{Lu}/u.test(words[from][0])) continue;
        for (let to = Math.min(words.length, from + 10); to > from; to -= 1) {
            const key = words.slice(from, to).map(match => match[0].toLowerCase()).join(' ');
            const full = known.named(key);
            const names = full === null ? known.spots(key) : [full];
            if (!names.length) continue;
            out.push({ names, start: words[from].index });
            from = to - 1;
            break;
        }
    }
    return out;
}

// The words that say which spot of the town at `at` it is: what follows "Shorn's", else what stands before it ("the west-wall pen in Shorn") and right after it.
function spotTexts(text, at) {
    const after = text.slice(at.end);
    const until = part => part.slice(0, [...part.matchAll(PREP)][0]?.index ?? part.length).split(/[,;(]/)[0];
    const owns = /^['’]s?\s/u.test(after);
    const before = text.slice(0, at.start).replace(/(?:^|\s*,?\s+|,)(?:in|at|inside|within|outside|of)?\s*(?:the\s+)?$/iu, '');
    const last = [...before.matchAll(PREP)].at(-1);
    const near = last ? before.slice(last.index + last[0].length) : /^\s*\p{L}+(?:ed|ing|en)(?![\p{L}])/iu.test(before) ? '' : before.split(/[,;(]/).at(-1);
    return [until(owns ? after.replace(/^['’]s?/u, '') : after), ...(owns ? [] : [near])];
}

// A word the cap cut: "in Shorn's wes…" (the mark is three dots once the text is folded).
const CUT = /[\p{L}\p{M}\p{N}]*(?:…|\.{3})$/u;
// Whether the words `said` fit a spot of the words `words` they do not all say: two plain ones ("west-wall"), two telling ones, or its only telling one when they say no
// other kind of place ("the red barn" is not Red Mill). A name in them the spot has not is another spot's: "the Red Lion yard" is not Red Mill.
function fitsSpot(said, words) {
    const text = said.replace(CUT, '').split(/\s(?:with|after|while|until|for)\s/iu)[0];
    const named = wordsOf((text.match(/(?<![\p{L}\p{N}'’])\p{Lu}[\p{L}\p{M}\p{N}]*/gu) ?? []).join(' ')).filter(telling);
    if (named.some(word => !words.includes(word))) return false;
    const have = new Set(wordsOf(text));
    const hit = words.filter(word => have.has(word));
    const tells = hit.filter(telling).length;
    if (tells > 1 || hit.length - tells > 1) return true;
    return tells === 1 && words.filter(telling).length === 1 && (hit.length > 1 || ![...have].some(word => COMMON.has(word)));
}
// … as a reply without the `mountWhole` mark reads it: one telling word was enough.
const fittedOnce = (said, words) => { const have = new Set(wordsOf(said.replace(CUT, ''))); const hit = words.filter(word => have.has(word)); return hit.length > 1 || hit.some(telling); };

// The one known spot of a town the words fit, or null: all its words, else enough of them (fitsSpot); a word cut at the cap, its start.
function spotOfTown(text, at, known) {
    const names = known.inTown(spotWords(at.name).join(' '));
    if (!names.length) return null;
    const spots = names.map(name => ({ name, words: [...new Set(wordsOf(name.split(' / ').slice(1).join(' ')))] }));
    for (const said of spotTexts(text, at)) {
        const have = new Set(wordsOf(said.replace(CUT, '')));
        const whole = spots.filter(({ words }) => words.length && words.every(word => have.has(word)));
        if (whole.length === 1) return whole[0].name;
        const fits = spots.filter(({ words }) => (known.cuts === false ? fittedOnce : fitsSpot)(said, words));
        if (fits.length) return fits.length === 1 ? fits[0].name : null;
        const start = CUT.test(said) ? spotWords(said).join(' ') : '';
        const begun = start.length > 2 ? names.filter(name => spotWords(name.split(' / ').slice(1).join(' ')).join(' ').startsWith(start)) : [];
        if (begun.length === 1) return begun[0];
    }
    return null;
}

// What an at or in can be followed by that is no place: "in loosened traces", "in good health".
const NO_PLACE = /^(?:(?:\S+\s+){0,3}?(?:traces|harness|breast-traces)|(?:\S+\s+)?(?:health|condition|shape|spirits|heat)|(?:the\s+)?(?:foal|milk|tow|hand|line|peace|sight|rain|snow|shade|dark))(?![\p{L}])/iu;
// ("medicine crates outside …", cut there, names no place: a place's name has a letter in it)
const LETTER = /\p{L}/u;
// The words after the last at, in, inside or outside that a place follows: one with a name in it first. `old`: a reply without the `mountWhole` mark.
function phraseOf(text, old) {
    const tidy = part => part.split(/[,;]|\s(?:with|after|while|until|for)\s/iu)[0].trim();
    const parts = [...text.matchAll(/(?<![\p{L}-])(?:at|in|inside|outside)\s+/giu)].map(match => text.slice(match.index + match[0].length)).filter(part => (old ? tidy(part) : LETTER.test(tidy(part))) && !NO_PLACE.test(part));
    const said = parts.findLast(part => /(?<![\p{L}'’-])\p{Lu}/u.test(tidy(part))) ?? parts.at(-1);
    return said === undefined ? placeWords(text.split(/[,;]/).find(part => old || LETTER.test(part)) ?? text) : tidy(said);
}

// Who has the animal, in a bracket: a verb for it ("(You riding)", "(led by Az)"), "with Az" or "Az's mount" for one of the party.
const HAS_VERB = /(?<!\p{L})(?:ridden|rid(?:es?|ing)|led|lead(?:s|ing)?|driven|driv(?:es?|ing)|pull(?:ed|s|ing)?|held|hold(?:s|ing)?)(?!\p{L})/iu;
const HAS_WITH = /(?<!\p{L})with\s+([^(),;]+)(?=[),;]|$)/giu;
const BRACKET = /\s*\([^()]*(?:\)|$)/gu;
const HAS_MOUNT = /([^(),;]+)['’]s?\s+mount(?!\p{L})/giu;
// ("Hay Croft (Az's mount)" says whose it is, not that Az has it there: beside a name, the place wins)
const NAME = /(?<![\p{L}'’-])\p{Lu}/u;
const ownerSaid = (bracket, crew, bare) => HAS_VERB.test(bracket) || [...bracket.matchAll(HAS_WITH), ...(NAME.test(bare) ? [] : bracket.matchAll(HAS_MOUNT))].some(([, who]) => !/['’]s?\s/u.test(who) && namesMember(who, crew));

/** `where` without what it says of the animal in brackets: "at Hay Croft (named Asta, bonded to Rav)" → "at Hay Croft"; with `crew` (the party's names) a bracket that says who of them has it stays, as "(led by Rav)". */
export function bareWhere(where, crew = null) {
    const text = String(where ?? '');
    if (!text.includes('(')) return text;
    const none = text.replace(BRACKET, '');
    const bare = text.replace(BRACKET, bracket => (crew && ownerSaid(bracket, crew, none) ? bracket : '')).trim();
    return LETTER.test(bare) ? bare : text;
}

/** … as a reply without the `mountWhole` mark reads it: fewer words for who has it. */
export function bareOnce(where) {
    const text = String(where ?? '');
    if (!text.includes('(')) return text;
    return text.replace(/\s*\((?![^()]*(?<![\p{L}])(?:ridden|rides?|led|leads?|driven|drives?|pulled|pulls?|held)(?![\p{L}]))[^()]*(?:\)|$)/giu, '').trim() || text;
}

// The town at `at`, and whether the words say a spot of it that nobody knows ("Tarn's outer green").
const townOnly = (text, at) => ({ place: at.name, somewhere: spotTexts(text, at).some(said => wordsOf(said).length > 0) });

/**
 * `{ place, somewhere }`: the place `where` names, as the story writes it (`known`: knownSpots'), or its own words for it when the story knows none; `somewhere`:
 * it is at a spot of that place the story does not know, so being elsewhere in that place is not being beside it.
 */
export function spotOf(where, known) {
    const memo = known.said();
    const old = known.cuts === false;
    const key = old ? `old ${where}` : where;
    const had = memo.get(key);
    if (had !== undefined) return had;
    const text = (old ? bareOnce : bareWhere)(where).normalize('NFKC').trim();
    const read = () => {
        const exact = known.named(spotWords(placeWords(text)).join(' '));
        if (exact !== null) return { place: exact, somewhere: false };
        const all = mentions(text, known);
        let n = all.findLastIndex(each => FIRM.test(text.slice(0, each.start)));
        if (n < 0) n = all.length - 1;
        if (n < 0) return { place: trimText(phraseOf(text, old), WHERE_SHOWN), somewhere: false };
        // ("the Drag-Shoe in Frostgate": both are known, the first is where it stands)
        while (n > 0 && (known.cuts === false ? LINK : LINK_OUT).test(text.slice(all[n - 1].end, all[n].start)) && (all[n - 1].town === null || ofTown(all[n].name, all[n - 1].town, known))) n -= 1;
        // ("Bluewatch / North Ditch", a spot of its own though only the town is known)
        const spot = /^\s+\/\s+([^,;()]+)/u.exec(text.slice(all[n].end))?.[1].trim();
        if (spot) return { place: `${all[n].name} / ${spot}`, somewhere: false };
        const found = spotOfTown(text, all[n], known);
        return found === null ? townOnly(text, all[n]) : { place: found, somewhere: false };
    };
    const answer = read();
    memo.set(key, answer);
    return answer;
}
