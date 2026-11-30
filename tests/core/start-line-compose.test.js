// The composer: a pack greeting's date and place as a start line, filled from the pack start, and read back by the resolver as the same values.
import test from 'node:test';
import assert from 'node:assert/strict';
import { composeStartLine, resolveStartLine } from '../../core/start-line.js';
import { ARSVEIL, SMALL, WORLD } from './start-line.helpers.js';

const arsveil = { start: WORLD.start, world: WORLD.id, places: WORLD.content.places };
const small = { start: { date: SMALL.start, place: 'ford' }, world: 'small', places: SMALL.places };
const back = (text, context) => { const result = resolveStartLine(`${text}\nHello.`, context); assert.deepEqual(result.problems, [], text); return result; };

test('a greeting with its own date and place; the era and time it leaves out are the pack start\'s', () => {
    const text = composeStartLine({ date: { year: 599, month: 10, day: 1 }, place: 'thousand-sails-hulkrow' }, arsveil);
    assert.equal(text, '<!-- ~ start CY 599-10-01 07:00 | place: Thousand Sails / Hulkrow -->');
    const result = back(text, ARSVEIL);
    assert.deepEqual(result.greeting, { year: 599, month: 10, day: 1, hour: 7, minute: 0 });
    assert.equal(result.place.name, 'Thousand Sails / Hulkrow');
});

test('a greeting with a date alone takes the pack\'s place; with a place alone, the pack\'s date; with neither, the pack\'s both', () => {
    const name = WORLD.content.places.find(place => place.slug === WORLD.start.place).name;
    assert.equal(composeStartLine({ date: { year: 600, month: 1, day: 2, hour: 18, minute: 5 } }, arsveil), `<!-- ~ start CY 600-01-02 18:05 | place: ${name} -->`);
    assert.equal(composeStartLine({ place: 'thousand-sails-hulkrow' }, arsveil), '<!-- ~ start CY 611-10-01 07:00 | place: Thousand Sails / Hulkrow -->');
    // The accepted design's Main greeting (section 6): no date or place of its own, and the pack's start in its line.
    const main = '<!-- ~ start CY 611-10-01 07:00 | place: Bluewatch Village / Guild Office -->';
    assert.equal(composeStartLine({}, arsveil), main);
    assert.equal(composeStartLine({ label: 'Main', text: 'Hi' }, arsveil), main);
});

test('with no pack start: a date alone is written bare, a place alone writes no line', () => {
    const bare = { world: 'small', places: SMALL.places };
    assert.equal(composeStartLine({ date: { year: 5, month: 2, day: 3 } }, bare), '<!-- ~ start 5-02-03 -->');
    assert.equal(composeStartLine({ date: { year: 5, month: 2, day: 3 }, place: 'ford' }, bare), '<!-- ~ start 5-02-03 | place: Ledger Ford -->');
    assert.equal(composeStartLine({ place: 'ford' }, bare), '');
    assert.equal(composeStartLine({}, bare), '', 'neither the greeting nor the pack gives a date');
    assert.equal(composeStartLine({}, { ...bare, start: { place: 'ford' } }), '');
    assert.equal(composeStartLine({ date: { year: 5, month: 2, day: 3, hour: 4 } }, bare), '<!-- ~ start 5-02-03 04:00 -->');
});

test('a place that is not the pack\'s writes no line', () => {
    assert.equal(composeStartLine({ date: { year: 1, month: 1, day: 1 }, place: 'nowhere' }, small), '');
    assert.equal(composeStartLine({ date: { year: 1, month: 1, day: 1 }, place: 'elsewhere' }, small), '');
});

test('a name that would read as another place, or could not be written, gives way to the id', () => {
    const line = (place, places = SMALL.places) => composeStartLine({ date: { year: 99, month: 1, day: 1 }, place }, { ...small, places });
    // "Ledger Ford" reads back; the place named "ford" does too.
    assert.match(line('ford'), /place: Ledger Ford -->/);
    assert.match(line('keep'), /place: ford -->/);
    const clash = [...SMALL.places, { ...SMALL.places[0], slug: 'other-ford', id: 'pack.small/other-ford', name: 'Ledger Ford', aliases: ['keep'] }];
    assert.match(line('ford', clash), /place: pack\.small\/ford -->/, 'the name fits two, and "ford" is another place\'s name');
    assert.match(line('keep', clash), /place: ford -->/);
    for (const name of ['A | B', 'A --> B', 'A <!-- B']) {
        const places = [{ ...SMALL.places[0], slug: 'odd', id: 'pack.small/odd', name, aliases: [] }];
        assert.match(line('odd', places), /place: odd -->/, name);
    }
});

test('round trip: every place of the shipped world composes to a line that reads back as it', () => {
    for (const place of WORLD.content.places) {
        const result = back(composeStartLine({ date: { year: 599, month: 3, day: 4, hour: 0, minute: 9 }, place: place.slug }, arsveil), ARSVEIL);
        assert.deepEqual(result.greeting, { year: 599, month: 3, day: 4, hour: 0, minute: 9 });
        assert.equal(result.place.name, place.name);
    }
});

test('round trip on a calendar with two-word months and a two-word world era', () => {
    const result = back(composeStartLine({ date: { year: 100, month: 1, day: 30 } }, small), SMALL);
    assert.deepEqual(result.greeting, { year: 100, month: 1, day: 30, hour: 8, minute: 30 });
});
