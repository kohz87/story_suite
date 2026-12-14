// A dossier given a pack figure's picture: a person the story met who is not from the cast, answers by name or alias to exactly one named
// figure of the world's lore (Story Block's `packs.figures`: a lore entry's `portrait` and `names`) and holds no picture of their own. Only a
// dossier that exists is filled: an unmet figure is never shown. Pure: the figures and the picture are asked for separately (runtime-cast-sync.js).

import { portraitFileKnownGone, portraitHasImage } from '../portrait/portrait-file.js';
import { markCastPortraitRemoved } from './cast-dossier-parts/portrait.js';
import { isObject, labelKey } from './cast-dossier-parts/shared-text.js';

const namesOf = npc => new Set([npc?.name, ...(Array.isArray(npc?.aliases) ? npc.aliases : [])].map(labelKey).filter(Boolean));
const answers = (mine, figure) => (Array.isArray(figure?.names) ? figure.names : []).some(name => mine.has(labelKey(name)));

/**
 * Whether a dossier may be given a figure's picture now: not made from the cast (no `castFrom`), no picture of its own (an upload, a generated
 * picture or a pack's all count) unless its file is known gone, and the reader has not removed one on purpose (`figurePortraitRemoved`).
 */
export function figurePortraitWanted(npc) {
    return isObject(npc) && !npc.castFrom && !npc.archived && npc.figurePortraitRemoved !== true
        && (!portraitHasImage(npc.portrait) || portraitFileKnownGone(npc.portrait));
}

/**
 * The dossiers that may be given a figure's picture now: `[{ npc, figure, url, file }]`. `figures`: `[{ pack, title, file, names, url }]` (one
 * without a url is never given). A dossier whose name and aliases answer to no figure, or to several, gets none; so does a figure two dossiers
 * (not archived, wanting or not) answer to: namesakes are never told apart by a guess.
 */
export function figurePortraitTargets(npcs, figures) {
    const list = (Array.isArray(figures) ? figures : []).filter(figure => isObject(figure) && figure.url && figure.file)
        .map(figure => ({ figure, keys: (Array.isArray(figure.names) ? figure.names : []).map(labelKey).filter(Boolean) }));
    if (!list.length) return [];
    const people = (Array.isArray(npcs) ? npcs : []).filter(npc => isObject(npc) && !npc.archived).map(npc => ({ npc, mine: namesOf(npc) }));
    const answering = ({ keys }) => people.filter(({ mine }) => keys.some(key => mine.has(key)));
    const out = [];
    for (const { npc, mine } of people) {
        if (!figurePortraitWanted(npc)) continue;
        const found = list.filter(({ keys }) => keys.some(key => mine.has(key)));
        if (found.length !== 1 || answering(found[0]).length !== 1) continue;
        const { figure } = found[0];
        out.push({ npc, figure, url: figure.url, file: figure.file });
    }
    return out;
}

/** The dossier with the figure's picture and where it came from (`figurePortrait: { pack, title, file }`); a new object, or the dossier unchanged when it may not be filled. */
export function applyFigurePortrait(npc, portrait, figure) {
    if (!figurePortraitWanted(npc) || !portraitHasImage(portrait) || !isObject(figure)) return npc;
    return { ...npc, portrait, figurePortrait: { pack: String(figure.pack ?? ''), title: String(figure.title ?? ''), file: String(figure.file ?? '') } };
}

/**
 * The dossier after the reader removed its portrait: a cast dossier records it in `castFrom` (markCastPortraitRemoved); one not from the cast that
 * was given a figure's picture, or whose name or an alias answers to a figure of `figures` (stored picture or not: `packs.figures` { all }), records
 * `figurePortraitRemoved`, so no figure's picture is put back. Otherwise unchanged.
 */
export function markPortraitRemoved(npc, figures = []) {
    const cast = markCastPortraitRemoved(npc);
    if (cast !== npc || !isObject(npc) || npc.castFrom) return cast;
    if (isObject(npc.figurePortrait)) return { ...npc, figurePortraitRemoved: true };
    const mine = namesOf(npc);
    return (Array.isArray(figures) ? figures : []).some(figure => answers(mine, figure)) ? { ...npc, figurePortraitRemoved: true } : npc;
}
