// Builds the action line of the newest reply's card: overdue items,
// pack offers waiting and the "no changes recorded" badge; each only while there is one.

const text = value => (typeof value === 'string' ? value.trim() : '');
const list = value => (Array.isArray(value) ? value : []);

/**
 * `answers`: the head's gathered answers (time.overdue); `opts`: {
 * offers (the pack offer rows), unrecorded }. → { overdue, offers, unrecorded } (overdue null when none).
 */
export function selectReplyActions(answers = {}, opts = {}) {
  const overdue = list(answers['time.overdue']?.overdue);
  return {
    overdue: overdue.length ? { n: overdue.length, names: overdue.map(row => text(row?.key)).filter(Boolean) } : null,
    offers: list(opts.offers).filter(row => row?.state === 'offer' || row?.state === 'working').length,
    unrecorded: opts.unrecorded === true,
  };
}
