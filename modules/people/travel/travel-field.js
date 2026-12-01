// The value of a `~ npc Name | with you: yes/no` label (pure): `{ on: true | false }`, or `{ problem }` for anything else. The label sets the
// Follow star (`people.follow`), which is the mark "travelling with you".

const YES = new Set(['yes', 'y', 'true', 'on', 'with you']);
const NO = new Set(['no', 'n', 'false', 'off', 'stays behind', 'behind']);

/** Reads the label's text. */
export function parseWithYou(raw) {
    const word = String(raw ?? '').trim().replace(/[.!]+$/u, '').replace(/\s+/gu, ' ').toLowerCase();
    if (YES.has(word)) return { on: true };
    if (NO.has(word)) return { on: false };
    return { problem: `with you: "${String(raw ?? '').trim().slice(0, 40)}" is not yes or no; not used.` };
}
