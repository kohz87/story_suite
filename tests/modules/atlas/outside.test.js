// Which places are out of town for the map (map-parts/outside.js): the story's own, in no other place, open country by kind or with a known point.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isOutside } from '../../../modules/atlas/atlas/map-parts/outside.js';

const place = (kind, more = {}) => ({ storyMade: true, parent: null, x: 1, y: 2, kind, guessed: true, ...more });

test('open country is outside wherever its point came from; a building or a room never is', () => {
    for (const kind of ['wild', 'camp', 'cave', 'wood', 'pine forest', 'marsh', 'hill', 'ruins', 'road', 'trail', 'river', 'river ford', 'ford', 'field']) assert.equal(isOutside(place(kind)), true, kind);
    for (const kind of ['', 'building', 'river house', 'road inn', 'village', 'shrine', 'dungeon']) assert.equal(isOutside(place(kind)), false, kind);
});

test('any other kind is outside only with a known point; never a pack\'s place, one in a town, or one with no point', () => {
    for (const kind of ['', 'village', 'shrine', 'dungeon']) assert.equal(isOutside(place(kind, { guessed: undefined })), true, kind);
    assert.equal(isOutside(place('inn', { guessed: undefined })), false);
    for (const more of [{ storyMade: undefined }, { parent: 'pl_1' }, { x: null }]) assert.equal(isOutside(place('wild', more)), false);
});
