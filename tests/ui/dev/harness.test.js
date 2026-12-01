import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { startHarness } from '../../../ui/dev/harness.js';
import * as face from '../../../ui/index.js';

function setup(search = '') {
  const doc = installFakeDom();
  const controls = doc.createElement('div');
  const frame = doc.createElement('div');
  doc.body.appendChild(controls);
  doc.body.appendChild(frame);
  return { doc, controls, frame, h: startHarness({ doc, search, controls, frame, schedule: fn => fn() }) };
}

test('reads theme, variant, width and tab from the query', () => {
  const { h, frame } = setup('?theme=light&variant=rpgOff&width=820&tab=bag');
  assert.deepEqual(h.state, { theme: 'light', variant: 'rpgOff', width: 820, tab: 'bag', plan: 'off', fight: 'choose', bag: 'light', scene: 'off', long: false, events: false, kind: 'ferry' });
  assert.equal(frame.style.width, '820px');
  assert.equal(h.suite().tabHost.current(), 'bag');
});

test('?events=1 turns World events on: the World tab draws Conditions here and the settings page has the World events rows', () => {
  const { h, frame } = setup('?events=1&tab=world');
  assert.equal(h.state.events, true);
  assert.deepEqual(h.port.view('world').conditions.rows.map(c => c.name), ['unrest', 'grain-dear']);
  assert.ok(frame.querySelector('[data-card="conditions"]'));
  assert.deepEqual(h.port.view('settings').sections.find(s => s.id === 'world').rows.slice(-3).map(r => r.key), ['world.worldEvents', 'world.tempo', 'world.directorCalls']);
  const off = setup('?tab=world');
  assert.equal('conditions' in off.h.port.view('world'), false);
  assert.equal(off.frame.querySelector('[data-card="conditions"]'), null);
});

test('falls back on unknown query values', () => {
  const { h } = setup('?theme=neon&variant=x&width=abc');
  assert.deepEqual(h.state, { theme: 'dark', variant: 'default', width: 390, tab: 'party', plan: 'off', fight: 'choose', bag: 'light', scene: 'off', long: false, events: false, kind: 'ferry' });
});

test('controls remount with the chosen switch', () => {
  const { h, controls, frame } = setup();
  assert.equal(controls.querySelectorAll('button').length, 33); // (widths: 360, 390, 820, 1100, 1280, 1920)
  controls.querySelector('[data-key="variant"][data-value="fightOpen"]').click();
  assert.equal(h.state.variant, 'fightOpen');
  assert.equal(h.suite().tabHost.tabs().includes('fight'), true);
  h.apply({ theme: 'light', width: 360 });
  assert.equal(frame.querySelectorAll('.su-layer').length, 1);
  assert.equal(h.suite().root.getAttribute('data-scheme'), 'light');
  assert.equal(frame.style.width, '360px');
});

test('the Story plan switch rebuilds the Story view-model', async () => {
  const { h } = setup('?tab=story');
  assert.equal(h.port.view('game').story.plan.shown, false);
  await h.port.command('prefs.spoiler.set', { chatId: 'x', level: 'plan', value: true });
  assert.equal(h.port.view('game').story.plan.shown, true);
  assert.equal(h.state.plan, 'on');
  assert.ok(h.port.view('game').story.threads.items.length > 0);
});

test('the fight step and bag load switches reach the fixtures', () => {
  const { h } = setup('?tab=fight&fight=after&bag=heavy&plan=on');
  assert.equal(h.port.view('fight').view.state, 'after');
  assert.equal(h.port.view('bag').load.level, 'heavy');
  assert.equal(h.port.view('story').plan.shown, true);
  h.apply({ bag: 'over', fight: 'end' });
  assert.equal(h.port.view('bag').load.level, 'over');
  assert.equal(h.port.view('fight').view.state, 'end');
});

test('the public face exposes the mount, contract and fake port', () => {
  assert.deepEqual(Object.keys(face).sort(), ['PORT_METHODS', 'checkPort', 'createFakePort', 'mountSuite']);
});

test('the fight switch turns off: variant buttons decide again, a fight button sets the fight for that variant', () => {
  const { h } = setup('?fight=end');
  assert.equal(h.state.variant, 'fightOpen');
  h.apply({ variant: 'default' });
  assert.equal(h.suite().tabHost.tabs().includes('fight'), false);
  h.apply({ fight: 'after' });
  assert.equal(h.state.variant, 'fightOpen');
  h.apply({ variant: 'rpgOff' });
  assert.equal(h.suite().tabHost.tabs().includes('fight'), false);
  assert.equal(setup('?fight=end&variant=empty').h.state.variant, 'empty');
});

test('kind=fight puts the open fight on the Fight tab; the kind switch moves it to the activity tab', () => {
  const { h, frame, controls } = setup('?tab=fight&scene=open&kind=fight&fight=choose');
  assert.equal(h.state.kind, 'fight');
  assert.ok(frame.querySelector('[data-renderer="fight"]'));
  assert.equal(h.suite().tabHost.tabs().includes('scene'), false);
  controls.querySelector('[data-key="kind"][data-value="ferry"]').click();
  h.apply({ tab: 'scene' });
  assert.ok(frame.querySelector('[data-renderer="generic"]'));
});
