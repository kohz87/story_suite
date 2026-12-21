// Someone from before (a beat of the world pulse): someone met long ago, not seen for twenty story days or more, turns up in passing where {{user}} is, or
// word comes that they ask after {{user}}. Never someone here, travelling with you, away on an errand of the story's, dead or left out. They turn up only
// when their home or last known place is in the town {{user}} is in (cast's atPlace: the atlas's places and parents, else the written "Town / Spot");
// elsewhere, or with no place known, only word comes. Picked in the lives draw's own order; told once for each time away (the mark is keyed by the reply
// they were last seen at). Never someone who cannot talk yet (an infant, an animal: view.talks), who could neither greet {{user}} nor ask after them.

import { partyPlace } from '../../cast/cast/entries.js';
import { atPlace } from '../../cast/cast/world.js';
import { lineKey } from '../../world/changes.js';
import { agoByTurn } from './ages.js';
import { beatKey } from './beats-marks.js';
import { returnLine } from './beats-lines.js';

const AWAY_DAYS = 20;

/** The beat for this reply, `{ kind, line, mark() }` or null. `view`: beatView(). */
export function fromBefore(view, kind) {
    if (!view) return null;
    const { npcs, lives, day } = view;
    let away = null;
    const isAway = row => (away ??= new Set((view.query('director.away', {}) ?? []).filter(one => one?.away).flatMap(one => [one.name, ...(one.aliases ?? [])]).map(lineKey)))
        .has(lineKey(row.name));
    const long = view.people.filter(row => !row.present && !row.withYou && Number.isSafeInteger(npcs[row.id].lastSeenTurn) && npcs[row.id].lastSeenTurn > 0 && view.shown(row.id) && view.talks(row.id))
        .map(row => ({ row, ago: agoByTurn(npcs[row.id].lastSeenTurn, lives.now.marks, day), key: beatKey('r', row.id, npcs[row.id].lastSeenTurn) }))
        .filter(one => one.ago.days >= AWAY_DAYS && !view.told(one.key));
    const first = view.inOrder(long, one => one.row.id).find(one => !isAway(one.row));
    if (!first) return null;
    const party = partyPlace(view.query, null);
    const record = npcs[first.row.id];
    const near = [first.row.location, record.location, record.homeBase].some(where => typeof where === 'string' && atPlace(where.trim(), party));
    const asks = !near || Number.parseInt(first.hash.slice(-1), 16) % 2 === 1;
    return view.word(kind, first.key, returnLine({ name: view.name(first.row.id), ...first.ago, asks }));
}
