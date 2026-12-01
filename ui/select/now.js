// Builds the Now-tab view-model from recorded query answers; gaps come back as null or empty lists.

import { selectDrawer, replyLines } from './chat.js';
import { selectCard } from './card.js';

// answers: { [queryName]: answer } as the port read them. opts: as selectDrawer, plus `fight` (the open fight's needs, from the interaction view),
// `torn` (`gear.view` answer) and `pinned` ([{ id, name, view }]: each pinned block's `dataModules.view` answer, SB/data-modules/part/views.js:51).

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');
const list = value => (Array.isArray(value) ? value : []);

// `time.overdue` (SD/time/index.js:183): { overdue, pay, due } lists of { id, key, kind, due }. An open fight comes in `opts.fight` (the interaction view); points to spend come from `rpg.sheet` (SB/lean-rpg/sheet-query.js: per member `points`).
function needsYou(answers, opts) {
  const out = [];
  if (isRec(opts.fight) && opts.fight.state && opts.fight.state !== 'end') out.push({ kind: 'fight', title: opts.fight.offer ? 'Foes are standing' : 'A fight is open', detail: opts.fight.offer ? list(opts.fight.names).join(', ') || null : null, go: 'fight' });
  const owing = list(answers['rpg.sheet']).filter(row => isRec(row) && Number.isFinite(row.points) && row.points > 0);
  if (owing.length) {
    const total = owing.reduce((sum, row) => sum + row.points, 0);
    out.push({ kind: 'points', title: `${total} ${total === 1 ? 'point' : 'points'} to spend`, detail: owing.map(row => text(row.name)).filter(Boolean).join(', ') || null, go: 'party' });
  }
  // A companion who asked to join and nobody has answered: kept here until Add to party or No (the card under the reply shows only while that reply is the latest).
  const joining = list(answers['rpg.joinsOpen']).map(row => text(row?.name)).filter(Boolean);
  if (joining.length) out.push({ kind: 'join', title: joining.length === 1 ? `${joining[0]} asks to join the party` : `${joining.length} ask to join the party`, detail: joining.length === 1 ? 'Add to party or No, on their page' : joining.join(', '), go: 'people' });
  const overdue = list(answers['time.overdue']?.overdue);
  if (overdue.length) {
    const names = overdue.map(row => text(row.key)).filter(Boolean).join(', ');
    out.push({ kind: 'overdue', title: `${overdue.length} overdue`, detail: names || null, go: 'journal' });
  }
  return out;
}

// `atlas.trip` (SD/atlas/trip-query.js:74 over tripView trip.js:363): phase planned | road | arrived, `to`, `row`, `leg`, `legCount`, `fraction` (of the leg).
// phase `planned` (before the first leg starts) is a trip not begun: 0 percent, the detail says when it leaves. An `arrived` trip is a finished one (the engine keeps it while the story stays at the destination, for weeks): Now does not list it, the where row says the place.
function tripOf(trip) {
  if (!isRec(trip) || trip.on !== true || !['planned', 'road'].includes(trip.phase)) return null;
  if (trip.phase === 'planned') return { state: 'planned', title: text(trip.to), detail: [text(trip.row), text(trip.departs) && `leaves ${text(trip.departs)}`].filter(Boolean).join(' · '), progressPct: 0 };
  const done = ((trip.leg - 1) + (trip.fraction || 0)) / trip.legCount;
  return { state: trip.phase, title: text(trip.to), detail: text(trip.row), progressPct: Number.isFinite(done) ? Math.round(done * 100) : null };
}

// `director.goal` (SD/screens/queries.js:72): { goal, step, ... }; `director.next` (:131): { summary, key, when, reached }. The focus is the newest quest
// until the reader's own pick (a per-chat pref; `opts.focusPick`, select/focus.js) names an open quest.
function focusOf(goal) {
  return isRec(goal) && text(goal.goal) ? { title: text(goal.goal), detail: text(goal.step) || null } : null;
}

