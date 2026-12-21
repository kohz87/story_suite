// The Story page's view-model: the plan waiting for the reader, the arcs, the open threads, the people and plans off-screen, and the steering settings.
// Everything the Director plans is plan content: while the plan is hidden only counts leave this file, never words.
import { readPlan } from '../../modules/arc/plan.js';
import { gameRows } from './game-rows.js';
import { selectGameSecrets } from './game-secrets.js';
import { noteHint } from './story-note.js';
import { selectPlayTrackers } from './tracker-groups.js';
import { trackersForStory } from './tracker-views.js';
import { BLOCK_STARTERS } from '../../modules/data-modules/block-starters.js';

const list = value => (Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []);
const text = value => (typeof value === 'string' ? value.trim() : '');

const STEER = [
  ['director.note', { label: 'Director’s note', hint: 'what you want next', type: 'txt', unit: null }],
  ['director.keepNote', { label: 'Note applies to', hint: null, type: 'seg', bare: true, choices: [[false, 'Next arc only'], [true, 'Every plan']] }],
  ['director.genre', { label: 'Genre and tone', hint: null, type: 'txt', rows: 1 }],
  ['director.when', { label: 'Plan arcs', hint: null, words: { 'When I ask': 'When I press Plan arc', Automatically: 'By itself' } }],
  ['director.autoAccept', { label: 'Accept planned arcs without review' }],
  ['director.stallDays', { label: 'An arc has stalled after', unit: 'story days' }],
  ['director.lowThreads', { label: 'Running low below', hint: null, unit: 'open threads' }],
  ['director.tellSecrets', {}],
  ['director.worldNews', {}],
  ['director.lives', {}],
  ['director.sceneSpoilers', { label: 'Scene spoilers hidden by default', hint: null }],
  ['director.hideBehind', { label: 'Plan spoilers hidden by default', hint: null }],
  ['director.recent', { label: 'The planner reads the last', unit: 'messages' }],
  ['director.maxTokens', { label: 'Longest plan', unit: 'tokens' }],
];

/** The daily world-events pass: a Director setting with no row on the old page; shown while World events is on. */
function dailyRow(answers) {
  const on = (answers?.features ?? []).some(f => f?.id === 'story-director.world-events' && f.on === true);
  if (!on) return [];
  return [{ key: 'game.dailyPass', type: 'sw', label: 'Daily world-events pass', hint: 'may hold one back, with a reason', value: answers?.values?.['story-director']?.['arc.dailyPass'] === true, default: false }];
}

function draftOf(status, shown) {
  const draft = status?.draft;
  if (!draft || typeof draft !== 'object') return null;
  const tag = draft.noteUsed && draft.note ? 'new · from your note' : 'new';
  if (!shown) return { tag };
  const plan = readPlan(String(draft.text ?? ''));
  const named = kinds => plan.items.filter(item => kinds.includes(item.kind)).map(item => item.key);
  return {
    tag, title: plan.arc?.key ?? 'A new arc', premise: plan.arc?.desc ?? '',
    beats: plan.items.filter(item => item.kind === 'beat').map(item => item.desc || item.key),
    people: named(['agenda']), threads: named(['hook', 'clock']), text: String(draft.text ?? ''),
  };
}

// The steering rows, the note's saying where it stands.
function steerRows(read, answers) {
  const rows = gameRows(answers, STEER);
  const keep = rows.find(row => row.key === 'director.keepNote')?.value === true;
  return rows.map(row => (row.key === 'director.note' ? { ...row, hint: noteHint(row.value, keep, read('director.arc', {})?.current ?? null) } : row));
}

const arcOf = (shown, plan) => row => ({
  id: text(row.id), active: row.active === true, status: row.active === true ? 'Active' : 'Ended',
  done: row.beats?.done ?? 0, total: row.beats?.total ?? 0,
  title: shown ? text(row.key) : '', next: shown ? text(row.next) : '',
  // (the plan text its Edit opens with: the running arc's, and only while the plan is shown)
  text: shown && row.active === true && plan?.arc === row.id ? String(plan.text ?? '') : '',
});

// The open threads the planner counts (modules/arc/plan: hooks the reader has not been offered, and clocks).
function threadsOf(read, shown) {
  const open = list(read('director.threads', { status: 'active', open: true }));
  const rows = ['hook', 'clock'].flatMap(kind => open.filter(t => t.kind === kind && !t.offer));
  return { count: rows.length, items: shown ? rows.map(t => ({ title: text(t.summary) || text(t.key), status: t.kind === 'clock' && text(t.fields?.due) ? `due ${text(t.fields.due)}` : 'open' })) : [] };
}

// Who the story is not with, nearest first (days of travel from the scene's place; an unknown way is farthest): the people away, then the Director's off-screen plans.
function offscreenOf(read, plan, shown) {
  const here = text(read('scene.place', {})?.name);
  const people = list(read('people.list', {}));
  const placeOf = name => text(people.find(p => text(p.name).toLowerCase() === text(name).toLowerCase())?.location);
  const distance = place => {
    if (!here || !place) return null;
    const trip = read('atlas.travel', { from: here, to: place });
    return Number.isFinite(trip?.days) ? trip.days : place.toLowerCase().startsWith(here.toLowerCase()) ? 0 : null;
  };
  const away = list(read('director.away.view', {})?.people).filter(row => !row.here).map(row => ({ name: text(row.name), doing: text(row.doing), distance: distance(placeOf(row.name)) }));
  const named = new Set(away.map(row => row.name.toLowerCase()));
  const plans = list(plan?.agendas).filter(row => !named.has(text(row.key).toLowerCase()))
    .map(row => ({ name: text(row.key), doing: text(row.summary), distance: distance(text(row.steps?.place) || text(row.fields?.where)) }));
  const rows = [...away, ...plans].sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
  return { count: rows.length, items: shown ? rows : [] };
}

/** `ctx` = { planShown, directorOn, arcStatus, answers (the Director settings' answers), inYou (this chat's Show in You switches) }. */
export function selectGameStory(read, ctx = {}) {
  const shown = ctx.planShown === true;
  const plan = read('director.plan', {}) ?? {};
  return {
    plan: { shown, off: ctx.directorOn === false },
    busy: ctx.arcStatus?.busy === true,
    error: text(ctx.arcStatus?.error),
    draft: draftOf(ctx.arcStatus, shown),
    arcs: list(read('director.arcs', {})).map(arcOf(shown, shown ? read('director.arc.text', {}) : null)),
    threads: threadsOf(read, shown),
    secrets: selectGameSecrets(read, { planShown: shown }),
    offscreen: offscreenOf(read, plan, shown),
    settings: [...steerRows(read, ctx.answers), ...dailyRow(ctx.answers)],
    // Every tracker of the chat with its Show in You switch, and the templates "+ Add from a template" lists.
    trackers: trackersForStory(selectPlayTrackers(read, { inYou: ctx.inYou ?? {} })),
    trackerTemplates: BLOCK_STARTERS.map(({ id, name, about }) => ({ id, name, about })),
  };
}
