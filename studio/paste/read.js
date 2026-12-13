// The job: reading pasted text as pieces of lore and places. Pure: text in, blocks out; nothing here knows the pack (studio/paste/plan.js does).
//
// The format, which AI-README.md ("The paste format") says in the same words: one piece per block, an empty line between blocks. A block starts
// with its name: alone on the first line, or before ": " with its lore after it. Lines that start with a label (LABELS, in any order, capitals or
// not) give a place's parts. A line with no label goes on with the note, the goods, the beasts or the lore above it, and is lore after the name or a
// one-line label. Marks an AI chat adds around them (**, #, "- " before a label, code fences) are dropped.

const LABELS = { name: 'name', kind: 'kind', region: 'region', at: 'at', near: 'near', note: 'note', lore: 'lore',
    cheap: 'makes', 'cheap here': 'makes', makes: 'makes', dear: 'lacks', 'dear here': 'lacks', lacks: 'lacks',
    beasts: 'beasts', 'beasts here': 'beasts', 'beasts in the wild': 'beasts' };
const RUNS_ON = ['note', 'makes', 'lacks', 'beasts', 'lore'];
const NAME_CHARS = 80;
const NAME_WORDS = 10;
const LABELLED = new RegExp(`^(?:[-*•]\\s+)?(${Object.keys(LABELS).sort((a, b) => b.length - a.length).join('|')})\\s*:\\s*(.*)$`, 'i');
const SENTENCE = /(?<!\b(?:St|Mt|Ft|Dr|Mr|Mrs))[.!?;…](?:\s|$)/;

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
- For a whole region, write a block with the region's name and only Cheap, Dear and Beasts. Its Cheap and Dear hold for its towns, its Beasts for its open country: woods, roads, passes, marshes, ruins.
- Note and Lore hold no secrets: the narrator tells them to anyone.
- No headings, lists, bold text or remarks.`;

const plain = line => line.replace(/\*\*|__/g, '').replace(/^#{1,6}\s+/, '').trim();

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
    const text = (label ? label[2] : line.replace(/^(?:[-*•]|\d{1,3}[.)])\s+/, '')).trim();
    if (known(text)) return { name: text, rest: '' };
    const cut = /:(?:\s+|$)/.exec(text);
    const name = (cut ? text.slice(0, cut.index) : text).trim();
    const why = notName(name);
    return why ? { why } : { name, rest: cut ? text.slice(cut.index + cut[0].length).trim() : '' };
}

// A list inside lore keeps its lines; anything else is one paragraph, as the writer's window may have folded it.
const joined = (before, line) => (before ? `${before}${/^[-*•]\s/.test(line) ? '\n' : ' '}${line}` : line);

function readBlock(lines, known) {
    const head = heading(lines[0], known);
    if (head.why) return head;
    const block = { name: head.name, fields: head.rest ? { lore: head.rest } : {}, twice: [] };
    let at = 'lore';
    for (const line of lines.slice(1)) {
        const label = LABELLED.exec(line);
        const key = label ? LABELS[label[1].toLowerCase()] : null;
        if (!key || key === 'name') { at = RUNS_ON.includes(at) ? at : 'lore'; block.fields[at] = joined(block.fields[at], line); continue; }
        at = key;
        const value = label[2].trim();
        if (!value) continue;
        if (block.fields[key] === undefined) block.fields[key] = value;
        else if (key === 'lore') block.fields.lore = joined(block.fields.lore, value);
        else block.twice.push(label[1]);
    }
    return Object.keys(block.fields).length ? block : { why: 'It is only a name. Write its lore after it, or lines like “Note:” under it.' };
}

/**
 * Pasted `text` → `{ blocks, unused }`. A block is `{ name, fields, twice }`: `fields` holds what it gives of `kind, region, at, near, note, makes, lacks,
 * beasts, lore` as written, `twice` the labels given a second time (the first one counts). `unused` is `[{ text, why }]`: its first words and the reason in words.
 * `known(name)` says that a whole first line is a name the pack has (a title that holds ": ").
 */
export function readPaste(text, known = () => false) {
    const blocks = [], unused = [], seen = new Set();
    for (const part of String(text ?? '').replace(/\r\n?/g, '\n').split(/\n[^\S\n]*\n/)) {
        const lines = part.split('\n').filter(line => !/^\s*```/.test(line)).map(plain).filter(Boolean);
        if (!lines.length || lines.every(line => /^[-*_=]{3,}$/.test(line))) continue;
        const made = readBlock(lines, known);
        const key = made.name?.toLowerCase();
        const why = made.why ?? (seen.has(key) ? `“${made.name}” is in the text twice. Put both in one block.` : '');
        if (why) unused.push({ text: lines[0].length > 80 ? `${lines[0].slice(0, 80).trim()}…` : lines[0], why });
        else { seen.add(key); blocks.push(made); }
    }
    return { blocks, unused };
}
