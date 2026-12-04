// The trackers model cut for each place it is drawn. You: only the trackers whose Show in You is on, a map listing only its keys away from 0
// (with the pack's words for them, "the ones you have met"), a group whose trackers show only their empty line folded. Story: every tracker
// with every key; a long map shows the keys away from 0 and the first ones at 0, the rest behind "+ 11 more regions at 0". Pure.

const LONG = 10;
const SHORT = 5;

const NONE = 'None moved from 0 yet.';

// A You copy of one part: a map keeps its rows away from 0 (none left: one line saying so).
function youPart(part) {
  if (part.type !== 'map') return part;
  const rows = part.rows.filter(row => row.value !== 0);
  return rows.length ? { ...part, rows, filtered: true } : { type: 'none', text: NONE };
}

const and = words => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0] ?? '');

// A tracker's short name for the hint, as the mock says it: "Standing with the powers" → "Standing", "Fame by region" → "Fame".
const SHORT_CUT = /\s+(?:with|by|of|in|for|at|on)\s+.*$/iu;
function shortNames(names) {
  const short = names.map(name => name.replace(SHORT_CUT, '') || name);
  return new Set(short).size === short.length ? short : names;
}

// The line under the You groups (the mock's): how they are grouped (only the groups that are a pack's tabs; your own trackers'
// group and a chat block's group are not), and which maps leave out their keys at 0 ('' with no group).
function youHint(groups, maps) {
  if (!groups.length) return '';
  const titles = groups.filter(group => group.packTab).map(group => group.title).filter(Boolean);
  const grouped = titles.length ? `Grouped the way the pack groups them (its ${and(titles)} tab${titles.length > 1 ? 's' : ''}).` : '';
  if (!maps.length) return grouped;
  const nouns = [...new Set(maps.map(t => t.noun || 'keys'))];
  const left = `${and(shortNames(maps.map(t => t.name)))} show${maps.length > 1 ? '' : 's'} only the ${and(nouns)} that have moved from 0; the Story page shows all of them.`;
  return grouped ? `${grouped} ${left}` : left;
}

/** `model` = selectPlayTrackers' answer → the same shape with the You cut and its `hint`; each group has `open` (false when it has only empty lines). */
export function trackersForYou(model = {}) {
  const groups = (model.groups ?? []).map(group => {
    const trackers = group.trackers.filter(t => t.showInYou).map(t => {
      const parts = t.parts.map(youPart);
      const known = parts.find(part => part.filtered && part.known)?.known ?? '';
      return { ...t, parts, note: known };
    });
    return { ...group, trackers, open: trackers.some(t => t.parts.some(part => part.type !== 'empty')) };
  }).filter(group => group.trackers.length);
  const maps = (model.groups ?? []).flatMap(group => group.trackers).filter(t => t.showInYou).flatMap(t => t.parts.filter(part => part.type === 'map').slice(0, 1).map(part => ({ name: t.name, noun: part.noun })));
  return { count: model.count ?? '', packs: model.packs ?? '', groups, hint: youHint(groups, maps) };
}

// A Story copy of one part: a map longer than ten keys shows its keys away from 0 and enough at 0 to make five, in the pack's order; `more` the rest.
function storyPart(part) {
  if (part.type !== 'map' || part.rows.length <= LONG) return part;
  const moved = part.rows.filter(row => row.value !== 0).length;
  let zeros = Math.max(0, SHORT - moved);
  const shown = [], hidden = [];
  for (const row of part.rows) {
    if (row.value !== 0 || zeros > 0) { if (row.value === 0) zeros -= 1; shown.push(row); } else hidden.push(row);
  }
  if (!hidden.length) return part;
  return { ...part, rows: shown, more: { rows: hidden, text: `+ ${hidden.length} more ${part.noun ? `${part.noun} ` : ''}at 0` } };
}

/** `model` = selectPlayTrackers' answer → every tracker, long maps folded; every group open. */
export function trackersForStory(model = {}) {
  const groups = (model.groups ?? []).map(group => ({ ...group, open: true, trackers: group.trackers.map(t => ({ ...t, parts: t.parts.map(storyPart) })) }));
  return { count: model.count ?? '', packs: model.packs ?? '', groups };
}
