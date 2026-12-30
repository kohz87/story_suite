// The scene's place: `~ place Name | kind | region | with: …` and the `scene.place` command. A move takes the place's kind from a
// pack when one names it (on a reply marked `placeFromMap`, its kind and region from the map or a pack), keeps who came along, and leaves the rest behind. Pure.

import { labelOf } from './domains/common.js';
import { cleanName } from './names.js';
import { foldKey } from '../../core/text.js';
import { MAX_NAME, MAX_PRESENT, PLACE_ABOUT_CHARS, PLACE_AT_CHARS } from './constants.js';
import { companions } from './present.js';
import { unbornAmong, unbornProblem } from './unborn.js';
import { clearLook } from './you-look.js';
import { knownPlace, knownPlaces } from './place-known.js';
import { told } from './shared.js';
import { followPlace, leavePlace } from './place-follow.js';
import { filedInside } from './place-inside.js';
import { mountsAlong } from './mounts-parts/came-along.js';
import { inMetric, toldDistance } from '../atlas/atlas/capture-parts/told-distance.js';
import { dashedName, placeAsKnown } from './place-names.js';

function field(ctx, value, what) {
    if (value === undefined || value === null) return null;
    if (typeof value !== 'string') ctx.fail('INVALID', `The place's ${what} must be text.`);
    const text = value.replace(/\s+/g, ' ').trim();
    if (text.length > MAX_NAME) ctx.fail('INVALID', `The place's ${what} is longer than ${MAX_NAME} characters.`);
    return text;
}

// The kind of a place a pack names (by name or alias, `packs.content({ kind: 'places' })`), or null. Kept beside `knownPlace` for byte-identical replay of unmarked replies.
function packPlaceKind(ctx, name) {
    let places;
    try { places = ctx.query('packs.content', { kind: 'places' }); } catch { return null; }
    if (!Array.isArray(places)) return null;
    const key = foldKey(name);
    const place = places.find(entry => [entry?.name, ...(Array.isArray(entry?.aliases) ? entry.aliases : [])].some(other => typeof other === 'string' && foldKey(other) === key));
    return typeof place?.kind === 'string' && place.kind.trim() ? place.kind : null;
}

// The region the place lies in when that is not the one written: its town's, or that of the town it is told from (atlas spot-region.js; a reply marked `townRegion`), or ''.
function townRegion(ctx, written) {
    if (!ctx.carrier?.rules?.includes('townRegion')) return '';
    try { return field(ctx, ctx.query('atlas.spotRegion', written), 'region') ?? ''; } catch { return ''; }
}

