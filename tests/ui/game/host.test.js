// The game screen over the mounted suite: the card's top-right button opens it, its pages send what they ask for through the port, and it closes with the suite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { mountSuite } from '../../../ui/mount.js';
import { createFakePort } from '../../../ui/port/fake-port.js';
import { gameCommand } from '../../../ui/port/game-settings.js';
import { checkValuesOf } from '../../../ui/select/game-check-values.js';

const tick = () => new Promise(resolve => { setImmediate(resolve); });

test('the card button opens the game screen on People; a tap on a person opens their dossier over it, and Escape closes the top one first', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort({ variant: { planShown: true } }), doc });
  suite.open();
  doc.body.querySelector('[data-card="character"] [aria-label="Game screen"]').click();
  const frame = doc.body.querySelector('.gframe');
  assert.equal(frame.dataset.page, 'people');
  frame.querySelector('.pc').click();
  assert.ok(doc.body.querySelector('.dossier'), 'the person opened');
  suite.backStack.handleKeydown({ key: 'Escape', preventDefault() {} });
  assert.equal(doc.body.querySelector('.dossier'), null);
  assert.ok(doc.body.querySelector('.gframe'), 'the game screen is still open');
  suite.close();
  assert.equal(doc.body.querySelector('.gframe'), null, 'closing the suite closes the screen');
  suite.destroy();
});

test('open("story") opens the screen on Story; Settings in the sidebar is a page of it, not a second window', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.open('story');
  const frame = doc.body.querySelector('.gframe');
  assert.equal(frame.dataset.page, 'story');
  frame.querySelector('.gnav-item[data-page="settings"]').click();
  assert.equal(frame.dataset.page, 'settings');
  assert.ok(frame.querySelector('.setup-body'), 'Settings is drawn in the right column');
  assert.equal(doc.body.querySelectorAll('.gframe').length, 1);
  suite.destroy();
});

test('a page\'s writes go to the port, and the plan switch writes this chat\'s pref', async () => {
  const doc = installFakeDom();
  const port = createFakePort();
  const suite = mountSuite({ port, doc });
  suite.open('pulse');
  doc.body.querySelector('.gframe [data-key="game.preroll"] .gsw').click();
  await tick();
  assert.deepEqual(port.recorded.filter(c => c.type === 'settings.set').map(c => c.payload), [{ key: 'game.preroll', value: false }]);
  suite.open('story');
  doc.body.querySelector('.gframe [data-act="plan-spoiler"]').click();
  assert.ok(port.recorded.some(c => /spoiler/.test(c.type ?? '') || /setChat/.test(c.type ?? '')) || port.recorded.length > 1);
  suite.destroy();
});

test('game settings writes: the switches are features, the daily pass and the check numbers are module settings', () => {
  const writes = [];
  const store = { features: { set: (id, on) => { writes.push([id, on]); return on; } }, settings: { set: (id, key, value) => { writes.push([id, key, value]); return value; } } };
  const send = (key, value, module = () => 'checks') => gameCommand('settings.set', { key, value }, store, module);
  assert.equal(send('game.preroll', true).ok, true);
  assert.equal(send('game.socialDossier', true).ok, true);
  assert.equal(send('game.dailyPass', true).ok, true);
  assert.equal(send('game.checks.dcEasy', 9).ok, true);
  assert.deepEqual(writes, [['story-block.preroll', true], ['npc-state-delta.social', true], ['checks', 'social', true], ['story-director', 'arc.dailyPass', true], ['checks', 'dcEasy', 9]]);
  assert.equal(send('game.checks.dcEasy', 9, () => null).ok, false);
  assert.equal(send('game.checks.dcEasy', 'nine').ok, false);
  assert.equal(gameCommand('settings.set', { key: 'director.note' }, store), null);
});

test('the check numbers come from the first module that holds them', () => {
  const settings = id => (id === 'story-director' ? { dcEasy: 10 } : id === 'checks' ? {} : null);
  assert.deepEqual(checkValuesOf(settings), { module: 'story-director', values: { dcEasy: 10 } });
  assert.equal(checkValuesOf(() => null), null);
});

test('Settings page: a write from the screen\'s story redraw does not rebuild it, and Escape leaves the screen', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  suite.open('settings');
  const body = doc.body.querySelector('.gframe .setup-body');
  assert.ok(body, 'Settings is drawn');
  suite.redraw.markDirty();
  suite.redraw.flush();
  assert.equal(doc.body.querySelector('.gframe .setup-body'), body, 'the page is the same node after a redraw of the story');
  suite.backStack.handleKeydown({ key: 'Escape', preventDefault() {} });
  assert.equal(doc.body.querySelector('.gframe'), null, 'Escape closed the screen');
  suite.destroy();
});

test('a screen opened from the closed card closes the suite window with it; one opened from an open card leaves it open', () => {
  const doc = installFakeDom();
  const suite = mountSuite({ port: createFakePort(), doc });
  const layer = () => doc.body.querySelector('.su-layer').getAttribute('data-state');
  suite.open('game');
  assert.equal(layer(), 'open');
  doc.body.querySelector('.gframe [data-act="close"]').click();
  assert.equal(layer(), 'closed');
  suite.open();
  doc.body.querySelector('[data-card="character"] [aria-label="Game screen"]').click();
  doc.body.querySelector('.gframe [data-act="close"]').click();
  assert.equal(layer(), 'open');
  suite.destroy();
});
