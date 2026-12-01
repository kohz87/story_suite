// Healing by time: a wound step heals each time the story clock passes another `perDays` whole days. The days are counted from the clock's zero, not
// from the span's start, so a day passed in many short spans heals as one long span does. Pure.

const DAY = 1440;

/** The wound steps a clock moving from `from` to `now` (story minutes) heals at `perDays` days a step (below 1 counts as 1); a clock set back heals none. */
export function healSteps(from, now, perDays) {
    const period = Math.max(1, Math.trunc(Number(perDays)) || 1) * DAY;
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(now) || now <= from) return 0;
    return Math.floor(now / period) - Math.floor(from / period);
}
