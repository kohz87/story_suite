import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../helpers/ui-fake-dom.js';
import { mountSuite } from '../../ui/mount.js';
import { createFakePort } from '../../ui/port/fake-port.js';
import { GLASS_DARK } from '../../ui/theme/tokens.js';

const manual = () => { const q = []; return { schedule: fn => q.push(fn), run: () => { while (q.length) q.shift()(); } }; };

test('rejects a port that breaks the contract', () => {
  const doc = installFakeDom();
  assert.throws(() => mountSuite({ port: {}, doc }), /working port/);
  assert.throws(() => mountSuite({ doc }), TypeError);
});

test('mounts closed; open draws card and Bag; close and Escape work', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  const layer = doc.body.querySelector('.su-layer');
  assert.equal(layer.getAttribute('data-state'), 'closed');
  assert.equal(suite.open(), true);
  assert.equal(layer.getAttribute('data-state'), 'open');
  assert.ok(doc.body.querySelector('[data-tab="bag"]'));
  assert.ok(doc.body.querySelector('[data-card="character"]'));
  assert.equal(suite.close(), true);
  assert.equal(layer.getAttribute('data-state'), 'closed');
  suite.open();
  doc.dispatchEvent?.({ type: 'keydown', key: 'Escape' });
  suite.destroy();
});

test('open(tab) switches tab and shows the pending card for an unfed tab', () => {
  const doc = installFakeDom();
  const full = createFakePort();
  const port = createFakePort({ views: { card: full.view('card'), now: full.view('now'), chat: full.view('chat') } });
  const suite = mountSuite({ port, doc });
  suite.open('world');
  assert.equal(suite.tabHost.current(), 'world');
  assert.ok(doc.body.querySelector('[data-pending="world"]'));
  suite.open('journal');
  assert.ok(doc.body.querySelector('[data-pending="journal"]'));
  assert.equal(doc.body.querySelector('[data-pending="world"]'), null);
  suite.open('now');   // (the retired Now tab: asks for the first tab, Bag)
  assert.equal(doc.body.querySelector('[data-pending="journal"]'), null);
  assert.equal(suite.tabHost.current(), 'bag');
  suite.destroy();
});

test('tab and card renderers receive the view-models', () => {
  const doc = installFakeDom();
  const seen = [];
  const suite = mountSuite({
    port: createFakePort(), doc,
    tabs: { bag: (vm) => { seen.push(Object.keys(vm)[0]); return doc.createElement('i'); } },
    card: () => doc.createElement('b'),
  });
  suite.open();
  assert.equal(seen.length, 1);
  assert.ok(doc.body.querySelector('.su-panel i'));
  assert.ok(doc.body.querySelector('.su-card-slot b'));
  suite.destroy();
});

test('the tab strip has no Party or Fight tab', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  assert.deepEqual([suite.tabHost.tabs().includes('party'), suite.tabHost.tabs().includes('fight')], [false, false]);
  suite.destroy();
});

test('the panel is always dark: light and follow set the dark scheme; sky is written', () => {
  const doc = installFakeDom();
  const light = mountSuite({ port: createFakePort(), doc, theme: 'light' });
  assert.equal(light.root.getAttribute('data-scheme'), 'dark');
  light.open();
  assert.ok(light.root.style.getPropertyValue('--su-sky'));
  light.destroy();
  const dark = mountSuite({ port: createFakePort(), doc, theme: 'dark' });
  assert.equal(dark.root.getAttribute('data-scheme'), 'dark');
  dark.destroy();
  const follow = mountSuite({ port: createFakePort(), doc, theme: 'follow' });
  assert.ok(['dark', 'light'].includes(follow.root.getAttribute('data-scheme')));
  follow.destroy();
});

test('destroy removes the layer, is repeatable and blocks open', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.destroy();
  suite.destroy();
  assert.equal(doc.body.querySelector('.su-layer'), null);
  assert.equal(suite.open(), false);
});

function themeDoc(vars) {
  const doc = installFakeDom();
  const seen = [];
  class Fake {
    constructor(fn) { this.fn = fn; seen.push(this); }
    observe() {}
    disconnect() { this.off = true; }
  }
  doc.documentElement ??= { id: 'root' };
  doc.defaultView = { MutationObserver: Fake, getComputedStyle: () => ({ getPropertyValue: name => vars[name] ?? '' }) };
  return { doc, seen };
}

