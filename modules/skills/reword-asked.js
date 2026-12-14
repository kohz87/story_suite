// Whether the reader's message asks for a skill's new name or new words, each on its own: "rename Mori to Soul Grasp" never changes the description they
// wrote, and "reword Mori" never its name. A message out of character (OOC, or all in brackets) is taken at its word more easily than one in play. Pure.

const fold = text => ` ${String(text ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;
// (written without spaces between words: found anywhere)
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const OOC = /(?:^|[^\p{L}])ooc(?:$|[^\p{L}])|^\s*(?:\(.*\)|\[.*\])\s*$/isu;

const NAME_ASKED = / (?:re ?name[ds]?|renaming|new name|called|call it) /;
const NAME_ASKED_OOC = / (?:names?|named|naming|call|title[ds]?) /;
const WORDS_ASKED = / (?:re ?word(?:ed|ing)?|wording|re ?writ(?:e|ten|ing)|re ?phrase[ds]?|redefine[ds]?|re ?describe[ds]?|descriptions?|desc|update[ds]?|rework(?:ed)?|change[ds]?) /;
const WORDS_ASKED_OOC = / (?:describe[ds]?|text|words?|works?|does|should|make|making|tweak(?:ed)?|fix(?:ed)?|modif(?:y|ied)|revise[ds]?|adjust(?:ed)?|edit(?:ed)?|correct(?:ed)?|clarif(?:y|ied)|shorten(?:ed)?|only|instead|now) /;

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
    const gives = next !== undefined && has(said, next);
    const names = [row.name, ...(row.was ?? [])];
    const meant = ooc || names.some(name => has(said, name)) || (gives && NAME_ASKED.test(said));
    if (!meant) return { name: false, description: false };
    const wantsName = NAME_ASKED.test(said) || (ooc && NAME_ASKED_OOC.test(said));
    const wantsWords = WORDS_ASKED.test(said) || (ooc && WORDS_ASKED_OOC.test(said));
    const other = next !== undefined && fold(next) !== fold(row.name);
    return {
        name: next !== undefined && ((gives && (other || wantsName)) || wantsName || (ooc && !wantsWords)),
        // (a skill with no description yet may be given one with its new name)
        description: description !== undefined && (wantsWords || shared(said, description, [...names, next].map(fold).join('')) >= 2 || (!row.description && (wantsName || gives))),
    };
}
