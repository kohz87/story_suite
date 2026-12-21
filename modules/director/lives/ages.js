// How many story days ago something was, read from the draws' day marks (lives.now.marks: [[turn, day, reply?]], oldest first): by NPC State's reply count
// or by the reply's place in the chat. Before the first mark that can tell, only a least number is known: `{ days, exact: false }`, the days since that mark.

const none = Object.freeze({ days: 0, exact: false });

// The answer for `at` among `marks` read by `pick(mark)` (a number, or undefined for a mark that cannot tell).
function ago(at, marks, day, pick) {
    if (!Number.isSafeInteger(at) || !Array.isArray(marks)) return none;
    const telling = marks.filter(mark => Number.isSafeInteger(pick(mark)));
    if (!telling.length) return none;
    const mark = telling.findLast(one => pick(one) <= at);
    return mark ? { days: day - mark[1], exact: true } : { days: day - telling[0][1], exact: false };
}

/** The story days since the reply NPC State counted as `turn`, on `day`. */
export const agoByTurn = (turn, marks, day) => ago(turn, marks, day, mark => mark[0]);

/** The story days since the reply at `index` in the chat (a memory's stamp), on `day`. */
export const agoByReply = (index, marks, day) => ago(index, marks, day, mark => mark[2]);
