// What the narrator is told places are (owner, 13 Dec: the notes stood on the map only, so in a town without lore of its own the narrator made
// everything up): the line of the scene's place, and those of the places the reader's message and the last reply name. A place's line is the
// one the map shows (world.js `note`: the narrator's or the reader's own, else the pack's).

import { cleanAbout } from '../domain.js';

const HERE_CHARS = 360;
const NAMED_CHARS = 420;
const NOTE_CHARS = 160;
const MAX_NAMED = 3;
/** The two lines' room in tokens (characters / 4). */
export const ABOUT_TAIL_BUDGET = Math.ceil((HERE_CHARS + NAMED_CHARS) / 4);

// A place's line as it is told: one line, without its last full stop, cut at a whole word.
function told(place, max) {
    const whole = cleanAbout(place?.note);
    const text = cleanAbout(whole, max);
    return text.length < whole.length ? `${text}…` : text.replace(/\.$/, '');
}

// The names of what a place's own name says it lies in, nearest first: "A / B / C" (or "·", "—", "|") in "A / B" then "A", "X (Y)" in X, "X in Y" in Y.
// Stricter than the map's parentOf: "Highmark Road Camp" and "Wilds north of Bluewatch" only point at a town, so they are not told as it.
function outerNames(name) {
    const parts = name.split(/\s+[/·|—–]\s+/).map(part => part.trim()).filter(Boolean);
    const out = parts.slice(1).map((_, i) => parts.slice(0, parts.length - 1 - i).join(' / '));
    if (parts.length > 1) out.push(parts.at(-1));
    const paren = name.match(/^(.+?)\s*\(([^()]+)\)$/);
    if (paren) out.push(paren[1], paren[2]);
    const joined = name.match(/\s(?:in|at)\s+(.+)$/i);
    if (joined) out.push(joined[1]);
    return out;
}

/** The place whose line tells of the scene's: itself, else the nearest one its name says it lies in that has one ("Pale Market Inn in Auvoth" is told as Auvoth), or null. */
export function notedPlace(world, here) {
    const raw = String(here ?? '').trim();
    if (!raw) return null;
    const find = name => world.find(name) ?? world.find(name.replace(/^the\s+/i, '')) ?? world.find(name.replace(/\s+[·|—–]\s+/g, ' / '));
    const own = find(raw);
    if (cleanAbout(own?.note)) return own;
    return outerNames(raw).map(find).find(place => place && !place.hidden && cleanAbout(place.note)) ?? null;
}

/** "Here: Ninebarge Crossing — Ferry town on the Ledger road." or ''. `place`: notedPlace's. */
export function hereLine(place) {
    const head = place ? `Here: ${place.name} — ` : '';
    const text = place ? told(place, HERE_CHARS - head.length - 1) : '';
    return text ? `${head}${text}${text.endsWith('…') ? '' : '.'}` : '';
}

const wordsOf = text => String(text ?? '').match(/[\p{L}\p{N}]+/gu) ?? [];

// The places `said` names, in the order it first names them: whole words, the case kept, the longest name at each spot ("Auvoth Depths" is not Auvoth).
// An other name two places share names neither, and one of a single word does not count where it starts a sentence ("Shackles clinked").
function mentioned(said, world) {
    const names = new Map();
    const add = (name, place, alias) => {
        const words = wordsOf(name);
        if (!/^\p{Lu}/u.test(name.trim()) || words.join(' ').length < 3) return;
        const list = names.get(words[0]) ?? names.set(words[0], []).get(words[0]);
        const same = list.find(entry => entry.key === words.join(' '));
        if (!same) list.push({ key: words.join(' '), words, place, alias });
        else if (same.alias && !alias) Object.assign(same, { place, alias });
        else if (same.alias && same.place !== place) same.place = null;
    };
    for (const place of world.places) add(place.name, place, false);
    for (const place of world.places) for (const alias of place.aliases ?? []) add(alias, place, true);
    const tokens = [...said.matchAll(/[\p{L}\p{N}]+/gu)];
    const starts = i => i === 0 || /[.!?\n"“*:]/.test(said.slice(tokens[i - 1].index + tokens[i - 1][0].length, tokens[i].index));
    const found = new Set();
    for (let i = 0; i < tokens.length; i += 1) {
        const fits = (names.get(tokens[i][0]) ?? []).filter(entry => entry.words.every((word, n) => tokens[i + n]?.[0] === word)).sort((a, b) => b.words.length - a.words.length)[0];
        if (!fits) continue;
        if (fits.place && !(fits.alias && fits.words.length === 1 && starts(i))) found.add(fits.place);
        i += fits.words.length - 1;
    }
    return [...found];
}

/** "Mentioned: Coinwater — Mint town on the Ledger · Auvoth — Guild city." or '': at most three places `said` names, a town's part by its own name too; never `here` or a hidden place. */
export function mentionedLine(world, said, here) {
    let text = '';
    const list = mentioned(String(said ?? ''), world).filter(place => !place.hidden && place.id !== here?.id && cleanAbout(place.note));
    for (const place of list.slice(0, MAX_NAMED)) {
        const item = `${place.name} — ${told(place, NOTE_CHARS)}`;
        const next = text ? `${text} · ${item}` : `Mentioned: ${item}`;
        if (next.length + 1 > NAMED_CHARS) break;
        text = next;
    }
    return text && (text.endsWith('…') ? text : `${text}.`);
}
