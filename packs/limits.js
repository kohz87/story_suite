// Size limits and fixed word lists for packs (SPEC §9). One place, so the docs, the
// validator and the tests agree. Limits are generous for hand-made packs and small enough
// that a pack kept in settings.json (saved on every settings change) stays cheap.
// Public face: re-exports its parts.

export { LIMITS, RECORD_LIMITS, CONTENT_KINDS, OPTIONAL_KINDS } from './limits-parts/core.js';
export { YOU_FIELDS, YOU_RANK_FIELDS, YOU_RANK_LABEL_MAX, HOST_CAPABILITIES } from './limits-parts/host.js';
export { PACK_FIELDS, ECONOMY_FIELDS, ECONOMY_LIMITS, START_FIELDS } from './limits-parts/pack-fields.js';
export { ITEM_KINDS, RARITIES, ITEM_FIELDS, STAT_NAME } from './limits-parts/items.js';
export { ITEM_CARRY, ITEM_BONUS, ITEM_SOAK, ITEM_WEIGHT } from './limits-parts/item-bounds.js';
export { EVENT_FIELDS, EVENT_LIMITS } from './limits-parts/events.js';
export { SKILL_FIELDS, SKILL_TYPES, SKILL_TARGETS } from './limits-parts/skills.js';
export { PLACE_FIELDS, ROUTE_FIELDS } from './limits-parts/map.js';
export { TERM_SEPARATORS } from './limits-parts/term-separators.js';
export { NAMES_FIELDS, NAMES_LIMITS } from './limits-parts/names.js';
export { MARKET_FIELDS, MARKET_LIMITS, MARKET_WORD } from './limits-parts/markets.js';
export { STATIONS } from './limits-parts/recipes.js';
export { DEFAULT_CRAFTS } from './limits-parts/crafts.js';
export { METER_PRESET_FIELDS, METER_FIELDS, METER_STAGE_FIELDS, METER_LIMITS } from './limits-parts/meters.js';
export { LEAN_RPG_FIELDS, SKILL_SET_FIELDS, SKILL_SET_SKILL_FIELDS, LEAN_RPG_LIMITS } from './limits-parts/rpg-skill-sets.js';
export { RPG_RANK_FIELDS, RPG_RANK_LIMITS, RPG_PLAYER_RANK_FIELDS, RPG_PLAYER_RANK_LIMITS } from './limits-parts/rpg-ranks.js';
export { RPG_FORMULAS } from './limits-parts/rpg-rules.js';
export { CAST_FIELDS, CAST_START_FIELDS, CAST_SECRET_FIELDS, CAST_LIMITS } from './limits-parts/cast.js';
export { CAST_SKILL_FIELDS, CAST_SKILL_STATS, CAST_SKILL_USES, CAST_SKILL_TYPES } from './limits-parts/cast-skills.js';
export { CAST_SKILL_RANK_WORDS, CAST_BEHAVIOUR_LEVERS, CAST_BEHAVIOUR_LEVELS } from './limits-parts/cast-behaviour.js';
export { CAST_BUILT_IN_METERS, CAST_BUILT_IN_PRESETS, METER_RESERVED } from './limits-parts/cast-meters.js';
export { PORTRAIT_LIMITS, PORTRAIT_NAME } from './limits-parts/portraits.js';
export { ZIP_LIMITS } from './limits-parts/zip.js';
export { CALENDAR_FIELDS, CALENDAR_HOLIDAY_FIELDS, CALENDAR_START_FIELDS, CALENDAR_LIMITS } from './limits-parts/calendar.js';
export { WEATHER_FIELDS, WEATHER_SEASON_FIELDS, WEATHER_TABLE_FIELDS, WEATHER_LIMITS } from './limits-parts/weather.js';
export { RIPPLES_FIELDS, RIPPLES_POWER_FIELDS, RIPPLES_TIERS, RIPPLES_CAPS } from './limits-parts/ripples.js';
export { RIPPLES_LIMITS } from './limits-parts/ripples-limits.js';
export { SCREEN_FIELDS, TAB_ID, TAB_TITLE_MAX, MOUNTS } from './limits-parts/screens.js';
export { PACK_FORMAT } from './limits-parts/format.js';
export { PACK_KINDS, PACK_FIELDS_V4, CONTENT_KEYS, MOVED_TOP_FIELDS } from './limits-parts/kinds.js';
export { SKILL_TYPES_V1, SKILL_RANKS_V1, SKILL_USES_V1, SKILL_TYPE_ALIASES } from './limits-parts/skill-words.js';
export { FOE_FIELDS, FOE_TIERS, FOE_LIMITS } from './limits-parts/foes.js';
export { PLACE_CLASSES, ROUTE_CLASSES, STANDING, WORLD_LIMITS } from './limits-parts/world-classes.js';
export { EVENT_KINDS, EVENT_CERTAINTY, EVENT_REACH, WORLD_EVENT_FIELDS } from './limits-parts/world-events.js';
export { EFFECT_FIELDS, CAST_EFFECT_FIELDS, TEMPLATE_FIELDS, CONDITION_EFFECT_FIELDS } from './limits-parts/world-effects.js';
export { POWER_FIELDS, SCORE_FIELDS, REALM_FIELDS, LORE_FIELDS } from './limits-parts/world-records.js';
export { REGION_FIELDS } from './limits-parts/world-regions.js';
export { CLIMATES, REGION_FIELDS_V4, WORLD_START_FIELDS, RETIRED_CAST_FIELDS } from './limits-parts/world-climate.js';
export { START_GREETING_LIMITS } from './limits-parts/start-greetings.js';
export { LORE_LOGIC } from './limits-parts/world-lore.js';
export { WORLD_CAST_FIELDS, CAST_KINDS, TIE_TAGS, WORLD_CAST_LIMITS } from './limits-parts/world-cast.js';
export { PACK_ID, SLUG, SEMVER, COMMAND } from './limits-parts/ids.js';
export { DEF_ID, SCREEN_ID } from './limits-parts/refs.js';
export { GAME_CALENDAR_FIELDS, GAME_CALENDAR_LIMITS } from './limits-parts/game-calendar.js';
export { GAME_WEATHER_STYLES, GAME_WEATHER_TABLE_FIELDS, GAME_WEATHER_LIMITS } from './limits-parts/game-weather.js';
export { GAME_START_FIELDS, GAME_START_LIMITS, GAME_PACING_LIMITS } from './limits-parts/game-start.js';
export { GAME_RPG_FIELDS, RPG_PULL_FIELDS, RPG_PULL_LIMITS } from './limits-parts/game-rpg.js';
