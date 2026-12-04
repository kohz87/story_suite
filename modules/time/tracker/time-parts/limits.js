// The story clock's shared numbers: minutes in a day, the longest jump and the furthest year.

export const DAY_MINUTES = 1440;

/** The longest one reply may move the clock forward, in story days (`maxJump`), by default. */
export const MAX_JUMP_DAYS = 30;
/** The furthest year a time line may name, either way of year 0. */
export const MAX_YEAR = 999999;
/** The most years before the world's start date a stored seed may name (`yearsBefore`, from the removed setting `prologueYears`). */
export const MAX_PROLOGUE_YEARS = 30;
