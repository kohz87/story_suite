// The reply sections' folds are kept with the user's SillyTavern settings and read back by a new page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { userFolds } from '../../../ui/port/user-folds.js';
import { createPrefs } from '../../../ui/runtime/prefs.js';
import { foldStore } from '../../../ui/select/fold-prefs.js';
import { createHost } from '../../../testkit/host.js';
import { CORE_FEATURE } from '../../../core/features.js';

const host = () => { const saved = []; const ctx = { extensionSettings: {}, saveSettingsDebounced: () => saved.push(1) }; return { ctx, saved }; };
const page = (store) => createPrefs({ port: { prefs: { getDevice: () => store.get(), setDevice: (key, value) => store.set(key, value) } } });

test('a section opened on one page is open on the next, from the user\'s settings and with no browser storage', () => {
  const { ctx, saved } = host();
  const store = userFolds(() => ctx);
  const first = foldStore(page(store));
  first.write({ rolls: true, changes: false, next: false });
  assert.deepEqual(ctx.extensionSettings.storySuite.ui.replyFolds, { 'reply.rolls': false, 'reply.next': true });
  assert.ok(saved.length > 0, 'the settings are saved');
  assert.deepEqual(foldStore(page(userFolds(() => ctx))).read(), { rolls: true, changes: false, next: false });
});

test('only the reply sections are kept there; other folds and broken values are ignored', () => {
  const { ctx } = host();
  const store = userFolds(() => ctx);
  assert.equal(store.set('party.skills', true), false);
  assert.equal(ctx.extensionSettings.storySuite, undefined);
  ctx.extensionSettings.storySuite = { ui: { replyFolds: { 'reply.next': 'yes', other: true, 'reply.rolls': false } } };
  assert.deepEqual(store.get(), { 'reply.rolls': false });
  assert.deepEqual(userFolds(() => { throw new Error('no context'); }).get(), {});
});

test('the host\'s own settings load keeps the saved folds, through a boot and a settings write', async () => {
  const host = await createHost({ settings: { ui: { replyFolds: { 'reply.rolls': false } } } });
  assert.deepEqual(userFolds(() => host.ctx).get(), { 'reply.rolls': false });
  userFolds(() => host.ctx).set('reply.next', true);
  host.features.set(CORE_FEATURE.choices, true);
  assert.deepEqual(host.ctx.extensionSettings.storySuite.ui.replyFolds, { 'reply.rolls': false, 'reply.next': true });
  host.close();
});
