// Set start on the live page: the button on the greeting's card until there is a reply (never with no chat), Save writing the greeting's start line
// through SillyTavern and saving the chat, the card showing it at once, and the first reply, a reload and a deleted reply taking the same start.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost, aiMessage } from '../../testkit/index.js';
import { makeMessage } from '../helpers/ui-fake-dom.js';
import { setupDom } from './view/mounts/helpers.js';
import { activeEditWindow, editWindowButton } from './helpers/edit-window.js';
import { turnOn } from '../../ui/entry/turn-on.js';
import { castPlans } from '../../modules/cast/cast/index.js';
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

test('after a deleted first reply the button is back, and a changed start is what the next reply starts from', async t => {
  const { doc, host, draw, run } = await page(t, `${LINE}\n${PROSE}`);
  assert.deepEqual(top(doc), ['October 1, 599 · 07:00 am', 'Hulkrow'], 'the line shows before the first reply');
  castPlans.clear();
  await host.send('Go on.', reply('The day passes.'));
  await host.st.deleteMessage(2);
  draw();
  await run();
  assert.ok(button(doc), 'no reply after the greeting');
  click(button(doc));
  type('place: Bluewatch\ndate: 2 March 600\ntime: 09:30');
  click(editWindowButton('save'));
  await run();
  assert.deepEqual(top(doc), ['March 2, 600 · 09:30 am', 'Bluewatch']);
  castPlans.clear();
  await host.send('Go on.', reply('The day passes.'));
  assert.deepEqual([date(host).slice(0, 3), place(host)], [[600, 3, 2], 'Bluewatch']);
});

test('Save is refused once a reply has arrived, and no card has the button with no chat open', async t => {
  const { doc, host, run } = await page(t);
  click(button(doc));
  castPlans.clear();
  await host.send('Go on.', reply('The day passes.'));
  const before = host.ctx.chat[0].mes;
  click(editWindowButton('save'));
  await run();
  assert.match(activeEditWindow().textContent, /already has a reply/);
  assert.equal(host.ctx.chat[0].mes, before);
  click(editWindowButton('cancel'));
  await host.st.loadChat([aiMessage(PROSE)], '');
  await run();
  assert.equal(button(doc), null);
});
