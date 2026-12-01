// A companion's skill points (modules/people/domain/skill-points.js): the reader's rank x 100 plus progress, and back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pointsOf, rowOfPoints } from '../../modules/people/domain/skill-points.js';

test('points are rank x 100 plus progress, and a row with no rank or progress has 0', () => {
    assert.equal(pointsOf({ rank: 2, progress: 50 }), 250);
    assert.equal(pointsOf({}), 0);
    assert.equal(pointsOf({ rank: 0, progress: 99 }), 99);
});

test('points give back the rank and progress they stand for, and Legend keeps no progress', () => {
    assert.deepEqual(rowOfPoints(250), { rank: 2, progress: 50 });
    assert.deepEqual(rowOfPoints(0), { rank: 0, progress: 0 });
    assert.deepEqual(rowOfPoints(600), { rank: 6, progress: 0 }, 'Legend');
    assert.deepEqual(rowOfPoints(950), { rank: 6, progress: 0 }, 'past Legend stays at Legend');
    assert.deepEqual(rowOfPoints(-4), { rank: 0, progress: 0 });
});

test('a row and its points round-trip for every rank below Legend', () => {
    for (let rank = 0; rank < 6; rank += 1) for (const progress of [0, 1, 99]) assert.deepEqual(rowOfPoints(pointsOf({ rank, progress })), { rank, progress });
});
