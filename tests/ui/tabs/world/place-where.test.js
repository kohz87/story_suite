import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/dom.js';
import { whereFrom, whereOutside } from '../../../../ui/tabs/world/place-sheet.js';
import { worldTab } from '../../../../ui/tabs/world/world.js';

const town = { name: 'Auvoth', x: 100, y: 100 };

test('a district says how far and which way it lies from its town, as a fact (north is up: smaller y)', () => {
  assert.equal(whereFrom({ x: 100.2, y: 99.8 }, town, 1), '280 m north-east of the centre of Auvoth');
  assert.equal(whereFrom({ x: 100, y: 102 }, town, 1), '2 km south of the centre of Auvoth');
  assert.equal(whereFrom({ x: 97, y: 100 }, town, 0.5), '1.5 km west of the centre of Auvoth');
  assert.equal(whereFrom({ x: 100.996, y: 100 }, town, 1), '1 km east of the centre of Auvoth');
});

test('no scale: the direction only; the same point: at the centre; no coordinates or no town: nothing', () => {
  assert.equal(whereFrom({ x: 101, y: 100 }, town, null), 'East of the centre of Auvoth');
  assert.equal(whereFrom({ x: 100, y: 100 }, town, 1), 'At the centre of Auvoth');
  assert.equal(whereFrom({}, town, 1), null);
  assert.equal(whereFrom({ x: 1, y: 1 }, null, 1), null);
});

test('a told spot says its own words, with the name its ward has now; a guessed one says it is a guess', () => {
  const told = { x: 100.1, y: 100, told: '150 m east of Hulkrow' };
  assert.equal(whereFrom(told, town, 1), '150 m east of Hulkrow');
  assert.equal(whereFrom(told, town, 1, { name: 'Auvoth / Hulk of Row' }), '150 m east of Hulk of Row');
  assert.equal(whereFrom({ x: 100.4, y: 100, guessed: true }, town, 1), "Not known yet: the map's guess");
});

test('the sheet the map opens has the scale and the ward', () => {
  installFakeDom();
  const P = (id, name, x, y, more = {}) => ({ id, name, kind: 'district', region: null, x, y, visited: true, here: false, danger: 'safe', ...more });
  const places = [P('t', 'Auvoth', 100, 100, { kind: 'capital', here: true }), P('h', 'Auvoth / Hulkrow', 100, 100.2), P('b', 'Auvoth / Barge', 100, 100.1, { told: '100 m north of the old hulks', from: 'h' }),
    P('g', 'Auvoth / Attic', 100.4, 100, { guessed: true }), P('c', 'Copse', 100, 80, { outside: true, told: '20 km north of Auvoth' })];
  const where = id => {
    const tab = worldTab({ places, routes: [], kmPerUnit: 1 }, { rpg: true, width: 1000, view: 'map' });
    for (let i = 0; i < 20; i += 1) tab.querySelector('[data-card="map"]').zoom(1);
    tab.querySelector(`g.pl[data-pl="${id}"]`).click();
    const terms = tab.querySelectorAll('.kv dt').map(dt => dt.textContent);
    return terms.includes('Where') ? tab.querySelectorAll('.kv dd')[terms.indexOf('Where')].textContent : null;
  };
  assert.deepEqual(['h', 'b', 'g', 'c'].map(where), ['200 m south of the centre of Auvoth', '100 m north of Hulkrow', "Not known yet: the map's guess", null]);
});

test('a known place out of town with no words kept has them for its Edit box, from the nearest known place due one of the eight ways', () => {
  const at = (id, x, y, more = {}) => ({ id, name: id, x, y, ...more });
  const copse = at('Copse', 40, -41.25, { outside: true }), ridge = at('Ridge', 40, -42.917, { outside: true });
  const places = [at('Sails', 40, -40), at('Sails / Row', 40, -42.9), at('Oxbow', 38, -49), at('Guess', 40, -42.8, { outside: true, guessed: true }), copse, ridge];
  assert.equal(whereOutside(ridge, places, 9.6), '16 km north of Copse');
  assert.equal(whereOutside(copse, places, 9.6), '12 km north of Sails');
  assert.equal(whereOutside(places[3], places, 9.6), '', 'a guess has none');
  assert.equal(whereOutside(places[0], places, 9.6), '', 'nor a town');
  assert.equal(whereOutside(ridge, places, undefined), '');
  assert.equal(whereOutside(at('Off', 41, -44, { outside: true }), [places[0]], 9.6), '', 'none lies due one of the eight ways');
});
