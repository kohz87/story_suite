import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagFixture } from '../../../../ui/fixtures/bag.js';
import { itemTile, memberName, KIND_LABEL } from '../../../../ui/tabs/bag/item-grid.js';

test('tile marks: rarity, quantity, new, torn, wearer; Story-only drops rarity and torn', () => {
  installFakeDom();
  const items = bagFixture().items;
  const draught = itemTile(items.find(i => i.stack === 'healing-draught'), true);
  assert.equal(draught.querySelector('.q').textContent, '×3');
  assert.ok(draught.querySelector('.nw'));
  const shield = itemTile(items.find(i => i.stack === 'oak-round-shield'), true);
  assert.ok(shield.querySelector('.wear'));
  assert.ok(shield.querySelector('.wr'));
  assert.equal(shield.classList.contains('r-unc'), true);
  const plain = itemTile(items.find(i => i.stack === 'oak-round-shield'), false);
  assert.equal(plain.querySelector('.wear'), null);
  assert.equal(plain.classList.contains('r-unc'), false);
  const unknownGlyph = itemTile({ ...items[0], glyph: 'nope', qty: 1, wornBy: null, isNew: false }, true);
  assert.ok(unknownGlyph.querySelector('svg'));
});

test('memberName uses ctx.members, then the capitalised id, then empty', () => {
  assert.equal(memberName('astra', { members: { astra: 'Astra Vey' } }), 'Astra Vey');
  assert.equal(memberName('brann'), 'Brann');
  assert.equal(memberName(null), '');
  assert.equal(KIND_LABEL.material, 'Materials');
});
