// The ordinary skills a roll may teach (rule mark rollTeaches): whether a check's word is one (never a stat, luck, a save or a long phrase), how it is
// written in the reader's list, and its short description, by the first row below whose words it holds. Pure.

import { MAX_NAME } from './ids.js';
import { cleanText } from './shape.js';

/** One to three words of letters, as the pre-roll's own check line takes them. */
const WORDS = /^\p{L}[\p{L}\p{M}'’-]*(?: \p{L}[\p{L}\p{M}'’-]*){0,2}$/u;
/** Never a skill: a stat or luck, with or without another word; a word that is no skill alone; a save, a test or a check by any name; a phrase about one try ("climb the wall"). */
const NOT_A_SKILL = [
    /(?:^| )(?:str|vit|agi|dex|wis|cha|luk|strength|vitality|agility|dexterity|intelligence|wisdom|charisma|constitution|luck\w*|stat|skill|none)(?: |$)/iu,
    /^(?:con|int|chance|fate|fortune|initiative|attack|defen[cs]e|damage|throw|resist\w*(?: .*)?)$/iu,
    /(?:^| )(?:checks?|rolls?|tests?|tries|try|saves?|saving|saving throw)$/iu,
    / (?:the|a|an|his|her|their|my|your|at|from|for|into|past|under|over|with(?! (?:animals|beasts|spirits)$)) /iu,
];

/** The filler given to a skill no row below names: it says nothing of what the skill covers. */
export const FILLER_DESCRIPTION = 'An everyday skill, learned by doing.';
const DESCRIPTIONS = Object.freeze([
    // (special cases first: another skill's word in them would name them wrongly)
    [/\b(?:magic|magecraft|spell\w*|sorcer\w*)\b/, FILLER_DESCRIPTION],
    [/\b(?:craft\w*|repair\w*|mend\w*|smith\w*|tinker\w*|tann(?:ing|er))\b/, 'Make and mend things by hand.'],
    [/\b(?:archery|bows?)\b/, 'Hit what you aim at with a bow.'],
    [/\b(?:medicine|heal\w*|first aid|surgery)\b/, 'Tend wounds and illness with ordinary means.'],
    [/\b(?:stealth\w*|sneak\w*|hid(?:e|ing)|prowl\w*|lying low)\b/, 'Move unseen and unheard, and stay hidden.'],
    [/\b(?:lock\w*|traps?|disarm\w*)\b/, 'Open locks and deal with traps.'],
    [/\b(?:sleight\w*|pickpocket\w*|thiev\w*|theft)\b/, 'Quick, quiet hands: lift, palm or plant small things unnoticed.'],
    [/\b(?:investigat\w*|deduc\w*)\b/, 'Piece together what happened from the traces left behind.'],
    [/\b(?:insight\w*|empathy|lie detect\w*)\b/, 'Read what people feel and whether they mean what they say.'],
    [/\b(?:percept\w*|notic\w*|spot(?:ting)?|search\w*|listen\w*|awareness|scout\w*)\b/, 'Notice what is hidden, out of place or about to happen.'],
    [/\b(?:haggl\w*|barter\w*|trad(?:e|ing))\b/, 'Get a better price.'],
    [/\b(?:persua\w*|negotiat\w*|diplomac\w*|convinc\w*|charm\w*)\b/, 'Win people over with words and reason.'],
    [/\b(?:decept\w*|deceiv\w*|bluff\w*|lie|lying|disguis\w*)\b/, 'Make a lie, a bluff or a disguise hold.'],
    [/\bintimidat\w*\b/, 'Make people back down through threat or presence.'],
    [/\bperform\w*\b/, 'Hold an audience with music, tales or acting.'],
    [/\b(?:acrobat\w*|dodg\w*|balanc\w*|tumbl\w*|evasion|evad\w*)\b/, 'Keep your balance, tumble and slip out of harm\'s way.'],
    [/\b(?:athlet\w*|climb\w*|swim\w*|jump\w*|leap\w*|run(?:ning)?|wrestl\w*|grappl\w*)\b/, 'Climb, run, jump, swim and wrestle.'],
    [/\b(?:endur\w*|stamina|fortitude)\b/, 'Keep going through pain, cold, hunger and weariness.'],
    [/\b(?:surviv\w*|track\w*|hunt\w*|forag\w*|navigat\w*)\b/, 'Find food, shelter, tracks and the way in the wild.'],
    [/\b(?:rid(?:e|ing)|animals?|horse\w*)\b/, 'Ride, calm and handle animals.'],
    [/\b(?:lore|histor\w*|knowledge)\b/, 'Recall what you know of places, people and old things.'],
    [/\bthrow\w*\b/, 'Hit what you aim at with a thrown weapon or tool.'],
    [/\b(?:swords?|swordplay|swordsmanship|blades?|kni(?:fe|ves)|daggers?|fencing)\b/, 'Fight with a blade.'],
    [/\b(?:brawl\w*|unarmed|fists?|boxing)\b/, 'Fight with bare hands.'],
]);

/** The name a check's word is kept under ("stealth" → "Stealth"), or null when it is no ordinary skill's. */
export function ordinaryName(word) {
    const name = cleanText(word, MAX_NAME + 1);
    if (name.length > MAX_NAME || !WORDS.test(name) || NOT_A_SKILL.some(words => words.test(name))) return null;
    const first = name[0].toUpperCase();
    return first.length === 1 ? `${first}${name.slice(1)}` : name;
}

/** The short description an ordinary skill of this name is given. */
export function ordinaryDescription(name) {
    const text = String(name ?? '').toLowerCase();
    return DESCRIPTIONS.find(([words]) => words.test(text))?.[1] ?? FILLER_DESCRIPTION;
}
