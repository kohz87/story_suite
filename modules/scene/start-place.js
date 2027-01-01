// The scene's place at the story's start, from the greeting's start line: the `scene.startPlace` command and the `chatStart` hook that asks for it, for how the reader's
// character starts (start-you.js), for their purse (inventory/start-purse.js) and for what they carry (inventory/start-items.js). The place replaces the start place; it is no move, so nothing travels, is left behind or heard of by it. Pure.

import { greetingStartOf } from '../../core/start-line.js';
import { START_PURSE, START_PURSE_CLAIM } from '../inventory/start-purse.js';
import { START_ITEMS, START_ITEMS_CLAIM } from '../inventory/start-items.js';
import { MAX_NAME } from './constants.js';
import { START_YOU_CLAIM, START_YOU_COMMAND } from './start-you.js';

export const START_PLACE = 'scene.startPlace';

const KEYS = ['name', 'kind', 'region'];

// Whether the scene's place may be replaced: still empty, or still the pack's start place. A place set by hand or by the story wins.
function untouched(place, query) {
    if (!place?.name) return true;
    let start = null;
    try { start = query('packs.start', {})?.scene?.place ?? null; } catch { start = null; }
    return Boolean(start) && KEYS.every(key => place[key] === (start[key] ?? ''));
}

/** `{ name, kind, region }` (from the chatStart step only: ctx.chatStart): the place the story starts at. */
function startPlaceCommand(ctx, payload = {}) {
    if (ctx.chatStart !== true) ctx.fail('REFUSED', 'The place a story starts at is set by Story Block from the greeting, before the first reply.');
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
    // (asked once: with no clock the line is read again for a swipe of the first reply)
    const open = claim => !Object.hasOwn(view.state?.meta?.claims ?? {}, claim);
    const commands = found.greeting && found.place && untouched(view.state?.domains?.scene?.place, view.query) ? [{ type: START_PLACE, payload: found.place }] : [];
    if (found.you && open(START_YOU_CLAIM)) commands.push({ type: START_YOU_COMMAND, payload: found.you });
    if (found.money !== undefined && open(START_PURSE_CLAIM)) commands.push({ type: START_PURSE, payload: { amount: found.money } });
    if (found.items && open(START_ITEMS_CLAIM)) commands.push({ type: START_ITEMS, payload: { items: found.items } });
    return commands.length || found.problems.length ? { commands, problems: found.problems } : undefined;
}
