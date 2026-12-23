// The party's own mounts that stand in the town of the scene, at whatever spot (rule mark `mountTown`; owner, 23 Dec: the wagon stood "in the corner slot east of
// Watch Stores", so what the story unloaded in that very village was refused). Which town a place is in is the map's own rule (its place line, "Town · Spot"), not
// only the text before " / ". A `where` that names no place the map or the packs know counts too: nothing says it is elsewhere. With the map off nobody can say what is
// known, so there only a place of the town counts. Pure over the chat's state.

import { cleanName } from '../scene/names.js';
import { knownPlace } from '../scene/place-known.js';
import { spotsFor, spotWords } from './known-spots.js';
import { standsOf } from './mount-load.js';
import { loosePlaces, spotOf } from './mount-spot.js';
import { notYours } from './mount-yours.js';
import { saidAfar } from './said-at.js';

const keyOf = name => spotWords(name).join(' ');
const ask = (ctx, name, args) => { try { return ctx.query(name, args); } catch { return null; } };

/** The key of the town `name` is in by the map (a spot in a ward of it too), else of the place itself. */
function townKey(ctx, name) {
    let at = String(name);
    for (let n = 0; n < 4; n += 1) {
        const line = ask(ctx, 'atlas.line', { name: at });
        const up = (typeof line === 'string' && line ? line : at.split(' / ').join(' · ')).split(' · ');
        at = up[0];
        if (up.length < 2) break;
    }
    return keyOf(at);
}

// (each place is asked of the map once in a line)
const once = read => { const had = new Map(); return name => { if (!had.has(name)) had.set(name, read(name)); return had.get(name); }; };

/** The keys (rows of the scene's mounts) of the party's mounts (of `only`, when given) away from the scene's place but in its town now, or in the one the reply began in. */
export function townMounts(ctx, inv, only = null) {
    let scene = null;
    try { scene = ctx.read('scene'); } catch { return new Set(); }
    let start = null;
    try { start = ctx.carrier?.atStart?.('scene') ?? null; } catch { start = null; }
    const spots = spotsFor(ctx, inv);
    const stands = standsOf({ domains: { scene } }, (name, args) => ctx.query(name, args), true, spots);
    const away = [...stands].filter(([key, stand]) => !stand.withParty && (!only || only.has(key)) && !notYours(ctx, scene.mounts[key]));
    if (!away.length || !spots) return new Set();
    const townOf = once(name => townKey(ctx, name));
    const towns = new Set([scene, start].map(each => cleanName(each?.place?.name ?? '')).filter(Boolean).map(townOf));
    const here = name => towns.has(townOf(name));
    const mapped = typeof ask(ctx, 'atlas.line', { name: 'Here' }) === 'string';
    // (the map or a pack has the place, or the town it is written in; with no map, what the story has named)
    const found = once(name => knownPlace(ctx, name) !== null || (!mapped && spots.named(keyOf(name)) !== null));
    const known = name => found(name) || (name.includes(' / ') && found(name.split(' / ')[0]));
    const near = ([key, stand]) => {
        const where = String(scene.mounts[key].where ?? '');
        const place = [stand.place, spotOf(where, spots).place].find(known);
        if (place !== undefined) return here(place);
        // ("in the slot east of Watch Stores": beside a place of the town; "a day north of Tarn", "on the Tarn road": not there)
        const told = loosePlaces(where, spots).map(each => ({ ...each, names: each.names.filter(known) })).filter(each => each.names.length);
        return (mapped || told.length > 0) && told.every(each => each.names.some(here) && !saidAfar(where.slice(0, each.start)));
    };
    return new Set(away.filter(near).map(([key]) => key));
}

/** `ctx` with the mounts `keys` in reach of its lines, as those with the party are (mount-away.js reads it). */
export const reaching = (ctx, keys) => ({ ...ctx, townReach: new Set(keys) });
