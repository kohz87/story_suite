// Pins that the idle warm-up runs again when a chat is loaded later (the welcome page, a chat switch), once its first events have settled, and stops at turn-off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './helpers/dom.js';
import { turnOn } from '../../ui/entry/turn-on.js';

function host() {
  const st = {};
  const sdk = {
    query: name => { return name === 'party.actors' ? [{ id: 'a1', name: 'Astra', pc: true }] : null; },
    command: async () => ({ ok: true }), preview: async () => ({ ok: true }), commit: async () => ({ ok: true }), reread: async () => ({ ok: true }),
    on: () => () => {}, settings: Object.assign(() => ({}), { defaults: {}, schema: {} }), features: () => [],
  };
  const ctx = { chat: [], name1: 'Reader', chatId: 'Rav - 1', chatMetadata: { storySuite: {} }, extensionSettings: {}, eventTypes: { CHAT_CHANGED: 'chat_changed' },
    eventSource: { on: (type, fn) => { (st[type] ??= new Set()).add(fn); }, removeListener: (type, fn) => st[type]?.delete(fn) } };
  return { StoryBlock: { sdk, writes: null, tools: null }, ctx, emit: type => { for (const fn of [...(st[type] ?? [])]) fn(0); }, count: type => st[type]?.size ?? 0 };
}

function page() {
  const doc = installFakeDom();
  doc.head = doc.createElement('head');
  doc.getElementById = id => doc.querySelector(`#${id}`);
  for (const id of ['extensions_settings2', 'extensionsMenu', 'chat', 'send_textarea', 'send_form']) { const el = doc.createElement('div'); el.id = id; doc.body.appendChild(el); }
  return doc;
}

test('a chat change warms the suite up again after a short wait, and turn-off takes the listener away', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.requestAnimationFrame = fn => fn();
  // (the warm-up's idle slices are the 250 ms timers: counted here)
  const timer = globalThis.setTimeout;
  let slices = 0;
  globalThis.setTimeout = (fn, ms, ...rest) => { if (ms === 250) slices += 1; return timer(fn, ms, ...rest); };
  t.after(() => { delete globalThis.requestAnimationFrame; globalThis.setTimeout = timer; });
  const h = host();
  const off = turnOn({ doc: page(), base: 'x/', ctx: () => h.ctx, StoryBlock: h.StoryBlock });
  t.mock.timers.tick(5000);
  const settled = slices;
  h.emit('chat_changed');
  t.mock.timers.tick(100);
  assert.equal(slices, settled, 'not before the wait (the chat is still loading)');
  h.emit('chat_changed');   // (a second event restarts the wait: one warm-up per burst)
  t.mock.timers.tick(5000);
  assert.ok(slices > settled, 'the warm-up starts again for the chat just loaded');
  const rewarmed = slices;
  off();
  assert.equal(h.count('chat_changed'), 0, 'both listeners are gone');
  h.emit('chat_changed');
  t.mock.timers.tick(5000);
  assert.equal(slices, rewarmed, 'turned off: nothing warms');
});