// A place's kind: what the line says (an explicit empty `kind:` clears it); without `kind:`, the
// same place keeps its stored kind (a model often leaves it out), and a move to another place takes
// the kind a pack gives a place of that name, else none (B4r2-5: never the old place's kind). The
// region is kept unless the line says otherwise. Who was
// present stays behind: after a move only the people named in `with` (they came along) are here, and
// the story adds whoever it meets there (`+ present`). The same place keeps everyone; `with` adds to them.
export function setPlace(ctx, { name, kind, region, about, at, with: along }, { keepPresent = false, departed = [], fromMap = false } = {}) {
    const scene = ctx.draft('scene');
    const fromPlace = scene.place.name;
    const exact = Boolean(ctx.carrier?.rules?.includes('mapWords'));   // (place-names.js; and miles are read)
    const asWritten = field(ctx, name, 'name');
    const written = exact && asWritten ? placeAsKnown(ctx, asWritten, scene.place) : asWritten;
    if (!written) ctx.fail('INVALID', 'A place needs a name.');
    const given = { kind: field(ctx, kind, 'kind'), region: field(ctx, region, 'region') };
    // A new spot named in town, with no travel, is in that town and is no settlement itself (place-inside.js; a reply marked `placeInside`).
    // (told in km from another place, on a reply marked `placeAt`: it lies outside the town)
    const lies = ctx.carrier?.rules?.includes('placeAt') && typeof at === 'string' ? (exact ? inMetric(at.trim()) : at).replace(/\s+/g, ' ').trim().slice(0, PLACE_AT_CHARS).replace(/\p{Cs}$/u, '') : '';
    const inside = ctx.carrier?.rules?.includes('placeInside') && !toldDistance(lies)?.inKm ? filedInside(ctx, scene.place, { name: written, ...given }) : null;
    const placeName = inside?.name ?? written;
    if (inside) given.kind = inside.kind;
    const moved = placeName.toLowerCase() !== scene.place.name.toLowerCase();
    const named = companions(ctx, along).filter(person => !keepPresent || !departed.includes(person.toLowerCase()));
    // Someone not born yet does not come along (unborn.js).
    const isUnborn = unbornAmong((query, args) => ctx.query(query, args), named.filter(person => !scene.present.includes(person)));
    const unborn = named.filter(isUnborn);
    const came = named.filter(person => !unborn.includes(person));
    // A move leaves the passing look behind (only a reply marked `youLook`: an older one keeps its look on Re-read).
    if (moved && scene.you && ctx.carrier?.rules?.includes('youLook')) scene.you = clearLook(scene.you);
    // Whoever comes along is added once: replayed after a reply that took them out was deleted, the add is passed over.
    ctx.unique('scene', '/present');
    // A marked reply's move takes a kind and region the line leaves out from the map (or a pack) when it knows the place; an explicit label wins.
    const known = fromMap && moved ? knownPlace(ctx, placeName) : null;
    const fromKnown = what => (typeof known?.[what] === 'string' && known[what].trim() ? field(ctx, known[what], what) : null);
    const filled = [given.kind === null && fromKnown('kind') ? 'kind' : '', given.region === null && fromKnown('region') ? 'region' : ''].filter(Boolean);
    // What a new place is, for the map (a reply marked `placeAbout`): kept beside the place until the party moves on; the atlas saves it at its visit.
    const said = ctx.carrier?.rules?.includes('placeAbout') && typeof about === 'string' ? about.replace(/\s+/g, ' ').trim().slice(0, PLACE_ABOUT_CHARS).replace(/\p{Cs}$/u, '') : '';
    const kept = said || (moved ? '' : scene.place.about);
    const keptAt = lies || (moved ? '' : scene.place.at);   // (where it lies, for the map: kept as `about` is)
    const area = given.region ?? fromKnown('region') ?? scene.place.region;
    scene.place = {
        name: placeName,
        kind: given.kind ?? fromKnown('kind') ?? (moved ? field(ctx, packPlaceKind(ctx, placeName), 'kind') ?? '' : scene.place.kind),
        region: townRegion(ctx, { name: placeName, at: keptAt ?? '', region: area }) || area,
        ...(kept ? { about: kept } : {}),
        ...(keptAt ? { at: keptAt } : {}),
    };
    // (a horse named among them is on the road with the party again)
    if (!keepPresent) mountsAlong(ctx, scene, named);
    const keys = list => new Set(list.map(person => person.toLowerCase()));
    const cameKeys = keys(came);
    const left = moved && !keepPresent ? scene.present.filter(person => !cameKeys.has(person.toLowerCase())) : [];
    const staying = moved && !keepPresent ? scene.present.filter(person => cameKeys.has(person.toLowerCase())) : [...scene.present];
    const stayingKeys = keys(staying);
    const present = [...staying, ...came.filter(person => !stayingKeys.has(person.toLowerCase()))];
    if (present.length > MAX_PRESENT) ctx.fail('INVALID', `At most ${MAX_PRESENT} people can be listed as present.`);
    if (present.length !== scene.present.length || present.some((person, at) => person !== scene.present[at])) scene.present = present;
    // (SFF4 #5) Who came along is at the new place: their dossier's place follows (a reply marked `placeFromMap`, as the move's map fill-in).
    if (moved && came.length && ctx.carrier?.rules?.includes('placeFromMap')) followPlace(ctx, came, placeName);
    // (S2PA B12) Who stayed behind is where the scene left them: their dossier's place is the place it moved away from.
    if (moved && left.length && fromPlace && ctx.carrier?.rules?.includes('placeFromMap')) leavePlace(ctx, left, fromPlace);
    const withWho = came.length ? ` with ${came.join(', ')}` : '';
    const filedIn = inside?.town ? ` (filed inside ${inside.town} as a ${inside.kind})` : '';
    const fromTheMap = filled.length ? ` (${filled.map(what => (filled.length > 1 ? '' : `${what} `) + scene.place[what]).join(', ')}, from the map)` : '';
    return {
        ...(unborn.length ? { problem: unbornProblem(unborn) } : {}),
        summary: moved ? `The scene moves to ${placeName}${fromTheMap}${filedIn}${withWho}.` : `${placeName} is described anew${inside?.replaced ? filedIn : ''}.`,
        data: { ...scene.place, moved, present: [...scene.present], left },
        narrate: told(ctx),
    };
}

/** `~ place Name | kind | region | about: what a new place is | at: where it lies | with: who came along` (or `+ place`). */
export function capturePlace(ctx, line) {
    if (line?.op !== '~' && line?.op !== '+') {
        ctx.fail('INVALID', `"${line?.op} place" is not a change the scene understands; use ~ place Name.`);
    }
    const keepPresent = ['now', 'late'].includes(ctx.carrier?.assist) && ctx.carrier?.rules?.includes('assistPlace');
    // A safety-net place the reply's own lines contradict is refused (the carrier's check; absent on Re-read of a line already kept).
    const why = keepPresent && typeof ctx.carrier.assistCheck === 'function' ? ctx.carrier.assistCheck(line, knownPlaces(ctx)) : '';
    if (why) ctx.fail('REFUSED', why);
    // ("Oakham — Back Room" is Oakham's back room, and the line is about it; a reply marked `mapWords`)
    const dashed = line.text && ctx.carrier?.rules?.includes('mapWords') ? dashedName(ctx, cleanName(line.name), line.text, labelOf(line, 'kind', 'type')) : null;
    const whole = !line.text || dashed !== null;
    return setPlace(ctx, {
        name: dashed ?? cleanName(line.name),
        kind: labelOf(line, 'kind', 'type'),
        region: labelOf(line, 'region', 'area'),
        about: whole ? labelOf(line, 'about') : null,   // (an older reply's "Oakham — Back Room" is read as Oakham: the line is about the room)
        at: whole ? labelOf(line, 'at') : null,
        with: labelOf(line, 'with', 'present'),
    }, { keepPresent, departed: keepPresent ? ctx.carrier.assistLeft : [], fromMap: Boolean(ctx.carrier?.rules?.includes('placeFromMap')) });
}
