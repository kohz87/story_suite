// Who a reply may have killed without saying so: a living person named in the same sentence as a death word, in the story or its
// story lines, when the reply wrote no line for them at all (a `~ npc` or `+ npc` line of theirs says they are still about). Pure: no state, no model.
import { stripBlock, withoutReasoning } from '../../../core/capture.js';

// Death words and phrases (owner, 16 Dec: deaths the narrator showed but wrote no died line for). Wide on purpose: the check asks the model before marking anyone.
const DEATH = /\b(died|dies|killed|slain|murdered|strangled|throttled|drowned|executed|beheaded|hanged|hanging from|found hanging|snuffed|corpses?|stone-dead|lifeless|last breath|found (?:\w+ ){0,4}?(?:dead|cold|hanging|stiff)|(?:lies|lay|lying|fell|falls|drops|dropped|is|was|are|were|lie|left|now|already) dead|dead (?:man|woman|body|men|women)|turns? up (?:dead|cold)|neck (?:snapped|broken)|broken neck|perish(?:ed|es)?|slaughtered|severed head|bled out|burn(?:s|ed)? to death|cold in the ground|dragged stiff)\b/i;
// The story lines whose text tells what happened (a world event, a hook, a beat): read like the story.
const TOLD = /^[!+~-]\s*(?:beat|hook|agenda|event|world|news)\b/i;
const WROTE = /^[~+]\s*npc\s+([^|\n]+?)\s*(?:\||$)/i;
export const MAX_PEOPLE = 8;
const MAX_SENTENCES = 3;
const MAX_SENTENCE = 400;

const fold = text => String(text ?? '').trim().toLocaleLowerCase();
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The reply's sentences: its story (no change block, no closed reasoning) and the story lines' text.
function sentencesOf(mes, written) {
    const story = stripBlock(withoutReasoning(String(mes ?? ''))).replace(/<!--[\s\S]*?-->/g, ' ');
    const told = written.filter(line => TOLD.test(line)).join('\n');
    return `${story}\n${told}`.split(/(?<=[.!?]["”’]?)\s+|\n+/).map(text => text.trim()).filter(Boolean);
}

/**
 * The people `mes` (a reply as stored) may show dead with no line about them: [{ id, name, sentences }] (at most MAX_PEOPLE, MAX_SENTENCES each, cut to MAX_SENTENCE).
 * `people`: people.list rows ({ id, name, aliases, lifeState }); the dead are skipped. `written`: the raw change lines the reply's capture read.
 * A person is matched by full name, an alias, or one word of the name (3+ letters) no other person shares.
 */
export function deathFlags(mes, people, written = []) {
    const lines = (Array.isArray(written) ? written : []).map(line => String(line ?? '').trim());
    const wrote = new Set(lines.map(line => line.match(WROTE)?.[1]).filter(Boolean).map(fold));
    const rows = (Array.isArray(people) ? people : []).filter(row => row && typeof row.name === 'string' && row.name.trim() && typeof row.id === 'string');
    const words = new Map();
    for (const row of rows) for (const word of new Set(row.name.split(/\s+/).filter(part => part.length >= 3).map(fold))) words.set(word, (words.get(word) ?? 0) + 1);
    const sentences = sentencesOf(mes, lines).filter(text => DEATH.test(text));
    if (!sentences.length) return [];
    const out = [];
    for (const row of rows) {
        if (row.lifeState === 'deceased') continue;
        const aliases = (Array.isArray(row.aliases) ? row.aliases : []).filter(alias => typeof alias === 'string' && alias.trim().length >= 3);
        if ([row.name, ...aliases].some(name => wrote.has(fold(name)))) continue;
        const keys = [row.name, ...aliases, ...row.name.split(/\s+/).filter(part => part.length >= 3 && words.get(fold(part)) === 1)];
        const named = new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...new Set(keys)].map(escape).join('|')})(?![\\p{L}\\p{N}])`, 'u');
        const hits = sentences.filter(text => named.test(text)).slice(0, MAX_SENTENCES).map(text => (text.length > MAX_SENTENCE ? `${text.slice(0, MAX_SENTENCE - 1)}…` : text));
        if (hits.length) out.push({ id: row.id, name: row.name.trim(), sentences: hits });
        if (out.length >= MAX_PEOPLE) break;
    }
    return out;
}
