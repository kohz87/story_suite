// Whether the reader's message asks for a skill's new name or new words, each on its own: "rename Mori to Soul Grasp" never changes the description they
// wrote, and "reword Mori" never its name. A message out of character (OOC, or all in brackets) is taken at its word more easily than one in play. Pure.

const fold = text => ` ${String(text ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;
// (written without spaces between words: found anywhere)
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const OOC = /(?:^|[^\p{L}])ooc(?:$|[^\p{L}])|^\s*(?:\(.*\)|\[.*\])\s*$/isu;

// The name is asked for, the words are asked for; "change", "make it only …" ask for the words when the name is not what is talked about.
const ABOUT_NAME = / (?:re ?name[ds]?|renaming|names?|named|naming|called|call|title[ds]?) /;
const NAME_ASKED = / (?:re ?name[ds]?|renaming|(?:change|changing|give|pick|choose|find|want|need|update|use|new|better|other|different)(?: [^ ]+){0,6}? name) /;
const WORDS_ASKED = / (?:re ?word(?:ed|ing)?|wording|re ?writ(?:e|ten|ing)|re ?phrase[ds]?|redefine[ds]?|(?:re ?)?describe[ds]?|descriptions?|desc) /;
const CHANGE = / (?:update[ds]?|rework(?:ed)?|change[ds]?|tweak(?:ed)?|revise[ds]?|modif(?:y|ied)) /;
const CHANGE_OOC = / (?:text|words?|works?|does|should|make|making|fix(?:ed)?|adjust(?:ed)?|edit(?:ed)?|correct(?:ed)?|clarif(?:y|ied)|shorten(?:ed)?|only|instead|now) /;
// "keep the description", "don't rename it", "only the name"
const LEAVE = '(?:keep(?:ing)?|leave|leaving|(?:do not|don t|dont|never|without|not)(?: (?:change|changing|touch|touching|update|edit|alter|altering))?)(?: (?:the|its|his|her|my|their|old|same|current))*';
const WORDS_KEPT = new RegExp(` (?:${LEAVE} (?:descriptions?|desc|words?|wording|text|rest|re ?word|rewrite|describe)|(?:only|just) (?:the|its|my) name) `);
const NAME_KEPT = new RegExp(` (?:${LEAVE} (?:name|re ?name|call)|(?:only|just) (?:the|its|my) (?:descriptions?|desc|words?|wording|text)) `);

const has = (said, text) => {
    const word = fold(text);
    if (!word.trim()) return false;
    return UNSPACED.test(word) ? said.replaceAll(' ', '').includes(word.replaceAll(' ', '')) : said.includes(word) || said.includes(` ${word.replaceAll(' ', '')} `);
};
// How many of the description's own longer words the message holds (the skill's names left out): the reader gave the words themselves.
const shared = (said, description, names) => new Set(fold(description).trim().split(' ').filter(word => [...word].length >= 4 && !names.includes(` ${word} `) && said.includes(` ${word} `))).size;

/** → `{ name, description }`, whether `message` asks for the new name `next` and the new `description` of the skill `row`. */
export function rewordAsked(message, row, { next, description } = {}) {
    const said = fold(message);
    const ooc = OOC.test(String(message ?? ''));
    const gives = next !== undefined && fold(next) !== fold(row.name) && has(said, next);
    const asksName = NAME_ASKED.test(said);
    const named = [row.name, ...(row.was ?? [])].some(name => has(said, name));
    if (!ooc && !named && !(gives && asksName)) return { name: false, description: false };
    const aboutName = gives || ABOUT_NAME.test(said);
    const asksWords = WORDS_ASKED.test(said) || (!aboutName && (CHANGE.test(said) || (ooc && CHANGE_OOC.test(said))));
    const given = description !== undefined && shared(said, description, [row.name, ...(row.was ?? []), next].map(fold).join('')) >= 2;
    const name = next !== undefined && !NAME_KEPT.test(said) && (gives || asksName || (ooc && (aboutName || !asksWords)));
    return {
        name,
        // (a skill with no description yet may be given one with its new name)
        description: description !== undefined && !WORDS_KEPT.test(said) && (asksWords || given || (!row.description && name)),
    };
}
