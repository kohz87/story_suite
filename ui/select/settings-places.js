// Where each settings row is shown now: one Settings category, the Story page, or the Pulse and checks page. Every row has exactly one place (tests/ui/settings-categories/places.test.js).
// Rows are placed by their key when the key is listed here (the Director rows are split across three places); the rest by the view-model section they came from.

import { NUMBER_SCHEMA } from '../../modules/checks/numbers.js';

// The Story page: spoilers, what the Director does by itself (secrets, world news, background lives) and the Director's planner (what the planner writes next, when it plans, and how).
export const STORY_KEYS = new Set([
  'director.sceneSpoilers', 'director.hideBehind', 'director.tellSecrets', 'director.worldNews', 'director.lives',
  'director.when', 'director.autoAccept', 'director.genre', 'director.recent', 'director.maxTokens',
  'director.stallDays', 'director.lowThreads', 'director.note', 'director.keepNote',
]);

// The Pulse and checks page: the world pulse and the checks (default difficulty, feelings in social checks, the check numbers).
export const PULSE_KEYS = new Set([
  'director.pulse', 'director.pulseInvents', 'director.showUnderReply', 'director.defaultDc', 'director.social', 'director.socialScale', 'director.socialCap',
  ...Object.keys(NUMBER_SCHEMA).filter(field => field !== 'defaultDc').map(field => `director.check.${field}`),
]);

// Settings › Cast and names: the cast's size and the names and initiative rules.
export const CAST_KEYS = new Set([
  'director.faces', 'director.unmetDie', 'director.banned', 'director.suggestions', 'director.cooldown', 'director.elsewhere',
]);

// The view-model section (ui/select/settings.js `section(id, …)`) → the Settings category its rows draw in. `null`: the section's rows are
// placed by key (director) or not in Settings at all (packs: the Packs page).
const CATEGORY_OF_SECTION = {
  start: 'suite',
  look: 'look',
  people: 'people',
  bag: 'bag',
  world: 'world',
  director: null,
  money: 'money',
  extras: 'extras',
  models: 'models',
  packs: null,
  addons: 'addons',
  budgets: 'budgets',
  help: 'help',
  prompts: 'prompts',
};

/**
 * The place of one row: a Settings category id, 'story', 'pulse', 'cast' (Settings › Cast and names, the category 'cast') or null when nothing places it.
 * `row` = { key }, `sectionId` = the section it came from. A key in STORY_KEYS / PULSE_KEYS wins; a key in CAST_KEYS is 'cast'.
 */
export function placeOf(row, sectionId) {
  const key = String(row?.key ?? '');
  if (STORY_KEYS.has(key)) return 'story';
  if (PULSE_KEYS.has(key)) return 'pulse';
  if (CAST_KEYS.has(key)) return 'cast';
  // A plug-in module's own page is a category of its own (ui/select/plugin-pages.js names its id).
  if (String(sectionId).startsWith('plugin-')) return String(sectionId);
  if (!Object.prototype.hasOwnProperty.call(CATEGORY_OF_SECTION, sectionId)) return null;
  return CATEGORY_OF_SECTION[sectionId];
}
