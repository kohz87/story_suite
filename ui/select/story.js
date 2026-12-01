// Turns recorded Director and data-module query answers into the `story` view-model: the World pulse and this chat's trackers (gaps come back null, empty or false).

// Reads: pulse.view (SD/screens/director.js:128), dataModules.setup (SB/data-modules/part/factory.js:60), dataModules.view (SB/data-modules/part/views.js:51). `read(name, args)` returns the recorded answer, or null/undefined when the query is absent.

import { BLOCK_STARTERS } from '../../modules/data-modules/block-starters.js';

const MODES = ['off', 'quiet', 'lively'];
const list = value => (Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []);
const text = value => (typeof value === 'string' ? value.trim() : '');
const number = value => (Number.isFinite(value) ? value : 0);

// A pulse line begins with its own kind ("mundane interruption (noticed): the narrator invents it") that the row's title already says:
// shown once, "the narrator invents it · noticed".
function afterKind(kind, line) {
  const words = text(kind).toLowerCase();
  const said = text(line);
  if (!words || !said.toLowerCase().startsWith(words)) return said;
  const rest = /^\s*(?:\(([^)]*)\))?\s*:?\s*([\s\S]*)$/.exec(said.slice(words.length));
  return rest?.[2] ? `${rest[2]}${rest[1] ? ` · ${rest[1]}` : ''}` : said;
}

function pulseOf(view, shown) {
  if (!view || typeof view !== 'object') return { mode: 'off', quiet: false, latest: null, recent: [] };
  const now = view.now && typeof view.now === 'object' ? view.now : null;
  const quiet = view.quiet === true;
  const roll = now && !now.skipped && Number.isFinite(Number(now.die)) ? Number(now.die) : null;
  return {
    mode: MODES.includes(view.mode) ? view.mode : 'lively',
    quiet,
    latest: now && !quiet ? { roll, kind: shown ? text(now.label) || null : null, cause: shown ? text(now.effect) || afterKind(now.label, now.text) || null : null } : null,
    recent: list(view.recent).map(row => {
      const skipped = row.skipped === true;
      const open = shown || skipped;
      return {
        skipped,
        at: Number.isInteger(row.at) && row.at >= 0 ? row.at : null,
        roll: skipped || row.die === undefined || row.die === null ? null : String(row.die),
        kind: open ? text(row.label) : 'Rolled',
        text: open ? afterKind(row.label, row.text) : '',
        effect: shown ? text(row.effect) || null : null,
      };
    }),
  };
}

// One chat-scope module's fields (dataModules.view → { chat: { name: value } }; the types are the block's `state`): an int with a max is a bar.
// `key` is the field's name for dm.set; `edit` says how Edit changes it by hand (number, text or choice), none for a locked, list or map field.
function editOf(spec, value) {
  if (spec.edit === false || spec.list === true) return null;
  if (spec.type === 'int' && Number.isFinite(value)) return { edit: 'number', min: Number.isFinite(spec.min) ? spec.min : 0, max: Number.isFinite(spec.max) ? spec.max : null };
  if (spec.type === 'text' && typeof value === 'string') return { edit: 'text', max: Number.isFinite(spec.max) ? spec.max : null };
  if (spec.type === 'enum' && Array.isArray(spec.values) && spec.values.includes(value)) return { edit: 'choice', options: spec.values.map(String) };
  return null;
}

// A record value (standing by faction, fame by region) as one line: the entries that are not 0, "highmark +2 · guild 1", or "all 0"; a list as its items (owner, 20 Nov: it showed [object Object]).
function recordWords(value) {
  if (Array.isArray(value)) return value.map(item => (item && typeof item === 'object' ? recordWords(item) : String(item))).join(', ') || 'none';
  const rows = Object.entries(value).filter(([, v]) => v !== null && v !== undefined && v !== 0 && v !== '' && v !== false);
  if (!rows.length) return 'all 0';
  return rows.map(([k, v]) => `${k} ${v && typeof v === 'object' ? recordWords(v) : v}`).join(' · ');
}

function fieldsOf(definition, view) {
  const state = definition?.state ?? {};
  return Object.entries(view?.chat ?? {}).map(([key, value]) => {
    const spec = state[key] && typeof state[key] === 'object' ? state[key] : {};
    const label = text(spec.label) || key;
    if (value && typeof value === 'object') return { label, key, value: recordWords(value), kind: 'text' };
    const shown = spec.names && Object.hasOwn(spec.names, String(value)) ? spec.names[String(value)] : String(value);
    const edit = editOf(spec, value);
    const base = { label, key, value: shown, ...(edit ? { raw: String(value), ...edit } : {}) };
    if (spec.type === 'int' && Number.isFinite(value) && Number.isFinite(spec.max)) {
      const min = Number.isFinite(spec.min) ? spec.min : 0;
      const pct = spec.max > min ? Math.round(((value - min) / (spec.max - min)) * 100) : 0;
      return { ...base, kind: 'bar', pct: Math.max(0, Math.min(100, pct)) };
    }
    return { ...base, kind: typeof value === 'number' ? 'number' : 'text' };
  });
}

// Pinned chat blocks only. The active (pinned) definition is the one in force; `show.card` is Show on Now. A block with no field to draw is counted as hidden.
// The RPG's own blocks (a definition with a `role`: Character, Skills, Foes, its rules) are not trackers: Party and the fight board show them.
function trackersOf(read) {
  const trackers = [];
  let hidden = 0;
  for (const row of list(read('dataModules.setup', {})).filter(r => r.pinned === true)) {
    const definition = row.pinnedDefinition ?? row.definition;
    if (text(definition?.role)) continue;
    const view = definition?.scope === 'chat' ? read('dataModules.view', { module: row.module }) : null;
    const fields = fieldsOf(definition, view);
    if (!fields.length) { hidden += 1; continue; }
    trackers.push({ id: text(row.module), name: text(definition?.name) || text(row.module), showOnNow: Boolean(definition?.show?.card), removable: row.packId === 'chat', fields });
  }
  return { trackers, trackersHidden: hidden };
}

// The plan opens from this chat's own pref (the game screen's Story page writes it); its arcs, threads and off-screen plans are ui/select/game-story.js's.
export function selectStory(read, opts = {}) {
  const shown = opts.planShown === true;
  return {
    plan: { shown, off: opts.directorOn === false },
    pulse: pulseOf(read('pulse.view', {}), shown),
    ...trackersOf(read),
    trackerTemplates: BLOCK_STARTERS.map(({ id, name, about }) => ({ id, name, about })),
  };
}
