// One check's result row, as the log keeps it and the reply's Rolls fold and Pulse and checks' Recent checks show it: who rolled, what for
// (a skill, or a plain stat or word), the difficulty and its number, the die, each modifier part with its amount, the total and the band.
// Plain numbers and words only. Pure.

/** The row for one resolved check. `parts` are modifier parts ({ reason, amount }, others are dropped); `seq` orders the checks of one reply. */
export function resultRow({ id, evidence, seq, actor = null, who, skill = null, stat, difficulty = null, dc, die, parts = [], mod, total, band }) {
    return {
        id, evidence, seq, actor, who: String(who ?? '').slice(0, 80), skill: skill === null ? null : String(skill).slice(0, 80), stat,
        difficulty: difficulty === null ? null : String(difficulty).slice(0, 20), dc, die,
        parts: parts.map(part => ({ reason: String(part.reason ?? '').slice(0, 120), amount: part.amount })),
        mod, total, band,
    };
}
