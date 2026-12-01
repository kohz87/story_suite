// "Add to party" on a person's page: the button only when the view-model carries a join card; the card's Add sends dm.join with cause 'ui', Edit first opens the window, Not now sends nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/dom.js';
import { dossierPage } from '../../../../../ui/tabs/people/dossier/dossier.js';
import { openJoinCard } from '../../../../../ui/tabs/people/dossier/party-add.js';
import { dossier, makeCtx } from './helpers.js';

const sheetOf = () => globalThis.document.querySelector('[data-sheet="party-add"]');
const act = (root, name) => root.querySelector(`[data-act="${name}"]`);

const offered = (id) => {
  const page = dossierPage(dossier(id), makeCtx());
  act(page, 'menu').click();
  return Boolean(act(page, 'party-add'));
};

test('More offers Add to party for someone who may join, and not for a member or the dead', () => {
  installFakeDom();
  assert.equal(offered('temiwa'), true, 'temiwa: not in the party');
  assert.equal(offered('torka'), false, 'torka: in the party');
  assert.equal(offered('marro'), false, 'marro: dead');
});

test('Add to party opens the join card; its Add sends dm.join with the card payload as the reader (cause ui) and closes', async () => {
  installFakeDom();
  const ctx = makeCtx(), d = dossier('temiwa');
  openJoinCard(d.partyAdd, ctx);
  const sheet = sheetOf();
  assert.ok(sheet);
  assert.equal(sheet.querySelector('h3').textContent, `${d.name} joins the party`);
  assert.deepEqual(sheet.querySelectorAll('button').map(n => n.textContent.trim()).filter(t => t && t !== '×'), ['Add to party', 'Edit first', 'Not now']);
  act(sheet, 'add').click();
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(ctx.port.recorded.map(e => [e.type, e.payload, e.options]), [['dm.join', { name: d.name, soul: 1, best: '' }, { cause: 'ui' }]]);
  assert.equal(sheetOf(), null, 'closed after the add');
});

test('Edit first asks the port to open the New character window with the payload; Not now sends nothing and answers no offer', async () => {
  installFakeDom();
  const ctx = makeCtx(), d = dossier('temiwa');
  openJoinCard(d.partyAdd, ctx);
  act(sheetOf(), 'edit').click();
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(ctx.port.recorded.map(e => [e.kind, e.id, e.payload]), [['open', 'story-block/new-character', { name: d.name, soul: 1, best: '' }]]);
  assert.equal(sheetOf(), null);
  ctx.port.clearRecorded();
  openJoinCard(d.partyAdd, ctx);
  act(sheetOf(), 'no').click();
  assert.deepEqual(ctx.port.recorded, [], 'no rpg.joinNo: it would decline a real story offer on the reply');
  assert.equal(sheetOf(), null);
});

test('a refused add keeps the card open and says why', async () => {
  installFakeDom();
  const ctx = makeCtx({ port: { command: async () => ({ ok: false, message: 'the party is full' }) } });
  openJoinCard(dossier('temiwa').partyAdd, ctx);
  act(sheetOf(), 'add').click();
  await new Promise(r => setTimeout(r, 0));
  assert.ok(sheetOf());
  assert.equal(sheetOf().querySelector('.pa-note').textContent, 'the party is full');
});

test('a taken add redraws the page (no button, "in your party") and a double tap sends one command', async () => {
  installFakeDom();
  const ctx = makeCtx();
  const root = dossierPage(dossier('temiwa'), ctx);
  act(root, 'menu').click();
  act(root, 'party-add').click();
  const add = act(sheetOf(), 'add');
  add.click();
  add.click();
  await new Promise(r => setTimeout(r, 0));
  assert.equal(ctx.port.recorded.filter(e => e.type === 'dm.join').length, 1, 'one command for a double tap');
  act(root, 'menu').click();
  assert.equal(act(root, 'party-add'), null, 'the item is gone');
  assert.match(root.querySelector('.dchips').textContent, /In your party/);
});

test('Edit first: when the window closes with the companion created the page redraws (no button, "in your party"); closed without Create it stays as it was', async () => {
  for (const created of [true, false]) {
    installFakeDom();
    let end = null;
    const ctx = makeCtx();
    const view = dossier('temiwa');
    ctx.port.open = async (id, payload, options) => { end = options?.onEnd; return { ok: true }; };
    ctx.port.view = () => ({ temiwa: created ? { ...view, partyAdd: null, inParty: true } : view });
    const root = dossierPage(view, ctx);
    act(root, 'menu').click();
    act(root, 'party-add').click();
    act(sheetOf(), 'edit').click();
    await new Promise(r => setTimeout(r, 0));
    assert.equal(typeof end, 'function', 'the port gets an onEnd');
    end(created);
    act(root, 'menu').click();
    assert.equal(act(root, 'party-add') === null, created, created ? 'the item is gone' : 'the item stays');
    assert.equal(/In your party/.test(root.querySelector('.dchips').textContent), created);
  }
});
