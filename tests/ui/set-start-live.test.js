// Set start on the live page: the button on the greeting's card while the chat's start is still to be made (never with no chat), Save writing the
// greeting's start line through SillyTavern and saving the chat, the card showing it at once, the first reply starting there, and Save's refusals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost, aiMessage } from '../../testkit/index.js';
import { makeMessage } from '../helpers/ui-fake-dom.js';
import { setupDom } from './view/mounts/helpers.js';
import { activeEditWindow, editWindowButton } from './helpers/edit-window.js';
import { turnOn } from '../../ui/entry/turn-on.js';
import { castPlans } from '../../modules/cast/cast/index.js';
import { startRefusal } from '../../ui/select/start-card.js';
import { PROSE, date, pack, place, reply, LINE } from '../modules/time/start-line/start.helpers.js';
import { newHost } from '../modules/world/daily/daily-host.helpers.js';

const settle = async () => { for (let n = 0; n < 12; n += 1) await new Promise(resolve => setImmediate(resolve)); };

async function page(t, greeting = PROSE) {
  const doc = setupDom();
  doc.defaultView = { confirm: () => true, localStorage: null };
  doc.dispatchEvent = () => true;
  doc.head ??= doc.createElement('head');
  doc.getElementById ??= id => doc.querySelector(`#${id}`);
  for (const id of ['extensions_settings2', 'extensionsMenu', 'chat', 'send_textarea', 'send_form']) { const el = doc.createElement('div'); el.id = id; doc.body.appendChild(el); }
  const host = await newHost(true, {}, { modules: { 'story-director': { 'tracker.maxJump': 3650 } } }, pack());
  t.after(() => host.done());
  await host.st.loadChat([aiMessage(greeting)]);
  host.ctx.name1 = 'Rav';
  const frames = [];
  globalThis.requestAnimationFrame = fn => frames.push(fn);
  t.after(() => { delete globalThis.requestAnimationFrame; });
  const draw = () => {
    for (const old of doc.querySelectorAll('.mes')) old.remove();
    host.ctx.chat.forEach((message, index) => { const mes = makeMessage(doc, index); if (message.is_user) mes.setAttribute('is_user', 'true'); doc.querySelector('#chat').appendChild(mes); });
  };
  draw();
  const off = turnOn({ doc, base: 'http://suite.test/ui/', ctx: () => host.ctx, StoryBlock: { sdk: host.sdk, writes: null, tools: null } });
  t.after(off);
  const run = async () => { await settle(); while (frames.length) frames.shift()(); await settle(); };
  await run();
  return { doc, host, draw, run };
}
const button = doc => doc.querySelector('.cc-set');
const top = doc => [doc.querySelector('.cc-when')?.textContent ?? '', doc.querySelector('.cc-place')?.textContent ?? ''];
const click = node => node.dispatchEvent(new globalThis.Event('click'));
const type = text => { const box = activeEditWindow().querySelector('.bt-box'); box.value = text; box.dispatchEvent(new globalThis.Event('input')); };

test('Save writes the greeting\'s start line, the card shows it, and the story starts there', async t => {
  const { doc, host, draw, run } = await page(t);
  assert.ok(button(doc), 'the greeting\'s card has Set start');
  click(button(doc));
  assert.equal(activeEditWindow().querySelector('.ew-title').textContent, 'Set start');
  assert.equal(activeEditWindow().querySelector('.bt-box').value, 'place: Bluewatch\ndate: 1 October 611\ntime: 07:00');
  type('place: hulkrow\ndate: 1 October 599\ntime: 08:45');
  const saves = host.st.saves.length;
  click(editWindowButton('save'));
  await run();
  assert.equal(activeEditWindow(), null);
  assert.equal(host.ctx.chat[0].mes, `<!-- ~ start 599-10-01 08:45 | place: Hulkrow -->\n${PROSE}`);
  assert.ok(host.st.saves.length > saves, 'the chat is saved');
  assert.equal(host.ctx.chatMetadata.tainted, true);
  assert.deepEqual(top(doc), ['October 1, 599 · 08:45 am', 'Hulkrow']);
  click(button(doc));
  assert.equal(activeEditWindow().querySelector('.bt-box').value, 'place: Hulkrow\ndate: 1 October 599\ntime: 08:45');
  click(editWindowButton('cancel'));
  const shown = top(doc)[1];
  castPlans.clear();
  await host.send('Go on.', reply('The day passes.'));
  draw();
  await run();
  assert.deepEqual([date(host).slice(0, 3), place(host)], [[599, 10, 1], 'Hulkrow']);
  assert.equal(top(doc)[1], shown, 'the card\'s place does not change at the first reply');
  assert.equal(button(doc), null, 'no button once there is a reply');
});

const GONE = /story's start has already been made/;
// The page drawn again, and the surfaces told so (the greeting's message edited to the text it has).
const redraw = async ({ host, draw, run }) => { draw(); await host.st.editMessage(0, host.ctx.chat[0].mes); await run(); };
const send = async host => { castPlans.clear(); await host.send('Go on.', reply('The day passes.')); };
// Opens the window, lets `between` happen, taps Save → what the window says; the greeting must be left as it was.
async function refusedSave({ doc, host, run }, between) {
  click(button(doc));
  type('place: Hulkrow\ndate: 2 March 600\ntime: 09:30');
  await between();
  const before = host.ctx.chat[0].mes;
  const saves = host.st.saves.length;
  click(editWindowButton('save'));
  await run();
  assert.equal(host.ctx.chat[0].mes, before, 'nothing is written');
  assert.equal(host.st.saves.length, saves, 'nothing is saved');
  const said = activeEditWindow().textContent;
  click(editWindowButton('cancel'));
  return said;
}

