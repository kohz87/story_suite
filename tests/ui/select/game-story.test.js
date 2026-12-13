// The game screen's Story page view-model: plan content leaves only while the plan is shown, the arcs and threads come from the engine, off-screen is nearest first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHost } from '../../../testkit/index.js';
import { createModule } from '../../../modules/director/module.js';
import { createSbPort } from '../../../ui/port/sb-port.js';
import { buildSelectors } from '../../../ui/select/build.js';
import { PREFS_KEY } from '../../../ui/port/prefs-key.js';
import { selectGameStory } from '../../../ui/select/game-story.js';

const said = (text, lines = []) => `${text}\n<Changes>\n${lines.join('\n')}\n</Changes>`;
const DRAFT = { text: 'ARC: A rival at the Muster — a company arrives\nBEAT: The gate — Bramwick waves them through\nAGENDA: Bramwick — he takes a cut\nHOOK: The Kingfisher road — something heavier', noteUsed: true, note: 'x1' };

async function story(lines = []) {
  const host = await createHost({ modules: [createModule()] });
  await host.send('Hello.', said('The harbour.', ['~ time December 7, 1200, 08:00 am', ...lines]));
  const port = createSbPort({ sdk: host.sdk, selectors: buildSelectors(() => host.ctx, host.sdk) });
  return { host, port };
}

test('the waiting plan is told in parts while the plan is shown; hidden, only its tag leaves', () => {
  const shown = selectGameStory(() => null, { planShown: true, arcStatus: { draft: DRAFT, busy: true, error: 'late' } });
  assert.deepEqual([shown.draft.tag, shown.draft.title, shown.draft.premise], ['new · from your note', 'A rival at the Muster', 'a company arrives']);
  assert.deepEqual([shown.draft.beats, shown.draft.people, shown.draft.threads], [['Bramwick waves them through'], ['Bramwick'], ['The Kingfisher road']]);
  assert.deepEqual([shown.busy, shown.error], [true, 'late']);
  const hidden = selectGameStory(() => null, { arcStatus: { draft: DRAFT } });
  assert.deepEqual(hidden.draft, { tag: 'new · from your note' });
  assert.equal(JSON.stringify(hidden).includes('Muster'), false);
});

test('arcs and threads keep their counts but no words while the plan is hidden', () => {
  const answers = {
    'director.arcs': [{ id: 'arc_1', key: 'The Grey Toll', active: true, beats: { done: 1, total: 3 }, next: 'the bridge' }, { id: 'arc_0', key: 'Old', active: false, beats: { done: 2, total: 2 }, next: '' }],
  };
  const read = (name, args) => (name === 'director.threads' ? [{ kind: 'clock', key: 'Thaw', summary: '', fields: { due: 'December 9' } }, { kind: 'quest', key: 'Not counted' }, { kind: 'hook', key: 'Lamps', summary: 'Lights at night' }, { kind: 'hook', key: 'Offered', offer: true }] : answers[name] ?? null);
  const shown = selectGameStory(read, { planShown: true });
  assert.deepEqual(shown.arcs.map(a => [a.title, a.status, a.done, a.total, a.next]), [['The Grey Toll', 'Active', 1, 3, 'the bridge'], ['Old', 'Ended', 2, 2, '']]);
  assert.deepEqual(shown.threads, { count: 2, items: [{ title: 'Lights at night', status: 'open' }, { title: 'Thaw', status: 'due December 9' }] });
  const hidden = selectGameStory(read, {});
  assert.deepEqual([hidden.arcs.map(a => a.title), hidden.threads], [['', ''], { count: 2, items: [] }]);
});

test('off-screen lists the people away and the off-screen plans, nearest first, each person once', () => {
  const read = (name, args) => ({
    'scene.place': { name: 'Bluewatch' },
    'people.list': [{ name: 'Far', location: 'Auvoth' }, { name: 'Near', location: 'Bluewatch, the yard' }],
    'director.away.view': { people: [{ name: 'Far', doing: 'selling salt', here: false }, { name: 'Near', doing: 'nursing a rib', here: false }, { name: 'With you', here: true }] },
    'director.plan': { agendas: [{ key: 'The Reach', summary: 'broods push north', fields: {} }, { key: 'Near', summary: 'again', fields: {} }] },
    'atlas.travel': args?.to === 'Auvoth' ? { days: 3 } : null,
  }[name] ?? null);
  const { offscreen } = selectGameStory(read, { planShown: true });
  assert.deepEqual(offscreen.items.map(p => p.name), ['Near', 'Far', 'The Reach']);
  assert.equal(selectGameStory(read, {}).offscreen.count, 3);
});

test('through the real selector map: the chat pref the Story page writes opens the plan, and the engine lists the accepted arc', async t => {
  const { host, port } = await story();
  t.after(() => host.close());
  const accepted = await host.sdk.command('director.arc.accept', { plan: 'ARC: The Grey Toll — paid from Thousand Sails\nBEAT: The bridge — men stop the party' });
  assert.equal(accepted.ok, true);
  assert.equal(port.view('game').story.arcs[0].title, '', 'hidden until the reader asks');
  host.ctx.chatMetadata[PREFS_KEY] = { plan: true };
  const arc = port.view('game').story.arcs[0];
  assert.deepEqual([arc.title, arc.status, arc.done, arc.total], ['The Grey Toll', 'Active', 0, 1]);
});

test('a clock past its due day is overdue; one still to come is not', async t => {
  const { host } = await story(['+ clock Thaw — the ice goes | due: December 5', '+ clock Feast — the table is laid | due: December 20']);
  t.after(() => host.close());
  assert.deepEqual(host.sdk.query('director.plan', {}).clocks.map(c => [c.key, c.overdue]), [['Thaw', true], ['Feast', false]]);
});

test('a hook the narrator told is a Journal lead and not a planned hook', async t => {
  const { host, port } = await story(['+ hook Lamps in the drowned fields — lights seen at night']);
  t.after(() => host.close());
  assert.equal(host.sdk.query('director.plan', {}).hooks[0].planned, false);
  assert.deepEqual(port.view('journal').leads.map(l => l.title), ['Lamps in the drowned fields']);
});

test('the Story Director off: only every Director switch off says so', () => {
  const feature = on => ({ id: 'story-director.threads', moduleId: 'story-director', on });
  const off = features => buildSelectors(() => ({ chatMetadata: {} }), { features: () => features }).story(() => null).plan.off;
  assert.equal(off([feature(false), { ...feature(false), id: 'story-director.pulse' }]), true);
  assert.equal(off([feature(false), { ...feature(true), id: 'story-director.pulse' }]), false);
  assert.equal(off([{ id: 'story-block.x', moduleId: 'story-block', on: true }]), false);
});
