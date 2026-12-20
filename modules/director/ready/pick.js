// Chooses the one secret to ask for in the next reply, or says why none. Pure: the same rows and people give the same answer.
//
// * One a person: their first secret not yet told, once its gate is open (npc.secrets.open), they are here, and this would be at least the seventh reply they are in.
// * Waits: three replies between two tellings, one telling a person a story day. Any telling of a pack secret counts, asked for or not; with no clock only replies count.
// * Rest: a secret with three misses or five holds within the last twelve turns is left alone until they are further back.
// * Order: one held the last time first, then the one not asked for the longest, then the person's id.

const BETWEEN = 3;
const SEEN_BEFORE = 6;
const WINDOW = 12;
const MISSES = 3;
const HOLDS = 5;

const heldOut = row => String(row?.out ?? '').startsWith('held:');

/** Whether a row's secret is out: settled as told, or opened since (`told(person, note)`: the scan after the reply, the reader's hand). */
export const toldRow = (row, told) => row.out === 'told' || told(row.person, row.note);

/** The people whose secret may be asked for at `turn`, whatever the waits say: here, open, met long enough, not resting. `people`: npc.secrets.open's rows. */
export function readyPeople({ people, rows, turn }) {
    const resting = note => {
        const recent = rows.filter(row => row.note === note && !row.own && row.turn >= turn - WINDOW);
        return recent.filter(row => row.out === 'missed').length >= MISSES || recent.filter(heldOut).length >= HOLDS;
    };
    return people.filter(person => person.present && person.ready && person.note && person.seen >= SEEN_BEFORE && !resting(person.note));
}

/** `{ person, note }` (npc.secrets.open's row) or `{ why }`: 'wait' (a telling too near) or 'none'. `day`: the story day or null; `turn`: the next reply's. */
export function pickSecret({ people, rows, turn, day, told }) {
    const out = rows.filter(row => toldRow(row, told));
    if (out.some(row => turn - row.turn <= BETWEEN)) return { why: 'wait' };
    const today = new Set(day === null ? [] : out.filter(row => row.day === day).map(row => row.person));
    const ready = readyPeople({ people, rows, turn });
    if (!ready.length) return { why: 'none' };
    const last = person => rows.findLast(row => row.person === person.person && row.note === person.note && !row.own) ?? null;
    const [first] = ready.filter(person => !today.has(person.person)).map(person => ({ person, last: last(person) }))
        .sort((a, b) => Number(heldOut(b.last)) - Number(heldOut(a.last)) || (a.last?.turn ?? -1) - (b.last?.turn ?? -1) || (a.person.person < b.person.person ? -1 : 1));
    return first ? first.person : { why: 'wait' };
}
