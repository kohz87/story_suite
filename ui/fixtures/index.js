// Builds plain-JSON story-state view-model fixtures and variants (default, rpgOff, empty).

import { MOMENT } from './moment.js';
import { buildChat } from './chat.js';
import { PEOPLE } from './people.js';
import { bagTableFixture } from './bag-table.js';
import { youAnswers } from './you-tab.js';
import { selectYou } from '../select/you.js';
import { worldFor } from './world.js';
import { buildHere } from './here.js';
import { withWorldEvents } from './world-events.js';
import { buildJournal } from './journal.js';
import { buildStory } from './story.js';
import { buildGame } from './game.js';
import { buildSettings } from './settings.js';
import { crowdPeople } from './people-crowd.js';
import { DOSSIERS, dossierFor, TIES } from './dossier.js';
import { sceneFixture } from './interaction.js';
import { trackerAnswers } from './trackers.js';
import { selectPlayTrackers } from '../select/tracker-groups.js';
import { trackersForYou, trackersForStory } from '../select/tracker-views.js';
import { BLOCK_STARTERS } from '../../modules/data-modules/block-starters.js';

// The mock's trackers through the real selectors: the You cut and the Story cut (none in the empty variant).
function trackersFor(opts) {
  const model = opts.empty ? { groups: [] } : selectPlayTrackers(trackerAnswers());
  return { you: trackersForYou(model), story: trackersForStory(model), templates: BLOCK_STARTERS.map(({ id, name, about }) => ({ id, name, about })) };
}

function resolveOptions(variant) {
  if (typeof variant === 'string') {
    const key = variant.toLowerCase();
    return {
      rpg: key !== 'rpgoff' && key !== 'rpg-off' && key !== 'story-only',
      fightOpen: key === 'fightopen' || key === 'fight-open',
      empty: key === 'empty',
      notApplied: false,
      focus: 'boat',
      planShown: false,
      fightState: 'choose',
      scene: null,
      crowd: key === 'crowd',
    };
  }
  const opts = variant && typeof variant === 'object' ? variant : {};
  return {
    rpg: opts.rpg !== false,
    fightOpen: Boolean(opts.fightOpen),
    empty: Boolean(opts.empty),
    notApplied: Boolean(opts.notApplied),
    crowd: Boolean(opts.crowd),
    focus: opts.focus || 'boat',
    planShown: Boolean(opts.planShown),
    fightState: opts.fightState || 'choose',
    scene: opts.scene || null,
    sceneLong: Boolean(opts.sceneLong),
    sceneFight: Boolean(opts.sceneFight),
    worldEvents: Boolean(opts.worldEvents),
  };
}

function buildScene(opts) {
  const src = opts.fightOpen ? MOMENT.fightScene : MOMENT.scene;
  return {
    date: src.date,
    weekday: src.weekday,
    time: src.time,
    place: src.place,
    region: src.region,
    weather: src.weather,
  };
}

function buildCard(opts) {
  const scene = buildScene(opts);
  return {
    rpg: opts.rpg,
    scene,
    you: {
      portrait: MOMENT.you.portrait,
      name: MOMENT.you.name,
      levelText: opts.rpg ? MOMENT.you.levelText : null,
      className: opts.rpg ? MOMENT.you.className : null,
    },
    chips: {
      soakPct: opts.rpg ? MOMENT.chips.soakPct : null,
      party: opts.rpg ? { ...MOMENT.chips.party } : null,
      pace: { ...MOMENT.chips.pace },
    },
    bars: opts.rpg ? MOMENT.bars.map(b => ({ ...b })) : [],
    exp: opts.rpg ? { ...MOMENT.exp } : null,
    // Story-only keeps its status chips (decision 23) but has no stance to report.
    statuses: MOMENT.statuses.filter(s => opts.rpg || !RPG_ONLY_STATUS.has(s.id)).map(s => ({ ...s })),
  };
}

// Statuses that exist only with RPG on: stances (the mock hides them as .rpgonly).
const RPG_ONLY_STATUS = new Set(['shadow-step']);

function buildHereList(opts) {
  if (opts.empty) return [];
  if (opts.fightOpen) {
    return PEOPLE.cast
      .filter(p => p.inParty)
      .map(p => {
        const over = PEOPLE.fightOverrides[p.personId] || {};
        return {
          ...p,
          meters: { ...(over.meters ?? p.meters) },
          scene: p.scene ? { ...p.scene } : null,
          mood: over.mood ?? p.mood,
          where: over.where ?? p.where,
          thought: over.thought ?? p.thought,
        };
      });
  }
  return PEOPLE.cast
    .filter(p => p.at === 'here')
    .map(p => ({ ...p, meters: { ...p.meters }, scene: p.scene ? { ...p.scene } : null }));
}

function buildChanges(opts) {
  if (opts.empty) return [];
  return MOMENT.changes.map((c, idx) => {
    const line = opts.fightOpen && c.fightLine ? c.fightLine : c.line;
    let detail = opts.fightOpen && c.fightDetail ? c.fightDetail : c.detail;
    if (!opts.rpg && c.storyDetail) detail = c.storyDetail;
    const applied = opts.notApplied && idx === 3 ? false : c.applied;
    return {
      glyph: c.glyph,
      line,
      detail,
      applied,
      heldBack: c.heldBack ? { ...c.heldBack } : null,
    };
  });
}

