// Builds the narrator's note from a reply's dice, bonuses, difficulties and floor.
// Adapted from modules/rpg/cue-parts/offer.js (keep in step when that file changes).

const DEFAULT_DIFFICULTIES = Object.freeze([
    { word: 'trivial', dc: 5 },
    { word: 'easy', dc: 10 },
    { word: 'ordinary', dc: 15 },
    { word: 'hard', dc: 20 },
    { word: 'very hard', dc: 25 },
    { word: 'near impossible', dc: 30 },
]);

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const signed = value => (value >= 0 ? `+${value}` : `${value}`);

function floorOf(value) {
    if (!Number.isInteger(value)) return 0;
    return Math.min(DEFAULT_DIFFICULTIES.length - 1, Math.max(0, value));
}

function difficultiesOf(value) {
    const source = Array.isArray(value) ? value : [];
    return DEFAULT_DIFFICULTIES.map((fallback, at) => {
        const row = isObject(source[at]) ? source[at] : {};
        const word = typeof row.word === 'string' && row.word.trim() ? row.word.trim() : fallback.word;
        const dc = Number.isInteger(row.dc) ? row.dc : fallback.dc;
        return { word, dc };
    });
}

function entriesOf(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(entry => Array.isArray(entry)
        && typeof entry[0] === 'string' && entry[0].trim()
        && Number.isInteger(entry[1]))
        .map(([label, bonus]) => [label.trim(), bonus]);
}

function rowsOf(value) {
    if (!Array.isArray(value)) return [];
    return value.flatMap(row => {
        if (!isObject(row) || typeof row.who !== 'string' || !row.who.trim()) return [];
        const skills = entriesOf(row.bonuses);
        if (!skills.length) return [];
        return [{ who: row.who.trim(), text: `${row.who.trim()}: ${skills.map(([label, bonus]) => `${label} ${signed(bonus)}`).join(', ')}`, skills }];
    });
}

// The companions' bonuses: what each adds to any roll, and what a roll naming a strength or ability of theirs adds (`whole`: the older rule, the whole roll name in a strength).
function companionsOf(value) {
    const rows = (Array.isArray(value) ? value : []).filter(row => isObject(row) && typeof row.who === 'string' && row.who.trim() && Number.isInteger(row.base));
    if (!rows.length) return '';
    const said = rows.map(({ who, base, named, whole }) => {
        const list = (Array.isArray(named) ? named : []).filter(item => typeof item === 'string' && item.trim());
        const how = whole === true ? 'whose whole name is part of' : 'sharing a meaningful word with';
        return `${who.trim()} ${signed(base)}${list.length ? ` (${signed(base + 2)} for a roll ${how}: ${list.join('; ')})` : ''}`;
    });
    return ` Companions: ${said.join('. ')}.`;
}

/** The reply's dice note: rules, difficulty floor (with `why`, what raised it: the live conditions), bonus table and the head the narrator reports. Empty when no dice are present. */
export function diceNote(record) {
    const { list, floor, rows, difficulties, why, companions } = isObject(record) ? record : {};
    const dice = Array.isArray(list) ? list.filter(die => Number.isInteger(die) && die >= 1 && die <= 20) : [];
    if (!dice.length) return '';

    const dc = difficultiesOf(difficulties);
    const floorAt = floorOf(floor);
    const table = rowsOf(rows);
    const first = table[0];
    const example = `? try ${first?.who ?? 'Astra'} | ${first?.skills?.[0]?.[0] ?? 'Obscure'} | ${dc[2].word}`;
    const parts = [
        `Dice for this reply, in order: ${dice.join(', ')}.`,
        `One per attempt that can fail, skipping a moot one: total = die + bonus, against ${dc.map(({ word, dc: value }) => `${word} ${value}`).join(', ')}.`,
        'At the number or over: success; 1–2 short: success at a cost; 3–9 short: failure; 10 or more short: a bad failure. A natural 20 or 1 changes only the telling (well done, clumsy).',
        `Difficulty: with no foes standing your word sets it; while foes stand the code sets it from the strongest (or the group named with against:) and your word is ignored; a live condition adds a step against foes. | edge: +1 (reason) eases a step, -1 hardens, at most 2; no reason, no edge.`,
    ];
    const reasons = (Array.isArray(why) ? why : []).filter(item => typeof item === 'string' && item.trim()).map(item => item.trim());
    if (floorAt > 0) parts.push(`Nothing this reply is easier than ${dc[floorAt].word}${reasons.length ? ` (${reasons.join(', ')})` : ''}.`);
    parts.push(`Bonus: skill rank × 2 (Novice +0 … Legend +12); a stat +0; a skill not on the sheet −3; −2 for each injury on its stat.${table.length ? ` ${table.map(row => row.text).join('. ')}.` : ''}${companionsOf(companions)}`);
    parts.push('Follow each result; no numbers in the story text.');
    parts.push(`Report: ? try Who | skill or stat | difficulty [| against: Group] (Who = the person rolling, by name); e.g. ${example}.`);
    return parts.join(' ');
}
