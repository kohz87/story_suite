// A landmark line the tracking model wrote after the reply (rule mark `mapTells`): a place told of but not visited is put where the reply says, and a guessed one is put right; what the map knows stays.

import { cleanAbout, cleanWord, findPlace, STORY_ABOUT } from '../domain.js';
import { anchorPlace } from '../told-from.js';
import { packPlace, worldOf } from '../world.js';
import { visit } from './commands.js';
import { asText } from './shared-helpers.js';
import { inMetric } from './told-distance.js';
import { tellPlace } from './told-place.js';
import { toldAt } from './told-words.js';

/**
 * Puts the guessed atlas place `place` (a draft) where `words` say; '' when it did, else why not. One the map had set in a town by its name alone
 * ("Bluewatch Frontier Road"), told farther off than a town reaches, gets a point of its own, unless it is named as the town's ("Town / Spot") or holds places itself.
 */
export function tellGuessed(ctx, atlas, pack, place, words, { road = false } = {}) {
    const why = tellPlace(ctx, atlas, pack, place, words, { road });
    if (!why || !place.parent || place.name.includes(' / ') || Object.values(atlas.places).some(each => each.parent === place.id)) return why;
    return tellPlace(ctx, atlas, pack, place, words, { road, open: true });
}

/** Applies the line, and gives what it touched the map's last revision, not its own: it runs in a commit after the reply's, on a Re-read in the reply's own, and the map must come out the same. */
export function lateLandmark(ctx, atlas, pack, line) {
    const last = Object.values(atlas.places).reduce((most, place) => Math.max(most, place.rev), 0);
    const result = putLandmark(ctx, atlas, pack, line);
    for (const place of Object.values(atlas.places)) if (place.rev > last) place.rev = last;
    return result;
}

// `{ name, labels }` as read, `full` why no more places fit ('' when they do), `reply` the reply's key. Returns the capture's result; refuses what the reply does not place.
function putLandmark(ctx, atlas, pack, { name, labels, full, reply }) {
    const words = inMetric(asText(labels.at).replace(/[[\]<>]/g, '').replace(/\s+/g, ' ').trim());
    const told = toldAt(words);
    const own = findPlace(atlas, name);
    if (packPlace(pack, name) || (own && !own.auto && own.x !== undefined)) return ctx.fail('REFUSED', `${own?.name ?? name} is on the map already`);
    if (own) {
        const place = atlas.places[own.id];
        const why = told ? tellGuessed(ctx, atlas, pack, place, words, { road: true }) : 'the line does not say where it lies';
        if (why) return ctx.fail('REFUSED', why.replace(/\.$/, ''));
        if (!place.kind && labels.kind) place.kind = cleanWord(labels.kind, { lower: true });
        if (!place.about && !place.aboutBy && labels.about) place.about = cleanAbout(labels.about, STORY_ABOUT);
        return { summary: `${place.name} is put where the story says on the map.`, narrate: false, data: { place: place.id, created: false } };
    }
    if (full) return ctx.fail('REFUSED', `${full}.`);
    const world = worldOf(atlas, pack);
    const cut = name.indexOf(' / ');
    const town = cut > 0 ? world.find(name.slice(0, cut)) : null;
    if (!town && !(told && anchorPlace(world, told.of, null))) return ctx.fail('REFUSED', 'the line does not say where it lies from a place the map knows');
    const done = visit(ctx, { name, kind: asText(labels.kind), region: asText(labels.region), about: asText(labels.about), ...(told ? { at: words } : {}), parents: true, open: true, exact: true });
    if (reply && done.data.created) atlas.places[done.data.place].made = reply;
    return { ...done, summary: `${name} is on the map.` };
}
