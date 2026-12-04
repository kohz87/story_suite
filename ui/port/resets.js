// The Settings pages' Reset buttons for the port: each puts that page's settings (their stored values cleared) and switches back to their registered defaults (the old view had no page reset; these are the same defaults its controls start from).
import { HOST_SETTINGS_DEFAULTS } from '../../core/sdk/constants.js';
import { BUILTIN_MODULES } from '../../core/modules-list.js';
import { SETTINGS_DEFAULTS as NPC_DEFAULTS } from '../../modules/people/meters/npc-meters-schema.js';
import { CORE_SETTINGS } from '../../modules/scene/domains/core/constants-parts/settings.js';
import { DEFAULT_KINDS } from '../../modules/assist/safety.js';
import { DEFAULTS as ASSIST_DEFAULTS, SETTING as ASSIST_SETTING } from '../../modules/assist/common.js';
import { DIRECTOR_ROWS } from '../select/director-rows.js';
import { CAST_KEYS, PULSE_KEYS, STORY_KEYS } from '../select/settings-places.js';
import { EXTRAS_FEATURES, EXTRAS_MODULE, EXTRAS_SETTINGS } from '../select/extras-keys.js';
import { BUDGETS, LOOK } from '../select/host-keys.js';
import { WORLD_IDS, WORLD_KEYS } from './world-keys.js';
import { LOAD_LIMIT } from '../../modules/inventory/load-limit.js';
import { BAG_FEATURE_ROWS } from '../select/bag-settings.js';

const D = 'story-director';
const defaultsOfModule = id => BUILTIN_MODULES.find(m => m.id === id)?.settings?.defaults ?? {};
const MODULE_DEFAULTS = { [D]: defaultsOfModule(D), checks: defaultsOfModule('checks'), 'npc-state-delta': NPC_DEFAULTS, [EXTRAS_MODULE]: { ...CORE_SETTINGS.defaults, assistExtractorKinds: DEFAULT_KINDS } };
const FALLBACK = 'story-block.extractor';

/** The label each page's Reset button carries (ui/settings/page.js). */
export const resetLabel = name => `Reset ${name} to defaults`;

const directorPage = keys => () => ({ settings: DIRECTOR_ROWS.filter(r => keys.has(r.key)).map(r => [r.module, r.field, MODULE_DEFAULTS[r.module]?.[r.field]]), features: [] });
// A page → its writes: [module id (null: host), setting, default] and [feature id, default on] (a feature's default is read from the feature list).
const hostPairs = names => names.map(n => [null, n, HOST_SETTINGS_DEFAULTS[n]]);
const PAGES = {
  [resetLabel('Look')]: () => ({ settings: hostPairs(LOOK), features: [] }),
  [resetLabel('Budgets')]: () => ({ settings: hostPairs(BUDGETS), features: [] }),
  [resetLabel('World and time')]: () => ({
    settings: Object.values(WORLD_KEYS).filter(d => d.key).map(d => [D, d.key, MODULE_DEFAULTS[D][d.key]]),
    features: [WORLD_IDS.weather, WORLD_IDS.events],
  }),
  [resetLabel('Bag and gear')]: () => ({ settings: [['story-block', 'loadLimit', LOAD_LIMIT.default]], features: Object.values(BAG_FEATURE_ROWS) }),
  [resetLabel('Cast and names')]: directorPage(CAST_KEYS),
  // The Story page's and the Pulse and checks page's rows (this chat's Scene spoilers pref is not a setting and is left as it is).
  [resetLabel('Story')]: directorPage(STORY_KEYS),
  [resetLabel('Pulse and checks')]: directorPage(PULSE_KEYS),
  [resetLabel('Chat extras')]: () => ({ settings: Object.values(EXTRAS_SETTINGS).map(n => [EXTRAS_MODULE, n, MODULE_DEFAULTS[EXTRAS_MODULE][n]]), features: Object.values(EXTRAS_FEATURES) }),
  [resetLabel('Connections and calls')]: () => ({
    settings: [...hostPairs(['quickConnection', 'backgroundConnection', 'callQueue', 'keepRecentBlocks']), [EXTRAS_MODULE, 'assistExtractorKinds', DEFAULT_KINDS], [EXTRAS_MODULE, ASSIST_SETTING.repair, ASSIST_DEFAULTS[ASSIST_SETTING.repair]]],
    features: [FALLBACK],
  }),
};

// A setting goes back to its default by clearing the reader's stored value (`writes.settings.clear`), so it is no longer the reader's own choice:
// a default that changes later reaches it, and a rule that keeps an older reply on the values the reader chose (the checks' rank bonus) does not take
// the reset for a choice. A writer with no clear stores the default instead.
const putBack = (settings, id, name, value) => (typeof settings?.clear === 'function' ? settings.clear(id, name) : settings?.set?.(id, name, value));

/**
 * `settings.action` { key: 'settings.reset', value: 'Reset <page> to defaults' } for World and time, Cast and names, Story, Pulse and checks, Chat extras, Connections and calls, Look or Budgets
 * clears that page's stored settings through `writes` (their defaults apply again); `features()` is the feature list (each switch goes back to its `default`, on unless it says false).
 * → { ok: true } or { ok: false, … }. Any other command is not one of these resets: returns null.
 */
export function resetCommand(type, payload, writes = null, features = () => []) {
  const page = type === 'settings.action' && payload?.key === 'settings.reset' ? PAGES[payload.value] : null;
  if (!page) return null;
  const { settings, features: switches } = page();
  const list = features() ?? [];
  const failed = settings.some(([id, name, value]) => value === undefined || putBack(writes?.settings, id, name, value) === undefined)
    || switches.some(id => writes?.features?.set?.(id, list.find(f => f?.id === id)?.default !== false) === undefined);
  return failed ? { ok: false, code: 'FAILED', message: 'That page was not reset.' } : { ok: true };
}
