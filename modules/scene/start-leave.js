// Scene: a chat that begins before the world's start date does not stand at the pack's start place; the first replies say where the story is. Pure (on the draft).

import { initialScene } from './scene-parts/state.js';

/** Clears the scene's place while it is still exactly `place` (the pack's start place, as the new chat was given it); any other place stays. */
export function leaveStartPlace(ctx, { place } = {}) {
    const scene = ctx.draft('scene');
    const untouched = Boolean(place?.name) && ['name', 'kind', 'region'].every(field => (scene.place?.[field] ?? '') === (place[field] ?? ''));
    if (untouched) scene.place = initialScene().place;
    return { summary: '', narrate: false, data: { left: untouched } };
}
