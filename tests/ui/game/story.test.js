import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { spoilerGate } from '../../../ui/game/story/spoiler-gate.js';
import { buildPlannerBox } from '../../../ui/game/story/planner-box.js';
import { buildArcsList } from '../../../ui/game/story/arcs-list.js';
import { buildThreads } from '../../../ui/game/story/threads-list.js';
import { nearestFirst, buildOffscreen } from '../../../ui/game/story/offscreen.js';
import { changedRows, buildSteer } from '../../../ui/game/story/steer.js';
import { activeEditWindow, assertInEditWindow, editWindowButton } from '../helpers/edit-window.js';
import { buildStoryPage } from '../../../ui/game/story/story-page.js';
import { buildGame } from '../../../ui/fixtures/game.js';

const tick = () => new Promise(resolve => { setImmediate(resolve); });
const DRAFT = { tag: 'new', title: 'A rival', premise: 'A rival company arrives.', beats: ['They take the contract', 'Sai is tempted'], people: ['Bramwick'], threads: ['the road'], text: 'ARC: A rival' };

test('the spoiler gate renders its content only while shown', () => {
  installFakeDom();
  const hidden = spoilerGate(false, () => globalThis.document.createElement('p'), { count: 2 });
  assert.equal(hidden.dataset.locked, 'true');
  assert.match(hidden.textContent, /2 items are hidden/);
  assert.equal(spoilerGate(true, () => globalThis.document.createElement('p'), {}).tagName, 'P');
});

test('the planner box hides the plan and Edit until shown, and sends the decisions', () => {
  installFakeDom();
  const sent = [];
  const hidden = buildPlannerBox(DRAFT, { shown: false, command: (n, p) => sent.push([n, p]) });
  assert.equal(hidden.textContent.includes('A rival company'), false);
  assert.equal(hidden.querySelector('[data-act="arc-edit"]'), null);
  const edited = [];
  const shown = buildPlannerBox(DRAFT, { shown: true, command: (n, p) => sent.push([n, p]), onEdit: d => edited.push(d.text) });
  assert.equal(shown.querySelectorAll('li').length, 2);
  for (const act of ['arc-accept', 'arc-edit', 'arc-plan', 'arc-discard']) shown.querySelector(`[data-act="${act}"]`).click();
  assert.deepEqual(sent, [['arc.accept', {}], ['arc.plan', { note: '' }], ['arc.discard', {}]]);
  assert.deepEqual(edited, ['ARC: A rival']);
});

test('arcs show status and beats; only the running arc has Edit', () => {
  installFakeDom();
  const edited = [];
  const list = buildArcsList([{ id: 'a1', title: 'The Thinning', active: true, status: 'Active', done: 2, total: 5, next: 'the escort' }, { id: 'a0', title: 'Old', active: false, status: 'Ended', done: 3, total: 3 }],
    { shown: true, onEdit: arc => edited.push(arc.id) });
  assert.match(list.querySelector('.garc-text').textContent, /The Thinningbeat 2 of 5 · next: the escort/);
  assert.equal(list.querySelector('.pill2.g').textContent, 'Active');
  assert.equal(list.querySelectorAll('[data-act="arc-edit-one"]').length, 1);
  list.querySelector('[data-act="arc-edit-one"]').click();
  assert.deepEqual(edited, ['a1']);
  assert.match(buildArcsList([], { shown: true }).textContent, /No arcs yet/);
});

test('threads and off-screen name nothing while the plan is hidden', () => {
  installFakeDom();
  const threads = { count: 1, items: [{ title: 'Trappers overdue', status: 'open' }] };
  assert.doesNotMatch(buildThreads({ count: 1, items: [] }, {}).textContent, /Trappers/);
  assert.match(buildThreads(threads, { shown: true }).textContent, /Trappers overdueopen/);
  assert.match(buildThreads({ count: 0 }).textContent, /No open threads/);
  assert.deepEqual(nearestFirst([{ name: 'far', distance: 9 }, { name: 'none', distance: null }, { name: 'here', distance: 0 }]).map(p => p.name), ['here', 'far', 'none']);
  assert.match(buildOffscreen({ count: 1, items: [{ name: 'Bernd', doing: 'nursing his rib', distance: 0 }] }, { shown: true }).textContent, /Berndnursing his rib/);
  assert.match(buildOffscreen({ count: 2, items: [] }, {}).textContent, /2 items are hidden/);
});