function buildNeedsYou(opts) {
  if (opts.empty) return [];
  const items = [];
  items.push({ ...MOMENT.needs.overdue });
  return items;
}

function buildNow(opts, hereList, changes, needsYou) {
  if (opts.empty) {
    return {
      needsYou: [],
      today: { focus: null, trip: null, dueSoon: null, torn: [] },
      here: [],
      thisTurn: { count: 0, items: [] },
      you: { look: MOMENT.you.look, position: MOMENT.you.position, condition: MOMENT.you.condition },
      pinned: [],
    };
  }
  const focus = MOMENT.focuses[opts.focus] || MOMENT.focuses.boat;
  return {
    needsYou,
    today: {
      focus: { ...focus, go: 'journal' },
      trip: { ...(opts.fightOpen ? MOMENT.fightTrip : MOMENT.trip), go: 'world' },
      dueSoon: { ...MOMENT.dueSoon },
      torn: opts.rpg ? MOMENT.torn.map(t => ({ ...t })) : [],
    },
    here: hereList,
    thisTurn: { count: changes.length, items: changes },
    you: {
      look: MOMENT.you.look,
      position: opts.fightOpen ? MOMENT.you.fightPosition : MOMENT.you.position,
      condition: MOMENT.you.condition,
    },
    pinned: MOMENT.pinned.map(tr => ({
      trackerId: tr.trackerId,
      name: tr.name,
      fields: tr.fields.map(f => ({ ...f })),
    })),
  };
}

function buildPeople(opts, hereList) {
  if (opts.empty) {
    return {
      filter: 'all',
      counts: { all: 0, party: 0, followed: 0, deceased: 0, notSeenLately: 0 },
      here: [],
      elsewhere: [],
      notSeenLately: 0,
      deceased: [],
    };
  }
  const hereIds = new Set(hereList.map(p => p.personId));
  const crowd = opts.crowd ? crowdPeople() : { here: [], elsewhere: [], deceased: [] };
  const elsewhere = PEOPLE.cast
    .filter(p => p.at === 'away' && !hereIds.has(p.personId))
    .map(p => ({ ...p, meters: { ...p.meters } })).concat(crowd.elsewhere);
  const deceased = PEOPLE.cast
    .filter(p => p.at === 'dead')
    .map(p => ({ ...p, meters: { ...p.meters }, death: { ...p.death } })).concat(crowd.deceased);
  const dormant = PEOPLE.cast.filter(p => p.at === 'dormant');
  hereList = [...hereList, ...crowd.here];
  const active = [...hereList, ...elsewhere];
  return {
    filter: 'all',
    counts: {
      all: active.length,
      party: active.filter(p => p.inParty).length,
      followed: active.filter(p => p.followed).length,
      deceased: deceased.length,
      notSeenLately: dormant.length,
    },
    here: hereList,
    elsewhere,
    notSeenLately: dormant.length,
    deceased,
    // (the map's tie lines, as people.ties gives them)
    ties: TIES.map(t => ({ ...t })),
  };
}

export function fixture(variant = 'default') {
  const opts = resolveOptions(variant);
  const hereList = buildHereList(opts);
  const changes = buildChanges(opts);
  const needsYou = buildNeedsYou(opts);
  const trackers = trackersFor(opts);
  const game = buildGame({ empty: opts.empty, planShown: opts.planShown });

  return {
    // The open interaction (the activity tab): present only when asked for, so every other fixture is as it was.
    ...(opts.scene ? { scene: sceneFixture(opts.scene, { long: opts.sceneLong }) } : {}),
    card: buildCard(opts),
    now: buildNow(opts, hereList, changes, needsYou),
    chat: buildChat(opts, hereList, changes),
    people: buildPeople(opts, hereList),
    you: { ...selectYou(youAnswers()), trackers: trackers.you },
    // (the groups the table draws; `items` are the item sheet's rows for Edit)
    bag: bagTableFixture({ rpg: opts.rpg }),
    world: opts.worldEvents && !opts.empty ? withWorldEvents(worldFor(opts.fightOpen ? 'fightOpen' : 'default')) : worldFor(opts.empty ? 'empty' : opts.fightOpen ? 'fightOpen' : 'default'),
    here: buildHere(hereList),
    journal: { ...buildJournal({ rpg: opts.rpg, empty: opts.empty }), news: worldFor(opts.empty ? 'empty' : 'default').news },
    story: buildStory({ empty: opts.empty, planShown: opts.planShown }),
    // (People lists the cast, so a card opens its dossier; buildGame alone keeps the mock's sample for the page's own tests and screenshots)
    game: { ...game, story: { ...game.story, trackers: trackers.story, trackerTemplates: trackers.templates }, people: buildPeople(opts, hereList) },
    settings: buildSettings({ rpg: opts.rpg, worldEvents: opts.worldEvents }),
    dossier: Object.fromEntries(Object.keys(DOSSIERS).map(id => [id, dossierFor(id)])),
  };
}
