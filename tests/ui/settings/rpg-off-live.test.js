// Settings on a live host with the RPG off (the owner's report, 18 Nov): the Text RPG category is not listed, and comes back when the RPG is
// switched on under What the suite tracks with Settings open (and goes again when switched off), its stored values kept.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { BUILTIN_MODULES } from '../../../core/modules-list.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { checkShape } from '../../../ui/contract/shapes.js';
import { SETTINGS_SHAPE } from '../../../ui/contract/settings.js';
import { createSettingsOverlay } from '../../../ui/settings/overlay.js';
import { renderSettingsSection } from '../../../ui/settings/sections/index.js';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';

const RPG = 'story-block.rpg';
const settled = () => new Promise(resolve => setTimeout(resolve, 0)); // the port's command answers in a promise; the side list is read after it

async function mounted(t) {
  t.mock.method(console, 'warn', () => {});
  const host = await createHost({ core: true, modules: BUILTIN_MODULES });
  t.after(() => host.close());
  const port = createSbPort({ sdk: host.sdk, writes: { settings: host.settings, features: host.features }, selectors: buildSelectors(() => null, host.sdk), rpgValues: () => host.sdk.settings('story-block') });
  installFakeDom();
  const document = globalThis.document;
  const overlay = createSettingsOverlay({
    doc: document, host: document.body, settings: port.view('settings'), renderSection: renderSettingsSection,
    onChange: (key, value) => port.command('settings.set', { key, value }), onAction: (key, value) => port.command('settings.action', { key, value }), onView: (name, args) => port.view(name, args),
  });
  overlay.open('start');
  const listed = () => overlay.el.querySelectorAll('.gnav [data-category]').map(b => b.getAttribute('data-category'));
  const phone = () => overlay.el.querySelectorAll('.phonelist [data-category]').map(b => b.getAttribute('data-category'));
  return { host, port, overlay, listed, phone };
}

test('RPG off: no RPG and fights page in the view-model, the side list, the phone list or search', async t => {
  const { host, port, overlay, listed, phone } = await mounted(t);
  assert.equal(host.sdk.features().find(f => f.id === RPG).on, false);
  const vm = port.view('settings');
  assert.deepEqual(checkShape(vm, SETTINGS_SHAPE), []);
  assert.equal(vm.sections.some(s => s.id === 'rpg'), false);
  assert.equal(listed().includes('rpg'), false);
  assert.equal(phone().includes('rpg'), false);
  assert.ok(listed().includes('people') && listed().includes('cast'), listed().join());
  overlay.setQuery('Level cap');
  assert.equal(overlay.el.querySelectorAll('.srow[data-key="rpg.levelCap"]').length, 0, 'search finds no RPG row');
});

test('switching the RPG on from Start lists the page with its stored values; off takes it away again', async t => {
  const { host, overlay, listed, port } = await mounted(t);
  host.settings.set('story-block', 'rpgLevelCap', 12);
  const sw = () => overlay.el.querySelector(`[data-sub="story-block:${RPG}"]`);
  sw().click();
  await settled();
  assert.equal(host.sdk.features().find(f => f.id === RPG).on, true);
  assert.ok(listed().includes('rpg'), listed().join());
  assert.equal(overlay.show('rpg'), true);
  assert.equal(overlay.el.querySelector('.srow[data-key="rpg.levelCap"] input').value, '12');
  assert.equal(port.view('settings').sections.find(s => s.id === 'rpg').rows.find(r => r.key === 'rpg.levelCap').value, 12);
  // off again (from Start): the page goes, the stored value stays
  overlay.show('start');
  sw().click();
  await settled();
  assert.equal(host.sdk.features().find(f => f.id === RPG).on, false);
  assert.equal(listed().includes('rpg'), false);
  assert.equal(overlay.show('rpg'), false);
  assert.equal(host.sdk.settings('story-block').rpgLevelCap, 12);
});
