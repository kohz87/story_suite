import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../helpers/dom.js';
import { createBackStack } from '../../../../../ui/runtime/back-stack.js';
import { dossierPage } from '../../../../../ui/tabs/people/dossier/dossier.js';
import { dossier, makeCtx } from './helpers.js';

const sections = el => el.querySelectorAll('.dcol-right > [data-section]').map(s => s.dataset.section);
const esc = stack => stack.handleKeydown({ key: 'Escape', preventDefault() {} });
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const build = (id, extra = {}) => {
  installFakeDom();
  const backStack = createBackStack();
  const ctx = makeCtx({ backStack, youName: 'Astra', onClose: () => { ctx.closed = (ctx.closed ?? 0) + 1; }, ...extra });
  return { el: dossierPage(dossier(id), ctx), ctx, backStack };
};
const openMenu = el => el.querySelector('[data-act="menu"]').click();

test('a living dossier is one sheet: the portrait column, then every section in the design order, and the library folded under it', () => {
  const { el } = build('temiwa');
  assert.equal(el.querySelector('.dbar .k').textContent, 'NPC DOSSIER');
  assert.equal(el.querySelector('.dsheet .dname').textContent, dossier('temiwa').name);
  assert.deepEqual(sections(el), ['now', 'with', 'who', 'looks', 'abilities', 'ties', 'story', 'secrets', 'more']);
  assert.equal(el.querySelector('.dlib').classList.contains('open'), false);
  assert.equal(el.querySelector('.dbody .dcards'), null, 'no cards or parts any more');
  assert.equal(el.querySelector('[data-act="add-memory"]'), null, 'Add a memory is in More');
});

test('a deceased dossier leads with Death, has no Follow, no Right now and no With you, and keeps opened secrets', () => {
  const { el } = build('marro');
  assert.equal(sections(el)[0], 'death');
  assert.equal(sections(el).includes('now') || sections(el).includes('with'), false);
  assert.equal(el.querySelector('[data-act="follow"]'), null);
  assert.equal(el.querySelector('[data-act="party-add"]'), null);
  assert.match(el.querySelector('.dchips').textContent, /^Deceased$/);
  assert.equal(el.querySelector('.dsc.open').dataset.open, 'true');
});

test('a presumed death is badged, and an unstated gender is flagged under the name', () => {
  const { el } = build('dren');
  assert.ok(el.querySelector('.dchips .chip.presumed'));
  assert.match(el.querySelector('.drole .gflag').textContent, /gender not stated/);
});

test('More › Add a memory sends npc.memory.add, and is left out when the port does not answer it', async () => {
  const { el, ctx } = build('temiwa');
  openMenu(el);
  el.querySelector('.menu [data-act="add-memory"]').click();
  await tick();
  assert.deepEqual(ctx.sent(), [['npc.memory.add', { personId: 'temiwa' }]]);
  const none = build('temiwa', { port: { ...makeCtx().port, can: type => type !== 'npc.memory.add' } });
  openMenu(none.el);
  assert.equal(none.el.querySelector('[data-act="add-memory"]'), null);
});

test('a tie with a person opens their dossier in place, from the top', () => {
  installFakeDom();
  const port = { ...makeCtx().port, view: (name, args) => (name === 'dossier' && args?.personId === 'torka' ? dossier('torka') : null) };
  const el = dossierPage(dossier('temiwa'), makeCtx({ port, backStack: createBackStack() }));
  el.querySelector('.dtie[data-person-id="torka"]').click();
  assert.equal(el.dataset.personId, 'torka');
  assert.equal(el.querySelector('.dsheet .dname').textContent, dossier('torka').name);
});

test('Escape closes the menu first, then the dossier', () => {
  const { el, ctx, backStack } = build('temiwa');
  openMenu(el);
  assert.ok(el.querySelector('.menu'));
  assert.deepEqual(backStack.list().map(e => e.layer), ['menu', 'page']);
  esc(backStack);
  assert.equal(el.querySelector('.menu'), null);
  assert.equal(ctx.closed, undefined);
  esc(backStack);
  assert.equal(ctx.closed, 1);
  assert.equal(backStack.size(), 0);
});

test('✕ and root.close() close through the back-stack', () => {
  const { el, ctx, backStack } = build('temiwa');
  el.querySelector('.dbar [data-act="close"]').click();
  assert.equal(ctx.closed, 1);
  assert.equal(backStack.size(), 0);
  const second = build('torka');
  second.el.close();
  assert.equal(second.ctx.closed, 1);
});

test('Follow toggles and sends people.follow with the person id; Edit sends npc.edit', async () => {
  const { el, ctx } = build('rika');
  const follow = () => el.querySelector('[data-act="follow"]');
  assert.equal(follow().textContent, '☆ Follow');
  follow().click();
  assert.equal(follow().textContent, 'Following');
  assert.equal(follow().getAttribute('aria-pressed'), 'true');
  follow().click();
  el.querySelector('[data-act="edit"]').click();
  await tick();
  assert.deepEqual(ctx.sent(), [['people.follow', { id: 'rika', on: true }], ['people.follow', { id: 'rika', on: false }], ['npc.edit', { personId: 'rika' }]]);
});

