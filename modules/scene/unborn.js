// Scene presence of people not in the story yet: not born, or before the day their pack lets them appear (a prologue chat): which names the cast holds back (`director.cast.unborn`), and the words that say so. Pure on the query.

/** → `name => boolean`: whether that name means only someone not born yet on the story date. No name, no cast part or outside a prologue chat: never. */
export function unbornAmong(query, names) {
    let found = null;
    try { found = names.length ? query('director.cast.unborn', { names }) : null; } catch { found = null; }
    const held = new Set((Array.isArray(found) ? found : []).map(name => String(name).toLowerCase()));
    return name => held.has(String(name).toLowerCase());
}

/** The Problem for names refused as present. */
export const unbornProblem = names => `${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} not part of the story yet on this date, so they were not listed as here.`;
