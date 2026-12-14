// The world step reads each text and each ref once, and asks what does not depend on the place once a day: the answers are those of asking every time, at every place.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { anchorString, conditionString } from '../../../../modules/world/daily/grammar.js';
import { buildGeo, resolveRef } from '../../../../modules/world/daily/geo.js';
import { ancestors } from '../../../../modules/world/daily/geo-scope.js';
import { bindOf, masked, placesFor } from '../../../../modules/world/daily/placement.js';
import { readOnce } from '../../../../modules/world/daily/read-once.js';
import { requiresAt, requiresHold } from '../../../../modules/world/daily/requires.js';
import { makeWs } from '../../../../modules/world/daily/step.js';
import { world } from './helpers.js';

const entry = (name, ref, scope, fadesAt = null) => ({ [`${name}@${ref}`]: { name, scope, ref, since: 0, fadesAt, why: '', by: 'code', rev: 0 } });
const stepAt = (table, masks = {}) => makeWs({ world: world(), table, state: { day: 4, start: 1, masks }, today: 5, seed: 's' }).ws;

test('a text is read once, its reading cannot be changed by a caller, and a reader that is full starts again', () => {
    let reads = 0;
    const read = readOnce(text => { reads += 1; return text === 'none' ? null : { text }; });
    assert.equal(read('a'), read('a'));
    assert.deepEqual([read('none'), read('none'), reads], [null, null, 2]);
    assert.throws(() => { read('a').text = 'b'; }, TypeError);
    for (let i = 0; i < 5001; i += 1) read(`t${i}`);
    assert.deepEqual(read('a'), { text: 'a' });
    assert.ok(Object.isFrozen(conditionString('unrest@place')) && Object.isFrozen(anchorString('fired:x + 90 days')));
    assert.deepEqual([conditionString(undefined), anchorString(5)], [null, null]);
});

test('a ref is read per map: the same word names another thing on another map', () => {
    const one = buildGeo({ places: [{ name: 'Ford', region: 'Vale', kind: 'town' }] });
    const other = buildGeo({ places: [{ name: 'Hill', region: 'Ford', kind: 'town' }] });
    assert.deepEqual([resolveRef(one, 'ford').kind, resolveRef(other, 'ford').kind, resolveRef(one, 'hill')], ['place', 'region', null]);
    assert.deepEqual([ancestors(one, 'Ford'), ancestors(other, 'Ford'), ancestors(one, '')], [['Ford', 'Vale', 'the Wilds'], ['Ford', 'the Wilds'], []]);
});

test('asked once for the day and then per place: the same places as asking each place everything', () => {
    const defs = [
        {}, { requires: ['unrest@place'] }, { needs: ['unrest@region', 'peace@place'] }, { requires: ['unrest@Town', 'unrest@place'] }, { requires: ['start'] }, { requires: ['fired:never'] },
        { requiresAny: ['unrest@place', 'at-war@realm'] }, { requiresAny: ['fired:never', 'crown-contested@place'] }, { requiresAny: ['start', 'unrest@place'] }, { requires: ['start'], requiresAny: ['fired:never'] },
        { requires: ['power:Crown >= 5'] }, { requires: ['in:@region'] }, { requires: ['no such thing@nowhere'] },
    ];
    const tables = [{}, entry('unrest', 'Town', 'place'), entry('unrest', 'Valegard', 'region'), { ...entry('unrest', 'Highmark Empire', 'realm'), ...entry('peace', 'Oakhollow', 'place') }, entry('unrest', 'Town', 'place', 1440), entry('at-war', 'River Realm', 'realm')];
    for (const table of tables) for (const masks of [{}, { 'unrest@Town': true }]) {
        const ws = stepAt(table, masks);
        for (const def of defs) {
            const holds = requiresAt(ws, def, 5);
            const want = ws.geo.places.filter(place => requiresHold(ws, def, 5, bindOf(place))).map(place => place.name);
            assert.deepEqual(holds ? ws.geo.places.filter(place => holds(bindOf(place))).map(place => place.name) : [], want, JSON.stringify([def, Object.keys(table), masks]));
        }
    }
});

test('the places of a `where` are kept for the map, and a place that falls is left out from that day', () => {
    const ws = stepAt({});
    const where = { kinds: ['town'] };
    const names = list => list.map(({ place }) => place.name);
    assert.equal(placesFor(ws, where, 5), placesFor(ws, where, 6));
    assert.deepEqual(names(placesFor(ws, where, 5, { template: true })), ['Oakhollow', 'Town']);
    const status = [...ws.declared.values()].find(row => row.placeStatus).name;
    ws.table[`${status}@Town`] = entry(status, 'Town', 'place')[`${status}@Town`];
    assert.deepEqual([names(placesFor(ws, where, 5, { template: true })), names(placesFor(ws, where, 5))], [['Oakhollow'], ['Oakhollow', 'Town']]);
    assert.deepEqual(ws.geo.places.filter(place => masked(ws, place, 5)).map(place => place.name), ['Town']);
});
