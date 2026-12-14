// The job: reading pasted text as pieces of lore and places. Pure: text in, blocks out; nothing here knows the pack (studio/paste/plan.js does).
//
// The format, which AI-README.md ("The paste format") says in the same words: one piece per block, an empty line between blocks. A block starts
// with its name: alone on the first line, or before ": " with its lore after it. Lines that start with a label (LABELS, in any order, capitals or
// not) give a place's parts. A line with no label goes on with the note, the goods, the beasts or the lore above it, and is lore after the name or a
// one-line label. What an AI chat adds is allowed for: marks around words (**, *, #, > and bullets or numbers) are dropped, a code fence or a ruled
// line ends a block, and what it says beside the pieces (routes, secrets, remarks) is told apart from lore, or left for the reader to tick.

import { keyOf } from '../../modules/atlas/atlas/domain-parts/text.js';
import { COMMON_WORDS } from '../common-words.js';

const LABELS = { name: 'name', kind: 'kind', region: 'region', at: 'at', near: 'near', note: 'note', lore: 'lore',
    cheap: 'makes', 'cheap here': 'makes', makes: 'makes', dear: 'lacks', 'dear here': 'lacks', lacks: 'lacks',
    beasts: 'beasts', 'beasts here': 'beasts', 'beasts in the wild': 'beasts' };
