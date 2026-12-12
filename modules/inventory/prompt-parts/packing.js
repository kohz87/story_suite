// Packing phrases into "Label: a, b, c" lines that fit a room. A phrase that starts a carrier's part (partPhrase: "in Leather pack: " and its first thing) is
// joined with "; " instead. A line that goes on inside such a part names the carrier again, so what is in a bag never reads as loose.

const LINE_MAX = 200;
// The mark a phrase that starts a carrier's part begins with, and the one between the carrier's name and its first thing.
const SEG = '\x01';
const NAMED = '\x02';

/** The phrase that starts a carrier's part: `where` "in Leather pack", `first` the first thing there. */
export const partPhrase = (where, first) => `${SEG}${where}${NAMED}${first}`;

const read = phrase => {
    if (!phrase.startsWith(SEG)) return { where: null, text: phrase };
    const at = phrase.indexOf(NAMED);
    return { where: phrase.slice(1, at), text: phrase.slice(at + 1) };
};

// Phrases packed into "Label: a, b, c" lines of at most LINE_MAX characters, using at most
// `room` characters in all (a newline counted per line), from phrase `start` on: { lines, taken, used }.
export function pack(label, phrases, room, start = 0) {
    const list = phrases.map(phrase => read(String(phrase)));
    const lines = [];
    let current = '';
    let used = 0;
    let taken = start;
    let part = list.slice(0, start).findLast(phrase => phrase.where !== null)?.where ?? null;
    while (taken < list.length) {
        const { where, text } = list[taken];
        const inPart = where ?? part;
        const named = inPart !== null && (where !== null || !current) ? `${inPart}: ${text}` : text;
        const piece = current ? `${where !== null ? '; ' : ', '}${named}` : `${label}: ${named}`;
        if (current && current.length + piece.length > LINE_MAX) {
            lines.push(current);
            used += current.length + 1;
            current = '';
            continue;
        }
        if (used + current.length + piece.length + 1 > room) break;
        current += piece;
        part = inPart;
        taken += 1;
    }
    if (current) {
        lines.push(current);
        used += current.length + 1;
    }
    return { lines, taken: taken - start, used };
}
