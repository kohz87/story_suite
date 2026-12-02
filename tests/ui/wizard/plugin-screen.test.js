// A screen a plug-in module declares opens in the shared bottom sheet, drawn from its widget; closing tears it down.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { createScreenSource } from '../../../core/boot/screen-source.js';
import { createPluginScreens } from '../../../ui/wizard/plugin-screen.js';
import { attachScreens } from '../../../ui/wizard/attach.js';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';

async function live(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ core: true, modules: [...BUILTIN_MODULES] });
  t.after(() => host.close());
  installFakeDom();
  const doc = globalThis.document;
  const screens = createScreenSource({ registry: host.registry });
  return { host, doc, screens, sheetCtx: () => ({ doc, sheetHost: doc.body }) };
}

test('closing the sheet runs the cleanup the widget returned; an unknown screen opens nothing', async t => {
  const { doc, screens, sheetCtx, host } = await live(t);
  host.features.set('text-rpg.on', true);
  let cleaned = 0;
  const fake = { find: id => (id === 'x/y' ? { title: 'Why', widget: { name: 'x.y', props: { a: 1 }, render: (el, props, api) => { el.textContent = `a=${props.a}`; assert.equal(typeof api.close, 'function'); return () => { cleaned += 1; }; } } } : null) };
  const plugin = createPluginScreens({ screens: fake, sdk: host.sdk, sheetCtx });
  assert.equal(plugin.open('nobody/none'), false);
  assert.equal(createPluginScreens({ screens, sdk: host.sdk, sheetCtx }).open('x/y'), false);
  assert.equal(plugin.open('x/y'), true);
  assert.equal(doc.querySelector('[data-sheet="plugin-screen"] .sh-body').textContent, 'a=1');
  plugin.close();
  assert.equal(cleaned, 1);
  assert.equal(doc.querySelector('[data-sheet="plugin-screen"]'), null);
});

test('the view\'s opener answers a declared plug-in screen and false for a screen no module declares', async t => {
  const { host, doc } = await live(t);
  const screens = { find: id => (id === 'x/y' ? { title: 'Why', widget: { name: 'x.y', props: {}, render: el => { el.textContent = 'here'; } } } : null) };
  const suite = { isOpen: () => true, open() {}, root: doc.body, backStack: null };
  const plugged = attachScreens({ doc, ctx: () => null, sdk: host.sdk, suite, screens });
  assert.equal(plugged.open('x/y', null), true);
  assert.equal(plugged.open('nobody/none', null), false);
  plugged.destroy();
  assert.equal(doc.querySelector('[data-sheet="plugin-screen"]'), null);
});

test('a built-in module\'s screen is never drawn as a plug-in sheet', () => {
  const registry = { modules: () => [{ id: 'story-director', screens: [{ id: 'story-director/quests', template: '<ss-widget name="story-director.quests"></ss-widget>' }], widgets: { 'story-director.quests': { render: () => {} } } }], lifecycle: () => ({ status: 'ready' }), featureOn: () => true };
  assert.equal(createScreenSource({ registry }).find('story-director/quests'), null);
});