// A date that has come reads "due now" the day it falls, "overdue" once `time.overdue` lists the thread (the Journal's word for it).
function dueOf(next, overdue) {
  if (!isRec(next)) return null;
  const title = text(next.summary) || text(next.key);
  if (!title) return null;
  return { title, detail: [text(next.when), next.reached !== true ? '' : list(overdue).some(row => isRec(row) && row.id === next.id) ? 'overdue' : 'due now'].filter(Boolean).join(' · ') || null };
}

// `gear.view` (SB/domains/gear/views.js:156): rows { [stack]: { word, broken } } and names from slots (worn) and bag (unworn).
function tornOf(view) {
  if (!isRec(view) || !isRec(view.rows)) return [];
  const named = [...Object.values(isRec(view.slots) ? view.slots : {}), ...list(view.bag)].filter(isRec);
  return Object.entries(view.rows)
    .filter(([, row]) => isRec(row) && (row.word === 'torn' || row.word === 'broken'))
    .map(([stack, row]) => ({ stack, name: text(named.find(item => item.stack === stack)?.name) || stack, detail: text(row.word) }));
}

function thisTurn(answers) {
  const lines = replyLines(answers);
  if (!lines) return { count: 0, items: [] };
  const items = lines.map(line => ({ ...line, heldBack: line.applied ? null : { asked: line.line, why: line.detail || 'not used' } }));
  return { count: items.length, items };
}

// Where and when, from what the store already has (the place, the clock): drawn before the first reply too. null when it holds neither.
function whereOf(answers, opts) {
  const { scene } = selectCard(answers, opts);
  const when = [scene.date, scene.time, scene.weather].map(text).filter(Boolean).join(' · ');
  const title = text(scene.place) || when;
  return title ? { title, detail: text(scene.place) && when ? when : null } : null;
}

function pinnedOf(pinned) {
  return list(pinned).filter(item => isRec(item) && isRec(item.view?.chat)).map(item => ({
    trackerId: text(item.id),
    name: text(item.name),
    fields: Object.entries(item.view.chat).map(([label, value]) => ({ label, value: String(value) })),
  }));
}

export function selectNow(answers = {}, opts = {}) {
  const followed = new Set(list(answers['npc.present']).filter(row => row?.followed === true).map(row => text(row.name)));   // (the store's Follow flag, as people.list gave it)
  const party = new Set(list(answers['party.actors']).map(row => text(row?.name)));
  const you = isRec(answers['scene.you']) ? answers['scene.you'] : null;
  return {
    needsYou: needsYou(answers, opts),
    // The card's pack offers (select/offers.js rows), told next to the actions; [] when the card offers none.
    offers: list(opts.offers),
    today: { where: whereOf(answers, opts), focus: opts.focusPick ?? focusOf(answers['director.goal']), trip: tripOf(answers['atlas.trip']), dueSoon: dueOf(answers['director.next'], answers['time.overdue']?.overdue), torn: tornOf(opts.torn) },
    // Doing is the stored status and Wants the stored goal (the dossier's Right now reads the same fields); wearing and the hiding secret are gaps (UI-PLAN §2.2).
    here: selectDrawer(answers, opts).map((row) => {
      const stored = list(answers['npc.present']).find(item => item?.name === row.name);
      return { ...row, followed: followed.has(row.name), inParty: party.has(row.name), doing: text(stored?.status) || null, wearing: null, scene: text(stored?.goal) ? { wants: text(stored.goal), hiding: null } : null };
    }),
    ...(list(answers['scene.unrecorded']).length ? { unrecorded: list(answers['scene.unrecorded']).map(text).filter(Boolean) } : {}),
    thisTurn: thisTurn(answers),
    // `scene.you` answers the gear, the outfit and any older wearing (the look is all three), condition and position (null when unset); the answer is null while the feature is off.
    you: { look: you ? [you.gear, you.outfit, you.wearing].map(text).filter(Boolean).join(', ') || null : null, position: you ? text(you.position) || null : null, condition: you ? text(you.condition) || null : null },
    pinned: pinnedOf(opts.pinned),
  };
}
