// The scene's place at the story's start, from the greeting's start line: the `chatStart` hook that asks for it and the `scene.startPlace` command. It
// replaces the start place; it is no move, so nothing travels, is left behind or heard of by it. Pure.

import { greetingStartOf } from '../../core/start-line.js';
import { MAX_NAME } from './constants.js';

export const START_PLACE = 'scene.startPlace';

const KEYS = ['name', 'kind', 'region'];

// Whether the scene's place may be replaced: still empty, or still the pack's start place. A place set by hand or by the story wins.
function untouched(place, query) {
    if (!place?.name) return true;
    let start = null;
    try { start = query('packs.start', {})?.scene?.place ?? null; } catch { start = null; }
    return Boolean(start) && KEYS.every(key => place[key] === (start[key] ?? ''));
}

/** `{ name, kind, region }` (cause `system`, from the chatStart hook only): the place the story starts at. */
function startPlaceCommand(ctx, payload = {}) {
    if (ctx.cause !== 'system' || ctx.caller !== null) ctx.fail('REFUSED', 'The place a story starts at is set by Story Block from the greeting, before the first reply.');
    if (KEYS.some(key => typeof payload?.[key] !== 'string' || payload[key].length > MAX_NAME) || !payload.name.trim()) ctx.fail('INVALID', `A start place is { name, kind, region }, each text of at most ${MAX_NAME} characters.`);
    const scene = ctx.draft('scene');
    if (!untouched(scene.place, (name, args) => ctx.query(name, args))) ctx.fail('REFUSED', 'The scene already has a place of its own.');
    scene.place = { name: payload.name, kind: payload.kind, region: payload.region };
    return { summary: `The story starts at ${payload.name} (from the greeting).`, data: { ...scene.place }, narrate: false };
}

export const startPlaceCommands = { [START_PLACE]: startPlaceCommand };

/** `chatStart(view, info)`: `{ commands, problems }` for the greeting's start line, or nothing. The line's problems are told here only. */
export function startPlaceHook(view, info) {
    const found = greetingStartOf(view, info);
    if (!found) return undefined;
    const commands = found.greeting && found.place && untouched(view.state?.domains?.scene?.place, view.query) ? [{ type: START_PLACE, payload: found.place }] : [];
    return commands.length || found.problems.length ? { commands, problems: found.problems } : undefined;
}
