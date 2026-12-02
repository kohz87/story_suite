// The job: taking an old game pack's `content.rpg` (RPG rules, retired with the built-in RPG): it is never checked and never kept, and one plain
// note says so. A pack that carries it still installs.

export const RETIRED_RPG_NOTE = 'content.rpg is not used any more (packs carry no RPG rules now), so it was left out.';

/**
 * `value` is whatever the pack's `content.rpg` holds (any shape). It is never refused: a `warn` note is all it gets.
 * → [] (the list the game section callers expect, always empty now).
 */
export function checkRetiredRpg(value, { warn }) {
    if (value !== undefined) warn('IGNORED_FIELD', 'content.rpg', RETIRED_RPG_NOTE);
    return [];
}
