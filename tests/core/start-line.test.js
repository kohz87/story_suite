// The greeting's start line: finding it, every date form and error, the era, the time, the place by id, pack id, name or alias, and the later-day refusal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findStartLines, isStartText, parseStartLine, resolveStartLine } from '../../core/start-line.js';
import { startOf4 } from '../../packs/content-parts/start-v4.js';
import { ARSVEIL, SMALL, WORLD } from './start-line.helpers.js';

const line = words => `<!-- ~ start ${words} -->\nMorning at the desk.`;
const read = (words, context = ARSVEIL) => resolveStartLine(line(words), context);
const used = (words, context = ARSVEIL) => { const result = read(words, context); assert.deepEqual(result.problems, [], words); assert.ok(result.greeting, words); return result; };
const refused = (words, code, context = ARSVEIL) => {
    const result = read(words, context);
    assert.equal(result.greeting, null, words);
    assert.equal(result.place, null, words);
    assert.deepEqual(result.problems.map(problem => problem.code), [code], `${words}: ${JSON.stringify(result.problems)}`);
    assert.match(result.problems[0].message, /^The greeting's start line was not used: ./);
    return result.problems[0].message;
};

test('what a start line is: `~ start` in any letter case, as its own words', () => {
    for (const text of ['~ start CY 599-10-01', '~start 599-1-1', '  ~ START x', '~ Start', '~ start: 599-1-1']) assert.equal(isStartText(text), true, text);
    for (const text of ['~ started the fire', '~ starting', '~ quest Start', 'start 599-1-1', 'They say ~ start', '~ start-up', '']) assert.equal(isStartText(text), false, text);
});

test('found: the comment form and a bare line, each on a line of its own; lines inside another comment are not start lines', () => {
    const text = '<!-- note\n~ start 1-1-1\n-->\n<!-- STORY_SUITE_V2\n~ start 2-2-2\n-->\n  <!-- ~ START 599-10-01 -->  \nHello.\n~ start 598-10-01 | place: here';
    assert.deepEqual(findStartLines(text).map(({ form, body, alone }) => [form, body, alone]), [['comment', '~ START 599-10-01', true], ['bare', '~ start 598-10-01 | place: here', true]]);
    assert.deepEqual(findStartLines('Hello <!-- ~ start 1-1-1 --> there').map(found => found.alone), [false]);
    assert.deepEqual(findStartLines('~ start 1-1-1 <!-- mine -->').map(({ body, alone }) => [body, alone]), [['~ start 1-1-1', false]]);
    assert.deepEqual(findStartLines('She said ~ start now.\n<!-- ~ quest x -->'), []);
    assert.deepEqual(findStartLines(null), []);
});

test('a bare line counts only when a date follows `~ start`, after at most one era word: a header is story text; the comment form keeps the loose test', () => {
    const headers = ['~ Start of Chapter One ~\nProse.', '~ Start of Chapter 1 ~\nProse.', '~ start of the 2nd act', '~ Start of Day 3 ~', '~ Start, Part 2, 599 ~', '~ Start ~',
        '~ start here, {{user}} ~', '~ start: 599-1-1', '~ start never | place: Ward 3', '~ start 1 never', '~ start | 599-10-01', '~ start at last, 599-10-01', '~ start 599-10-012345'];
    for (const text of headers) {
        assert.deepEqual(findStartLines(text), [], text);
        assert.deepEqual(resolveStartLine(text, ARSVEIL), { greeting: null, place: null, problems: [] }, text);
    }
    const dated = ['~ start CY 599-10-01', '~start 599-1-1', '~ start 599-10-01 07:00', '~ start AR 599-10-01', '~ start 599-10-01 25:00', '~ start 599-10-01|place: Hulkrow', '~ start 599-Goldwane-12',
        '~ start Goldwane 12, 599', '~ start CY Goldwane 12, 599 07:00', '~ start 99-Frost Moon-4', '~ start 599-10-01 at dawn'];
    for (const text of dated) {
        assert.deepEqual(findStartLines(text).map(found => found.form), ['bare'], text);
        // A counted line's date is one the parser reads: it refuses it for the date only when something else follows the date.
        const read = parseStartLine(text, { eras: ['CY'] });
        if (!/at dawn/.test(text)) assert.notEqual(read.code, 'START_UNREADABLE', `${text}: ${read.message}`);
    }
    assert.deepEqual(findStartLines('<!-- ~ Start of Chapter 1 ~ -->').map(found => found.form), ['comment']);
});

test('date forms: year-month-day with the month as a number or a name, and `month day, year`, with an era and a time or not', () => {
    const month = ARSVEIL.calendar.config.months[9].name;
    const expected = { year: 599, month: 10, day: 1, hour: 6, minute: 5 };
    for (const words of ['CY 599-10-01 06:05', 'cy 599-10-1 6:05', '599-10-01 06:05', `599-${month}-01 06:05`, `599-${month.toUpperCase()}-1 06:05`, `${month} 1, 599 06:05`, `CY ${month.toLowerCase()} 01 , 599 06:05`]) {
        assert.deepEqual(used(words).greeting, expected, words);
    }
});

test('a month name of two words, and an era of two words', () => {
    for (const words of ['99-Frost Moon-4', 'Frost Moon 4, 99', 'third age Frost Moon 4, 99', 'AR 99-frost moon-4']) assert.deepEqual(used(words, SMALL).greeting, { year: 99, month: 1, day: 4, hour: 8, minute: 30 }, words);
});

test('the era: the calendar\'s or the world\'s start.date.era; any other is refused', () => {
    used('AR 99-1-1', SMALL);
    used('Third Age 99-1-1', SMALL);
    for (const words of ['AD 599-10-01', `AD ${ARSVEIL.calendar.config.months[9].name} 1, 599`, 'AD 599-10-01 07:00 | place: Hulkrow']) {
        assert.match(refused(words, 'START_ERA'), /"AD" is not this story's era/);
    }
});

test('the time: 24-hour; left out, the pack start\'s hour and minute, else 00:00', () => {
    assert.deepEqual(used('599-10-01 23:59').greeting, { year: 599, month: 10, day: 1, hour: 23, minute: 59 });
    assert.deepEqual(used('599-10-01 00:00').greeting.hour, 0);
    assert.deepEqual([used('599-10-01').greeting.hour, used('599-10-01').greeting.minute], [WORLD.start.date.hour, 0]);
    assert.deepEqual(used('99-1-1', SMALL).greeting, { year: 99, month: 1, day: 1, hour: 8, minute: 30 });
    assert.deepEqual(used('99-1-1', { ...SMALL, start: { year: 100, month: 1, day: 1 } }).greeting, { year: 99, month: 1, day: 1, hour: 0, minute: 0 });
    for (const time of ['24:00', '07:60', '99:99']) refused(`599-10-01 ${time}`, 'START_TIME');
    for (const time of ['7', '0700', '07:00 pm', '07.00']) refused(`599-10-01 ${time}`, 'START_UNREADABLE');
});

test('unreadable lines and unknown fields are refused in words', () => {
    for (const words of ['', 'tomorrow', '599-10', '10-01', 'CY', '599-10-01 | place:', '599-10-01 | Hulkrow', '599-10-01 |', '599-10-01 | place: a | place: b', '599-10-01 extra', 'October 599', '1234567-1-1']) refused(words, 'START_UNREADABLE');
    assert.match(refused(`599-10-01 | place: ${'x '.repeat(2500)}`, 'START_UNREADABLE'), /longer than 5000 characters/);
    refused(`October${' '.repeat(100000)}x`, 'START_UNREADABLE');
    for (const words of ['599-10-01 | weather: rain', '599-10-01 | place: Hulkrow | present: Mira']) refused(words, 'START_UNKNOWN_FIELD');
    assert.deepEqual(parseStartLine('~ start 599-10-01\n| place: x').code, 'START_UNREADABLE');
    assert.equal(resolveStartLine('<!-- ~ start 599-10-01\n| place: x -->\nHi', ARSVEIL).problems[0].code, 'START_UNREADABLE');
});

test('a date the calendar does not have is refused, and the months are named', () => {
    for (const words of ['599-0-1', '599-99-1', '599-10-0', '599-10-99', '599-Nevember-1', 'Nevember 1, 599']) refused(words, 'START_DATE');
    assert.match(refused('599-13th-1', 'START_DATE'), new RegExp(ARSVEIL.calendar.config.months[0].name));
    assert.match(refused('99-Thaw-29', 'START_DATE', SMALL), /Thaw 29, 99 is not a date/);
});

test('a day after the pack start\'s day is refused; the same day at any hour, or any day before, is used', () => {
    for (const words of ['611-10-02', '611-11-01', '612-01-01', '611-10-02 00:00']) refused(words, 'START_LATER');
    for (const words of ['611-10-01 00:00', '611-10-01 23:59', '611-9-28', '610-12-01', '1-1-1']) used(words);
});

test('without a start.date the line can set the clock by itself, at any date', () => {
    assert.deepEqual(used('9999-10-01', { ...ARSVEIL, start: null }).greeting, { year: 9999, month: 10, day: 1, hour: 0, minute: 0 });
    refused('CY2 1-1-1', 'START_ERA', { ...ARSVEIL, start: null });
});

test('the place: by file id, pack.<pack>/<id>, name or alias, in any letter case; left out, null', () => {
    const hulkrow = WORLD.content.places.find(place => place.slug === 'thousand-sails-hulkrow');
    for (const word of ['thousand-sails-hulkrow', 'Thousand-Sails-Hulkrow', `pack.${WORLD.id}/thousand-sails-hulkrow`, hulkrow.name, hulkrow.name.toUpperCase()]) {
        assert.equal(used(`599-10-01 | PLACE: ${word}`).place.name, hulkrow.name, word);
    }
    for (const alias of SMALL.places[0].aliases) assert.equal(used(`99-1-1 | place: ${alias.toUpperCase()}`, SMALL).place.name, 'Ledger Ford');
    assert.equal(used('599-10-01').place, null);
});

test('every place of the shipped world resolves to the scene place its start would make', () => {
    assert.ok(WORLD.content.places.length > 5);
    for (const place of WORLD.content.places) {
        const expected = startOf4({ ...WORLD, start: { place: place.slug } }).scene.place;
        assert.deepEqual(used(`599-10-01 | place: ${place.slug}`).place, expected, place.slug);
        assert.deepEqual(used(`599-10-01 | place: ${place.id}`).place, expected, place.id);
    }
});

test('a name or alias wins over a file id; an alias of two places is refused; a hidden place is allowed', () => {
    assert.equal(used('99-1-1 | place: ford', SMALL).place.name, 'ford', '"ford" is the name of the place whose id is keep');
    assert.equal(used('99-1-1 | place: pack.small/ford', SMALL).place.name, 'Ledger Ford');
    assert.deepEqual(used('99-1-1 | place: north-gate', SMALL).place, { name: 'North Gate', kind: 'town', region: 'The March' });
    assert.match(refused('99-1-1 | place: the gate', 'START_PLACE_AMBIGUOUS', SMALL), /North Gate, South Gate/);
});

test('a place that is unknown, of another pack, or named with no world selected is refused; a date alone still works', () => {
    refused('99-1-1 | place: Nowhere', 'START_PLACE', SMALL);
    refused('99-1-1 | place: Elsewhere', 'START_PLACE', SMALL);
    refused('99-1-1 | place: pack.other/elsewhere', 'START_PLACE', SMALL);
    const noWorld = { calendar: SMALL.calendar };
    refused('99-1-1 | place: ford', 'START_NO_WORLD', noWorld);
    assert.ok(used('99-1-1', noWorld).greeting);
});

test('no line: nothing and no problem; only the first line on its own counts, and a second one is told', () => {
    for (const text of ['Morning.', '', undefined, '<!-- other -->\nHi']) assert.deepEqual(resolveStartLine(text, ARSVEIL), { greeting: null, place: null, problems: [] });
    const two = resolveStartLine('<!-- ~ start 599-10-01 -->\n~ start 598-10-01\n~ start 597-10-01', ARSVEIL);
    assert.equal(two.greeting.year, 599);
    assert.deepEqual(two.problems.map(problem => problem.code), ['START_SECOND']);
    const bad = resolveStartLine('<!-- ~ start never 5 -->\n~ start 598-10-01', ARSVEIL);
    assert.equal(bad.greeting, null, 'a bad first line is not replaced by the second');
    assert.deepEqual(bad.problems.map(problem => problem.code), ['START_UNREADABLE', 'START_SECOND']);
});

test('a line that is not on its own, or a comment never closed, is not used and is told', () => {
    for (const [text, code] of [['Hi <!-- ~ start 599-10-01 --> there', 'START_NOT_ALONE'], ['<!-- ~ start 599-10-01\nMorning.', 'START_UNREADABLE']]) {
        const result = resolveStartLine(text, ARSVEIL);
        assert.equal(result.greeting, null, text);
        assert.deepEqual(result.problems.map(problem => problem.code), [code], text);
    }
    assert.equal(resolveStartLine('Hi <!-- ~ start 598-10-01 -->\n<!-- ~ start 599-10-01 -->', ARSVEIL).greeting.year, 599);
});
