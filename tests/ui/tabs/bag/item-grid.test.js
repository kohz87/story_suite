import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagFixture } from '../../../../ui/fixtures/bag.js';
import { itemsCard, itemTile, memberName, KIND_LABEL } from '../../../../ui/tabs/bag/item-grid.js';
import { makeCtx } from './helpers.js';

const rows = card => card.querySelectorAll('.itm');

test('default filter is In bag: carried items only, with counts on the chips', () => {
  installFakeDom();
  const bag = bagFixture();
  const card = itemsCard(bag, makeCtx());
  const chips = card.querySelectorAll('.fil button');
  assert.equal(chips.length, 8);
  assert.match(chips[0].textContent, /^In bag/);
  assert.equal(chips[0].getAttribute('aria-pressed'), 'true');
  assert.equal(rows(card).length, bag.filters[0].count);
  assert.equal(rows(card).some(r => r.dataset.stack === 'steel-longsword'), false);
});

test('Worn lists worn items with the wearer name; other chips filter by kind', () => {
  installFakeDom();
  const bag = bagFixture();
  const card = itemsCard(bag, makeCtx());
  card.querySelector('[data-f="worn"]').click();
  assert.equal(rows(card).length, bag.filters[1].count);
  assert.equal(rows(card)[0].querySelector('.k').textContent, 'Astra');
  card.querySelector('[data-f="use"]').click();
  assert.deepEqual(rows(card).map(r => r.querySelector('.k').textContent), ['Use', 'Use', 'Use']);
  assert.equal(card.querySelector('[data-f="use"]').getAttribute('aria-pressed'), 'true');
});

test('typing in Find searches all items by name and clears the filter highlight', () => {
  installFakeDom();
  const card = itemsCard(bagFixture(), makeCtx());
  const search = card.querySelector('.srch');
  assert.equal(search.hasAttribute('hidden'), true);
  card.querySelector('.ihead button').click();
  assert.equal(search.hasAttribute('hidden'), false);
  search.value = ' LONGSWORD ';
  search.dispatch('input');
  assert.equal(rows(card).length, 1);
  assert.equal(card.querySelector('.fil [aria-pressed="true"]'), null);
  search.value = 'zzz';
  search.dispatch('input');
  assert.equal(card.querySelector('.fine').textContent, 'Nothing here.');
  card.querySelector('[data-f="all"]').click();
  assert.equal(search.value, '');
});

test('tapping a tile hands the item to onItem', () => {
  installFakeDom();
  const got = [];
  const card = itemsCard(bagFixture(), { ...makeCtx(), onItem: it => got.push(it.stack) });
  rows(card)[0].click();
  assert.equal(got.length, 1);
});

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

test('an empty bag keeps the Items card with + Add; Story-only grid is marked norpg', () => {
  installFakeDom();
  const empty = itemsCard({ rpg: true, items: [], filters: [] }, {});
  assert.equal(empty.querySelector('.igrid').textContent, 'Nothing here.', 'an empty bag keeps the card, so + Add is there (the starting kit)');
  assert.equal(empty.querySelectorAll('.ihead .btn2').some(b => b.textContent === '+ Add'), true);
  assert.equal(itemsCard(undefined, {}), null);
  assert.equal(itemsCard(bagFixture({ rpg: false }), makeCtx()).querySelector('.igrid').classList.contains('norpg'), true);
});

test('memberName uses ctx.members, then the capitalised id, then empty', () => {
  assert.equal(memberName('astra', { members: { astra: 'Astra Vey' } }), 'Astra Vey');
  assert.equal(memberName('brann'), 'Brann');
  assert.equal(memberName(null), '');
  assert.equal(KIND_LABEL.material, 'Materials');
});

test('stacks that share a pile key are one tile with their count summed; it opens the pile list, and a row there opens that pile (29 Nov)', async () => {
  installFakeDom();
  const { pileSheet } = await import('../../../../ui/tabs/bag/pile-sheet.js');
  const bag = bagFixture();
  const meat = (stack, qty, desc) => ({ ...bag.items.find(i => !i.wornBy && i.kind === 'goods'), stack, name: 'Wolf-Meat', qty, note: desc, pile: 'goods|wolf-meat|party|' });
  const items = [...bag.items, meat('m1', 2, 'two lean haunches'), meat('m2', 2, 'two more haunches')];
  const got = [];
  const card = itemsCard({ ...bag, items }, { ...makeCtx(), onPile: piles => got.push(piles.map(p => p.stack)), onItem: it => got.push(it.stack) });
  const tile = rows(card).filter(r => r.querySelector('.n').textContent === 'Wolf-Meat');
  assert.equal(tile.length, 1);
  assert.equal(tile[0].dataset.piles, '2');
  assert.equal(tile[0].querySelector('.q').textContent, '×4');
  tile[0].click();
  assert.deepEqual(got, [['m1', 'm2']]);
  const opened = [];
  const sheet = pileSheet(items.slice(-2), { onItem: it => opened.push(it.stack) });
  const piles = sheet.querySelectorAll('.pile');
  assert.deepEqual(piles.map(p => p.textContent), ['×2two lean haunches›', '×2two more haunches›']);
  piles[1].click();
  assert.deepEqual(opened, ['m2']);
  assert.match(sheet.textContent, /×4/);
});
