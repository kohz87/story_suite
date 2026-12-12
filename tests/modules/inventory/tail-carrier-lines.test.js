// The packer's lines keep the carrier's name: a line that goes on inside a bag, and the "Also carried" lines that take over in the middle of one, name it again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, partPhrase } from '../../../modules/inventory/prompt-parts/packing.js';

const long = n => `Thing ${n} ${'x'.repeat(50)}`;

test('a wrapped line inside a bag names the bag again, with the label', () => {
  const { lines, taken } = pack('Carried', ['Rope', partPhrase('in Sack', long(1)), long(2), long(3), long(4), partPhrase('on Cart', 'Hay')], 2000);
  assert.equal(taken, 6);
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith(`Carried: Rope; in Sack: ${long(1)}, ${long(2)}`));
  assert.ok(lines[1].startsWith('Carried: in Sack: Thing '));
  assert.ok(lines[1].endsWith('; on Cart: Hay'));
  assert.ok(lines.every(line => line.length <= 200));
});

test('packing on from the middle of a bag names it, and its parts stay apart with "; "', () => {
  const phrases = ['Rope', partPhrase('in Sack', 'Nails'), 'Pry-bar', 'Pot', partPhrase('on Cart', 'Hay')];
  const main = pack('Carried', phrases, 34);
  assert.deepEqual(main.lines, ['Carried: Rope; in Sack: Nails']);
  const rest = pack('Also carried', phrases, 200, main.taken);
  assert.deepEqual(rest.lines, ['Also carried: in Sack: Pry-bar, Pot; on Cart: Hay']);
  assert.equal(main.taken + rest.taken, phrases.length);
  assert.equal(rest.used, rest.lines[0].length + 1);
});

test('loose things first: a line that starts before any bag names none', () => {
  assert.deepEqual(pack('Carried', ['Rope', 'Hook'], 200).lines, ['Carried: Rope, Hook']);
  assert.deepEqual(pack('Also carried', ['Rope', 'Hook', partPhrase('in Sack', 'Nails')], 200, 1).lines, ['Also carried: Hook; in Sack: Nails']);
});
