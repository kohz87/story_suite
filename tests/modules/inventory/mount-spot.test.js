// Which place a mount's `where` names (mount-spot.js, mount-stand.js), over made-up places: a known place wins over the phrase, a town and a telling word mean
// its one spot, nothing is guessed between two, state words make no place, and with no known place the words after the last at, in, inside or outside stand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deepFreeze } from '../../../core/ops/freeze.js';
import { knownSpots } from '../../../modules/inventory/known-spots.js';
import { standing } from '../../../modules/inventory/mount-stand.js';

const MAP = ['Tarn', 'Tarn / East-Wall Meadows', 'Tarn / The Tin Sledge', 'Tarn / North Gate', 'Hallow', 'Hallow / The Brass Eel', 'Low Barley Croft', 'Quill Court', 'Pell / South Gate', 'Orrin / South Gate'];
const atlasOf = names => deepFreeze({ places: Object.fromEntries(names.map((name, n) => [`pl_${n}`, { name }])) });
const atlas = atlasOf(MAP);
const at = (where, more = {}, here = '', crew = ['Rav', 'Wren']) => { const { withParty, place } = standing(where, { here, crew, spots: knownSpots({ atlas, scene: { place: { name: here } }, ...more }) }); return withParty ? 'with' : place; };
const all = rows => { for (const [where, want] of rows) assert.equal(at(where), want, where); };

test('how the animal is makes no place: a town and a telling word of one spot are that spot', () => {
  all([
    ['rested and winter-coated inside the east-wall grass-pen in Tarn', 'Tarn / East-Wall Meadows'],
    ['rested inside the east-wall grass-pen in Tarn', 'Tarn / East-Wall Meadows'],
    ['parked across the hurdle-gate of the rented east-wall grass-pen in Tarn', 'Tarn / East-Wall Meadows'],
    ['greased and loaded with four tin pails in Tarn\'s east-wall grass-pen', 'Tarn / East-Wall Meadows'],
    ['greased and loaded with four grain-sacks and twenty-four rations in Tarn\'s eas…', 'Tarn / East-Wall Meadows'],
    ['stabled in the upper yard at The Brass Eel in Hallow', 'Hallow / The Brass Eel'],
    ['packed and waiting in The Brass Eel\'s coach-yard', 'Hallow / The Brass Eel'],
  ]);
});

test('a known place wins over the phrase; a bare town, or a spot nobody can tell, is the town', () => {
  all([
    ['grazing unhaltered between the mares and the road at Low Barley Croft', 'Low Barley Croft'],
    ['stabled at the low barley croft', 'Low Barley Croft'],
    ['halted beside the granite conduit fifty paces outside Tarn\'s southwest gate', 'Tarn'],
    ['halted beside the cedar hay-shed on Quill Court\'s outer green, pulling the sled', 'Quill Court'],
    ['stabled in Tarn', 'Tarn'],
    ['tied up in a yard in Tarn', 'Tarn'],
    ['greased and loaded with tin pails in Tarn', 'Tarn'],
    ['Tarn / Tanner\'s Row, spare gear and panniers', 'Tarn / Tanner\'s Row'],
  ]);
  assert.equal(at('rested in the east-wall pen in Tarn', { atlas: atlasOf(['Tarn', 'Tarn / East-Wall Meadows', 'Tarn / East-Wall Kennels']) }), 'Tarn', 'never a guess between two');
  assert.equal(at('hidden by the South Gate'), 'hidden by the South Gate', 'two towns have one');
  assert.equal(at('stabled at The Brass Eel in Tarn'), 'Tarn', 'the one known is another town\'s');
  assert.equal(at('penned at the pen in Tarn', { atlas: atlasOf(['Tarn / Old Kiln']) }), 'Tarn', 'a town known only by its spot');
});

