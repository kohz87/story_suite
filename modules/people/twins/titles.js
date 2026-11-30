// The full stop of a common title ("Dr.", "St.", "dr.Ana") or of a capital initial ("J.") ends no sentence for the twin wordings. NPC State cuts a
// background at every full stop and may then drop some of the pieces, which could leave "Bren and Ana are twins." without the "The wife of Dr." before it.
const TITLES = 'dr mr mrs ms st sr jr lt capt col gen rev prof fr sgt mt maj cmdr adm hon gov sen pres cpl pvt det insp supt mme mlle'.split(' ')
    .map(title => [...title].map(letter => `[${letter}${letter.toUpperCase()}]`).join('')).join('|');
/** The source of a pattern (flag `u`) for such a title or initial with its full stop. */
export const TITLE_DOT = String.raw`(?<![\p{L}])(?:${TITLES}|\p{Lu})\.`;
const ENDS_IN_TITLE = new RegExp(`${TITLE_DOT}$`, 'u');

/** `clauses`, with a cut at a title's full stop closed again where either side speaks of a twin, so the sentence is kept or dropped whole. */
export function joinTwinTitles(clauses) {
    const out = [];
    for (const clause of [...clauses].reverse()) {
        if (out.length && ENDS_IN_TITLE.test(clause) && /twin/iu.test(`${clause} ${out[0]}`)) out[0] = `${clause} ${out[0]}`;
        else out.unshift(clause);
    }
    return out;
}
