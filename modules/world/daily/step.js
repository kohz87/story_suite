// World events, the daily step: from the last stepped day to today, one day at a time (spec v0.10 §9 Rolls, Long skips).
// Each day: timers fade, displacements whose condition cleared lapse, deferred moves of people no longer with You apply or drop,
// the authored events, then the minor templates. The first
// step of a chat starts at today (nothing before it is simulated). A step over more than `longSkip` days says "N world days simulated".
// Input is the stored state and the world; output is the new state, the new conditions table and a report. Pure.

import { seededDraw } from './chance.js';
import { readDefs } from './defs.js';
import { eventsDay } from './events-day.js';
import { buildGeo, resolveRef } from './geo.js';
import { fadeConditions, releaseHolds } from './holds.js';
import { recordAnchor } from './anchors.js';
import { releaseDisplaced } from './cast.js';
import { applyDeferred } from './cast-defer.js';
import { templatesDay } from './templates-day.js';
import { arcsDay } from './arc-day.js';
import { authoredReads } from './open-reads.js';
import { settleOpen } from './open-day.js';
import { makeStepCalendar } from './cal.js';
import { lapseUnpaired, unpairedEvents } from './pair-lapse.js';
import { storedCooldowns, storedEvents } from './stored.js';
import { datedEvents } from './told.js';
import { beginStartWorld, forgetStartWorld, keepStartWorld, releaseStartWorld } from './start-world.js';
import { regionKey } from './near.js';

const DAY = 1440;
// A step over more days than this shows the long-skip note (seam audit E16: 14, or the reader's longest jump when that is lower; the host passes it).
export const LONG_SKIP = 14;
const MAX_DAYS = 3650;
/** How many world days `runDays` has stepped in this process, dry runs included (the perf tests read it: a long skip should step each day once). */
export const stepTally = { days: 0 };
const list = value => (Array.isArray(value) ? value : []);
const record = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});

function people(world, geo) {
    // A home written as the file id or alias of a place whose pack opted into file ids (geo.js) is that place, by name (the step
    // compares homes with place names); any other stays as written.
    const named = home => { const found = home === null ? null : resolveRef(geo, home); return found?.kind === 'place' && found.place.fileIds ? found.name : home; };
    const out = new Map();
    for (const person of list(world.cast)) {
        if (typeof person?.id !== 'string') continue;
        const start = person.start && typeof person.start === 'object' ? person.start.place : person.start;
        // canDieUnmet: only an explicit true lets an unmet person die (seam audit E6: absent counts as false).
        // `home`: where play begins for them (spec §8 start.place; the cast store starts them there too), else their homeBase.
        out.set(person.id, { id: person.id, name: person.name ?? person.id, kind: person.kind ?? null, protected: person.protected === true, canDieUnmet: person.canDieUnmet === true, home: named(start ?? person.homeBase ?? null) });
    }
    return out;
}

// Powers and scores are kept by id (v0.13), or by name when an entry has no id; a unique name of an entry with an id finds it too.
function standingsOf(world, saved, names) {
    const out = {};
    const seen = new Map();
    for (const [kind, rows] of [['power', world.powers], ['score', world.scores]]) {
        for (const row of list(rows)) {
            const own = typeof row?.id === 'string' ? row.id : typeof row?.name === 'string' ? row.name : null;
            if (own === null) continue;
            out[`${kind}:${own}`] = Number.isFinite(row.start) ? row.start : 0;
            if (typeof row.id === 'string' && typeof row.name === 'string') {
                const name = `${kind}:${row.name}`;
                seen.set(name, seen.has(name) ? null : `${kind}:${own}`);
            }
        }
    }
    for (const [name, key] of seen) if (key !== null && !(name in out)) names.set(name, key);
    for (const [key, value] of Object.entries(record(saved))) if (key in out && Number.isFinite(value)) out[key] = value;
    return out;
}

/**
 * The step's working state (`ws`) for a stored state, a world and a clock day: used by `runDays` and, for the open templates' asking side,
 * to check a Director's answer with the same rules the step applies. Returns `{ ws, defs, tombOf }`.
 */
