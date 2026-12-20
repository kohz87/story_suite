// The `ready` domain (Story Director's secrets to be told): one row for each secret asked for or told, and the slot `now` (what the latest reply was asked).
//
// ready = { rows: { [rd_id]: { person, note, day, turn, out, own? } }, now: [{ at, sid, turn, clock, row, why?, foes?, still? }] | null }
// Ids only, never a name or a text. `person` a dossier id, `note` a secret's id, `day` the story day (null without a clock), `turn` the count of replies
// written with the switch on; `out` null | 'told' | 'missed' | 'held:<reason>' (settle.js alone writes it); `own: true` a telling nobody asked for.
// `now` is a slot (core/slot.js), written whole by every reply while the switch is on; `sid` is the reply it belongs to (its record id, which a deleted
// message before it does not move). Deferred: a chat that never had the switch on stores nothing, and deleting the first asked reply leaves later rows.

import { slotValue } from '../../../core/slot.js';

export const LIMITS = Object.freeze({ rows: 60, most: 600, id: 120, foes: 600 });
export const HOLDS = Object.freeze(['danger', 'asleep', 'skipped', 'aside']);

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInt = value => Number.isSafeInteger(value);
const idOk = value => typeof value === 'string' && value !== '' && value.length <= LIMITS.id;
const orNull = (value, test) => value === null || test(value);
const outOk = value => ['told', 'missed', ...HOLDS.map(reason => `held:${reason}`)].includes(value);

/** The slot `now` and the rows ([{ id, ...row }], oldest first) of a stored slice; null and [] while there is none. */
export function readReady(slice) {
    const rows = Object.entries(isRecord(slice?.rows) ? slice.rows : {}).filter(([, row]) => isRecord(row)).map(([id, row]) => ({ ...row, id }));
    return { now: slotValue(slice?.now), rows: rows.sort((a, b) => a.turn - b.turn || (a.id < b.id ? -1 : 1)) };
}

// [] or sentences.
function validate(slice) {
    if (!isRecord(slice) || !isRecord(slice.rows)) return ['ready is not { rows, now }.'];
    const errors = Object.keys(slice).filter(key => key !== 'rows' && key !== 'now').map(key => `ready has an unknown field "${key}".`);
    const ids = Object.keys(slice.rows);
    // (a new row trims to `rows`; a deleted reply or a Re-read can bring an older one back over it, until the next row trims again)
    if (ids.length > LIMITS.most) errors.push(`ready.rows holds more than ${LIMITS.most} rows.`);
    for (const id of ids) {
        const row = slice.rows[id];
        if (!/^rd_[0-9a-z]{8}$/.test(id) || !isRecord(row) || !idOk(row.person) || !idOk(row.note) || !isInt(row.turn) || !orNull(row.day, isInt) || !orNull(row.out, outOk)
            || Object.keys(row).some(key => !['person', 'note', 'day', 'turn', 'out', 'own'].includes(key))) errors.push(`ready.rows.${id} is not { person, note, day, turn, out }.`);
    }
    const now = slotValue(slice.now);
    if (now === null ? slice.now !== null : !isInt(now.at) || !isInt(now.turn) || !orNull(now.sid, idOk) || !orNull(now.clock, isInt) || !orNull(now.row, idOk)) errors.push('ready.now is not { at, sid, turn, clock, row }.');
    return errors.slice(0, 10);
}

/** The domain as the part declares it. */
export const readyDomain = Object.freeze({ initial: () => ({ rows: {}, now: null }), deferred: true, snapshot: 'when-present', validate });
