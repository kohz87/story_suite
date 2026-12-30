// The map as the tracking model is told of it after a reply: whether the scene's place is new, guessed or known, and the known places near it or named in the reply.

import { foldKey } from '../text.js';

const NEAR = 14;
const NAMED = 10;

/**
 * `{ here: { name, state: 'new' | 'guessed' | 'known' }, near: [{ name, kind, region }], regions }` from `view` (the `atlas.view` query), the scene's `place` and the reply's `story`;
 * null with no map or no place. Only places whose point is known are listed: the ones the reply names first, then the nearest.
 */
export function mapRowsOf(view, place, story = '') {
    const name = String(place?.name ?? '').trim();
    const places = Array.isArray(view?.places) ? view.places : [];
    if (!name || !places.length) return null;
    const layers = new Map((view.layers ?? []).map(layer => [layer.id, layer.name]));
    const key = foldKey(name);
    const mine = places.find(each => [each.name, ...(each.aliases ?? [])].some(other => foldKey(other) === key)) ?? null;
    const state = !mine || String(mine.id).startsWith('new:') ? 'new' : mine.guessed || !Number.isFinite(mine.x) ? 'guessed' : 'known';
    const text = foldKey(story);
    const said = each => { const own = foldKey(each.name.split(' / ').at(-1)); return own.length > 3 && text.includes(own); };
    const far = each => (mine && Number.isFinite(mine.x) && Number.isFinite(each.x) ? Math.hypot(each.x - mine.x, each.y - mine.y) : Infinity);
    const known = places.filter(each => each !== mine && !each.guessed && !String(each.id).startsWith('new:') && Number.isFinite(each.x))
        .map((each, at) => ({ each, at, far: far(each) })).sort((a, b) => a.far - b.far || a.at - b.at).map(entry => entry.each);
    const named = known.filter(said).slice(0, NAMED);
    const near = [...named, ...known.filter(each => !named.includes(each)).slice(0, NEAR)]
        .map(each => ({ name: each.name, kind: each.kind ?? '', region: layers.get(each.layer) ?? each.region ?? '' }));
    return { here: { name, state }, near, regions: [...new Set(near.map(each => each.region).filter(Boolean))] };
}