export function makeWs({ state = null, table = {}, world = {}, today, seed, tempo = 1, met = [], rev = 0, draw = null, marks = null, withYou = [], positions = null, opens = null, calendar = null, partyRegion = '', seatRegion = '', unheld = [], unborn = null, holdUntil = null, newsOnly = false }) {
    const campaign = typeof state?.seed === 'string' ? state.seed : String(seed ?? '');
    const paced = Number.isFinite(tempo) && tempo >= 0.25 && tempo <= 4;
    const defs = readDefs(world);
    const cal = makeStepCalendar(calendar, world.seasons);
    const geo = buildGeo(world);
    const ws = {
        geo, people: people(world, geo), met: new Set(met), tempo: paced ? tempo : 1, rev,
        declared: new Map(list(world.conditions).filter(row => typeof row?.name === 'string').map(row => [row.name, { name: row.name, scope: row.scope, fades: row.fades ?? null, placeStatus: row.placeStatus === true, open: row.open === true }])),
        table: { ...record(table) }, masks: { ...record(state?.masks) }, anchors: structuredClone(record(state?.anchors)),
        events: structuredClone(record(state?.events)), lastMajor: { ...record(state?.lastMajor) }, cast: structuredClone(record(state?.cast)),
        standingNames: new Map(), facts: { ...record(state?.facts) }, minors: list(state?.minors).map(entry => ({ ...entry })),
        cooldowns: { ...record(state?.cooldowns) }, startDay: Number.isInteger(state?.start) ? state.start : today,
        held: Number.isInteger(state?.held) ? state.held : null, began: { ...record(state?.began) }, unborn,
        draw: draw ?? ((day, key) => seededDraw(campaign, day, key)), warnings: [...defs.warnings, ...(paced ? [] : [`Tempo ${tempo} is outside 0.25-4; tempo 1 is used.`])], log: [], journal: [], tomb: new Set(), day: today,
        cal, withYou: new Set(list(withYou)), pos: structuredClone(record(positions)), moves: [], released: [], deaths: [],
        // What the step's card says for a warning, by its text ('' leaves it to Problems): pack-author notes, which quote the pack's ids.
        card: Object.fromEntries(defs.warnings.map(text => [text, ''])),
    };
    // A prologue whose days before the start date are only told (told.js): kept in the state from its first step.
    const told = state ? (state.newsOnly === true ? state.prologue : null) : newsOnly ? holdUntil : null;
    ws.newsUntil = Number.isInteger(told) ? told : null;
    if (ws.newsUntil !== null) {
        ws.dated = datedEvents(ws, defs.events);
        for (const id of unpairedEvents(ws, defs.events)) ws.dated.add(id);
        ws.startStandings = standingsOf(world, null, new Map());
    }
    // Pack format 4 (§4.2): events whose date or season this calendar lacks are Lapsed at load, and templates with one are left out.
    defs.templates = lapseUnpaired(ws, defs, today, !state);
    // Open templates (spec §5, §9): the stored answers (read only), the slots rolled and the ones still waiting.
    ws.campaign = campaign;
    ws.opens = { results: record(opens?.results) };
    ws.slots = structuredClone(record(state?.slots));
    ws.pending = structuredClone(list(state?.pending));
    ws.arcs = structuredClone(record(state?.arcs));
    ws.rolled = 0;
    ws.templates = new Map(defs.templates.map(def => [def.id, def]));
    ws.reads = authoredReads(world, defs.events);
    ws.standings = standingsOf(world, state?.standings, ws.standingNames);
    // `power:<ref>` / `score:<ref>` in a weight or an effect → the standings key (an id, or a name that is unique).
    ws.standingKey = (kind, ref) => (`${kind}:${ref}` in ws.standings ? `${kind}:${ref}` : ws.standingNames.get(`${kind}:${ref}`) ?? `${kind}:${ref}`);
    ws.anchor = key => recordAnchor(ws.anchors, key, ws.day);
    for (const [key, days] of Object.entries(record(marks?.anchors)).sort(([a], [b]) => (a < b ? -1 : 1))) for (const day of list(days)) if (Number.isInteger(day)) recordAnchor(ws.anchors, key, day);
    // Facts the story no longer supports (the holding's, holding-facts.js): their remembered days are dropped.
    for (const key of unheld) delete ws.anchors[key];
    const tombOf = day => new Set(marks?.tomb?.day === day ? list(marks.tomb.keys) : []);
    ws.tomb = tombOf(today);
    // Where the party is (near.js): `waits_for` reads the scene's region; `in:` / `near:` terms read it and the holding seat's.
    ws.scene = regionKey(ws.geo, partyRegion);
    ws.party = new Set([ws.scene, regionKey(ws.geo, seatRegion)].filter(Boolean));
    // The Director's stored verdicts on the daily roll (read only; daily/director-mark.js).
    ws.directorMarks = record(marks?.marks);
    return { ws, defs, tombOf, campaign };
}


/**
 * `runDays({ state, table, world, today, seed, tempo, met, rev, draw?, longSkip?, marks?, withYou?, positions?, partyRegion?, seatRegion?, unheld? })` → null when there is nothing to step (today was stepped),
 * else `{ daily, conditions, report: { from, to, days, note, log, journal, warnings, card, tomb, moves, released, deaths } }`. `withYou`: the cast ids
 * with You at the tick (party or scene); `positions`: { [cast id]: { at, base } } from the cast store (cast-where.js). `report.moves`,
 * `released` and `deaths` are what the host mirrors into the cast store. `state` is chronicle.daily (or null),
 * `table` chronicle.conditions, `seed` the campaign seed (kept in the state from the first step), `draw` a test's own draw. `marks` is
 * the ledger (chronicle.ledger: anchors world lines made, taken into the state's anchors; the conditions cleared on `tomb.day`, which
 * nothing sets again that day). `report.tomb` is what was cleared on the last stepped day, for the ledger. `partyRegion` is the scene's
 * region now and `seatRegion` the holding seat's: they hold on `today` only (on a skip's earlier days no `in:` / `near:` term holds).
 * `holdUntil` (a prologue chat; read on its first step): the world's start day; `start.world` waits for it and is dated on it (start-world.js). `unborn(id, day)`: not born yet then (cast.js).
 * `newsOnly` (with `holdUntil`, read on the first step and kept): the days before that day are only told (told.js).
 */
