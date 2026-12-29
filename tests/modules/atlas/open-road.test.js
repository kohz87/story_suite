// A road with no town beside it is told as one (owner, 30 Dec: the narrator put an outpost of another road halfway along a direct one).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openRoad } from '../../../modules/atlas/atlas/open-road.js';
import { part } from '../../../modules/atlas/atlas/index.js';
import { deepFreeze, makeState, queryFor } from './helpers/fake-ctx.js';

const place = (id, x, y, more = {}) => ({ id, name: id, kind: 'town', x, y, ...more });
const pointOf = at => (Number.isFinite(at?.x) ? { x: at.x, y: at.y } : null);
const open = (others, kind = 'road', to = place('B', 100, 0)) => openRoad({ places: [place('A', 0, 0), to, ...others] }, place('A', 0, 0), to, kind, pointOf);

test('open only on land, between known points, with no lived-in place near the line', () => {
    assert.equal(open([]), true);
    assert.equal(open([place('Far', 50, 20), place('Past', 120, 0), place('Fen', 50, 0, { kind: 'wild' }), place('Vault', 50, 0, { hidden: true }), place('A / Gate', 10, 0), place('Deep', 50, 0, { layer: 'under' })]), true);
    for (const kind of ['town', 'outpost', 'lock town', 'fort']) assert.equal(open([place('Mid', 50, 3, { kind })]), false, kind);
    for (const kind of ['river', 'sea lane', 'air route', '']) assert.equal(open([], kind), false, kind);
    assert.equal(open([], 'road', place('B', undefined, undefined)), false);
});

const pack = JSON.parse(readFileSync(new URL('../../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8')).content;
const tail = (here, said) => {
    const state = deepFreeze(makeState({ place: here }));
    return part.context.tail({ state, query: (name, args) => queryFor(pack)(state, name, args), settings: () => ({}), chat: { length: 3, lastUser: said, lastReply: '' } }).optional;
};

test('the shipped map: the road from Bluewatch to Auvoth is told as straight when Auvoth is named', () => {
    assert.ok(tail('Bluewatch Village', 'We set out for Auvoth.').includes('The way from Bluewatch Village to Auvoth on foot: straight there, no town or outpost on the way, 3.5 days.'), tail('Bluewatch Village', 'We set out for Auvoth.').join('\n'));
    assert.equal(tail('Bluewatch Village', 'We wait.').some(text => /straight there/.test(text)), false);
    assert.match(tail('Bluewatch Village', 'We set out for Wolfmere Outpost.').join('\n'), /The way from Bluewatch Village to Wolfmere Outpost on foot, by these stops/);
});
