// The Director rows on the real host and real selectors: a group whose feature is off is gone whole (from the Story and Pulse and checks rows too).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { storyDirectorModule } from '../../../modules/director/module.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { chatPrefs } from '../../../ui/port/st-chat.js';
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

test('the mock rows with no setting behind them (Cast moves read / longest) are not on the page', async t => {
  const { port } = await live(t);
  assert.equal(rows(port).some(r => /^Cast moves/.test(r.label)), false);
});
