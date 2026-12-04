// A reply without the `ageAnchor` mark, live and on Re-read, stores whole dossier records exactly as 0.1.8 did (fixtures/age-parity-0.1.8.json,
// made on that tree; see helpers/age-parity.js), on each kind of calendar, with the head's clock moved or not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PARITY_CALENDARS, ageParity } from './helpers/age-parity.js';
import { toCurrentPackShape } from './helpers/age-parity-shape.js';

const file = path => readFileSync(new URL(path, import.meta.url), 'utf8');
// A record names the version of the pack it came from; the shipped Ersveil's moves on, so the fixture is read with today's.
const { version } = JSON.parse(file('../../examples/packs/ersveil/pack.json'));
const AS_0_1_8 = JSON.parse(file('./fixtures/age-parity-0.1.8.json'), (key, value) => (key === 'packVersion' && value === '4.3.0' ? version : value));

for (const name of Object.keys(PARITY_CALENDARS)) {
    for (const moved of [false, true]) {
        const label = `${name}${moved ? ', clock moved' : ''}`;
        test(`a reply without the mark stores and re-reads as 0.1.8: ${label}`, async t => {
            t.mock.method(console, 'warn', () => {});
            const now = await ageParity(name, moved);
            assert.deepEqual(now.stored, toCurrentPackShape(AS_0_1_8[label].stored), 'stored');
            assert.deepEqual(now.reread, toCurrentPackShape(AS_0_1_8[label].reread), 'after the Re-read');
        });
    }
}
