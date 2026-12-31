// The tracking model's look at items and mounts while it keeps them (host setting `trackerItems`): what it is told after the reply, with everything the party has and where it lies.

const LIST_LIMIT = 20000;
// (a long list keeps every thing and shortens the notes)
const NOTE_CHARS = [140, 60, 0];

const flat = text => String(text ?? '').replace(/\s+/g, ' ').trim();
const lies = row => (row.at === 'carried' ? '' : row.at === 'worn' ? 'worn' : row.at === 'mount' ? `on ${row.where}` : row.at === 'place' ? `left at ${row.where}` : `in ${row.where}`);
const thing = (row, noteChars) => {
    const more = [row.owner ? `${row.owner}'s` : '', lies(row), row.kind === 'supply' ? 'supply' : '', flat(row.note).slice(0, noteChars)].filter(Boolean).join('; ');
    return `${flat(row.name)} x${row.qty}${more ? ` (${more})` : ''}`;
};
const mount = row => `${flat(row.name)} (${[row.kind, row.where, row.condition].map(flat).filter(Boolean).join('; ')})`;

// Every row, its note as long as the room allows; without notes still too long: as many whole lines as fit, then how many are not shown.
function fit(rows) {
    const sizes = NOTE_CHARS.map(chars => rows.map(row => thing(row, chars)));
    const lines = sizes.find(list => list.join('\n').length < LIST_LIMIT) ?? sizes.at(-1);
    const out = [];
    let room = LIST_LIMIT;
    for (const line of lines) {
        if (line.length + 1 > room) break;
        out.push(line);
        room -= line.length + 1;
    }
    return out.length < lines.length ? [...out, `(and ${lines.length - out.length} more, not shown)`] : out;
}

/** The ask, after the reply. `bag`: { here, began, bags, rows, stands, kept } (core/runtime-parts/bag-rows.js, `all`). */
export function thingsPrompt(bag) {
    return [
        'Then the items and mounts of {{user}} and those travelling along. Nobody else records them: write the item and mount lines for all the reply shows gained, bought, given, taken off or put on, used up, lost, broken, moved, stored, loaded or left behind.',
        '- A listed thing keeps its name exactly as listed. + item is for a new thing, or for more of a listed one that the reply gives; never for one that is only seen, used or talked of.',
        '- When the reply remakes a listed thing into another (a bow rebuilt around a steel core), it is the same thing: ~ item Listed name | name: its new short name | desc: what it is now, in one sentence. Without a new name, a thing that no longer is what it was still gets the new desc: that way.',
        '- A kit, a set, or small parts got together for one use are one item with a short name, its parts and their counts in note:. When some of it is used, change that note. A part gets a line of its own only when it is listed on its own already.',
        '- Count in pieces. When the reply shows a meal, a camp, travel by day or a treated wound, take what it used from the listed supplies with - item Name | qty: how many.',
        '- When all that is on a cart, in a bag or at a place is moved, write a line for each thing that was there. An animal or cart left somewhere gets a ~ mount line with where:, and what it carries stays on it.',
        ...(bag.began ? [`- The reply set out from ${flat(bag.began)}: what was packed or taken along there, also before leaving, is + item Name | qty: how many | from: the place the list has for it, never a new thing.`] : []),
        '- After left at: or from: write the Place below exactly as given, or a place the list has; a corner of it (a loft, a kitchen) goes in the note.',
        '- weight: of a new thing goes by its real weight when that is told: about 1 for every 10 lb or 5 kg of one piece, so a 50 lb sack is 5 and a 300 lb anvil 30.',
        '- A note never tells another count than the qty. What the reply finishes, eats up or empties out is a - item line for all that is left, not a note.',
        '- Coins are recorded already: never write a coin line. A coin line under "Already recorded" says something was paid for: write what was bought when the reply shows it.',
        '- Only what happens in this reply: nothing planned, offered, remembered or already as the list has it. When nothing changed, write no item or mount line.',
        `Place: ${flat(bag.here) || 'unknown'}. Bags: ${bag.bags.map(flat).join(', ') || 'none'}.`,
        `Mounts and carts: ${(bag.stands ?? []).map(mount).join(', ') || 'none'}.`,
        ...(bag.kept ?? []).map(person => `${flat(person.name)}'s own: ${person.things.map(flat).join(', ')}.`),
        `Things:\n${fit(bag.rows).join('\n') || 'none'}`,
    ].join('\n');
}
