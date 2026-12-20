// Reading one stored row: was it held back, is its secret (or news) out; and how many replies lie between two tellings. Pure.

/** Replies between two tellings, and between a sign and the next request. */
export const BETWEEN = 3;

/** Whether the reply it was asked of held it back. */
export const heldOut = row => String(row?.out ?? '').startsWith('held:');

/** Whether its reply passed it over: written `missed`, or left open by a reply that had no change line at all (the narrator wrote none, or was cut off). */
export const passedOver = row => row?.out === 'missed' || row?.out === null;

/** Whether a row's secret is out: settled as told, or opened since (`told(person, note)`: the scan after the reply, the reader's hand). */
export const toldRow = (row, told) => row.out === 'told' || told(row.person, row.note);