export function runDays({ state = null, table = {}, world = {}, today, seed, tempo = 1, met = [], rev = 0, draw = null, longSkip = LONG_SKIP, marks = null, withYou = [], positions = null, opens = null, settle = false, calendar = null, partyRegion = '', seatRegion = '', unheld = [], holdUntil = null, newsOnly = false, unborn = null }) {
    if (!Number.isInteger(today)) return null;
    const prior = Number.isInteger(state?.day) ? state.day : null;
    // `settle`: no new day, only the open slots whose answers are stored since (open templates, open-day.js).
    if (prior !== null && today <= prior && !(settle && list(state?.pending).length)) return null;
    if (prior !== null && today < prior) today = prior;
    const { ws, defs, tombOf, campaign } = makeWs({ state, table, world, today, seed, tempo, met, rev, draw, marks, withYou, positions, opens, calendar, partyRegion, seatRegion, unheld, unborn, holdUntil, newsOnly });
    const now = { scene: ws.scene, party: ws.party };
    // A prologue chat's first step that lands past the start date steps the days from it, as replies that got there one by one would.
    const opening = Number.isInteger(holdUntil) ? Math.max(Math.min(holdUntil, today), today - MAX_DAYS + 1) : today;
    const first = prior === null ? opening : Math.max(prior + 1, today - MAX_DAYS + 1);
    if (prior !== null && first > prior + 1) ws.warnings.push(`${first - prior - 1} days before the last ${MAX_DAYS} were not simulated.`);
    // A hold whose event is not Active here (its step's reply was deleted, or the step's state was lost) would never end: released now.
    const orphans = new Set(Object.values(ws.table).flatMap(entry => entry.holds ?? []).filter(id => ws.events[id]?.state !== 'active'));
    for (const id of [...orphans].sort()) releaseHolds(ws, id, first * DAY);
    if (prior === null && (world.startWorld || ws.newsUntil !== null)) { ws.day = first; ws.tomb = tombOf(first); beginStartWorld(ws, world.startWorld, first, holdUntil); }
    if (prior !== null) { ws.tomb = tombOf(first); keepStartWorld(ws, first); }
    // A step over several days (a skip): its open slots wait from its last day (open-day.js).
    ws.waitFrom = today > first ? today : null;
    for (let day = first; day <= today; day += 1) {
        stepTally.days += 1;
        ws.day = day;
        ws.tomb = tombOf(day);
        releaseStartWorld(ws, world.startWorld, day, defs.events);
        ({ scene: ws.scene, party: ws.party } = day === today ? now : { scene: null, party: new Set() });
        fadeConditions(ws, day * DAY);
        releaseDisplaced(ws, null, day * DAY);
        applyDeferred(ws, day);
        eventsDay(ws, defs.events, day);
        arcsDay(ws, day);
        templatesDay(ws, defs.templates, day);
    }
    forgetStartWorld(ws, today);
    if (first > today && ws.pending.length) settleOpen(ws, today);
    const days = today - first + 1;
    const daily = {
        seed: campaign, start: ws.startDay, day: today, events: storedEvents(ws.events), anchors: ws.anchors, lastMajor: ws.lastMajor, cast: ws.cast,
        standings: ws.standings, facts: ws.facts, masks: ws.masks, minors: ws.minors, cooldowns: storedCooldowns(ws.cooldowns, defs.templates, today),
        ...(Object.keys(ws.slots).length ? { slots: ws.slots } : {}), ...(ws.pending.length ? { pending: ws.pending } : {}),
        ...(Object.keys(ws.arcs).length ? { arcs: ws.arcs } : {}),
        ...(Number.isInteger(ws.held) ? { held: ws.held } : {}),
        ...(Object.keys(ws.began).length ? { began: ws.began } : {}),
        // A prologue chat keeps its start day, so every later step is asked as one (world-daily/prologue.js).
        ...(Number.isInteger(state?.prologue) ? { prologue: state.prologue } : prior === null && Number.isInteger(holdUntil) ? { prologue: holdUntil } : {}),
        ...(ws.newsUntil !== null ? { newsOnly: true } : {}),
    };
    return {
        daily, conditions: ws.table,
        report: {
            from: first, to: today, days, note: days > longSkip ? `${days} world days simulated` : '', log: ws.log, journal: ws.journal, warnings: [...new Set(ws.warnings)], card: ws.card, tomb: [...ws.tomb].sort(),
            moves: ws.moves, released: ws.released, deaths: ws.deaths,
        },
    };
}
