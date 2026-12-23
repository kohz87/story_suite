// An animal's age in words, read and written, and kept in calendars of other lengths and before the story has a date.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ageText, parseAge } from '../../../../modules/scene/mounts-parts/age-words.js';
import { isCart, ageClock, ageShown, ageTold } from '../../../../modules/scene/mounts-parts/age.js';

test('ages as people write them', () => {
    const read = text => { const age = parseAge(text); return age && [age.years, age.months, age.about]; };
    for (const [text, want] of [
        ['4', [4, 0, false]], ['4 years', [4, 0, false]], ['4-year-old', [4, 0, false]], ['19 months', [0, 19, false]], ['19-month-old', [0, 19, false]], ['about 6', [6, 0, true]], ['~6 years old', [6, 0, true]],
        ['6 or so', [6, 0, true]], ['1 year 7 months', [1, 7, false]], ['a year', [1, 0, false]], ['1.5 years', [1.5, 0, false]], ['newborn', [0, 0, false]], ['under a month', [0, 0, false]],
        ['old', null], ['a', null], ['', null], ['4 winters', null], ['1200', null],
    ]) assert.deepEqual(read(text), want, text);
    for (const [months, about] of [[0], [1], [19], [35], [36], [75, true]]) {
        const age = parseAge(ageText(months, 12, about));
        assert.equal(ageText(age.years * 12 + age.months, 12, age.about), ageText(months, 12, about), 'what is shown reads as itself');
    }
});

test('with no story date the told age stands; told again on a dated day it starts to grow, in the story\'s own months', () => {
    const calendar = { months: Array.from({ length: 10 }, (_, n) => ({ name: `Moon${n + 1}`, days: 30 })) };
    const at = minutes => ageClock(name => (name === 'director.calendar' ? calendar : minutes === null ? { minutes: 0, fromDefault: true } : { minutes }));
    const day = 1440;
    const undated = ageTold('19 months', undefined, at(null));
    assert.deepEqual(undated, [{ months: 19 }]);
    const show = (age, minutes) => ageShown({ name: 'Sleet', kind: 'horse', age }, at(minutes));
    assert.equal(show(undated, 900 * 300 * day), '19 months');
    const now = 900 * 300 * day + 45 * day;
    const dated = ageTold('19 months', undated, at(now));
    assert.deepEqual([show(dated, now), show(dated, now + 300 * day), show(dated, now + 330 * day)], ['19 months', '29 months', '3 years'], 'ten months are a year');
    assert.equal(show(dated, now - 900 * 30 * day), '', 'before its birth');
    assert.equal(ageTold('19 months', dated, at(now + 5 * day)), dated, 'the same age keeps its birth date');
});

test('ages in words and weeks; a cart horse is a horse', () => {
    assert.deepEqual(['four years', 'yearling', '10 weeks', 'two-year-old'].map(parseAge), [{ years: 4, months: 0, about: false }, { years: 1, months: 0, about: true }, { years: 0, months: 2, about: true }, { years: 2, months: 0, about: false }]);
    assert.deepEqual(['cart horse', 'sled dog', 'cart', 'horse cart', 'skiff'].map(kind => isCart({ kind, name: 'X' })), [false, false, true, true, true]);
});
