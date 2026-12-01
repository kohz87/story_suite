import test from 'node:test';
import assert from 'node:assert/strict';
import { rareKindsUsed } from '../../../modules/director/rare-kinds.js';

const view = (domains, query = null) => ({ state: { domains }, query });

test('a quiet story uses no rare kinds', () => {
    assert.deepEqual(rareKindsUsed(view({})), { chronicle: false, map: false, routes: false });
});

test('a kept world event or faction turns on the chronicle kind', () => {
    assert.equal(rareKindsUsed(view({ chronicle: { events: { e1: {} } } })).chronicle, true);
    assert.equal(rareKindsUsed(view({ chronicle: { factions: { f1: {} } } })).chronicle, true);
    assert.equal(rareKindsUsed(view({ chronicle: { events: {} } })).chronicle, false);
});

test('a kept route or a landmark turns on the map kind; routes only for a route', () => {
    const routed = rareKindsUsed(view({ atlas: { routes: { r1: {} } } }));
    assert.deepEqual(routed, { chronicle: false, map: true, routes: true });
    const landmark = rareKindsUsed(view({ atlas: { places: { p1: { kind: 'landmark' } } } }));
    assert.deepEqual(landmark, { chronicle: false, map: true, routes: false });
    const made = rareKindsUsed(view({ atlas: { places: { p1: { kind: 'ruin', made: true } } } }));
    assert.equal(made.map, true);
});

test('a bad query never throws and counts no routes', () => {
    const broken = rareKindsUsed(view({}, () => { throw new Error('no pack'); }));
    assert.deepEqual(broken, { chronicle: false, map: false, routes: false });
    assert.deepEqual(rareKindsUsed(null), { chronicle: false, map: false, routes: false });
});
