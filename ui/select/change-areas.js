// Groups one reply's change lines (replyLines' shape) for the Changes section: the applied lines by area in a fixed order, the folded section's
// chips, and the "Not used" lines with the reason each was skipped.

const FIXED = Object.freeze(['Time', 'Place', 'Money', 'Bag', 'People', 'Journal', 'Skills']);
// The glyphs `reply.changes` sends. A `note` is a module's own line, filed under that module's name.
const AREA_OF = Object.freeze({ clock: 'Time', road: 'Place', coin: 'Money', item: 'Bag', people: 'People', quest: 'Journal', 'quest-done': 'Journal', up: 'Skills' });
// Module ids whose name is not their words capitalised; the core's own id names nothing a reader knows.
const MODULE_NAMES = Object.freeze({ 'story-block': 'Other', people: 'NPC State', 'npc-state': 'NPC State', 'text-rpg': 'Text RPG' });
const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');
const list = value => (Array.isArray(value) ? value.filter(isRec) : []);
const CHIPS_MAX = 4;

const moduleName = id => MODULE_NAMES[id] ?? (id.split(/[-_.]+/u).filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1)).join(' ') || 'Other');
const areaFor = row => AREA_OF[text(row.glyph)] ?? (text(row.glyph) === 'note' ? moduleName(text(row.from)) : 'Other');

// The applied rows with words → [[area, rows]]: the fixed areas, then the modules' own as they come, Other last.
function grouped(lines) {
  const groups = new Map(FIXED.map(area => [area, []]));
  for (const row of list(lines)) {
    if (row.applied === false || !text(row.line)) continue;
    const area = areaFor(row);
    if (!groups.has(area)) groups.set(area, []);
    groups.get(area).push(row);
  }
  const other = groups.get('Other');
  if (other) { groups.delete('Other'); groups.set('Other', other); }
  return [...groups].filter(([, rows]) => rows.length);
}

/** Applied lines (a held-back feeling move stays here, flagged) → [{ area, lines: [{ line, detail, held, assist }] }] in area order, empty areas left out. */
export function changeAreasOf(lines) {
  return grouped(lines).map(([area, rows]) => ({ area, lines: rows.map(row => ({ line: text(row.line), detail: text(row.detail) || null, held: row.held === true, assist: row.assist === true })) }));
}

/** The lines not applied → [{ line, reason }]; the reason is the detail the line came with, or "not applied" when it came with none. */
export function notUsedOf(lines) {
  return list(lines).filter(row => row.applied === false && text(row.line)).map(row => ({ line: text(row.line), reason: text(row.detail) || 'not applied' }));
}

// A feeling move reads "Name: meter before → after". It is for the worse when it falls, and for tension (NPC State's warning meter) when it rises.
const worse = word => {
  const move = /:\s(\S.*?)\s(-?\d+) → (-?\d+)$/u.exec(word);
  if (!move) return false;
  const by = Number(move[3]) - Number(move[2]);
  return move[1].toLowerCase() === 'tension' ? by > 0 : by < 0;
};

function chipOf(row) {
  const word = text(row.line);
  if (row.held === true) return { tone: 'plain', text: word };
  // (an open quest or lead is amber and points on: it is what comes next)
  if (row.glyph === 'quest') return { tone: 'warn', text: `${word} ›` };
  return { tone: /^[−-]/u.test(word) || (row.glyph === 'people' && worse(word)) ? 'bad' : 'good', text: word };
}

/**
 * The folded section's chips: at most four applied lines, one from each area (in area order) before a second from any; the time's only when nothing
 * else changed (the card shows the time). Each is { tone, text }: a minus or a feeling turning for the worse red, a held-back move neutral, an open quest's
 * amber with a "›", the rest green. A reply with no applied line gives [].
 */
export function changeChipsOf(lines) {
  const all = grouped(lines);
  const other = all.filter(([area]) => area !== 'Time');
  const ranked = (other.length ? other : all).flatMap(([, rows], area) => rows.map((row, turn) => ({ row, turn, area })));
  ranked.sort((a, b) => a.turn - b.turn || a.area - b.area);
  return ranked.slice(0, CHIPS_MAX).map(entry => chipOf(entry.row));
}
