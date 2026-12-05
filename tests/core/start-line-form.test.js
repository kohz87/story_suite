// The Set start window's three lines read into the start line Save writes, or into what is wrong on which line; the text it opens with; and putting the
// line into a greeting.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readStartForm, resolveStartLine, startFormTexts, withStartLine } from '../../core/start-line.js';
import { ARSVEIL, SMALL } from './start-line.helpers.js';

const said = read => read.errors.map(error => [error.line, error.message]);

test('three lines become the start line, in any letter case, and read back as written', () => {
    const read = readStartForm('place: ledger ford\ndate: 3 frost moon 99\ntime: 8:45', SMALL);
    assert.deepEqual(read.errors, []);
    assert.deepEqual(read.keys, ['place', 'date', 'time']);
    assert.equal(read.comment, '<!-- ~ start Third Age 99-01-03 08:45 | place: Ledger Ford -->');
    assert.deepEqual(read.start.place, { name: 'Ledger Ford', kind: 'town', region: 'The March' });
    const found = resolveStartLine(read.comment, SMALL);
    assert.deepEqual([found.greeting, found.problems], [{ year: 99, month: 1, day: 3, hour: 8, minute: 45 }, []]);
    assert.equal(read.start.minutes, SMALL.calendar.toAbs({ year: 99, month: 0, day: 3, minutes: 525 }));
});

test('a line left out keeps the pack\'s start', () => {
    assert.equal(readStartForm('time: 21:10', SMALL).comment, '<!-- ~ start Third Age 100-02-10 21:10 -->');
    assert.equal(readStartForm('date: 1 Thaw 98', SMALL).comment, '<!-- ~ start Third Age 98-02-01 08:30 -->');
    assert.equal(readStartForm('\nplace: Old Keep\n', SMALL).comment, '<!-- ~ start Third Age 100-02-10 08:30 | place: ford -->');
    const empty = readStartForm('', SMALL);
    assert.deepEqual([empty.errors, empty.keys, empty.comment], [[], [], '<!-- ~ start Third Age 100-02-10 08:30 -->']);
});

test('Windows line endings read as any other, and an old greeting with them is rewritten whole', () => {
    const read = readStartForm('place: Ledger Ford\r\ndate: 3 Frost Moon 99\r\ntime: 08:45\r\n', SMALL);
    assert.deepEqual([read.errors, read.keys], [[], ['place', 'date', 'time']]);
    assert.equal(read.comment, '<!-- ~ start Third Age 99-01-03 08:45 | place: Ledger Ford -->');
    assert.equal(withStartLine('<!-- ~ start 99-1-3 -->\r\nProse.\r\nMore.', read.comment), `${read.comment}\nProse.\r\nMore.`);
});

test('the era of the greeting\'s own line is kept', () => {
    assert.match(readStartForm('date: 1 Thaw 98', SMALL, { era: 'AR' }).comment, /^<!-- ~ start AR 98-02-01 /);
});

test('each line that cannot be read is told in plain words, and no line is written', () => {
    const read = readStartForm('place: Legder Ford\ndate: 31 Thaw 99\ntime: 25:00\nweather: rain\ntime: 1:00', SMALL);
    assert.equal(read.comment, '');
    assert.deepEqual(said(read), [
        [1, 'no place called "Legder Ford". Did you mean Ledger Ford?'],
        [2, 'Thaw has 28 days.'],
        [3, 'write the time as HH:MM, from 00:00 to 23:59.'],
        [4, 'write a place:, date: or time: line.'],
        [5, 'there is already a time: line.'],
    ]);
});

test('an unknown month, a date shape, a name two places have, a place far from any and a date after the world\'s start', () => {
    assert.match(said(readStartForm('date: 3 Nevember 99', SMALL))[0][1], /^no month called "Nevember"\. The months are Frost Moon, Thaw\.$/);
    assert.match(said(readStartForm('date: 99-01-03', SMALL))[0][1], /^write the date as day, month, year/);
    assert.equal(said(readStartForm('date: 0 Thaw 99', SMALL))[0][1], 'Thaw starts at day 1.');
    assert.match(said(readStartForm('place: the gate', SMALL))[0][1], /fits more than one place \(North Gate, South Gate\)/);
    assert.equal(said(readStartForm('place: Zzzzzzzzzzzz', SMALL))[0][1], 'no place called "Zzzzzzzzzzzz".');
    assert.deepEqual(said(readStartForm('place: Ledger Ford\ndate: 11 Thaw 100', SMALL)), [[2, 'the story can start on 10 Thaw 100 or earlier.']]);
    assert.deepEqual(said(readStartForm('time: 23:00', SMALL)), [], 'a later hour of the same day is fine');
});

test('a world with no start date needs a date line, and with nothing written there is no line', () => {
    const bare = { ...SMALL, start: null };
    assert.deepEqual(said(readStartForm('place: Ledger Ford', bare)), [[1, 'this world has no start date: add a date: line.']]);
    assert.deepEqual([readStartForm('', bare).comment, readStartForm('', bare).errors], ['', []]);
    assert.equal(readStartForm('date: 1 Thaw 98\nplace: Ledger Ford', bare).comment, '<!-- ~ start 98-02-01 | place: Ledger Ford -->');
});

test('the text the window opens with: the greeting\'s start, filled from the pack; a bad line keeps its words', () => {
    const pack = 'place: Ledger Ford\ndate: 10 Thaw 100\ntime: 08:30';
    assert.deepEqual(startFormTexts('Hello.', SMALL, 'Ledger Ford'), { current: pack, pack, era: '' });
    const own = startFormTexts('<!-- ~ start AR 99-1-3 | place: keep -->\nHello.', SMALL, 'Ledger Ford');
    assert.deepEqual([own.current, own.pack, own.era], ['place: ford\ndate: 3 Frost Moon 99\ntime: 08:30', pack, 'AR']);
    const bad = startFormTexts('<!-- ~ start 99-1-45 07:00 | place: Nowhere -->', SMALL, 'Ledger Ford');
    assert.equal(bad.current, 'place: Nowhere\ndate: 45 Frost Moon 99\ntime: 07:00');
});

test('the shipped world: its own start text reads without a fix', () => {
    const home = ARSVEIL.places.find(place => place.slug === 'bluewatch')?.name ?? ARSVEIL.places[0].name;
    const { pack } = startFormTexts('', { ...ARSVEIL }, home);
    assert.deepEqual(readStartForm(pack, ARSVEIL).errors, []);
});

test('the line goes into the greeting on its own line, in place of every other one', () => {
    const line = '<!-- ~ start 98-02-01 -->';
    assert.equal(withStartLine('Hello.\n\nBye.', line), `${line}\nHello.\n\nBye.`);
    assert.equal(withStartLine('<!-- ~ start 99-1-3 -->\nHello.', line), `${line}\nHello.`);
    assert.equal(withStartLine('Hello.\n~ start 99-1-3\nBye. <!-- ~ start 99-1-4 --> <!-- note -->', line), `${line}\nHello.\nBye.  <!-- note -->`);
    assert.equal(withStartLine('<!-- ~ start 99-1-3\nHello.', line), `${line}\nHello.`);
    assert.equal(withStartLine('<!-- ~ start 99-1-3 -->\nHello.', ''), 'Hello.');
    assert.equal(withStartLine('', line), line);
});
