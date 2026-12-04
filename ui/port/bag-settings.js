// The Bag settings page's commands for the port: the carry limit and the encumbrance switch, written to the keys Story Block stores them under.
import { LOAD_LIMIT } from '../../modules/inventory/load-limit.js';
import { BAG_FEATURE_ROWS } from '../select/bag-settings.js';

const BUCKET = 'story-block';
const FAILED = { ok: false, code: 'FAILED', message: 'That setting was not saved.' };
const LIMIT_WHY = `It takes a whole number, ${LOAD_LIMIT.min}-${LOAD_LIMIT.max}.`;

/**
 * `settings.set` for `bag.loadLimit` (held to its range, the answer carries it) and `bag.encumbered` (the feature switch); the page's Reset is in resets.js. Any other command is not this page's: returns null.
 */
export function bagCommand(type, payload, writes = null) {
  const key = String(payload?.key ?? '');
  if (type === 'settings.set' && Object.hasOwn(BAG_FEATURE_ROWS, key)) {
    const stored = writes?.features?.set?.(BAG_FEATURE_ROWS[key], payload.value === true);
    return stored === undefined ? { ...FAILED, message: 'That switch was not saved.' } : { ok: true, value: payload.value === true };
  }
  if (type === 'settings.set' && key === 'bag.loadLimit') {
    const raw = payload.value, n = Number(raw);
    if (!Number.isFinite(n) || raw === null || raw === '') return { ...FAILED, message: LIMIT_WHY };
    const value = Math.min(LOAD_LIMIT.max, Math.max(LOAD_LIMIT.min, Math.round(n)));
    const stored = writes?.settings?.set?.(BUCKET, 'loadLimit', value);
    return stored === undefined ? FAILED : { ok: true, value: stored, range: { min: LOAD_LIMIT.min, max: LOAD_LIMIT.max } };
  }
  return null;
}
