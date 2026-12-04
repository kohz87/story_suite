// Your story together (owner, 3 Dec): a map line is not something a person was there for, a person joining someone is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../../../../modules/world/world/journal-parts/witnesses.js', import.meta.url), 'utf8');
const MAP_LINE = new RegExp(source.match(/const MAP_LINE = \/(.+)\/u;/)[1], 'u');

test('route and map lines are left out', () => {
    for (const line of ['A trail joins Thousand Sails and Cinder-Balk Woods (2 h). Cinder-Balk Woods is on the map.', 'The road joins Ersveil and Bluewatch.', 'Cinder-Balk Woods is on the map.']) assert.ok(MAP_LINE.test(line), line);
});

test('people joining people stay', () => {
    for (const line of ['Sai joins Rav and Ys at the fire.', 'The Grey Wolf joins Rav and Ys.', 'Ys slicked the cobbles.']) assert.ok(!MAP_LINE.test(line), line);
});
