// The Director rows on the real host and real selectors: a group whose feature is off is gone whole (from the Story and Pulse and checks rows too), and Scene spoilers is the chat's own switch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { storyDirectorModule } from '../../../modules/director/module.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { chatPrefs } from '../../../ui/port/st-chat.js';
import { PREFS_KEY } from '../../../ui/port/prefs-key.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { createSettingsOverlay } from '../../helpers/settings-shell.js';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';

async function live(t, { off = [], meta = {} } = {}) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ modules: [storyDirectorModule] });
  t.after(() => host.close());
  const chat = { chatMetadata: meta, saveMetadata() {} };
  const ctx = () => chat;
  for (const id of off) host.features.set?.(id, false);
  const sdk = off.length ? { ...host.sdk, features: () => host.sdk.features().map(f => (off.includes(f.id) ? { ...f, on: false } : f)) } : host.sdk;
  const writes = { settings: { set: (id, key, value) => host.settings.set(id, key, value) } };
  const port = createSbPort({ sdk, writes, selectors: buildSelectors(ctx, sdk), prefs: { device: { get: () => ({}), set() {} }, chat: chatPrefs(ctx) } });
  return { host, port, chat };
}
const rows = port => port.view('settings').sections.find(s => s.id === 'director').rows;
const suiteBoxes = port => {
  const doc = installFakeDom();
  const ov = createSettingsOverlay({ doc, settings: port.view('settings'), onView: name => port.view(name), onChange: () => ({ ok: true }) });
  ov.open('suite');
  return ov.el;
};

test('a group whose feature is off is gone whole, its switch stays on the module box, and it is back with its stored values when switched on', async t => {
  const { host, port } = await live(t, { off: ['story-director.pulse'] });
  const list = rows(port);
  assert.equal(list.some(r => r.group === 'World pulse'), false, 'no World pulse row');
  assert.equal(port.view('settings').pulse.some(r => r.group === 'World pulse'), false, 'nor on Pulse and checks');
  assert.equal(list.some(r => r.type === 'info'), false, 'and no line about it');
  assert.equal(list.some(r => r.group === 'Planner (arcs and the cast)'), true, 'other groups stay');
  assert.match(suiteBoxes(port).textContent, /World pulse/, 'the switch is still on the Director box under What the suite tracks');
  await host.settings.set('story-director', 'pulse.mode', 'lively');
  const on = await live(t);
  await on.host.settings.set('story-director', 'pulse.mode', 'lively');
  const back = on.port.view('settings').pulse.filter(r => r.group === 'World pulse');
  assert.equal(back.length, 3, 'on: the group is back, on Pulse and checks');
  assert.equal(back.find(r => r.key === 'director.pulse').value, 'Lively', 'with the stored value');
});

test('the Arc planning group goes the same way', async t => {
  const feature = (await import('../../../modules/director/module.js')).storyDirectorModule.settings.schema['arc.trigger'].feature;
  const { port } = await live(t, { off: [feature] });
  assert.equal(rows(port).some(r => r.group === 'Planner (arcs and the cast)'), false);
});

test('with every feature on there is no such line', async t => {
  const { port } = await live(t);
  assert.equal(rows(port).some(r => r.type === 'info'), false);
});

test('Scene spoilers reads this chat, a write through the port stores in the chat prefs, and it follows a chat change', async t => {
  const { port, chat } = await live(t);
  const value = () => port.view('settings').story.find(r => r.key === 'director.sceneSpoilers').value;
  assert.equal(value(), true, 'hidden until shown');
  assert.equal((await port.command('settings.set', { key: 'director.sceneSpoilers', value: false })).ok, true);
  assert.equal(chat.chatMetadata[PREFS_KEY].scene, true, 'shown now: written to this chat');
  assert.equal(value(), false);
  await port.command('settings.set', { key: 'director.sceneSpoilers', value: true });
  assert.equal(chat.chatMetadata[PREFS_KEY].scene, false);
  chat.chatMetadata = { [PREFS_KEY]: { scene: true } };
  assert.equal(value(), false, 'another chat reads its own choice');
});

test('the mock rows with no setting behind them (Cast moves read / longest) are not on the page', async t => {
  const { port } = await live(t);
  assert.equal(rows(port).some(r => /^Cast moves/.test(r.label)), false);
});

test('the port alone answers the Scene spoilers row too (a host without the mounted view): it writes this chat', async t => {
  const { port, chat } = await live(t);
  assert.deepEqual(await port.command('settings.set', { key: 'director.sceneSpoilers', value: false }), { ok: true, value: false });
  assert.equal(chat.chatMetadata[PREFS_KEY].scene, true);
});
