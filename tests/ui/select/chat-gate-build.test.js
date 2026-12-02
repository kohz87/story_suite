// The chat view-model draws no card, action line or reply menu on the welcome page or in a chat without suite state, and the head on a real chat's recorded reply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSelectors } from '../../../ui/select/build.js';
import { ANSWERS } from './recorded.js';

const read = name => (name in ANSWERS ? ANSWERS[name] : null);
const greeting = { mes: "If you're connected to an API, try asking me something!", is_user: false, is_system: false };
const view = ctx => buildSelectors(() => ctx, null, null, null).chat(read, {});

test('the welcome page (no chat open) has no head, no cards and no reply menu', () => {
  const out = view({ chat: [greeting], chatMetadata: {}, name1: 'Reader' });
  assert.deepEqual([out.replies, out.head, out.replyMenu], [[], null, null]);
  assert.equal('replyCards' in out, false);
});

test('a chat id with no suite state (a temporary chat) has none either', () => {
  const out = view({ chat: [greeting], chatMetadata: {}, chatId: 'Temp - 2026', name1: 'Reader' });
  assert.deepEqual([out.replies, out.head, out.replyMenu], [[], null, null]);
});

test('a real chat with suite state keeps its head at the newest reply', () => {
  const out = view({ chat: [greeting, { mes: 'Hi.', is_user: true }, { mes: 'The road.', is_user: false }], chatMetadata: { storySuite: {} }, chatId: 'Rav - 2026', name1: 'Reader' });
  assert.equal(out.head?.index, 2);
  assert.ok(out.replyMenu);
});
