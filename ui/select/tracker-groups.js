// Every tracker of this chat for play, grouped the way its pack groups them: a pack screen's `tab` is the group and its `tabTitle` the group's name
// (Reputation, Holding), in the screens' `order`. A tracker whose screens mount on the card only (the Guild's rank chip) is not a tracker here;
// a block this chat made, with no screen, joins its `show.into` group or "Your trackers". The RPG's own blocks (a `role`) are not trackers.

import { fieldsNodes, trackerParts } from './tracker-parts.js';

const OWN = Object.freeze({ key: 'own', title: 'Your trackers' });
const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const list = value => (Array.isArray(value) ? value.filter(isRec) : []);
const text = value => (typeof value === 'string' ? value.trim() : '');
const titled = key => key.replace(/[-_]+/gu, ' ').replace(/^./u, c => c.toUpperCase());

// The screen a tracker is drawn from in play: its first one that mounts on a tab; `cardOnly` when it has screens and all are the card's.
function playScreen(definition) {
  const screens = list(definition.screens);
  const tab = screens.find(screen => !Array.isArray(screen.mounts) || screen.mounts.includes('tab'));
  return { screen: tab ?? null, cardOnly: !tab && screens.length > 0 && screens.every(screen => Array.isArray(screen.mounts) && screen.mounts.includes('card')) };
}

/** Whether a tracker shows in You: never for one drawn on the card only; a chat block's own `show.card` (Show in You); a pack's from this chat's switch (`inYou[id]`), else on. */
export function shownInYou(row, definition, inYou = {}) {
  if (playScreen(definition).cardOnly) return false;
  if (row.packId === 'chat') return definition.show?.card === true;
  if (typeof inYou?.[row.module] === 'boolean') return inYou[row.module];
  return typeof definition.show?.card === 'boolean' ? definition.show.card : true;
}

// "3 from Frontier rules", or "2 from Frontier rules · 1 of your own"; `names` the packs' names.
function fromLine(trackers, names) {
  const counts = new Map();
  for (const t of trackers) counts.set(t.pack, (counts.get(t.pack) ?? 0) + 1);
  const parts = [...counts].map(([pack, n]) => (pack === 'chat' ? `${n} of your own` : `${n} from ${names.get(pack) || pack}`));
  return { count: parts.join(' · '), packs: [...counts.keys()].map(pack => (pack === 'chat' ? 'Your own' : names.get(pack) || pack)).join(' · ') };
}

/**
 * `read(name, args)` asks dataModules.setup, dataModules.view and packs.list; `opts.inYou` = this chat's Show in You switches for pack trackers ({ id: bool }).
 * → { count: "3 from Frontier rules", packs: "Frontier rules", groups: [{ key, title, packTab, trackers: [{ id, name, pack, showInYou, removable, parts }] }] }.
 */
export function selectPlayTrackers(read, opts = {}) {
  const packs = read('packs.list', {});
  const names = new Map(list(Array.isArray(packs) ? packs : packs?.rows).map(row => [text(row.id), text(row.name)]));
  const groups = new Map();
  const all = [];
  let pinOrder = 0;
  for (const row of list(read('dataModules.setup', {})).filter(r => r.pinned === true)) {
    const definition = row.pinnedDefinition ?? row.definition;
    if (!isRec(definition) || text(definition.role) || definition.scope !== 'chat') continue;
    const { screen, cardOnly } = playScreen(definition);
    if (cardOnly) continue;
    const chat = read('dataModules.view', { module: row.module })?.chat;
    const parts = trackerParts(definition, chat, screen ? fieldsNodes(screen.layout?.root) : []);
    if (!parts.length) continue;
    const key = text(screen?.tab) || text(definition.show?.into) || OWN.key;
    if (!groups.has(key)) groups.set(key, { key, title: '', packTab: false, order: Infinity, trackers: [] });
    const group = groups.get(key);
    group.title ||= text(screen?.tabTitle);
    group.packTab ||= Boolean(text(screen?.tab));
    const order = Number.isFinite(screen?.order) ? screen.order : Infinity;
    group.order = Math.min(group.order, order);
    const tracker = { id: text(row.module), name: text(screen?.title) || text(definition.name) || text(row.module), pack: text(row.packId), showInYou: shownInYou(row, definition, opts.inYou), removable: row.packId === 'chat', parts, order, pinOrder: pinOrder += 1 };
    group.trackers.push(tracker);
    all.push(tracker);
  }
  const sorted = [...groups.values()].sort((a, b) => a.order - b.order).map(group => ({
    key: group.key,
    title: group.title || (group.key === OWN.key ? OWN.title : titled(group.key)),
    packTab: group.packTab,
    trackers: group.trackers.sort((a, b) => a.order - b.order || a.pinOrder - b.pinOrder).map(({ order: _order, pinOrder: _pin, ...tracker }) => tracker),
  }));
  return { ...fromLine(all, names), groups: sorted };
}