test('once the start is made a deleted first reply brings no button back, and an open window is refused', async t => {
  const view = await page(t, `${LINE}\n${PROSE}`);
  const { doc, host } = view;
  assert.deepEqual(top(doc), ['October 1, 599 · 07:00 am', 'Hulkrow'], 'the line shows before the first reply');
  const said = await refusedSave(view, async () => { await send(host); await host.st.deleteMessage(2); });
  assert.match(said, GONE);
  await redraw(view);
  assert.equal(host.ctx.chat.length, 2);
  assert.ok(top(doc)[0], 'the card is drawn');
  assert.equal(button(doc), null, 'no reply after the greeting, but its start was made');
});

test('Save is refused once a reply has arrived', async t => {
  const view = await page(t);
  assert.match(await refusedSave(view, () => send(view.host)), /already has a reply/);
});

test('Save is refused while SillyTavern is writing a reply, and works once it has stopped with nothing made', async t => {
  const view = await page(t);
  const { doc, host, run } = view;
  assert.match(await refusedSave(view, () => { doc.body.dataset.generating = 'true'; }), /A reply is being written/);
  delete doc.body.dataset.generating;
  click(button(doc));
  type('place: Hulkrow');
  click(editWindowButton('save'));
  await run();
  assert.equal(activeEditWindow(), null);
  assert.match(host.ctx.chat[0].mes, /place: Hulkrow/);
});

test('Save is refused when another chat or another greeting swipe is open than the window opened for', async t => {
  const other = await page(t);
  assert.match(await refusedSave(other, async () => { await other.host.st.loadChat([aiMessage(PROSE)], 'another chat'); await other.run(); }), /Another chat or greeting is open/);
  const swiped = await page(t);
  const message = swiped.host.ctx.chat[0];
  Object.assign(message, { swipes: [PROSE, 'Evening.'], swipe_id: 0, swipe_info: [{ extra: {} }, { extra: {} }] });
  assert.match(await refusedSave(swiped, async () => { await swiped.host.st.swipeTo(0, 1); await swiped.run(); }), /Another chat or greeting is open/);
});

test('the button hides once the reader has sent a message, comes back when it is deleted, and no card has it with no chat open', async t => {
  const view = await page(t, `${LINE}\n${PROSE}`);
  const { doc, host, run } = view;
  const said = await refusedSave(view, async () => { host.ctx.chat.push({ name: 'You', is_user: true, is_system: false, mes: 'Hello?', extra: {} }); await redraw(view); });
  assert.match(said, /already sent a message/);
  await redraw(view);
  assert.equal(top(doc)[1], 'Hulkrow', 'the card still shows what the first reply would read');
  assert.equal(button(doc), null, 'a second message would pass the line by');
  await host.st.deleteMessage(1);
  await redraw(view);
  assert.ok(button(doc), 'nothing was made');
  await host.st.loadChat([aiMessage(PROSE)], '');
  await run();
  assert.equal(button(doc), null);
});

test('a start step on the greeting\'s record, or a clock already set, closes Set start', () => {
  const chat = [aiMessage(PROSE)];
  const view = (director = {}, claims = {}) => () => ({ rule: () => true, chat: { readers: 0 }, state: { domains: { director }, meta: { claims } } });
  assert.equal(startRefusal({ chat, view: view() }), '');
  assert.match(startRefusal({ chat, view: view(), receipts: [{ index: 0, receipt: { type: 'scene.startPlace' } }] }), GONE);
  assert.match(startRefusal({ chat, view: view({ time: { minutes: 10 } }) }), GONE);
  assert.match(startRefusal({ chat, view: view({}, { 'clock:seed': true }) }), GONE);
  assert.match(startRefusal({ chat, view: () => ({ ...view()(), rule: () => false }) }), GONE);
});

test('a line that says how the reader starts keeps it when Save changes the date and place, and the story starts so', async t => {
  const own = 'age: 35 | always: does not age | outfit: rags | money: 9';
  const { doc, host, run } = await page(t, `<!-- ~ start 599-10-01 07:00 | place: Hulkrow | ${own} -->\n${PROSE}`);
  click(button(doc));
  assert.equal(activeEditWindow().querySelector('.bt-box').value, 'place: Hulkrow\ndate: 1 October 599\ntime: 07:00');
  type('place: Bluewatch\ndate: 2 March 600\ntime: 08:45');
  click(editWindowButton('save'));
  await run();
  assert.equal(host.ctx.chat[0].mes, `<!-- ~ start 600-03-02 08:45 | place: Bluewatch | ${own} -->\n${PROSE}`);
  await send(host);
  const { always, outfit, born } = host.head().domains.scene.you;
  assert.deepEqual([always, outfit, born[0].year, host.sdk.query('inventory.wallet').coin], ['does not age', 'rags', 565, 9]);
});

test('a line with one bad field opens on its own date and place and names the field; Save writes the rest', async t => {
  const { doc, host, run } = await page(t, `<!-- ~ start 599-10-01 07:00 | place: Hulkrow | age: old | always: does not age | money: 9 -->\n${PROSE}`);
  click(button(doc));
  assert.equal(activeEditWindow().querySelector('.bt-box').value, 'place: Hulkrow\ndate: 1 October 599\ntime: 07:00');
  assert.match(activeEditWindow().querySelector('.ss-wrong').textContent, /its age must be a whole number/);
  click(editWindowButton('save'));
  await run();
  assert.equal(host.ctx.chat[0].mes, `<!-- ~ start 599-10-01 07:00 | place: Hulkrow | always: does not age | money: 9 -->\n${PROSE}`);
});
