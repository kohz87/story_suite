// The Skills feature: its id (the reader's switch on the module's part), and whether it is on. Off means checks without skills: no skill
// lines, no skill bonus, no practice, no skills teaching. Anything that cannot be asked is on (as the other features' readers do). Pure.

export const SKILLS_FEATURE = 'skills.enabled';

/** Whether the Skills feature is on for `source` (a ctx, a view or query tools with `feature(id)`). */
export function skillsOn(source) {
    if (typeof source?.feature !== 'function') return true;
    try {
        return source.feature(SKILLS_FEATURE) !== false;
    } catch {
        return true;
    }
}
