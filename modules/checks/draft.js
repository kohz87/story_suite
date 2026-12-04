// The checks draft every writer edits (ctx.draft is the host's copy of the domain for this command).

/** The checks draft a writer changes. */
export function draftChecks(ctx) {
    return ctx.draft('checks');
}
