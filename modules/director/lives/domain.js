// The `lives` domain (Story Director's people going on with their lives while you are away): what the latest draws gave, which of it was told, and the slot
// `now` (the last day drawn, the story's seed, and which reply began which day).
//
// lives = { rows: { [lv_id]: { person, day, goal, how, since? } }, told: { [lv_id]: turn }, now: [{ day, seed, marks: [[turn, day, reply?]] }] | null, beats?: { [b_id]: turn } }
// `person` a dossier id; `goal` a hash of the goal it was about (never its text: a goal changed since tells nothing); `how` headway | setback | done;
// `since` (someone drawn again with the same goal) the day that goal was first drawn;
// `marks` NPC State's reply count at which each of the last days began, oldest first, so a person's last reply there can be read as a day; with the
// reply's place in the chat as a third number (marks written since the pulse's beats), so a memory's reply can be read as a day too.
// `beats` the pulse's other words of people told (beats-marks.js): `c_` something you did comes back, `r_` someone from before, `h_` a change of heart, each
// keyed by a hash of what it was about; made at the first draw with `beats: 1` (a chat written before the beats has none).
// A row is written once and never edited; a draw writes `now` whole. Deferred: a chat that never had the switch on stores nothing, and deleting the first
// draw's reply leaves the later ones. `beats` is scratch (core/ops/rebase.js): a replay from a base saved without it (a sealed base, a savepoint from before
// the beats) makes it, so a later mark still applies when the reply that made it is deleted.

import { slotValue } from '../../../core/slot.js';
import { sha256 } from '../../world/hash.js';

export const LIMITS = Object.freeze({ rows: 24, marks: 24, days: 60, id: 120, beats: 24 });
const HOWS = Object.freeze(['headway', 'setback', 'done']);

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInt = value => Number.isSafeInteger(value);
const table = value => (isRecord(value) ? value : {});
const ID = /^lv_[0-9a-f]{8}$/;
const BEAT = /^[crh]_[0-9a-f]{8}$/;

/** A goal as a row keeps it: eight characters that change when its words do ('' for no goal). */
export const goalKey = goal => { const words = String(goal ?? '').replace(/\s+/g, ' ').trim().toLowerCase(); return words ? sha256(words).slice(0, 8) : ''; };

/** A stored slice: `now` (null: none), `rows` ([{ key, ...row }], oldest first), `told` and `beats` ({} for none). */
export function readLives(slice) {
    const rows = Object.entries(table(slice?.rows)).filter(([, row]) => isRecord(row)).map(([key, row]) => ({ ...row, key }));
    return { now: slotValue(slice?.now), rows: rows.sort((a, b) => a.day - b.day || (a.key < b.key ? -1 : 1)), told: table(slice?.told), beats: table(slice?.beats) };
}

// [] or sentences.
function validate(slice) {
    if (!isRecord(slice) || !isRecord(slice.rows) || !isRecord(slice.told)) return ['lives is not { rows, told, now }.'];
    const errors = Object.keys(slice).filter(key => !['rows', 'told', 'now', 'beats'].includes(key)).map(key => `lives has an unknown field "${key}".`);
    for (const [key, row] of Object.entries(slice.rows)) {
        if (!ID.test(key) || !isRecord(row) || typeof row.person !== 'string' || !row.person || row.person.length > LIMITS.id || !isInt(row.day) || !/^[0-9a-f]{8}$/.test(row.goal) || !HOWS.includes(row.how)
            || (row.since !== undefined && !(isInt(row.since) && row.since <= row.day)) || Object.keys(row).length !== (row.since === undefined ? 4 : 5)) errors.push(`lives.rows.${key} is not { person, day, goal, how, since? }.`);
    }
    for (const [key, turn] of Object.entries(slice.told)) if (!ID.test(key) || !isInt(turn)) errors.push(`lives.told.${key} is not a turn.`);
    if (slice.beats !== undefined && (!isRecord(slice.beats) || Object.keys(slice.beats).length > LIMITS.beats)) errors.push('lives.beats is not { [id]: turn }.');
    for (const [key, turn] of Object.entries(table(slice.beats))) if (!BEAT.test(key) || !isInt(turn)) errors.push(`lives.beats.${key} is not a turn.`);
    const now = slotValue(slice.now);
    const marksOk = now !== null && Array.isArray(now.marks) && now.marks.length <= LIMITS.marks && now.marks.every(mark => Array.isArray(mark) && (mark.length === 2 || mark.length === 3) && mark.every(isInt));
    if (now === null ? slice.now !== null : !isInt(now.day) || typeof now.seed !== 'string' || !marksOk) errors.push('lives.now is not { day, seed, marks }.');
    return errors.slice(0, 10);
}

/** The domain as the part declares it. */
export const livesDomain = Object.freeze({ initial: () => ({ rows: {}, told: {}, now: null }), deferred: true, snapshot: 'when-present', scratch: ['beats'], validate });
