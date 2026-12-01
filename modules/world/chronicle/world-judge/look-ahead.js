// The daily roll's events the Director may judge (switch story-director.world-events): a dry run of tomorrow's step (nothing is written) from the
// state a hook sees, as the open templates' look-ahead does. `fires`: the likely or possible authored events tomorrow's roll fires; `all`: every
// such event eligible tomorrow (the optional daily pass). Never judged: set-in-motion events, a waits_for beat on a day
// it waits or is forced, and an event a ×0 blocks that day. Pure on the view.

import { slotValue } from '../../../../core/slot.js';
import { ledgerOf } from '../conditions/ledger.js';
import { runDays } from '../../daily/step.js';
import { readDefs } from '../../daily/defs.js';
import { isWorldSeed } from '../world-daily/seed.js';
import { readWorld } from '../world-daily/read-world.js';
import { tickInputs } from '../world-daily/cast-tie.js';
import { tempoOf } from '../world-daily/tempo.js';
import { partyRegionOf, seatRegionOf } from '../world-daily/party-region.js';
import { unheldFacts } from '../world-daily/holding-facts.js';
import { unbornOnDay } from '../../../cast/cast/entries-parts/born.js';
import { buildGeo } from '../../daily/geo.js';
import { eventWords, townBind } from '../../daily/event-words.js';
import { refLabel } from '../../daily/region-label.js';
import { ask as askQuery } from '../queries-parts/shared-ask.js';

const DAY = 1440;
const MAX = 6;

/**
 * `{ day, items: [{ id, title, summary, place, certainty, fires }] }` for tomorrow (`all`: every likely/possible event eligible then, else only those
 * its roll fires), at most six, or null (the step has not started, the clock is not set, nothing to judge). `settings`: the chronicle's (its tempo).
 */
export function rollCandidates(view, { all = false, settings = null } = {}) {
    const chronicle = view?.state?.domains?.chronicle;
    const state = slotValue(chronicle?.daily);
    const minutes = view?.state?.domains?.director?.time?.minutes;
    if (!state || !Number.isInteger(minutes) || typeof view.query !== 'function') return null;
    const query = (name, args) => view.query(name, args);
    const world = readWorld(query);
    const { events } = readDefs(world);
    const judged = events.filter(def => def.certainty !== 'set-in-motion');
    if (!judged.length) return null;
    const day = Math.floor(minutes / DAY) + 1;
    const marks = ledgerOf(chronicle.ledger);
    const tie = tickInputs({ query }, view.state.domains.cast, world.cast);
    let dry = null;
    try {
        dry = runDays({ state, table: chronicle.conditions ?? {}, world, today: day, seed: state.seed ?? (isWorldSeed(chronicle.worldSeed) ? chronicle.worldSeed : ''), marks, opens: marks.open, tempo: tempoOf(settings), calendar: askQuery(query, 'director.calendar', {}), met: tie.met, withYou: tie.withYou, positions: tie.positions, partyRegion: partyRegionOf(query, view.state), seatRegion: seatRegionOf(query), unheld: unheldFacts(query), unborn: unbornOnDay(view.state.domains.cast, world.cast, askQuery(query, 'director.calendar', {})) });
    } catch { dry = null; }
    const rows = dry?.daily?.events;
    if (!rows) return null;
    // No verdict can change a beat that waits for the party that day, one forced on its window's last day (waits_for), or one a ×0 blocks.
    // The edge: the ×0 is read from the dry run. If it holds only because an earlier event fired in that same run, and the Director then
    // vetoes the earlier one, the blocked event rolls that day without having been judged.
    const decided = entry => entry.kind === 'waits' || entry.forced || entry.result === 'blocked (×0)';
    const settled = new Set((dry.report.log ?? []).filter(entry => entry.day === day && decided(entry)).map(entry => entry.key));
    const geo = buildGeo(world);
    const items = judged.filter(def => !settled.has(def.id)).map(def => {
        const row = rows[def.id] ?? {};
        const fires = row.fired === day && state.events?.[def.id]?.state !== 'active';
        const open = fires || row.state === 'eligible';
        if (!open || !(all || fires)) return null;
        // In words, never ids: the judge may quote them in a reason the reader sees.
        const words = eventWords(geo, def, row.bind);
        const place = String(townBind(geo, row.bind)?.place ?? (Array.isArray(def.where?.refs) ? def.where.refs.slice(0, 2).map(ref => refLabel(geo, ref)).join(', ') : ''));
        return { id: def.id, title: words.label, summary: words.text, place, certainty: def.certainty, fires };
    }).filter(Boolean).slice(0, MAX);
    return items.length ? { day, items } : null;
}
