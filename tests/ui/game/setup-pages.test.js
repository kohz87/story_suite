// The game screen's Setup page builders: each draws the controller's body under its own page id, and a redraw keeps the category the reader chose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createSetupController } from '../../../ui/game/setup-controller.js';
import { setupPageBuilders } from '../../../ui/game/setup-pages.js';
import { buildSettings } from '../../../ui/fixtures/settings.js';

const make = (narrow = false) => {
  installFakeDom();
  const settings = buildSettings();
  const setup = createSetupController({ snapshot: () => structuredClone(settings), view: name => (name === 'settings' ? structuredClone(settings) : null), narrow: () => narrow, repaint: () => {} });
  return { setup, pages: setupPageBuilders(setup) };
};

test('each builder draws a setup-body tagged with the top page it holds', () => {
  const { setup, pages } = make();
  const settingsBody = pages.settings({});
  assert.equal(settingsBody.dataset.top, 'settings');
  assert.ok(settingsBody.children.length > 0, 'the category page is drawn');
  setup.open('packs');
  assert.equal(pages.packs({}).dataset.top, 'packs');
  setup.open('diagnostics');
  assert.equal(pages.diagnostics({}).dataset.top, 'diagnostics');
});

test('the search and Explain bar sits over the body; a search redraws the body under it and keeps the box', () => {
  const { setup, pages } = make();
  const body = pages.settings({});
  const bar = body.querySelector('.sbar');
  assert.ok(bar, 'the bar is drawn');
  assert.equal(bar.querySelector('.psrch').getAttribute('aria-label'), 'Search settings');
  const input = bar.querySelector('.psrch');
  input.value = 'clock';
  input.dispatchEvent({ type: 'input' });
  assert.equal(setup.state().query, 'clock');
  assert.equal(body.querySelector('.sbar .psrch'), input, 'the same box is kept while typing');
  assert.equal(body.querySelector('.sbar .psrch').value, 'clock');
});

test('Explain is pressed from the bar, kept on the controller, and asks the game screen to draw again', () => {
  installFakeDom();
  const settings = buildSettings();
  const setup = createSetupController({ snapshot: () => structuredClone(settings), view: name => (name === 'settings' ? structuredClone(settings) : null), repaint: () => {} });
  let repaints = 0;
  const pages = setupPageBuilders(setup, { repaint: () => { repaints += 1; } });
  const toggle = pages.settings({}).querySelector('.sbar .explain');
  assert.equal(toggle.getAttribute('aria-pressed'), 'false');
  toggle.dispatchEvent({ type: 'click' });
  assert.equal(setup.state().explain, true);
  assert.equal(repaints, 1);
});

test('a redraw keeps the category the reader picked (the builders do not reopen Settings)', () => {
  const { setup, pages } = make();
  setup.pick('people');
  pages.settings({});
  assert.equal(setup.state().current, 'people');
  const again = pages.settings({});
  assert.equal(again.dataset.top, 'settings');
  assert.equal(setup.state().current, 'people', 'drawing again changes nothing');
});

test('on the phone the Settings builder draws the category list', () => {
  const { setup, pages } = make(true);
  setup.open('settings');
  const body = pages.settings({});
  assert.equal(body.querySelectorAll('[data-category]').length, 13);
});
