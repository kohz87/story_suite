// How the party would travel by its mounts: the pace of a ride, and the mode with nothing said.

import { DEFAULT_PACES } from '../../places.js';
import { MAX_NAME } from '../domain.js';
import { basePace } from './modes.js';

const asText = value => (typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value));
function ask(query, name, args = {}) {
    try { return typeof query === 'function' ? query(name, args) ?? null : null; } catch { return null; }
}

/** Story Block's mount pace for a ride (`mounts.pace`: { pace, mounts, riders, short, slowest }): `{ pace, mount, short }`; the default ride pace with no mount, or no such query. `every`: by all mounts, wherever they stand (a reply without the rule mark `tripWith`). */
export function mountPace(query, { every = false } = {}) {
    const out = ask(query, 'mounts.pace', every ? { every: true } : {});
    const pace = Number(out?.pace);
    if (!(pace > 0) || !Number.isFinite(pace)) return { pace: DEFAULT_PACES.ride, mount: '', short: false };
    const short = Number(out.short) > 0;
    return { pace: Math.round(pace * 100) / 100, mount: short ? '' : asText(out.slowest).replace(/\s+/g, ' ').trim().slice(0, MAX_NAME), short };
}

const WHEELS = /\b(?:wagon|waggon|cart|dray|carriage|coach)s?\b/i;
const AFLOAT = /\b(?:boat|ship|barge|raft|skiff|vessel)s?\b/i;

/** `{ mode, pace }` the party goes at when nobody says how: by its wagon or cart, else riding when all have a mount, else on foot; by car on a modern map. The paces are a trip's own. */
export function partyPace(query, modern) {
    const at = mode => ({ mode, pace: basePace(mode, modern) });
    if (modern) return at('car');
    const rows = ask(query, 'mounts.list', { along: true });
    const kinds = (Array.isArray(rows) ? rows : []).map(row => asText(row?.kind)).filter(kind => !AFLOAT.test(kind));
    if (kinds.some(kind => WHEELS.test(kind))) return at('wagon');
    const ride = kinds.length ? mountPace(query) : null;
    return ride && !ride.short ? { mode: 'ride', pace: ride.pace } : at('foot');
}
