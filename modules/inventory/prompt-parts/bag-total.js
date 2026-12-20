// The bag's total line: told only when something is left out of the note, so the narrator knows the rest is still there.

const noun = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "In all: 18 supplies and 40 other things with the party; any not named here are still there." (a part left out when it is 0; null when both are). */
export function totalLine(supplies, others) {
    const parts = [...(supplies ? [noun(supplies, 'supply', 'supplies')] : []), ...(others ? [noun(others, 'other thing', 'other things')] : [])];
    if (!parts.length) return null;
    return `In all: ${parts.join(' and ')} with the party; any not named here are still there.`;
}
