// The item sheet's Give to… (a person present, `inventory.give`) and the Edit form's Container (`inventory.edit { stack, container }`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/ui-fake-dom.js';
import { bagFixture } from '../../../../ui/fixtures/bag.js';
import { checkShape } from '../../../../ui/contract/shapes.js';
import { BAG_SHAPE } from '../../../../ui/contract/bag.js';
import { itemSheet } from '../../../../ui/tabs/bag/item-sheet.js';
import { itemPatch } from '../../../../ui/tabs/bag/item-edit.js';
import { boxChoices, giveTargets } from '../../../../ui/select/bag-boxes.js';
import { makeCtx } from './helpers.js';

const row = (stack, name, extra = {}) => ({ stack, def: `story/${name}`, name, owner: 'party', equipped: null, ...extra });
const base = () => bagFixture({ rpg: false }).items.find(item => item.name === 'Rope, 50 ft');
const labels = el => el.querySelectorAll('.brow .btn2').map(button => button.textContent);
const SAI = { id: 'npc_sai', name: 'Sai', portrait: null };

test('the people present are offered, never someone away or dead', () => {
  const list = [{ id: 'npc_sai', name: 'Sai', present: true }, { id: 'npc_b', name: 'Bo', present: false }, { id: 'npc_c', name: 'Cy', present: true, lifeState: 'deceased' }];
  assert.deepEqual(giveTargets(list), [SAI]);
  assert.deepEqual(giveTargets(null), []);
});

test('containers offered follow the engine\'s nesting rule, the ones in use first; worn, left and others\' pieces have none', () => {
  const rows = [row('it_pack', 'Pack'), row('it_quiv', 'Quiver', { in: 'it_pack' }), row('it_arrw', 'Arrows', { in: 'it_quiv' }), row('it_bead', 'Bead'),
    row('it_sword', 'Sword', { equipped: 'weapon' }), row('it_tent', 'Tent', { place: 'Gull Steps' }), row('it_theirs', 'Cup', { owner: 'ac_ren' })];
  const out = boxChoices(rows);
  assert.deepEqual(out.it_bead.boxes.map(box => box.name), ['Pack', 'Quiver'], 'never inside the worn sword, the arrows (a third level), the tent left behind or another\'s cup');
  assert.equal(out.it_arrw.inside, 'it_quiv');
  assert.equal(out.it_pack, undefined, 'a pack two levels full fits nowhere');
  assert.deepEqual([out.it_sword, out.it_tent, out.it_theirs], [undefined, undefined, undefined]);
});

test('Give to… picks a person present and sends inventory.give; a refusal keeps the sheet open with the reason', async () => {
  installFakeDom();
  const sent = [], ctx = { ...makeCtx(), givees: [SAI] };
  ctx.port = { command: async (type, payload) => { sent.push([type, payload]); return { ok: false, message: 'Sai already keeps as many keepsakes as they can.' }; } };
  const el = itemSheet(base(), ctx);
  assert.deepEqual(labels(el), ['Give to…', 'Drop']);
  el.querySelector('.btn2.pri').click();
  el.querySelector('.pick .mb').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(sent, [['inventory.give', { stack: base().stack, person: 'npc_sai' }]]);
  assert.equal(el.querySelector('.pick-wrap .err').textContent, 'Sai already keeps as many keepsakes as they can.');
});

test('with nobody present, or on an item someone else holds, there is no Give to…', () => {
  installFakeDom();
  assert.deepEqual(labels(itemSheet(base(), { ...makeCtx(), givees: [] })), ['Drop']);
  assert.equal(labels(itemSheet({ ...base(), gone: 'Torka' }, { ...makeCtx(), givees: [SAI] })).includes('Give to…'), false);
});

test('the Edit form\'s Container is saved only when changed', () => {
  const item = { ...base(), inside: 'it_pack', boxes: [{ stack: 'it_pack', name: 'Pack' }] };
  assert.deepEqual(checkShape({ ...bagFixture(), items: [item], givees: [SAI] }, BAG_SHAPE), []);
  const values = { name: item.name, qty: String(item.count ?? item.qty), desc: item.desc ?? '', note: item.note ?? '' };
  assert.equal(itemPatch(item, { ...values, container: 'it_pack' }), null);
  assert.deepEqual(itemPatch(item, { ...values, container: '' }), { stack: item.stack, container: '' });
});

test('the Edit form shows Container with None and each choice', () => {
  installFakeDom();
  const el = itemSheet({ ...base(), inside: '', boxes: [{ stack: 'it_pack', name: 'Pack' }] }, makeCtx());
  el.querySelectorAll('.btn2').find(button => button.textContent === 'Edit').click();
  assert.deepEqual(el.querySelector('[data-field="container"]').querySelectorAll('option').map(option => option.textContent), ['None', 'Pack']);
});