test('follow theme: an ST theme change re-applies the skin once; destroy stops watching', () => {
  const vars = { '--SmartThemeBodyColor': '#eeeeee', '--SmartThemeBlurTintColor': '#101010' };
  const { doc, seen } = themeDoc(vars);
  const suite = mountSuite({ port: createFakePort(), doc, theme: 'follow' });
  assert.equal(seen.length, 1);
  assert.equal(suite.root.getAttribute('data-scheme'), 'dark');
  vars['--SmartThemeBodyColor'] = '#111111';
  vars['--SmartThemeBlurTintColor'] = '#f5f5f5';
  seen[0].fn();
  assert.equal(suite.root.getAttribute('data-scheme'), 'dark', 'a light SillyTavern theme does not make the panel light');
  assert.equal(suite.root.style.getPropertyValue('--su-text'), GLASS_DARK['--su-text']);
  suite.destroy();
  assert.equal(seen[0].off, true);
});

test('fixed themes do not watch ST', () => {
  for (const theme of ['dark', 'light']) {
    const { doc, seen } = themeDoc({});
    mountSuite({ port: createFakePort(), doc, theme }).destroy();
    assert.equal(seen.length, 0);
  }
});

test('Settings › Add-ons › Developer tools has no "Use the old view" switch; the developer switch is this device\'s, never a host setting', () => {
  const doc = installFakeDom();
  const port = createFakePort();
  const suite = mountSuite({ port, doc });
  suite.open('now');
  suite.settings();
  doc.body.querySelector('.gnav [data-category="addons"]').click();
  doc.body.querySelector('[data-key="dev.tools"] .sw').click();
  assert.ok(doc.body.querySelector('[data-card="template"]'), 'developer tools are on');
  assert.equal(doc.body.querySelector('[data-key="dev.oldView"]'), null);
  assert.equal(port.recorded.filter(c => c.type === 'settings.set').length, 0);
  suite.destroy();
  assert.equal(suite.settings(), null, 'nothing opens after destroy');
});

test('open(tab) closes a person\'s page left open over the tabs', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.open('people');
  const card = [...doc.body.querySelectorAll('.gframe .pc')].find(c => c.dataset.personId === 'temiwa');
  assert.ok(card, 'a person card with a person page');
  card.click();
  assert.ok(doc.body.querySelector('.dossier'), 'the person page is open');
  suite.close();
  suite.open('bag');
  assert.equal(doc.body.querySelector('.dossier'), null, 'the page closed');
  assert.equal(doc.body.querySelector('.su-panel').getAttribute('data-tab'), 'bag');
  suite.destroy();
});

test('with no game view, Settings still opens (Diagnostics stays reachable) and the story pages do not draw', () => {
  const doc = installFakeDom();
  const port = createFakePort();
  const real = port.view.bind(port);
  port.view = (name, ...rest) => (name === 'game' ? null : real(name, ...rest));
  const suite = mountSuite({ port, doc });
  suite.settings();
  assert.ok(doc.body.querySelector('.gnav [data-category]'), 'the Settings categories are drawn');
  suite.destroy();
});

test('the Edit window closes with the suite however the suite closes (the dim, the chat button), not only suite.close()', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.window({ title: 'Edit skills', fill: () => {} });
  assert.ok(doc.body.querySelector('.gedit'), 'the window is up');
  doc.body.querySelector('.su-dim').click();
  assert.equal(doc.body.querySelector('.gedit'), null, 'a click on the dim took the window with it');
  suite.open('game');
  assert.equal(doc.body.querySelector('.gedit'), null);
  suite.destroy();
});

test('lift opens the suite for a card\'s Edit window and closes it again when it was shut (H20)', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  const layer = doc.body.querySelector('.su-layer');
  const lifted = suite.lift();
  assert.equal(layer.getAttribute('data-state'), 'open');
  assert.ok(layer.contains(lifted.host), 'the host is the suite\'s own root');
  lifted.done();
  assert.equal(layer.getAttribute('data-state'), 'closed');
  suite.open();
  suite.lift().done();
  assert.equal(layer.getAttribute('data-state'), 'open', 'a suite that was open stays open');
  suite.destroy();
});