test('a road, a longer name or a distance from a place is not that place; with none known the last at, in, inside or outside says it', () => {
  all([
    ['tethered beside the Tarn road', 'tethered beside the Tarn road'],
    ['stabled at Tarn Hollow', 'Tarn Hollow'],
    ['tethered beside the cart at Reed Mill', 'Reed Mill'],
    ['tethered in a flooded brick-pit outside Ditch-Row', 'Ditch-Row'],
    ['resting in loosened traces', 'resting in loosened traces'],
    ['parked in The Rusty Pike yard, lightened and loaded with wool', 'The Rusty Pike yard'],
    ['left at the Stray Oar', 'the Stray Oar'],
    ['parked behind the guild annex', 'parked behind the guild annex'],
    ['hidden in frosted reeds three miles north of Tarn', 'frosted reeds three miles north of Tarn'],
  ]);
});

test('the scene\'s place: a mount there is with the party, as one stabled at it; the rest of the town is not; brackets say nothing of where it is', () => {
  const pen = 'rested inside the east-wall grass-pen in Tarn';
  assert.equal(at(pen, {}, 'Tarn / East-Wall Meadows'), 'with');
  assert.equal(at('stabled at Tarn / East-Wall Meadows', {}, 'Tarn / East-Wall Meadows'), 'with', 'the rule it follows');
  assert.equal(at(pen, {}, 'Tarn / The Tin Sledge'), 'Tarn / East-Wall Meadows');
  assert.equal(at('penned at Low Barley Croft (named Asta, bonded to Rav)'), 'Low Barley Croft');
  assert.equal(at('at Low Barley Croft (ridden by Rav)'), 'with');
  const stand = where => standing(where, { here: 'Tarn / The Tin Sledge', spots: knownSpots({ atlas }) });
  assert.deepEqual(stand('halted on Tarn\'s outer green'), { withParty: false, place: 'Tarn', reach: 'halted on Tarn\'s outer green' }, 'a spot nobody knows is not at hand all over town');
  assert.deepEqual(stand('stabled in Tarn'), { withParty: false, place: 'Tarn' });
  assert.equal(at('penned at Low Barley Croft (named As'), 'Low Barley Croft', 'a bracket cut at the cap');
});

test('places things are left at, bases, capped places and the packs\' count too, as they are written there; an alias is its place', () => {
  const inventory = { stacks: { s1: { id: 's1', place: 'the Old Kiln' } }, caps: { 'Moss Barn': 9 }, bases: ['Fen House'] };
  const own = where => at(where, { inventory });
  assert.deepEqual(['resting in the Old Kiln', 'fed at Moss Barn', 'asleep inside Fen House'].map(own), ['the Old Kiln', 'Moss Barn', 'Fen House']);
  const rows = deepFreeze([{ name: 'Sable Weir', aliases: ['The Weir'] }, { name: 'Secret Vault', hidden: true }]);
  const pack = where => standing(where, { spots: knownSpots({ atlas }, () => rows) }).place;
  assert.deepEqual([pack('rested at the Weir'), pack('rested by the Secret Vault')], ['Sable Weir', 'rested by the Secret Vault']);
  assert.deepEqual(standing('rested in Tarn', { spots: null }), { withParty: false, place: 'rested in Tarn' }, 'without the known places it reads as before');
});

test('a map of several hundred places is made ready once, not walked for each mount', () => {
  let reads = 0;
  const places = Object.fromEntries(Array.from({ length: 600 }, (_, n) => [`pl_${n}`, Object.freeze({ get name() { reads += 1; return `Town${n} / Spot ${n}`; } })]));
  const big = Object.freeze({ places: Object.freeze(places) });
  for (let n = 0; n < 50; n += 1) standing(`rested at Town${n} by the spot`, { spots: knownSpots({ atlas: big }) });
  const once = reads;
  for (let n = 0; n < 50; n += 1) standing(`tired at Town${n} by the spot`, { spots: knownSpots({ atlas: big }) });
  assert.equal(reads, once);
});