test('Reset writes back only the rows that left their default; Plan arc now asks for a plan', async () => {
  installFakeDom();
  const rows = [{ key: 'a', type: 'sw', value: true, default: false }, { key: 'b', type: 'sw', value: false, default: false }, { key: 'c', type: 'sw', value: true, default: null }];
  assert.deepEqual(changedRows(rows).map(r => r.key), ['a']);
  const set = [];
  const sent = [];
  const box = buildSteer(rows, { setSetting: (k, v) => set.push([k, v]), command: n => sent.push(n) });
  box.querySelector('[data-act="steer-reset"]').click();
  box.querySelector('[data-act="plan-now"]').click();
  await tick();
  assert.deepEqual([set, sent], [[['a', false]], ['arc.plan']]);
});

test('the Story page: the Director off says one line; otherwise the switch, the waiting plan, arcs, threads, steering and off-screen', () => {
  installFakeDom();
  assert.match(buildStoryPage({ plan: { off: true } }, {}).textContent, /Story Director is off/);
  const toggled = [];
  const page = buildStoryPage(buildGame({ planShown: true }).story, { setSpoiler: on => toggled.push(on) });
  for (const card of ['planner', 'arcs', 'threads', 'steer', 'offscreen']) assert.ok(page.querySelector(`[data-card="${card}"]`), card);
  page.querySelector('[data-act="plan-spoiler"]').click();
  assert.deepEqual(toggled, [false]);
});

test('+ New arc opens the plan editor in the edit window, sends the written plan as a new arc, keeps a refusal there, and the running arc can be edited or ended', async () => {
  installFakeDom();
  const sent = [];
  let answer = { ok: false, message: 'The plan has no ARC line.' };
  const page = buildStoryPage(buildGame({ planShown: true }).story, { command: (n, p) => { sent.push([n, p]); return answer; } });
  assert.equal(activeEditWindow(), null);
  page.querySelector('[data-act="arc-new"]').click();
  assertInEditWindow(activeEditWindow().querySelector('.gplan-text'));
  activeEditWindow().querySelector('.gplan-text').value = 'BEAT: x — y';
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent.at(-1), ['arc.accept', { text: 'BEAT: x — y', fresh: true }]);
  assert.match(activeEditWindow().querySelector('.ew-err').textContent, /no ARC line/);
  answer = { ok: true };
  editWindowButton('save').click();
  await tick();
  assert.equal(activeEditWindow(), null);
  page.querySelector('[data-act="arc-edit-one"]').click();
  const opened = activeEditWindow().querySelector('.gplan-text').value;
  assert.match(opened, /^ARC: The Thinning/, 'Edit opens with the arc in it');
  activeEditWindow().querySelector('.gplan-text').value = 'ARC: The Thinning\nBEAT: The gate — it opens';
  editWindowButton('save').click();
  await tick();
  assert.deepEqual(sent.at(-1), ['director.arc.edit', { arc: 'arc_a', from: opened, plan: 'ARC: The Thinning\nBEAT: The gate — it opens' }]);
  page.querySelector('[data-act="arc-edit-one"]').click();
  activeEditWindow().querySelector('[data-act="arc-end"]').click();
  await tick();
  assert.deepEqual(sent.at(-1), ['arc.end', {}]);
  assert.equal(activeEditWindow(), null);
  page.querySelector('[data-act="arc-new"]').click();
  editWindowButton('cancel').click();
  assert.equal(activeEditWindow(), null);
});

test('with the plan hidden, Edit says so and shows no empty box; the arc can still be ended there', async () => {
  installFakeDom();
  const sent = [];
  const page = buildStoryPage(buildGame({ planShown: false }).story, { command: (n, p) => { sent.push([n, p]); return { ok: true }; } });
  page.querySelector('[data-act="arc-edit-one"]').click();
  assert.equal(activeEditWindow().querySelector('.gplan-text'), null);
  assert.match(activeEditWindow().textContent, /The plan is hidden/);
  editWindowButton('save').click();
  await tick();
  assert.deepEqual([activeEditWindow(), sent], [null, []]);
  page.querySelector('[data-act="arc-edit-one"]').click();
  activeEditWindow().querySelector('[data-act="arc-end"]').click();
  await tick();
  assert.deepEqual(sent, [['arc.end', {}]]);
});
