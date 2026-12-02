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

/** `model` = selectPlayTrackers' answer → the same shape with the You cut; each group has `open` (false when it has only empty lines). */
export function trackersForYou(model = {}) {
  const groups = (model.groups ?? []).map(group => {
    const trackers = group.trackers.filter(t => t.showInYou).map(t => {
      const parts = t.parts.map(youPart);
      const known = parts.find(part => part.filtered && part.known)?.known ?? '';
      return { ...t, parts, note: known };
    });
    return { ...group, trackers, open: trackers.some(t => t.parts.some(part => part.type !== 'empty')) };
  }).filter(group => group.trackers.length);
  return { count: model.count ?? '', packs: model.packs ?? '', groups };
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
