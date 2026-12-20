// The Setup pages' state for the game screen: the page and category picks, the phone's list and back steps, the search, Explain, and when a write redraws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createSetupController } from '../../../ui/game/setup-controller.js';
import { buildSettings } from '../../../ui/fixtures/settings.js';

const make = (extra = {}) => {
  installFakeDom();
  const settings = buildSettings();
  let repaints = 0;
  const prefs = { folds: {}, getFold: (k, d) => (k in prefs.folds ? prefs.folds[k] : d), setFold: (k, v) => { prefs.folds[k] = v; return v; } };
  const ctl = createSetupController({
    snapshot: () => structuredClone(settings), view: name => (name === 'settings' ? structuredClone(settings) : null),
    actions: { onChange: () => ({ ok: true }), onAction: () => ({ ok: true }) }, prefs, narrow: () => false, repaint: () => { repaints += 1; }, ...extra,
  });
  return { ctl, settings, prefs, repaints: () => repaints };
};

test('starts on Settings with the first category open on the desktop, and lists the categories in order', () => {
  const { ctl } = make();
  const s = ctl.state();
  assert.equal(s.top, 'settings');
  assert.equal(s.mode, 'page');
  assert.equal(s.current, 'suite');
  assert.equal(s.categories.length, 13);
  assert.ok(ctl.nodes().length >= 1, 'the category page has nodes');
});

test('open takes the Setup ids and the older ones, and refuses an unknown page', () => {
  const { ctl } = make();
  assert.equal(ctl.open('diagnostics'), true);
  assert.equal(ctl.state().top, 'diagnostics');
  assert.equal(ctl.open('packs'), true);
  assert.equal(ctl.state().top, 'packs');
  assert.equal(ctl.open('tools'), true, 'the old tools id is Diagnostics');
  assert.equal(ctl.state().top, 'diagnostics');
  assert.equal(ctl.open('start'), true, 'the old start id is the suite category');
  assert.equal(ctl.state().top, 'settings');
  assert.equal(ctl.state().current, 'suite');
  assert.equal(ctl.open('no-such-page'), false);
});

test('pick chooses a category and leaves the list; the nodes are the category page', () => {
  const { ctl } = make();
  ctl.pick('people');
  assert.equal(ctl.state().current, 'people');
  assert.equal(ctl.state().mode, 'page');
  ctl.pick('people');
  assert.equal(ctl.state().top, 'settings');
});

test('on the phone, Settings opens its category list, a pick opens the page, and back steps page → list → leave', () => {
  const { ctl } = make({ narrow: () => true });
  ctl.open('settings');
  assert.equal(ctl.state().mode, 'list');
  const list = ctl.nodes();
  assert.equal(list.length, 1);
  assert.equal(list[0].querySelectorAll('[data-category]').length, 13);
  ctl.pick('people');
  assert.equal(ctl.state().mode, 'page');
  assert.equal(ctl.back(), false, 'the page goes back to the list');
  assert.equal(ctl.state().mode, 'list');
  assert.equal(ctl.back(), true, 'nothing left to step back from');
});

test('back closes an open editor first (the element is clicked), and returns false', () => {
  const { ctl } = make();
  let clicked = 0;
  assert.equal(ctl.back({ click: () => { clicked += 1; } }), false);
  assert.equal(clicked, 1);
});

test('a search takes the page over; back clears it before anything else', () => {
  const { ctl } = make();
  ctl.setQuery('  clock  ');
  assert.equal(ctl.state().query, 'clock');
  assert.equal(ctl.nodes().length, 1);
  assert.equal(ctl.back(), false);
  assert.equal(ctl.state().query, '');
});

test('a search finds the settings that live on the Story and the Pulse and checks pages too', () => {
  const row = (key, group, label) => ({ key, group, type: 'sw', label, hint: null, value: false, default: false, options: null, unit: null, tags: [], wide: false });
  const rows = [row('director.tellSecrets', 'Secrets', 'Let people tell their secrets'), row('director.pulseInvents', 'World pulse', 'The pulse may invent events'), row('director.sceneSpoilers', 'Spoilers', 'Scene spoilers hidden')];
  const view = name => (name === 'settings' ? { ...buildSettings(), sections: [{ id: 'director', name: 'Director', rows }] } : null);
  const { ctl } = make({ view });
  const found = words => { ctl.setQuery(words); return ctl.nodes()[0].textContent; };
  assert.match(found('tell their secrets'), /1 setting for.*Story › Secrets.*Let people tell their secrets/s);
  assert.match(found('pulse invent'), /Pulse and checks › World pulse/);
  assert.match(found('scene spoilers hidden'), /Nothing found/);
});

test('Explain is kept on this device through prefs', () => {
  const { ctl, prefs } = make();
  ctl.setExplain(true);
  assert.equal(ctl.state().explain, true);
  assert.equal(prefs.folds['settings.explain'], true);
  const again = make({ prefs }).ctl;
  assert.equal(again.state().explain, true);
});

test('sync redraws only when a row of the open category moved, not for an unrelated write', () => {
  const { settings, repaints, ctl: base } = make();
  let live = structuredClone(settings);
  let count = 0;
  const ctl = createSetupController({ snapshot: () => structuredClone(settings), view: name => (name === 'settings' ? live : null), repaint: () => { count += 1; } });
  const cat = ctl.state().categories.find(c => (c.section.rows ?? []).some(r => r.key));
  ctl.pick(cat.id);
  const key = cat.section.rows.find(r => r.key).key;
  ctl.sync('some.unrelated.key');
  assert.equal(count, 0, 'nothing moved');
  for (const section of live.sections) for (const r of section.rows ?? []) if (r.key === key) r.value = 'moved-by-another-write';
  ctl.sync('some.unrelated.key');
  assert.equal(count, 1, 'the open row moved, so the page is drawn again');
  ctl.sync('some.unrelated.key');
  assert.equal(count, 1, 'nothing moved since, so no second redraw');
  assert.equal(repaints(), 0);
  assert.equal(typeof base.sync, 'function');
});

test('a write keeps the written row\'s new value without a redraw, so the page drawn again later (People and back) shows what was stored', () => {
  const { settings } = make();
  const live = structuredClone(settings);
  let count = 0;
  const ctl = createSetupController({ snapshot: () => structuredClone(settings), view: name => (name === 'settings' ? live : null), repaint: () => { count += 1; } });
  const cat = ctl.state().categories.find(c => (c.section.rows ?? []).some(r => r.key));
  ctl.pick(cat.id);
  const key = cat.section.rows.find(r => r.key).key;
  for (const section of live.sections) for (const r of section.rows ?? []) if (r.key === key) r.value = 'just-written';
  ctl.sync(key);
  assert.equal(count, 0, 'the written row draws itself: no redraw');
  const row = ctl.state().categories.find(c => c.id === cat.id).section.rows.find(r => r.key === key);
  assert.equal(row.value, 'just-written', 'the held row has the stored value');
});
