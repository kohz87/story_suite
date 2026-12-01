// The band a check's result lands in, the one the narrator is told and the record keeps (text-rpg.md §6/§11, adopted):
//   great          a natural 20 that meets the difficulty (more than was asked)
//   success        the total meets the difficulty
//   at a cost      the total is 1 or 2 below the difficulty: it works, and the story pays for it
//   failure        everything else, and always a natural 1
// Pure.

export const BANDS = Object.freeze(['great', 'success', 'at a cost', 'failure']);

/** The band of one d20 `die` whose total (die + modifiers) is `total`, against the difficulty `dc`. */
export function bandOf({ die, total, dc }) {
    if (die === 1) return 'failure';
    if (total >= dc) return die === 20 ? 'great' : 'success';
    return dc - total <= 2 ? 'at a cost' : 'failure';
}