const LISTS = ['makes', 'lacks', 'beasts'];
const RUNS_ON = ['note', ...LISTS, 'lore'];
const NAME_CHARS = 80;
const NAME_WORDS = 10;
const MARK = '(?:[-–—*•+]|\\d{1,3}[.)])\\s+'; // a bullet or a number before a line
const MARKED = new RegExp(`^(${MARK})(.+)$`);
const LABELLED = new RegExp(`^(?:${MARK})?(${Object.keys(LABELS).sort((a, b) => b.length - a.length).join('|')})\\s*[:：]\\s*(.*)$`, 'i');
const STRANGE = new RegExp(`^(?:${MARK})?(\\p{Lu}[\\p{L}’']*(?: [\\p{L}’']+){0,2})\\s*[:：]\\s*\\S`, 'u'); // "Population: 900"
const LISTED = /^[-–—*•+]\s/;
const CUT = /:(?:\s+|$)|：\s*/;
const FENCE = /^(?:```|~~~)/;
const RULE = /^([-*_=])(?:\s*\1){2,}$/;
const SENTENCE = /(?<!\b(?:St|Mt|Ft|Dr|Mr|Mrs))[.!?;…](?:\s|$)/;
// Headings of what an answer holds beside its pieces: "Routes", "Secrets I kept out", "Region to add first". ("Secrets of the Deep" is a name.)
const ASIDE = /^(?:(?:the|my|new|some|for)\s+)*(?:routes?|secrets?|regions?|realms?|keys|notes|remarks?|comments?|summary|plan|(?:(?:first|second|next|last)\s+)?message|(?:message|step)\s+(?:\d+|one|two|three))(?:\s*\(.*\)|,?\s+(?:to|for|i|you|we|that|which|not|kept|left|held|only)\s.*)?$|^(?:(?:what|things)\s+)?(?:i\s+)?(?:kept|left|held)\s+(?:out|back)\b/i;
// A list for the reader that stands in a piece's own text: "Secrets I kept out of the notes: …".
const KEPT = /\bsecrets?\s+(?:that\s+)?i(?:\s+have|['’]ve)?\s+(?:kept|left|held)\b/i;
// The same for what real regions may well stand under.
const CHAPTER = /^(?:(?:the|my|new|some)\s+)*(?:regions?|realms?)$/i;
// What an AI chat says before its answer: "Here is the text: …", "Sure! …".
const INTRO = /^(?:[Hh]ere(?:['’]s| is| are)\s|[Bb]elow (?:is|are)\s|[Aa]s (?:you )?(?:asked|requested)\b|(?:[Ss]ure|[Cc]ertainly|[Oo]f course|[Oo]kay|OK|[Gg]reat|[Aa]lright)[,!.:])/;
// How a paragraph goes on with what was said ("Its trouble: …"), where a name would not start.
const GOES_ON = /^(?:its|their|his|her|it|they|he|she|this|that|these|those|but|and|or|also|so|yet|still|now|today|what|who|why|how|when|where|since|because|some|most|many|nobody|everyone)(?=\s|$)/i;

/** What "Copy the format" copies, for any AI chat: a blank block and the rules. AI-README.md holds the same text (tests/scripts/ai-readme-examples.test.js). */
export const PASTE_FORMAT = `Answer in this format, as plain text. One piece per block, an empty line between blocks and none inside a block.

Name of the place
Kind: town
Region: The region it is in
Near: A place it lies near
Note: What it is, then the one thing a visitor would notice. One line, 60 to 160 characters.
Cheap: two to five goods, with commas between
Dear: two to five goods, with commas between
Lore: One paragraph that goes deeper than the note: who rules, what it lives on, its trouble. 350 to 550 characters for a town, 700 to 1,300 for a city.

Name of a dungeon or a wild place
Kind: dungeon
Region: The region it is in
Note: As above.
Beasts: two to five kinds of creature, with commas between

Name of a guild, person, custom or unusual creature: Its lore, in one paragraph.

Rules:
- The first line is the name alone, as the story would say it. Every other line is optional, in any order.
- Kind and Region must be ones my pack has. They are needed for a new place; leave them out for a place my pack already has.
- "Near" may be "At: 12, 30" instead: x to the east, y to the north, in map units.
- Cheap and Dear: plain goods, at most 8 each. Leave both out where the place is like the rest of its region.
- Beasts: names like "dire wolves", at most 8. Never for a town or a part of one. They are examples for the narrator, not a limit. A dungeon or a strange site needs its own; any other wild place only where it differs from its region.
- For a whole region, write a block with the region's name (its id, if a place has the same name) and only Cheap, Dear and Beasts. Its Cheap and Dear hold for its towns, its Beasts for its open country: woods, roads, passes, marshes, ruins.
- Note and Lore hold no secrets: the narrator tells them to anyone.
- No headings, lists, bold text or remarks. Routes, secrets, a region to add and anything else for me go in a separate message.`;

const plain = line => line.replace(/\*\*|__/g, '').replace(/^#{1,6}\s+/, '').replace(/^((?:[-–—*•+]|\d{1,3}[.)])\s+)?([*_])(?=\S)([^*_]+)\2(?=$|\s*[:：])/, '$1$3')
    .replace(/^((?:[-–—*•+]|\d{1,3}[.)])\s+)?([*_])(?=\S)([^*_]+[:：])\2/, '$1$3').trim();

// Why `text` cannot be a block's name, or ''.
function notName(text) {
    if (!/[\p{L}\p{N}]/u.test(text)) return 'It has no name at its start.';
    if (text.length > NAME_CHARS || text.split(/\s+/).length > NAME_WORDS || SENTENCE.test(text)) return 'Its first line reads as a sentence, not as a name. If it goes on with the block above, take out the empty line between them.';
    if (text.includes('@')) return 'A name may not hold “@”.';
    return '';
}

// A block's first line as `{ name, rest }` (`rest`: the lore after ": ") or `{ why }`.
function heading(line, known) {
    const label = LABELLED.exec(line);
    if (label && LABELS[label[1].toLowerCase()] !== 'name') return { why: `It starts with “${label[1]}:”. Put the name on a line of its own above it.` };
    const text = (label ? label[2] : MARKED.exec(line)?.[2] ?? line).trim();
    if (known(text)) return { name: text, rest: '' };
    const cut = CUT.exec(text);
    const name = (cut ? text.slice(0, cut.index) : text).trim();
    const why = notName(name);
    return why ? { why } : { name, rest: cut ? text.slice(cut.index + cut[0].length).trim() : '' };
}

// A list keeps its lines (in lore only a bulleted one); anything else is one paragraph, as the writer's window may have folded it. `column`: goods
// or beasts that start under their label, a line each, so a line with no bullet is one too (not where they have commas: that is a folded line).
const joined = (before, line, field, column = false) => {
    if (!before) return line;
    const own = LISTS.includes(field) ? MARKED.test(line) || (column && !/[,;，；、]\s*\S/.test(before)) : LISTED.test(line);
    return `${before}${own ? '\n' : ' '}${line}`;
};

function readBlock(lines, known) {
    const head = heading(lines[0], known);
    if (head.why) return head;
    const block = { name: head.name, fields: head.rest ? { lore: head.rest } : {}, twice: [], strange: [] };
    let at = 'lore', column = false;
    for (const line of lines.slice(1)) {
        const label = LABELLED.exec(line);
        const key = label ? LABELS[label[1].toLowerCase()] : null;
        if (!key || key === 'name') {
            at = RUNS_ON.includes(at) ? at : 'lore';
            const odd = STRANGE.exec(line);
            if (odd) block.strange.push({ label: odd[1], field: at });
            block.fields[at] = joined(block.fields[at], line, at, column);
            continue;
        }
        at = key;
        const value = label[2].trim();
        column = !value;
        if (!value) continue;
        if (block.fields[key] === undefined) block.fields[key] = value;
        else if (key === 'lore') block.fields.lore = joined(block.fields.lore, value);
        else block.twice.push(label[1]);
    }
    if (!Object.keys(block.fields).length) return { name: head.name, bare: true, why: 'It is only a name. Write its lore after it, or lines like “Note:” under it.' };
    return { ...block, ended: at };
}

// The text cut where a block ends: an empty line, a code fence, a ruled line. A part is `{ lines, raw, outside }`: its lines without their marks, as
// they were typed, and whether it stands beside a code block.
function partsOf(text) {
    const rows = text.split('\n').map(raw => ({ raw, line: raw.replace(/^(?:\s*>)+/, '').trim() }));
    const fences = rows.map(({ line }, n) => (FENCE.test(line) ? n : -1)).filter(n => n >= 0);
    const size = list => list.reduce((sum, { line }) => sum + line.length, 0);
    // (one fence alone with the text before it: the copy began inside the code block)
    let inside = fences.length % 2 === 1 && /^\W+$/.test(rows[fences[0]].line) && size(rows.slice(0, fences[0])) > size(rows.slice(fences[0]));
    const parts = [];
    let open = null;
    for (const { raw, line } of rows) {
        const clean = plain(line);
        if (FENCE.test(line)) { inside = !inside; open = null; } else if (!clean || RULE.test(line)) open = null;
        else { if (!open) parts.push(open = { lines: [], raw: [], outside: fences.length > 0 && !inside }); open.lines.push(clean); open.raw.push(raw); }
    }
    // (a small code block beside a longer answer is a part of it, not the answer)
    const long = beside => parts.filter(({ outside }) => outside === beside).reduce((sum, { lines }) => sum + lines.join('').length, 0);
    return long(false) > long(true) ? parts : parts.map(part => ({ ...part, outside: false }));
}

// What an AI chat says right above the first name, as a part of its own.
const withoutIntro = known => part => {
    const { lines, raw } = part;
    if (lines.length < 2 || known(lines[0]) || !INTRO.test(lines[0]) || heading(lines[1], known).why) return [part];
    return [{ ...part, lines: lines.slice(0, 1), raw: raw.slice(0, 1) }, { ...part, lines: lines.slice(1), raw: raw.slice(1) }];
};

// A part whose pieces have no empty line between them: "1. Alpha: …" and "2. Beta: …", or a second "Name:".
function piecesOf(part) {
    const { lines } = part;
    const isName = line => LABELS[LABELLED.exec(line)?.[1].toLowerCase()] === 'name';
    const numbered = line => /^\d/.test(line);
    const small = text => /^\p{Ll}/u.test(text) && !/\s\p{Lu}/u.test(text.split(CUT)[0]);
    const labelOf = line => LABELS[LABELLED.exec(line)?.[1].toLowerCase()];
    const dotted = lines.length > 1 && MARKED.test(lines[1]) && LABELLED.test(lines[1]); // each line of a place has its bullet
    // `given`: the labels of the piece so far; `list`: it is in a list of goods or beasts that started under its label.
    const opens = (line, next, { given, list }) => {
        if (LABELLED.test(lines[0])) return isName(lines[0]) && isName(line);
        const text = MARKED.exec(line)?.[2];
        if (!text || !MARKED.test(lines[0]) || numbered(line) !== numbered(lines[0]) || LABELLED.test(line)) return false;
        if (small(text) && !small(MARKED.exec(lines[0])[2])) return false; // "- Inn of Eels: it has", "- a bar: long"
        const cut = CUT.exec(text);
        if (notName(cut ? text.slice(0, cut.index).trim() : text)) return false;
        return cut ? !dotted : LABELLED.test(next ?? '') && (!(dotted || list) || given.has(labelOf(next)));
    };
    const out = [];
    let so = null;
    lines.forEach((line, n) => {
        if (!n || opens(line, lines[n + 1], so)) { out.push({ ...part, lines: [], raw: [] }); so = { given: new Set(), list: false }; }
        const label = labelOf(line);
        if (label) { so.given.add(label); so.list = LISTS.includes(label) && !LABELLED.exec(line)[2].trim(); }
        out.at(-1).lines.push(line);
        out.at(-1).raw.push(part.raw[n]);
    });
    return out;
}

// A name alone with its labelled lines in the next part, as a heading with an empty line or a ruled line under it leaves them.
function withHeadings(parts, known) {
    const out = [];
    for (const part of parts) {
        const last = out.at(-1);
        const label = LABELLED.exec(part.lines[0]);
        const head = last?.lines.length === 1 && label && label[1].toLowerCase() !== 'name' && !CUT.test(last.lines[0]) ? heading(last.lines[0], known) : null;
        if (head?.name && !ASIDE.test(head.name)) Object.assign(last, { lines: [...last.lines, ...part.lines], raw: [...last.raw, ...part.raw], outside: part.outside });
        else out.push(part);
    }
    return out;
}

// "Its trouble", "Trouble", "The trouble"; with a capital further on it is a name ("The Guild", "Night Watch", "Her Majesty's Fleet").
const goesOn = name => !/\s\p{Lu}/u.test(name) && (GOES_ON.test(name) || everyday(name));
const everyday = name => keyOf(name).split(' ').every(word => COMMON_WORDS.has(word));

// Why a piece that is lore alone may be no piece of the world, or ''. `aside`: its own name reads as a heading; `under`: the heading of an aside it follows; `before`: the block above it.
function doubtOf(block, { aside, under, outside, before, known }) {
    if (Object.keys(block.fields).some(field => field !== 'lore')) return '';
    if (aside) return `“${block.name}” reads as a heading for you, so this may not be for the story. Tick it only if it is.`;
    if (under) return `It stands under “${under}”, so it may not be for the story. Tick it only if it is.`;
    if (KEPT.test(block.fields.lore ?? '')) return 'It holds secrets kept out for you, so it may not be for the story. Tick it only if it is.';
    if (outside) return 'It stands outside the code block, so it may be a remark. Tick it if it is lore.';
    if (!known(block.name) && before?.ended === 'lore' && goesOn(block.name)) return `It may belong to the lore of “${before.name}” above: then take out the empty line between them. Tick it if “${block.name}” is a name.`;
    return '';
}

/**
 * Pasted `text` → `{ blocks, unused }`. A block is `{ name, fields, twice, strange, doubt, raw, n }`: `fields` holds what it gives of `kind, region, at, near,
 * note, makes, lacks, beasts, lore` as written, `twice` the labels given a second time (the first one counts), `strange` the lines that start like a
 * label the format does not have (`{ label, field }`: the field they went into), `doubt` why it may be no piece ('' mostly), `raw` its lines as typed
 * and `n` its place in the text. `unused` is `[{ text, why, raw, n }]`: its first words and the reason in words. `known(name)` says that a whole first
 * line is a name the pack has (a title that holds ": ").
 */
export function readPaste(text, known = () => false) {
    const blocks = [], unused = [], seen = new Set();
    let under = '', before = null;
    const parts = withHeadings(partsOf(String(text ?? '').replace(/\r\n?/g, '\n')).flatMap(withoutIntro(known)), known).flatMap(piecesOf);
    for (const [n, { lines, raw: typed, outside }] of parts.entries()) {
        const raw = typed.join('\n');
        const made = readBlock(lines, known);
        const drop = why => { unused.push({ text: lines[0].length > 80 ? `${lines[0].slice(0, 80).trim()}…` : lines[0], why, raw, n }); before = null; };
        const aside = Boolean(made.name) && ASIDE.test(made.name) && !known(made.name);
        if (made.bare) under = aside && !CHAPTER.test(made.name) ? made.name : ''; // what stands under a heading, up to the next one
        if (INTRO.test(lines[0]) && !known(lines[0]) && !Object.keys(made.fields ?? {}).some(field => field !== 'lore')) drop('It reads as a word to you, not as a piece.');
        else if (made.bare && aside) drop(`“${made.name}” reads as a heading for you, not as a piece of lore. Put routes and regions in under Places & routes. If it is lore, write its text after it.`);
        else if (made.why) drop(made.why);
        else if (seen.has(keyOf(made.name))) drop(`“${made.name}” is in the text twice. Put both in one block.`);
        else {
            if (Object.keys(made.fields).some(field => field !== 'lore')) under = '';
            const { ended, ...block } = made;
            seen.add(keyOf(made.name));
            blocks.push({ ...block, doubt: doubtOf(made, { aside, under, outside, before, known }), raw, n });
            before = { name: made.name, ended };
        }
    }
    return { blocks, unused };
}
