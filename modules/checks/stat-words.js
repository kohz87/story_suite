// The seven stats a check can use, and the stat a check's words suggest when the line names none (a written stat name always wins).
// Anything the words do not match is WIS, as luck was before the fixed stat table. Pure.

export const STATS = Object.freeze(['STR', 'VIT', 'AGI', 'DEX', 'INT', 'WIS', 'CHA']);

// Words -> the stat that answers them, first match wins.
const STAT_WORDS = [
    ['STR', /\b(?:athletic\w*|strength|str|climb\w*|lift\w*|force\w*|break\w*|smash\w*|push\w*|pull\w*|swim\w*|grapple\w*|wrestl\w*|carry\w*|bend\w*)\b/],
    ['VIT', /\b(?:endur\w*|vit|vitality|constitution|resist\w*|stamina|toughness|fortitude|surviv\w*|hold (?:out|breath)|drink\w*|march\w*)\b/],
    ['AGI', /\b(?:acrobat\w*|agi|agility|dodg\w*|balanc\w*|tumbl\w*|jump\w*|leap\w*|run\w*|chase\w*|reflex\w*|escape\w*|evad\w*)\b/],
    ['DEX', /\b(?:stealth\w*|dex|dexterity|sneak\w*|hide|hiding|lock\w*|pick\w*|sleight\w*|aim\w*|throw\w*|craft\w*|disarm\w*|pickpocket\w*|thiev\w*|ride|riding)\b/],
    ['INT', /\b(?:int|intelligence|lore|arcan\w*|knowledge|history|investigat\w*|search\w*|study\w*|recall\w*|decipher\w*|magic|medicine|heal\w*|notice\w*|percept\w*|spot\w*|track\w*|insight\w*)\b/],
    ['CHA', /\b(?:cha|charisma|persua\w*|decept\w*|deceiv\w*|lie|lying|bluff\w*|intimidat\w*|charm\w*|haggl\w*|barter\w*|perform\w*|negotiat\w*|convinc\w*|seduc\w*|command\w*|lead\w*)\b/],
    ['WIS', /\b(?:wis|wisdom|luk|luck\w*|chance|gambl\w*|fortune|guess\w*|intuit\w*|willpower|will|sense\w*)\b/],
];

/** The stat a check uses: a written stat (any case) when it is one of STATS, else the one the words suggest, else WIS. */
export function statForCheck(words, stat = null) {
    const written = String(stat ?? '').trim().toUpperCase();
    if (STATS.includes(written)) return written;
    const text = String(words ?? '').trim();
    if (STATS.includes(text.toUpperCase())) return text.toUpperCase();
    const padded = ` ${text.toLowerCase()} `;
    return STAT_WORDS.find(([, pattern]) => pattern.test(padded))?.[0] ?? 'WIS';
}
