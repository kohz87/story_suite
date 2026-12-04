import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkShape } from '../../../ui/contract/shapes.js';
import { BAG_SHAPE } from '../../../ui/contract/bag.js';
import { bagFixture } from '../../../ui/fixtures/bag.js';

describe('BAG_SHAPE', () => {
  it('accepts the default, story-only and over-the-limit variants', () => {
    for (const opts of [{}, { rpg: false }, { over: true }]) {
      assert.deepEqual(checkShape(bagFixture(opts), BAG_SHAPE), []);
    }
  });

  it('rejects a bad item kind and a bad qty', () => {
    const vm = bagFixture();
    vm.items[0].kind = 'junk';
    vm.items[1].qty = 'many';
    assert.deepEqual(checkShape(vm, BAG_SHAPE), [
      'items[0].kind: expected one of [gear, use, supply, goods, material, quest], got "junk"',
      'items[1].qty: expected number, got string',
    ]);
  });
});
