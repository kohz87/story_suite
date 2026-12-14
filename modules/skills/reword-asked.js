// Whether the reader's message asks for a skill's new name or new words, each on its own: "rename Mori to Soul Grasp" never changes the description they
// wrote, and "reword Mori" never its name. Out of character (OOC, or all in brackets) a message is taken at its word more easily than one in play. When in
// doubt the description stays: the narrator is told nothing of it and would make one up. Pure.

const fold = text => ` ${String(text ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;
// (written without spaces between words: found anywhere)
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const OOC = /(?:^|[^\p{L}])ooc(?:$|[^\p{L}])|^\s*(?:\(.*\)|\[.*\])\s*$/isu;
const QUESTION = / (?:what|whats|which|how|who|why|when|where) /;

const ABOUT_NAME = / (?:re ?name[ds]?|renaming|names?|named|naming|called|call|title[ds]?) /;
const NAME_ASKED = / (?:re ?name[ds]?|renaming|(?:change|changing|give|pick|choose|find|want|need|update|use|new|better|other|different)(?: [^ ]+){0,6}? name) /;
const WORDS = '(?:descriptions?|desc|words|wording|text)';
// An open request for new words: "reword it", "update the description", "new description"
const WORDS_ASKED = new RegExp(` (?:re ?word(?:ed|ing)?|re ?writ(?:e|ten|ing)|re ?phrase[ds]?|redefine[ds]?|re ?describe[ds]?|(?:change|changing|update|updating|edit|fix|correct|shorten|adjust|revise|improve|replace|set|give|write)(?: (?!names? )[^ ]+){0,4}? (?:descriptions?|desc|wording)(?! myself)|(?:new|better) (?:descriptions?|desc|wording)(?! i )|${WORDS} (?:to|should|is now)) `);
// Looser words, which count only when the name is not what is talked about
const CHANGE = / (?:update[ds]?|rework(?:ed)?|change[ds]?|tweak(?:ed)?|revise[ds]?|modif(?:y|ied)) /;
const CHANGE_OOC = / (?:describe[ds]?|should|make|fix(?:ed)?|adjust(?:ed)?|edit(?:ed)?|correct(?:ed)?|clarif(?:y|ied)|shorten(?:ed)?|only|instead|now) /;
// "keep the description", "the description stays the same", "don't rename it", "only the name"
const NO = '(?:keep(?:ing)?|leave|leaving|do not|don t|dont|never|without|not|no need|no new|no change)';
const FINE = '(?:stays?|remains?|same|fine|good|ok|okay|alone|unchanged|as is|as it is|as it was)';
const kept = word => new RegExp(` (?:${NO}(?: [^ ]+){0,5}? ${word}|same ${word}|${word}(?: (?!re ?name |name )[^ ]+){0,3}? ${FINE}) `);
const WORDS_KEPT = [kept(`(?:${WORDS}|re ?word|re ?write|describe)`), / (?:only|just) (?:the |its |my )?(?:name|rename) /];
const NAME_KEPT = [kept('(?:name|re ?name)'), new RegExp(` (?:only|just) (?:the |its |my )?(?:${WORDS}|re ?word) `)];

const has = (said, text) => {
    const word = fold(text);
    if (!word.trim()) return false;
    return UNSPACED.test(word) ? said.replaceAll(' ', '').includes(word.replaceAll(' ', '')) : said.includes(word) || said.includes(` ${word.replaceAll(' ', '')} `);
};

/** → `{ name, description }`, whether `message` asks for the new name `next` and the new `description` of the skill `row`. */
export function rewordAsked(message, row, { next, description } = {}) {
    const said = fold(message);
    const ooc = OOC.test(String(message ?? '')) && !QUESTION.test(said);
    const gives = next !== undefined && fold(next) !== fold(row.name) && has(said, next);
    const named = [row.name, ...(row.was ?? [])].some(name => has(said, name));
    const asksName = (named || ooc || gives) && NAME_ASKED.test(said);
    const nameKept = NAME_KEPT.some(words => words.test(said));
    const asksWords = named && (WORDS_ASKED.test(said) || (!gives && (nameKept || !ABOUT_NAME.test(said)) && (CHANGE.test(said) || (ooc && CHANGE_OOC.test(said)))));
    // (out of character with neither said, "yes, the second one": a name the narrator offered before)
    const name = next !== undefined && !nameKept && ((gives && named) || asksName || (ooc && !asksWords));
    // (a skill with no description yet may be given one with its new name)
    return { name, description: description !== undefined && !WORDS_KEPT.some(words => words.test(said)) && (asksWords || (!row.description && name)) };
}
