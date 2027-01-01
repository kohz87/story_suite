// How the reader's character starts, on the start line: `age`, `body`, `always`, `outfit` and `money` written from a greeting, read back in any order, refused whole
// when one is wrong, and kept when the Set start window writes the line again.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { composeStartLine, readStartForm, resolveStartLine, startFormTexts } from '../../core/start-line.js';
import { SMALL } from './start-line.helpers.js';

const CONTEXT = { start: { date: SMALL.start, place: 'ford' }, world: 'small', places: SMALL.places };
const DATE = { year: 99, month: 1, day: 3 };
const YOU = { age: 35, body: 'a scar: left hand', always: 'does not age', outfit: 'filthy rags' };
const compose = more => composeStartLine({ date: DATE, ...more }, CONTEXT);
const read = words => resolveStartLine(`<!-- ~ start 99-1-3 | ${words} -->`, SMALL);

test('a greeting\'s you and money are written after the place and read back as they were', () => {
    const line = compose({ you: YOU, money: 0 });
    assert.equal(line, '<!-- ~ start Third Age 99-01-03 08:30 | place: Ledger Ford | age: 35 | body: a scar: left hand | always: does not age | outfit: filthy rags | money: 0 -->');
    const found = resolveStartLine(`${line}\nHello.`, SMALL);
    assert.deepEqual([found.problems, found.you, found.money, found.place.name], [[], YOU, 0, 'Ledger Ford']);
    const part = resolveStartLine(compose({ you: { outfit: ' rags ' } }), SMALL);
    assert.deepEqual([part.you, Object.hasOwn(part, 'money')], [{ outfit: 'rags' }, false]);
    const longest = { age: 999, body: 'a' + '𝒜'.repeat(299), always: 'a' + '𝒜'.repeat(119), outfit: 'a' + '𝒜'.repeat(59) };
    assert.deepEqual(resolveStartLine(compose({ you: longest, money: 1_000_000_000 }), SMALL).you, longest, 'every field at its longest');
    assert.deepEqual(Object.keys(resolveStartLine(compose({}), SMALL)).sort(), ['greeting', 'place', 'problems'], 'a line without them reads as before');
});

test('what cannot be written writes no line', () => {
    for (const more of [{ you: { body: 'a | b' } }, { you: { body: 'a --> b' } }, { you: { age: -1 } }, { you: { look: 'x' } }, { you: 'thin' }, { money: 1.5 }]) assert.equal(compose(more), '', JSON.stringify(more));
});

test('the fields read in any order and letter case, each once; a bad or unknown one leaves the whole line unused', () => {
    const found = read('MONEY: 12 | always: x | place: ford | Age: 7');
    assert.deepEqual([found.problems, found.you, found.money, found.place.name], [[], { always: 'x', age: 7 }, 12, 'ford']);
    for (const [words, code, said] of [
        ['age: 35 | age: 36', 'START_UNREADABLE', /age twice/], ['body:', 'START_UNREADABLE', /body is empty/], ['age: old', 'START_UNREADABLE', /age must be a whole number from 0 to 999/],
        ['age: 1000', 'START_UNREADABLE', /from 0 to 999/], ['money: -1', 'START_UNREADABLE', /money must be a whole number/], [`outfit: ${'x'.repeat(61)}`, 'START_UNREADABLE', /outfit must be text of 1 to 60/],
        ['always: {{user}} is old', 'START_UNREADABLE', /always must be one line/], ['look: tall', 'START_UNKNOWN_FIELD', /"look" is not a field of a start line \(place, age, body, always, outfit, money, skill, item\)/],
    ]) {
        const bad = read(words);
        assert.deepEqual([bad.greeting, bad.you, bad.money, bad.problems.map(each => each.code)], [null, undefined, undefined, [code]], words);
        assert.match(bad.problems[0].message, said);
    }
});

test('the Set start window keeps them: not in its text, in the line it writes, also when the date or the place was wrong', () => {
    const line = compose({ you: YOU, money: 0 });
    const texts = startFormTexts(`${line}\nHello.`, SMALL, 'Ledger Ford');
    assert.deepEqual(texts.keep, { you: YOU, money: 0 });
    assert.doesNotMatch(texts.current + texts.pack, /rags|money/);
    for (const text of ['place: South Gate\ndate: 1 Thaw 98', texts.pack, '']) {
        const written = readStartForm(text, SMALL, { era: texts.era, keep: texts.keep });
        assert.deepEqual(written.errors, []);
        const found = resolveStartLine(written.comment, SMALL);
        assert.deepEqual([found.problems, found.you, found.money], [[], YOU, 0], text);
    }
    for (const words of ['99-1-45 07:00', '99-1-3 25:00', 'someday']) assert.deepEqual(startFormTexts(`<!-- ~ start ${words} | age: 35 -->`, SMALL).keep, { you: { age: 35 } }, words);
    assert.match(readStartForm('', { ...SMALL, start: null }, { keep: texts.keep }).errors[0].message, /add a date: line/, 'with no date there is no line to hold them');
});

test('a line with a field that cannot be read opens the window on its own date and place, keeps the other fields and says which one is wrong', () => {
    const open = words => startFormTexts(`<!-- ~ start ${words} -->\nHello.`, SMALL, 'Ledger Ford');
    const whole = { you: { body: 'a scar', always: 'does not age', outfit: 'rags' }, money: 0 };
    const texts = open('99-1-3 07:00 | place: South Gate | age: old | body: a scar | always: does not age | outfit: rags | money: 0');
    assert.deepEqual([texts.current, texts.keep], ['place: South Gate\ndate: 3 Frost Moon 99\ntime: 07:00', whole]);
    assert.deepEqual(texts.wrong, ['its age must be a whole number from 0 to 999.']);
    const saved = resolveStartLine(readStartForm(texts.current, SMALL, { era: texts.era, keep: texts.keep }).comment, SMALL);
    assert.deepEqual([saved.problems, saved.you, saved.money, saved.place.name], [[], whole.you, 0, 'South Gate']);
    const two = open('99-1-3 25:00 | look: tall | place: ford | place: keep | money: 3');
    assert.deepEqual([two.current, two.keep], ['place: ford\ndate: 3 Frost Moon 99\ntime: 08:30', { money: 3 }]);
    assert.deepEqual(two.wrong.map(said => /"look"|place twice|24-hour/.exec(said)?.[0]), ['"look"', 'place twice', '24-hour']);
    const undated = open('someday | place: South Gate | outfit: rags');
    assert.deepEqual([undated.current, undated.keep], ['place: South Gate\ndate: 10 Thaw 100\ntime: 08:30', { you: { outfit: 'rags' } }]);
    assert.match(undated.wrong[0], /date cannot be read/);
    for (const good of ['99-1-3 | age: 3', '99-1-45 | place: Nowhere']) assert.equal(Object.hasOwn(open(good), 'wrong'), false, 'a date or a place to fix is told on its own line');
});
