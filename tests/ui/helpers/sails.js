// The owner's pack as the map has it, with ten places a story told round Thousand Sails: the data of the map's order and growth tests.
import { readFileSync } from 'node:fs';

const pack = JSON.parse(readFileSync(new URL('../../../examples/packs/arsveil-type0/pack.json', import.meta.url), 'utf8'));
export const SAILS = 'Thousand Sails';
export const SIZES = [[362, 400], [362, 702], [940, 860], [1280, 700]];
// Ten places a story told, as the atlas put them (y grows north there): [name, kind, x, y, the ward it was told from].
const TOLD = [
  ['Ledger River Willow-Flats', 'wild', 40, 40.104167], ['Ledger Towpath Willow-Copse', 'wild', 40, 41.25],
  ['Tallow-House', 'building', 39.989583, 39.947917, 'Hulkrow'], ["Bone-cutter's house", 'building', 40.015625, 39.947917, 'Hulkrow'],
  ["Cooper's Rest", 'building', 40, 40.079167, 'Kettle Row'], ['Bake-house', 'building', 40.074269, 40.162269, 'Lockhead'],
  ['Coal-lighters', 'ship', 40.089, 40.166583, 'Lockhead'], ['Rag Barge', 'vessel', 40, 39.96875, 'Hulkrow'],
  ["Sailmakers' Steps", 'spot', 40.16675, 40, 'River Yard'], ['Spice-Lighter', 'vessel', 40.089, 40.187417, 'Lockhead'],
];

/** The places of the map, you at the place named `here`; `more`: further places. */
export function sailsWorld(here, more = []) {
  const places = pack.content.places.filter(p => !p.hidden && Number.isFinite(p.x) && Number.isFinite(p.y)).map(p => ({ id: p.id ?? p.name, name: p.name, kind: p.kind ?? '', x: p.x, y: -p.y, visited: true, here: false }));
  const ward = name => places.find(p => p.name === `${SAILS} / ${name}`).id;
  for (const [name, kind, x, y, from] of TOLD) {
    const camp = kind === 'wild';
    places.push({ id: name, name: camp ? name : `${SAILS} / ${name}`, kind, x, y: -y, visited: true, here: false, ...(camp ? { outside: true } : { from: ward(from) }) });
  }
  places.push(...more);
  if (here) places.find(p => p.name === here).here = true;
  return places;
}
