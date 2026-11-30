// The job: deciding what Settings › Packs offers for "Make a card from this pack" (on, or off with a reason) and which name a new character
// gets: the name as SillyTavern will keep it, and the first free "Name (2)" when a character has it already. Pure.

const OFF_ERRORS = 'Off: this pack has errors, so no card is made from it.';
const OFF_GREETINGS = 'Off: this pack has no greetings, so a card would have no first message.';

/**
 * `row` = a `packs.list` row of a world pack. → `{ on, note }`: off while the pack has errors (`problem`) or no greetings; on, `note` says
 * what the button makes.
 */
export function cardRowState(row) {
    if (!row || row.problem) return { on: false, note: OFF_ERRORS };
    if (!(row.has?.greetings > 0)) return { on: false, note: OFF_GREETINGS };
    const book = row.counts?.lore > 0 ? ' and the pack’s lorebook' : '';
    return { on: true, note: `A new SillyTavern character with the pack’s card text, its greetings${book}. It has no picture: you can add one in SillyTavern.` };
}

/** The name as SillyTavern's import keeps it (its file-name cleaning, which it also applies to the card's name); '' when nothing is left. */
export function keptName(name) {
    const clean = String(name ?? '').replace(/[/?<>\\:*|"\u0000-\u001f\u0080-\u009f]/g, '').replace(/[. ]+$/, '').trim();
    return /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(clean) ? '' : clean;
}

const same = name => String(name ?? '').trim().toLowerCase();

/** `name`, or the first of "name (2)", "name (3)"… that no name in `taken` is (letter case ignored). */
export function freeName(name, taken = []) {
    const used = new Set(taken.map(same));
    if (!used.has(same(name))) return name;
    let n = 2;
    while (used.has(same(`${name} (${n})`))) n += 1;
    return `${name} (${n})`;
}
