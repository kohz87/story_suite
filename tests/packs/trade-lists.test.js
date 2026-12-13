// What a world pack's regions and places make and lack (packs/validate/world-parts/trade.js).
import test from 'node:test';
import assert from 'node:assert/strict';

import { checkPlace } from '../../packs/validate/world-parts/places.js';
import { checkRegions } from '../../packs/validate/world-pack-parts/regions.js';

const region = (extra, v4 = true) => { const problems = []; return { out: checkRegions([{ id: 'river', name: 'River', ...extra }], (code, path, message) => problems.push({ code, path, message }), v4), problems }; };
const place = (extra, v4 = true) => { const problems = []; return { out: checkPlace({ name: 'Auvoth', x: 1, y: 1, ...extra }, 'p', 'Place', (code, path, message) => problems.push({ code, path, message }), v4), problems }; };

test('a region and a place keep their lists, tidied and said once; an empty list is none', () => {
    for (const check of [region, place]) {
        const { out, problems } = check({ makes: [' salt  fish ', 'Salt  fish', 'grain'], lacks: [] });
        const kept = Array.isArray(out) ? out[0] : out;
        assert.deepEqual(problems, []);
        assert.equal(kept.makes.length, 2);
        assert.equal(Object.hasOwn(kept, 'lacks'), false);
    }
});

test('a list that is no list, too long, or holds a comma is refused, and so is one thing in both', () => {
    for (const check of [region, place]) for (const extra of [{ makes: 'grain' }, { lacks: [''] }, { lacks: [7] }, { makes: ['salt, fish'] }, { makes: ['x'.repeat(41)] }, { makes: Array.from({ length: 9 }, (_, i) => `good ${i}`) }, { makes: ['Grain'], lacks: ['grain'] }]) {
        const { problems } = check(extra);
        assert.equal(problems.length, 1, JSON.stringify(extra));
        assert.equal(problems[0].code, 'BAD_RECORD');
    }
});

test('format 3 has no such fields', () => {
    for (const check of [region, place]) assert.equal(check({ makes: ['grain'] }, false).problems[0].code, 'UNKNOWN_FIELD');
});
