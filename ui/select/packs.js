// Builds the Packs page from the engine's answers: `packs.list` (the installed packs) and `dataModules.setup` (every data module and whether this chat uses it).

import { addsLine } from '../../packs/panel.js';
import { DM_LIMITS } from '../../modules/data-modules/schema.js';
import { pairLines } from './packs-pair.js';
import { lorebookView } from './packs-lorebook.js';
import { cardRowState } from '../../packs/card-make/plan.js';
import { selectPackRows } from './packs-rows.js';
import { selectCustomData } from './custom-data.js';
import { shownInYou } from './tracker-groups.js';

const list = value => (Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []);
const text = value => (typeof value === 'string' ? value.trim() : '');
const definitionOf = row => row.pinnedDefinition ?? row.definition;

const countWord = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// "an 8-month calendar" (the mock's words); "a calendar" for the twelve real months, or when the count is not known.
const calendarWord = (months, real) => (!real && Number.isInteger(months) && months > 0 ? `${/^(8|11|18)/.test(String(months)) ? 'an' : 'a'} ${months}-month calendar` : 'a calendar');
// An add-on pack's line: its data modules by name ("Reputation data module"), as the mock draws it.
const addOnLine = pack => { const names = pack.has?.modules ?? []; return names.length ? `${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]} data module${names.length > 1 ? 's' : ''}` : summary(pack); };

// What a world or game pack holds, in the page's words, joined by " · " (the mock's lines); the counts come from the list rows.
function summary(pack) {
  const c = pack.counts ?? {};
  if (pack.kind === 'world') return [c.cast && `${c.cast} cast`, c.places && countWord(c.places, 'place', 'places'), c.routes && countWord(c.routes, 'route', 'routes'), c.worldEvents && countWord(c.worldEvents, 'world event', 'world events'), c.lore && countWord(c.lore, 'lore entry', 'lore entries')].filter(Boolean).join(' · ') || 'no content';
  const coins = (pack.extras ?? []).find(word => /coins?$/.test(word));
  const parts = [(pack.extras ?? []).includes('a calendar') && calendarWord(pack.has?.months, pack.has?.realMonths === true), coins, (pack.extras ?? []).some(word => /weather table/.test(word)) && 'weather', pack.has?.rank && 'rank', pack.hasStart && 'your start', c.names && 'names', c.dataModules && countWord(c.dataModules, 'data module', 'data modules'), c.meterPresets && countWord(c.meterPresets, 'meter preset', 'meter presets')];
  return parts.filter(Boolean).join(' · ') || 'no content';
}

// What a pack's row says under its name, and why it cannot be used. A format 3 entry stored before format 4 is refused, never read (pack-format-4.md §7).
function facts(pack) {
  if (pack.problem && /reads format 4 only/.test(pack.problem)) return { detail: 'Old format: remove it or convert it', problem: pack.problem };
  const problem = pack.problem ? `Not usable: ${pack.problem}` : null;
  if (pack.kind) return { detail: pack.addOn ? `offered in every chat · ${addOnLine(pack)}` : summary(pack), problem };
  const missing = !pack.problem && pack.missing?.length ? `Needs ${pack.missing.join(', ')}; its content is offered but those parts will not use it.` : '';
  return { detail: [addsLine(pack), pack.author ? `by ${pack.author}` : '', missing].filter(Boolean).join(' · '), problem };
}

// One installed pack as the page's row. `use`: 'pick' (a world or game: one in use at a time), 'switch' (an older pack: on or off) or null (an add-on, always on; a pack that cannot be used).
function packRow(pack, lorebook) {
  const [row] = selectPackRows([pack]);
  const { detail, problem } = facts(pack);
  const pick = pack.kind && !pack.addOn;
  const book = pack.kind && !pack.addOn ? list(lorebook).find(item => item.id === text(pack.id)) : null;
  return {
    ...row, detail, problem,
    inUse: pick ? pack.enabled === true : false,
    use: problem ? null : pick ? 'pick' : pack.kind ? null : 'switch',
    // (a world pack with lore carries its lorebook row: Create, Update or Up to date, and the Use with this character tick; every world pack the card row)
    ...(book ? { lorebook: lorebookView(book) } : {}),
    ...(pack.kind === 'world' && !pack.addOn ? { card: { id: text(pack.id), ...cardRowState(pack) } } : {}),
  };
}

/** The suggestion, the pair's problems and the two names, or null when no format 4 pack is installed. */
function selectPairing(rows, pairing) {
  if (!rows.some(row => row.kind)) return null;
  const info = pairing && typeof pairing === 'object' ? pairing : {};
  const wanted = info.recommends ?? null;
  return {
    worldName: text(info.world?.name),
    gameName: text(info.game?.name) || 'Built-in',
    suggest: wanted && !wanted.selected ? { id: text(wanted.id), game: text(wanted.name), installed: wanted.installed === true } : null,
    lines: pairLines(info),
  };
}

// This chat's data modules as Custom data items. (The RPG's own blocks — Character, Skills, Foes, its rules — are data modules too, but the RPG owns them.)
function trackerItems(rows, names, inYou) {
  return rows.map(row => {
    const definition = definitionOf(row);
    const fields = Object.keys(definition?.state ?? {}).length;
    const own = row.packId === 'chat';
    const pinned = row.pinned === true;
    return {
      id: text(row.module),
      name: text(definition?.name) || text(row.module),
      desc: [pinned ? `${fields} field${fields === 1 ? '' : 's'}` : '', pinned && definition && shownInYou(row, definition, inYou) ? 'shown in You' : '', !pinned && row.available === false ? text(row.reason) : ''].filter(Boolean).join(' · '),
      on: pinned,
      source: own ? 'own' : 'pack',
      from: own ? 'your own' : `from ${names[text(row.packId)] || text(row.packId) || 'a pack'}`,
      blocked: !pinned && row.available === false,
      packUpdated: pinned && row.status === 'Migration available',
      migrateTo: row.status === 'Migration available' && !own ? text(row.packVersion) : '',
    };
  });
}

/**
 * `answers` = { list: packs.list, setup: dataModules.setup, pairing, inYou (this chat's Show in You switches for pack trackers), lorebook (the world packs' lorebook rows, packs-lorebook.js) }. → the contract's `packs`:
 * `rows` (one per installed pack, packs-rows.js), `pairing` (format 4 only) and `trackers` (custom-data.js: this chat's data modules, each with its switch).
 */
export function selectPacks(answers) {
  const a = answers && typeof answers === 'object' ? answers : {};
  const setup = list(a.setup);
  const roleOf = row => text(definitionOf(row)?.role);
  const rpgOwned = setup.filter(row => row.pinned === true && roleOf(row)).map(row => text(definitionOf(row)?.name) || text(row.module));
  const packs = list(a.list);
  const names = Object.fromEntries(packs.map(pack => [text(pack.id), text(pack.name)]));
  const pairing = selectPairing(packs, a.pairing);
  return {
    rows: packs.map(pack => packRow(pack, a.lorebook)),
    ...(pairing ? { pairing } : {}),
    trackers: {
      ...selectCustomData(trackerItems(setup.filter(row => !roleOf(row)), names, a.inYou), DM_LIMITS.pins),
      ...(rpgOwned.length ? { rpgOwned } : {}),
    },
  };
}
