// Which world lines plainly tell that a town fell or stands again (capture/world-parts/fallen-words.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { townsTold } from '../../../../modules/world/chronicle/capture/world-parts/fallen-words.js';

const TOWNS = [{ name: 'Fernmoor Village' }, { name: 'Fernmoor Reach' }, { name: 'Oldgate', aliases: ['The Lamp City'] }, { name: 'Highmere Capital' }, { name: 'Oldgate / Outer Lamps' }];
const fell = text => townsTold([text], TOWNS).fell;

test('a plain fall names the town, by its short or its other name too', () => {
    for (const text of ['Couriers confirm the fall of Fernmoor Village and close the road', 'Fernmoor has fallen.', 'Fernmoor falls to the stampede', 'Fernmoor was overrun in one night', 'Fernmoor Village lies in ruins']) assert.deepEqual(fell(text), ['Fernmoor Village'], text);
    assert.deepEqual(fell('The Lamp City has fallen'), ['Oldgate']);
});

test('a fear, a maybe, a past age, another thing of that name or another sense of the word is none', () => {
    for (const text of ['The Watch fears the fall of Fernmoor', 'If Fernmoor falls, Oldgate is next', 'Oldgate has fallen silent', 'Oldgate fell on hard times', 'the fall of Highmere', 'Fernmoor Reach is quiet; Fernmoor Guild has fallen', 'Night falls. Oldgate is lost in fog', "Fernmoor's palisade shatters", 'Songs of the fall of Oldgate in CY 384']) assert.deepEqual(fell(text), [], text);
});

test('built up again, and the later sentence wins', () => {
    assert.deepEqual(townsTold(['Fernmoor Village has been rebuilt as a fort'], TOWNS), { fell: [], built: ['Fernmoor Village'] });
    assert.deepEqual(townsTold(['Fernmoor fell. Fernmoor has been retaken.'], TOWNS), { fell: [], built: ['Fernmoor Village'] });
});
