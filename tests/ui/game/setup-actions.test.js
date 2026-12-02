// The writes the game screen's Setup pages send: device switches go to the prefs, the panel background and the look are applied, the rest goes to the port.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSetupActions } from '../../../ui/settings/setup-actions.js';
import { DEVELOPER_KEY } from '../../../ui/settings/developer.js';
import { PANELBG_KEY } from '../../../ui/settings/panel-bg.js';
import { SCENE_SPOILERS } from '../../../ui/select/director-rows.js';

const make = (extra = {}) => {
  const sent = [];
  const port = { command: (name, payload) => { sent.push([name, payload]); return Promise.resolve({ ok: true, name }); } };
  const folds = [];
  const spoilers = [];
  const prefs = { setFold: (k, v) => { folds.push([k, v]); return v; }, setSpoiler: (scope, on) => { spoilers.push([scope, on]); return false; } };
  const relooked = [];
  const trackers = [];
  const people = [];
  const panel = [];
  const actions = createSetupActions({
    port,
    prefs,
    relook: answer => { relooked.push(answer); return answer; },
    setPanelBg: value => { panel.push(value); return value === true; },
    openTrackers: where => { trackers.push(where); return { ok: true }; },
    openPerson: who => { people.push(who); return { ok: true }; },
    ...extra,
  });
  return { actions, sent, folds, spoilers, relooked, trackers, people, panel };
};

test('the developer switch and the panel background stay on this device, not in the chat', () => {
  const { actions, folds, sent, panel } = make();
  actions.onChange(DEVELOPER_KEY, true);
  actions.onChange(PANELBG_KEY, true);
  assert.deepEqual(folds, [[DEVELOPER_KEY, true]]);
  assert.deepEqual(panel, [true]);
  assert.deepEqual(sent, []);
});

test('Scene spoilers is this chat’s view preference: it writes the prefs, not a setting', () => {
  const { actions, spoilers, sent } = make();
  const answer = actions.onChange(SCENE_SPOILERS.key, true);
  assert.deepEqual(spoilers, [['scene', false]]);
  assert.equal(answer.ok, true);
  assert.deepEqual(sent, []);
});

test('any other setting is sent to the port and the look is read again after it', () => {
  const { actions, sent, relooked } = make();
  const answer = actions.onChange('director.beatEvery', 3);
  assert.deepEqual(sent, [['settings.set', { key: 'director.beatEvery', value: 3 }]]);
  assert.equal(relooked.length, 1);
  assert.equal(typeof answer.then, 'function');
});

test('the actions: trackers and people open their windows; packs offers and a re-read go to the port; the rest is settings.action', () => {
  const { actions, sent, trackers, people } = make();
  actions.onAction('trackers.open', { edit: 'tr1' });
  actions.onAction('people.open', { id: 'p1', name: 'Oyla' });
  actions.onAction('people.reread', 'p1');
  actions.onAction('packs.offer', { id: 'offer' });
  actions.onAction('packs.migrate', 'x');
  assert.deepEqual(trackers, [{ edit: 'tr1' }]);
  assert.deepEqual(people, [{ id: 'p1', name: 'Oyla' }]);
  assert.deepEqual(sent.map(([name]) => name), ['npc.refresh', 'packs.offer', 'settings.action']);
  assert.deepEqual(sent[2], ['settings.action', { key: 'packs.migrate', value: 'x' }]);
});

test('with no prefs or hooks it still answers (no throw)', () => {
  const port = { command: () => Promise.resolve({ ok: true }) };
  const actions = createSetupActions({ port });
  assert.equal(typeof actions.onChange(DEVELOPER_KEY, true), 'undefined');
  assert.equal(actions.onChange(PANELBG_KEY, true), false);
  assert.equal(actions.onAction('trackers.open', {}).ok, false);
});
