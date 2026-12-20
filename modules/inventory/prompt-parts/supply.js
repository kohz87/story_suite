// Supplies (food, bandages and herbs, light, fuel) in the tail: which items are supplies, and how many story days the latest reply moved the clock on.

import { defaultWeight } from '../gear.js';
import { promptNote } from './phrases.js';

// The words a supply's NAME can end on (food, drink, medicine, light, fuel, fodder), any case, singular or plural.
const WORDS = [
    'rations?', 'provisions', 'food', 'bread', 'biscuits?', 'jerky', 'meat', 'cheese', 'eel', 'fish', 'meals?', 'water', 'wine', 'ale', 'cider',
    'pork', 'bacon', 'mutton', 'venison', 'oats', 'grain', 'flour', 'hay', 'tea', 'stew', 'porridge', 'oatcakes?', 'apples?', 'plums?',
    'salves?', 'bandages?', 'herbs?', 'poultices?',
    'oil', 'torch(?:es)?', 'candles?', 'lamps?', 'firewood', 'coal', 'fodder', 'feed',
];
const SUPPLY = new RegExp(`^(?:${WORDS.join('|')})$`, 'iu');
// A healing thing (a potion, a draught) is never one by its name: the narrator must not use healing up day by day.
const HEALING = /(?<![\p{L}\p{N}])(?:healing|potions?|draughts?|elixirs?|tonics?)(?![\p{L}\p{N}])/iu;

// A paper about supplies is not one: a thing named as a paper, pass, ledger, ... weighs nothing as goods (gear's default weight).
const paper = item => defaultWeight({ name: item.name, kind: 'goods' }) === 0;

// The last word of a name, hyphens and punctuation apart: "Tin water-flask" ends on "flask".
const lastWord = name => String(name ?? '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).at(-1) ?? '';

// "Book of Herbs", "Recipe for stew": a paper about one, by its first words; "Rations (3 days)": what stands in brackets at the end is no part of the name.
const ABOUT = /^(?:(?:an?|the|old|small)\s+)?(?:book|recipe|list|note|notes|map|guide|study)\s+(?:of|for|on|to|about)\b/iu;
const plain = name => String(name ?? '').replace(/\s*\([^()]*\)\s*$/u, '');

/** Whether a listed item is a supply: of kind supply; else goods, material or quest whose NAME ends on a supply word ("Lamp Oil", "Smoked eel"). Never by
 * its note, never equipment or a consumable, never a paper or a healing thing (lead 26 Nov). */
export function isSupply(item) {
    if (item.kind === 'supply') return true;
    if (!['goods', 'material', 'quest'].includes(item.kind)) return false;
    return !paper(item) && !HEALING.test(String(item.name ?? '')) && !ABOUT.test(String(item.name ?? '')) && SUPPLY.test(lastWord(plain(item.name)));
}

const dayOf = state => {
    const minutes = state?.domains?.director?.time?.minutes;
    return Number.isSafeInteger(minutes) ? Math.floor(minutes / 1440) : null;
};

/**
 * Whole story days the latest reply moved the clock on: the day now against the day in the state before it (`view.beforeLatestReply()`,
 * read from what is stored, so a swipe, a Re-read and a reload read the same). 0 without a clock on either side, on the same day, or when the clock went back.
 */
export function storyDaysPassed(view) {
    const now = dayOf(view?.state);
    if (now === null) return 0;
    const then = dayOf(view.beforeLatestReply?.());
    return then === null ? 0 : Math.max(0, now - then);
}
