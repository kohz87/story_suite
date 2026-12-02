// The reply-card gate (ui/select/chat-gate.js): no card on the welcome page's greeting, in a temporary chat without suite state, or with no chat open;
// a real story chat with a record or the metadata part gets its cards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KEY } from '../../../core/persist.js';
import { suiteStateOn, cardsMayShow } from '../../../ui/select/chat-gate.js';

// SillyTavern's welcome page: one assistant message, no record, no chat id.
const greeting = () => ({ name: 'Assistant', is_user: false, is_system: false, mes: "If you're connected to an API, try asking me something!", extra: {} });
const reader = () => ({ name: 'Reader', is_user: true, is_system: false, mes: 'Hello.', extra: {} });
// A reply the suite wrote: a v2 record on its extra.
const recorded = () => ({ name: 'Narrator', is_user: false, is_system: false, mes: 'The gate creaks.', extra: { [KEY]: { v: 2, ops: [], receipts: [], narrated: [] } } });

test('the welcome page (no chat open, a greeting with no record) gets no card', () => {
  assert.equal(cardsMayShow({ chatId: '', chat: [greeting()], metadata: null }), false);
  assert.equal(cardsMayShow({ chatId: undefined, chat: [greeting()] }), false);
  assert.equal(cardsMayShow({ chatId: '   ', chat: [greeting()], metadata: {} }), false);
});

test('no chat selected with an empty chat gets no card', () => {
  assert.equal(cardsMayShow({ chatId: '', chat: [], metadata: null }), false);
  assert.equal(cardsMayShow({}), false);
});

test('a temporary chat without suite state gets no card, though it has an id and messages', () => {
  const chat = [greeting(), reader(), { ...greeting(), mes: 'A plain reply.' }];
  assert.equal(cardsMayShow({ chatId: 'temp-2026-12-02', chat, metadata: {} }), false);
  assert.equal(suiteStateOn(chat, {}), false);
});

test('a real story chat with a reply record gets its cards', () => {
  const chat = [greeting(), reader(), recorded()];
  assert.equal(suiteStateOn(chat, null), true);
  assert.equal(cardsMayShow({ chatId: 'Clover-2026-11-30', chat, metadata: null }), true);
});

test('a chat whose metadata holds the suite part gets its cards even before a record is written', () => {
  const metadata = { [KEY]: { savePoints: {} } };
  assert.equal(suiteStateOn([greeting()], metadata), true);
  assert.equal(cardsMayShow({ chatId: 'Clover-2026-11-30', chat: [greeting()], metadata }), true);
});

test('a damaged or non-object metadata part and a non-record extra do not count as suite state', () => {
  const junk = { ...greeting(), extra: { [KEY]: 'damaged' } };
  assert.equal(suiteStateOn([junk], { [KEY]: null }), false);
  assert.equal(suiteStateOn([junk], { [KEY]: 'x' }), false);
  assert.equal(suiteStateOn(undefined, undefined), false);
});
