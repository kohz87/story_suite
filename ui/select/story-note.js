// What the Story page says under the Director's note: where the note stands (owner, 14 Dec: it seemed not to apply). It goes into arc plans only. Pure.
import { noteMark } from '../../modules/arc/plan.js';

/** The hint for the note `value`; `keep`: it goes into every plan; `arc`: director.arc's current arc ({ active, note }) or null. */
export function noteHint(value, keep, arc) {
  const mark = noteMark(value);
  if (!mark) return 'what you want from the next arc';
  if (keep) return 'goes into every arc plan';
  if (arc?.note === mark) return 'already used for an arc; Plan arc now uses it again';
  return arc?.active ? 'waits for the next arc plan; the arc running now stays as it is' : 'goes into the next arc plan';
}
