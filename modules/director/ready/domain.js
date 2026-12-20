// The `ready` domain (Story Director's secrets and world news to be told): one row for each one asked for or told, the slot `now` (what the latest reply was
// asked), and the marks of world events told or given up and of signs shown.
//
// ready = { rows: { [rd_id]: { person, note, day, turn, out, own? } | { event, day, turn, out } }, now: [{ at, sid, turn, clock, row, why?, foes?, still? }] | null,
//   news: { [event id]: { s: 'told' | 'dropped', turn } }, signs: { [secret's id]: turn } }
// Ids only, never a name or a text. `person` a dossier id, `note` a secret's id, `day` the story day (null without a clock), `turn` the count of replies
// written with a switch on; `out` null | 'told' | 'missed' | 'held:<reason>' (settle.js alone writes it); `own: true` a telling nobody asked for.
// `now` is a slot (core/slot.js), written whole by every reply while the switch is on; `sid` is the reply it belongs to (its record id, which a deleted
// message before it does not move). A mark of `news` goes once its event leaves the chronicle (ask-command.js); older chats have neither table.
// Deferred: a chat that never had a switch on stores nothing, and deleting the first asked reply leaves later rows and marks.

import { slotValue } from '../../../core/slot.js';

export const LIMITS = Object.freeze({ rows: 60, most: 600, id: 120, foes: 600 });
export const HOLDS = Object.freeze(['danger', 'asleep', 'skipped', 'aside']);

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInt = value => Number.isSafeInteger(value);
const idOk = value => typeof value === 'string' && value !== '' && value.length <= LIMITS.id;
const orNull = (value, test) => value === null || test(value);
const NEWS_STATES = ['told', 'dropped'];
const ROW_KEYS = { secret: ['person', 'note', 'day', 'turn', 'out', 'own'], news: ['event', 'day', 'turn', 'out'] };
const outOk = value => ['told', 'missed', ...HOLDS.map(reason => `held:${reason}`)].includes(value);

const table = value => (isRecord(value) ? value : {});
const rowOk = row => isRecord(row) && (row.event === undefined ? idOk(row.person) && idOk(row.note) : idOk(row.event)) && isInt(row.turn) && orNull(row.day, isInt) && orNull(row.out, outOk)
    && Object.keys(row).every(key => ROW_KEYS[row.event === undefined ? 'secret' : 'news'].includes(key));

/** A stored slice: `now` (null: none), `rows` ([{ id, ...row }], oldest first), `news` and `signs` (their tables, {} for none). */
export function readReady(slice) {
    const rows = Object.entries(table(slice?.rows)).filter(([, row]) => isRecord(row)).map(([id, row]) => ({ ...row, id }));
    return { now: slotValue(slice?.now), rows: rows.sort((a, b) => a.turn - b.turn || (a.id < b.id ? -1 : 1)), news: table(slice?.news), signs: table(slice?.signs) };
}

// [] or sentences.
function validate(slice) {
    if (!isRecord(slice) || !isRecord(slice.rows)) return ['ready is not { rows, now, news, signs }.'];
    const errors = Object.keys(slice).filter(key => !['rows', 'now', 'news', 'signs'].includes(key)).map(key => `ready has an unknown field "${key}".`);
    const ids = Object.keys(slice.rows);
    // (a new row trims to `rows`; a deleted reply or a Re-read can bring an older one back over it, until the next row trims again)
    if (ids.length > LIMITS.most) errors.push(`ready.rows holds more than ${LIMITS.most} rows.`);
    for (const id of ids) {
        if (!/^rd_[0-9a-z]{8}$/.test(id) || !rowOk(slice.rows[id])) errors.push(`ready.rows.${id} is not { person, note, day, turn, out } or { event, day, turn, out }.`);
    }
    const now = slotValue(slice.now);
    if (now === null ? slice.now !== null : !isInt(now.at) || !isInt(now.turn) || !orNull(now.sid, idOk) || !orNull(now.clock, isInt) || !orNull(now.row, idOk)) errors.push('ready.now is not { at, sid, turn, clock, row }.');
    for (const name of ['news', 'signs']) if (slice[name] !== undefined && !isRecord(slice[name])) errors.push(`ready.${name} is not a table.`);
    for (const [id, mark] of Object.entries(table(slice.news))) if (!idOk(id) || !isRecord(mark) || !NEWS_STATES.includes(mark.s) || !isInt(mark.turn) || Object.keys(mark).length !== 2) errors.push(`ready.news.${id} is not { s, turn }.`);
    for (const [id, turn] of Object.entries(table(slice.signs))) if (!idOk(id) || !isInt(turn)) errors.push(`ready.signs.${id} is not a turn.`);
    return errors.slice(0, 10);
}

/** The domain as the part declares it. */
export const readyDomain = Object.freeze({ initial: () => ({ rows: {}, now: null, news: {}, signs: {} }), deferred: true, snapshot: 'when-present', validate });
