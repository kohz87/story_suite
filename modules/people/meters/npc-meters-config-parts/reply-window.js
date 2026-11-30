// What a meter record's reply window (`turn`) is: { reply?, at?, from, story? }. One definition for what replay remakes (../../domain/bond-holder.js), the
// people validator (../../domain/validate.js) and the meters' own check (../npc-meters-slice-parts/shape.js): replay never keeps a window live play refuses.
// `reply` is left out only where replay made the window and no later reply has written one. `from` (what each meter started the reply from) reads as empty
// where it is left out: a replay under the released rule (i) could keep only the parts a later reply had changed, and a checkpoint may have saved that.
import { isInt, isObject } from './values.js';
import { isReplyId, replyKey } from './reply-keys.js';

/** The window of a record replay remakes: no reply yet, no starting values. */
export const blankWindow = () => ({ from: {} });

/** Whether `turn` is a usable reply window. */
export function soundWindow(turn) {
    if (!isObject(turn)) return false;
    const { reply, at, from, story } = turn;
    if (reply !== undefined && replyKey(reply, reply) === null) return false;
    if (at !== undefined && (!isInt(at) || at < 0 || (reply !== undefined && !isReplyId(reply)))) return false;
    if (from !== undefined && (!isObject(from) || Object.values(from).some(value => !isInt(value)))) return false;
    return story === undefined || (Array.isArray(story) && story.every(id => typeof id === 'string'));
}
