// The skills draft every writer edits (ctx.draft is the host's copy of the domain for this command).

/** The skills draft a writer changes. */
export function draftSkills(ctx) {
    return ctx.draft('skills');
}
