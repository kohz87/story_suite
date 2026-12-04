// The Calendar's news lines: ended news lands on the day its last update names, another year's news is left out, and a day's world lines are record lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { endedNewsByDay, worldLinesOf, yearOf } from '../../../ui/select/calendar-news.js';

const months = [{ name: 'Goldwane' }, { name: 'Harrowmoon' }];

test('yearOf reads the year beside a month name, and not a clock time', () => {
  assert.equal(yearOf('Goldwane 12, 611', 'Goldwane'), 611);
  assert.equal(yearOf('CY 611, Goldwane 12', 'Goldwane'), 611);
  assert.equal(yearOf('Goldwane 12, 6:15 am', 'Goldwane'), null);
  assert.equal(yearOf('Goldwane 12', 'Goldwane'), null);
  assert.equal(yearOf('Goldwane 12', ''), null);
});

test('ended news is listed under the day its last update names', () => {
  const news = [
    { id: 'a', title: 'Mules lost', state: 'resolved', updatedText: 'Goldwane 12, 611' },
    { id: 'b', title: 'Flood gone', state: 'resolved', updatedText: 'Harrowmoon 3' },
  ];
  assert.deepEqual(endedNewsByDay(news, months, 611), {
    '0-12': [{ time: '', text: 'Mules lost' }],
    '1-3': [{ time: '', text: 'Flood gone' }],
  });
});

test('current, stale and undated news are not in the day records', () => {
  const news = [
    { id: 'a', title: 'Still open', state: 'ongoing', updatedText: 'Goldwane 12, 611' },
    { id: 'b', title: 'Old', state: 'resolved', stale: true, updatedText: 'Goldwane 12, 611' },
    { id: 'c', title: 'No date', state: 'resolved' },
    { id: 'd', state: 'resolved', updatedText: 'Goldwane 12, 611' },
  ];
  assert.deepEqual(endedNewsByDay(news, months, 611), {});
  assert.deepEqual(endedNewsByDay(null, months, 611), {});
});

test('news of another year stays out of this year\'s records; a date with no year is this year\'s', () => {
  const news = [
    { id: 'a', title: 'Last year', state: 'resolved', updatedText: 'Goldwane 12, 610' },
    { id: 'b', title: 'No year named', state: 'resolved', updatedText: 'Goldwane 13' },
  ];
  assert.deepEqual(endedNewsByDay(news, months, 611), { '0-13': [{ time: '', text: 'No year named' }] });
});

test('a day\'s world lines become record lines, blank ones left out', () => {
  assert.deepEqual(worldLinesOf({ world: ['Bluewatch is cut off', '  ', 'Oyla left town'] }), [
    { time: '', text: 'Bluewatch is cut off' },
    { time: '', text: 'Oyla left town' },
  ]);
  assert.deepEqual(worldLinesOf({}), []);
  assert.deepEqual(worldLinesOf(undefined), []);
});