test('a Follow the engine refuses goes back', async () => {
  installFakeDom();
  const port = { command: async () => ({ ok: false, code: 'REFUSED' }) };
  const el = dossierPage(dossier('rika'), makeCtx({ port, backStack: createBackStack() }));
  const follow = () => el.querySelector('[data-act="follow"]');
  follow().click();
  assert.equal(follow().textContent, 'Following');
  await tick();
  assert.equal(follow().textContent, '☆ Follow');
});

test('the More menu lists Portrait, Inspector, the map, Add a memory, Merge and Delete; it sends the chosen command and closes; Delete asks twice', async () => {
  const { el, ctx, backStack } = build('temiwa');
  openMenu(el);
  assert.deepEqual(el.querySelectorAll('.menu button').map(b => b.dataset.act), ['portrait', 'inspect', 'map', 'add-memory', 'merge', 'delete']);
  assert.ok(el.querySelector('.dacts .anchor .menu'), 'the menu drops from the More button\'s own anchor');
  assert.equal(el.querySelector('[data-act="menu"]').getAttribute('aria-expanded'), 'true');
  el.querySelector('.menu [data-act="merge"]').click();
  assert.equal(el.querySelector('.menu'), null);
  openMenu(el);
  el.querySelector('.menu [data-act="delete"]').click();
  assert.match(el.querySelector('.menu [data-act="delete"]').textContent, /Tap again to delete/);
  assert.equal(ctx.sent().length, 1);
  el.querySelector('.menu [data-act="delete"]').click();
  await Promise.resolve();
  assert.deepEqual(ctx.sent().map(c => c[0]), ['npc.merge', 'npc.delete']);
  openMenu(el);
  openMenu(el);
  assert.equal(el.querySelector('.menu'), null);
  assert.equal(backStack.hasLayer('menu'), false);
});

test('More › Relationship map shows the map with ‹ Dossier back to the sheet', () => {
  const { el } = build('temiwa');
  openMenu(el);
  el.querySelector('.menu [data-act="map"]').click();
  assert.ok(el.querySelector('.dmapv'));
  assert.equal(el.querySelector('.dsheet'), null);
  el.querySelector('.dbar [data-act="back"]').click();
  assert.ok(el.querySelector('.dsheet'));
});

test('Delete closes the dossier once the engine says yes; a refusal is told under the header', async () => {
  const run = async (answer) => {
    installFakeDom();
    const closed = [];
    const port = { can: () => true, command: async type => (type === 'npc.delete' ? answer : { ok: true }) };
    const el = dossierPage(dossier('temiwa'), makeCtx({ port, backStack: createBackStack(), onClose: () => closed.push(1) }));
    openMenu(el);
    el.querySelector('.menu [data-act="delete"]').click();
    el.querySelector('.menu [data-act="delete"]').click();
    await tick();
    return { closed, note: el.querySelector('.dnote').textContent };
  };
  assert.equal((await run({ ok: true })).closed.length, 1);
  const refused = await run({ ok: false, message: 'They may already be gone.' });
  assert.equal(refused.closed.length, 0);
  assert.equal(refused.note, 'They may already be gone.');
});

test('an open dossier draws the fresh record on update', () => {
  installFakeDom();
  const d = { ...dossier('temiwa'), meters: { trust: 0, affection: 0, desire: 0, tension: 0 } };
  const root = dossierPage(d, makeCtx({ backStack: createBackStack() }));
  const trust = () => root.querySelector('.dmt[data-meter="trust"] b').textContent;
  assert.match(trust(), /^0/);
  root.update({ ...d, meters: { ...d.meters, trust: 25 } });
  assert.match(trust(), /^25/);
  root.update({ ...d, life: 'deceased', death: { how: 'fell', when: '', where: null, certainty: 'confirmed', referenceLine: 'x' } });
  assert.ok(root.querySelector('[data-section="death"]'));
});

test('without a back-stack or port the dossier still builds and closes', () => {
  installFakeDom();
  const el = dossierPage(dossier('temiwa'), {});
  el.querySelector('[data-act="follow"]').click();
  el.close();
  assert.ok(dossierPage({ id: 'x', name: 'X', life: 'alive', meters: {}, now: null, ties: [], past: [], secrets: { opened: 0, total: 0, items: [] }, profile: {} }, {}));
});

test('a control nobody answers is left out, never drawn as the text "null" (live: npc.edit has no handler)', () => {
  // A browser's replaceChildren writes a null argument as the text "null" (the fake DOM drops it): every argument handed to the page is recorded.
  const proto = installFakeDom().createElement('div').constructor.prototype, real = proto.replaceChildren, drawn = [];
  proto.replaceChildren = function (...nodes) { drawn.push(...nodes); return real.call(this, ...nodes); };
  let el;
  try { ({ el } = build('temiwa', { port: { ...makeCtx().port, can: type => type !== 'npc.edit' } })); } finally { proto.replaceChildren = real; }
  assert.equal(drawn.includes(null), false, 'no null handed to the page');
  assert.equal(el.querySelector('[data-act="edit"]'), null, 'no Edit');
});

test('More › Portrait shows a refused answer in the note line (as Refresh does), and says nothing when the dialog opens', async () => {
  for (const [answer, note] of [[{ ok: false, message: 'No dossier to put a portrait on.' }, 'No dossier to put a portrait on.'], [{ ok: true }, '']]) {
    const { el, ctx } = build('temiwa');
    ctx.port.command = async () => answer;
    openMenu(el);
    el.querySelector('.menu [data-act="portrait"]').click();
    await tick();
    assert.equal(el.querySelector('.dnote').textContent, note);
  }
});
