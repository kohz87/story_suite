// Route travel modes, per-route day calculation, and default trip mode.

import { DEFAULT_PACES, MODERN_PACES, mapSettings } from '../../places.js';
import { DEFAULT_RULES, MODERN_RULES, legDays } from '../../routes.js';
import { hasBankRoad } from '../bank-road.js';
import { tidy } from './shared-math.js';

// The mode a route of this kind is travelled by, whatever the trip's own.
const WATER = /\b(?:river|canal|stream|lake|ferry|boat|barge|water)\b/;
const SEA = /\b(?:sea|ocean|lane|ship|voyage)\b/;
const AIR = /\b(?:air|sky|flight|fly)\b/;
// Who goes beside a river that has a bank road, at their own pace; any other mode takes the boat (a modern map's ferry).
const ON_BANK = new Set(['foot', 'ride', 'wagon']);

/**
 * The trip's mode on `route` ({ kind, boatOnly }): { mode, pace } at v1's paces, or null. `old`: the rule before 22 Dec (rule mark `bankPace`),
 * every river by boat whatever the mode.
 */
export function hopMode(route, mode, { modern = false, old = false } = {}) {
    const paces = modern ? MODERN_PACES : DEFAULT_PACES;
    const word = String(route?.kind ?? '').toLowerCase();
    const by = AIR.test(word) ? (modern ? 'plane' : 'flight')
        : SEA.test(word) ? 'ship'
            : WATER.test(word) && (old || !ON_BANK.has(mode) || !Object.hasOwn(paces, mode) || !hasBankRoad(route)) ? (modern ? 'ferry' : 'boat')
                : mode;
    return Object.hasOwn(paces, by) ? { mode: by, pace: paces[by] } : null;
}

/** Days for one route: its hours, else its km at the pace; null when neither is known. */
export function routeDays(route, mode, { modern = false, old = false } = {}) {
    if (route.hours !== null && route.hours !== undefined) return tidy(route.hours / 24);
    if (!(route.km > 0)) return null;
    const by = hopMode(route, mode, { modern, old });
    return by ? legDays(route.km, by.pace, modern ? MODERN_RULES : DEFAULT_RULES) : null;
}

/** The trip's default mode: on foot, or by car on a modern map. */
export const defaultMode = map => (mapSettings(map).era === 'modern' ? 'car' : 'foot');
