import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { spoilerGate } from '../../../ui/game/story/spoiler-gate.js';
import { buildPlannerBox } from '../../../ui/game/story/planner-box.js';
import { buildArcsList } from '../../../ui/game/story/arcs-list.js';
import { buildThreads } from '../../../ui/game/story/threads-list.js';
import { nearestFirst, buildOffscreen } from '../../../ui/game/story/offscreen.js';
import { STEER_ORDER, steerRows, buildSteer } from '../../../ui/game/story/steer.js';
import { buildStoryPage } from '../../../ui/game/story/story-page.js';

const DRAFT = { premise: 'A rival company arrives.', beats: ['They take the contract', 'Sai is tempted'], people: ['Bramwick'], threads: ['the road'], text: 'full plan' };

test('the spoiler gate renders its content only while shown', () => {
  installFakeDom();
  const hidden = spoilerGate(false, () => globalThis.document.createElement('p'), { count: 2 });
  assert.equal(hidden.dataset.locked, 'true');
  assert.equal(hidden.textContent.includes('2 items are hidden'), true);
  assert.equal(spoilerGate(true, () => globalThis.document.createElement('p'), {}).tagName, 'P');
});

test('the planner box hides the premise and beats until the plan is shown, and sends the decisions', () => {
  installFakeDom();
  const sent = [];
  const toggles = [];
  const hidden = buildPlannerBox(DRAFT, { shown: false, command: (n, p) => sent.push([n, p]), setSpoiler: on => toggles.push(on) });
  assert.equal(hidden.querySelector('[data-locked="true"]') !== null, true);
  assert.equal(hidden.textContent.includes('A rival company'), false);
  hidden.querySelector('.gplan-switch').click();
  assert.deepEqual(toggles, [true]);
  const shown = buildPlannerBox(DRAFT, { shown: true, command: (n, p) => sent.push([n, p]) });
  assert.equal(shown.querySelectorAll('li').length, 2);
  shown.querySelector('[data-act="arc-accept"]').click();
  shown.querySelector('[data-act="arc-discard"]').click();
  shown.querySelector('[data-act="arc-plan"]').click();
  assert.deepEqual(sent, [['arc.accept', {}], ['arc.discard', {}], ['arc.plan', { note: '' }]]);
});

test('with no draft the planner says nothing is waiting', () => {
  installFakeDom();
  const box = buildPlannerBox(null, { shown: true });
  assert.equal(box.dataset.card, 'planner');
  assert.match(box.textContent, /Nothing is waiting/);
});

test('arcs show status, pace and beats, and + New arc sends arc.new', () => {
  installFakeDom();
  const sent = [];
  const edited = [];
  const list = buildArcsList([{ id: 'a1', title: 'The Thinning', status: 'active', pace: 'normal', done: 2, total: 5, next: 'the escort' }],
    { shown: true, command: (n) => sent.push(n), onEdit: arc => edited.push(arc.id) });
  assert.match(list.querySelector('.garc-text').textContent, /The Thinning/);
  assert.match(list.querySelector('.garc-text').textContent, /beat 2 of 5 · next: the escort/);
  assert.equal(list.querySelector('.pill2.g').textContent, 'Active');
  list.querySelector('[data-act="arc-edit-one"]').click();
  list.querySelector('[data-act="arc-new"]').click();
  assert.deepEqual(edited, ['a1']);
  assert.deepEqual(sent, ['arc.new']);
  assert.match(buildArcsList([], { shown: true }).textContent, /No arcs yet/);
});

test('threads count always and name the threads only while shown', () => {
  installFakeDom();
  const rows = [{ title: 'Trappers overdue', status: 'open' }, { title: 'Old rumour', status: 'closed' }];
  assert.match(buildThreads(rows, { shown: false }).textContent, /hidden/);
  assert.doesNotMatch(buildThreads(rows, { shown: false }).textContent, /Trappers/);
  assert.match(buildThreads(rows, { shown: true }).textContent, /Trappers overdue/);
  assert.match(buildThreads([], { shown: true }).textContent, /No open threads/);
});

test('off-screen people sort nearest first, a missing distance last, ties in order', () => {
  const sorted = nearestFirst([{ name: 'far', distance: 9 }, { name: 'none' }, { name: 'here', distance: 0 }, { name: 'also-far', distance: 9 }]);
  assert.deepEqual(sorted.map(p => p.name), ['here', 'far', 'also-far', 'none']);
  installFakeDom();
  assert.match(buildOffscreen([{ name: 'Bernd', doing: 'nursing his rib', distance: 0 }], { shown: true }).textContent, /Bernd nursing his rib/);
  assert.match(buildOffscreen([], { shown: true }).textContent, /Everyone is with you/);
});

test('steer shows the Director rows it has, in the mock order, and skips missing ones', () => {
  const rows = [{ key: 'director.genre', label: 'Genre and tone', type: 'txt', value: 'warm' }, { key: 'director.pulse', label: 'Pulse' }, { key: 'director.note', label: 'Note', type: 'txt', value: '' }];
  assert.deepEqual(steerRows(rows).map(r => r.key), ['director.note', 'director.genre']);
  assert.equal(STEER_ORDER[0], 'director.note');
  installFakeDom();
  const sent = [];
  const sect = buildSteer(rows, { setSetting: (k, v) => sent.push([k, v]) });
  assert.equal(sect.querySelectorAll('.grow').length, 2);
  assert.match(buildSteer([], {}).textContent, /No story settings are on/);
});

test('the Story page shows the off line when the Director is off, and the full page otherwise', () => {
  installFakeDom();
  const off = buildStoryPage({ plan: { off: true } }, {});
  assert.match(off.textContent, /Story Director is off/);
  const page = buildStoryPage({ plan: { shown: false }, draft: DRAFT, arcs: [], threads: [], offscreen: [], settings: [] }, { command: () => {} });
  assert.equal(page.dataset.page, 'story');
  assert.ok(page.querySelector('[data-card="planner"]'));
  assert.ok(page.querySelector('[data-card="steer"]'));
  assert.ok(page.querySelector('[data-act="plan-now"]'));
});
