// The job: checking a world pack's card text, `content.start.greetings` (what a character card made from the pack opens with, each with its own date and place or
// the pack's, and how the reader's character starts: start-greeting-you.js) and `content.start.card` (the card's name and description). Nothing is kept: the game never reads them.

import { foldKey } from '../../../core/text.js';
import { isStartText } from '../../../core/start-line-parts/find.js';
import { START_GREETING_LIMITS as LIMIT } from '../../limits.js';
import { isObject } from '../core.js';
import { checkGreetingYou } from './start-greeting-you.js';
import { checkStartDate, checkStartPlace } from './start-values.js';

const length = text => [...text].length;
const PLAIN = /^[^<>{}\p{Cc}\u2028\u2029]*$/u;

function checkFields(record, fields, at, word, say) {
    for (const key of Object.keys(record)) if (!fields.includes(key)) say(`${at}.${key}`, `"${key}" is not a ${word} field (${fields.join(', ')}).`, 'UNKNOWN_FIELD');
}

function checkLabel(label, at, seen, say) {
    if (typeof label !== 'string' || !label.trim() || length(label.trim()) > LIMIT.label || !PLAIN.test(label)) return say(`${at}.label`, `a greeting's label must be plain text of 1 to ${LIMIT.label} characters.`);
    const key = foldKey(label);
    if (seen.has(key)) say(`${at}.label`, `two greetings are labelled "${label.trim()}".`, 'DUPLICATE');
    seen.add(key);
}

// The text goes into the card as written, after the line Studio writes: it may not hold a line or a comment of its own. (`{{user}}` and `{{char}}` are the card's.)
function checkText(text, at, say) {
    const bad = message => say(`${at}.text`, message);
    if (typeof text !== 'string' || !text.trim() || text.length > LIMIT.text) return bad(`a greeting's text must be text of 1 to ${LIMIT.text} characters.`);
    if (text.includes('<!--') || text.includes('-->')) bad('a greeting\'s text may not hold "<!--" or "-->".');
    if (text.split(/[\r\n\u2028\u2029]/).some(isStartText)) bad('a greeting\'s text may not hold a line starting "~ start": give the greeting a date and a place instead.');
}

const isLater = (date, start) => (date.year - start.year || date.month - start.month || date.day - start.day) > 0;

// A greeting's own date: a `start.date`, whose time is a clock time (the line it becomes takes no other), on the pack's start day or before it. An era
// of its own that is not the pack's is only warned of: it may be the paired calendar's, which this check cannot see.
function checkDate(value, at, startDate, say, warn) {
    const date = checkStartDate(value, (field, message, code) => say(`${at}.${field}`, message, code), 'greeting date');
    if (!date) return;
    if (date.era && startDate?.era && foldKey(date.era) !== foldKey(startDate.era)) warn('START_GREETING_ERA', `content.start.${at}.date.era`, `The start: the greeting's era "${date.era}" is not start.date's "${startDate.era}"; a chat reads its start line only if "${date.era}" is the game calendar's era.`);
    if (date.hour > 23) say(`${at}.date.hour`, 'hour must be from 0 to 23.');
    if (date.minute > 59) say(`${at}.date.minute`, 'minute must be from 0 to 59.');
    if (startDate && isLater(date, startDate)) say(`${at}.date`, 'a greeting\'s day may not be after the pack\'s start.date.');
}

/**
 * `content.start.greetings`. `places`: the kept places; `startDate`: the checked `start.date`, or null; `hasDate`: whether the pack writes one at all;
 * `say(field, message, code)` is rooted at `content.start`; `warn(code, path, message)` is the pack's.
 */
export function checkStartGreetings(value, { places, startDate, hasDate, say, warn }) {
    if (!Array.isArray(value) || value.length < 1 || value.length > LIMIT.count) return say('greetings', `start.greetings must be a list of 1 to ${LIMIT.count} greetings.`);
    const seen = new Set();
    value.forEach((record, n) => {
        const at = `greetings[${n}]`;
        if (!isObject(record)) return say(at, 'a greeting must be { "label": "…", "text": "…", "date": { … }, "place": "<place id>" } (date and place may be left out, and so may you, money, skills and items).');
        checkFields(record, LIMIT.greetingFields, at, 'greeting', say);
        checkLabel(record.label, at, seen, say);
        checkText(record.text, at, say);
        if (record.date !== undefined) checkDate(record.date, at, startDate, say, warn);
        // A start line needs a date: with none anywhere, the place could not be written.
        else if (record.place !== undefined && !hasDate) say(`${at}.date`, 'a greeting with a place needs a date when the pack has no start.date.');
        if (record.place !== undefined) checkStartPlace(record.place, places, (field, message, code) => say(`${at}.${field}`, message, code), 'greeting place');
        checkGreetingYou(record, at, hasDate || record.date !== undefined, say);
    });
}

/** `content.start.card`: `{ name?, description? }`. */
export function checkStartCard(value, say) {
    if (!isObject(value)) return say('card', 'start.card must be { "name": "…", "description": "…" }.');
    checkFields(value, LIMIT.cardFields, 'card', 'card', say);
    const { name, description } = value;
    if (name !== undefined && (typeof name !== 'string' || !name.trim() || length(name) > LIMIT.cardName)) say('card.name', `the card's name must be text of 1 to ${LIMIT.cardName} characters (leave it out to use the pack's name).`);
    if (description !== undefined && (typeof description !== 'string' || description.length > LIMIT.cardDescription)) say('card.description', `the card's description must be text of at most ${LIMIT.cardDescription} characters (leave it out for an empty one).`);
}
