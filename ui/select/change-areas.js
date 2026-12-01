// Groups one reply's change lines (replyLines' shape) for the Changes section: the applied lines by area in a fixed order, the folded section's
// chips, and the "Not used" lines with the reason each was skipped.

const AREAS = Object.freeze(['Time', 'Money', 'Bag', 'People', 'Journal', 'Skills', 'Other']);
const AREA_OF = Object.freeze({ clock: 'Time', road: 'Time', coin: 'Money', item: 'Bag', people: 'People', heart: 'People', quest: 'Journal', note: 'Journal', news: 'Journal', up: 'Skills' });
const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');
const list = value => (Array.isArray(value) ? value.filter(isRec) : []);
const CHIPS_MAX = 4;

/** Applied lines (a held-back feeling move stays here, flagged) → [{ area, lines: [{ line, detail, held, assist }] }] in the fixed area order, empty areas left out. */
export function changeAreasOf(lines) {
  const groups = new Map(AREAS.map(area => [area, []]));
  for (const row of list(lines)) {
    if (row.applied === false || !text(row.line)) continue;
    const area = AREA_OF[text(row.glyph)] ?? 'Other';
    groups.get(area).push({ line: text(row.line), detail: text(row.detail) || null, held: row.held === true, assist: row.assist === true });
  }
  return AREAS.filter(area => groups.get(area).length).map(area => ({ area, lines: groups.get(area) }));
}

/** The lines not applied → [{ line, reason }]; the reason is the detail the line came with, or "not applied" when it came with none. */
export function notUsedOf(lines) {
  return list(lines).filter(row => row.applied === false && text(row.line)).map(row => ({ line: text(row.line), reason: text(row.detail) || 'not applied' }));
}

/**
 * The folded section's chips: the applied lines (the time's only when nothing else changed: the card shows the time), at most four,
 * each { tone, text }: a minus (money or a stat going down) red, a held-back move
 * neutral, a quest's amber with a "›", the rest green. A reply with no applied line gives [].
 */
export function changeChipsOf(lines) {
  const applied = list(lines).filter(row => row.applied !== false && text(row.line));
  const other = applied.filter(row => row.glyph !== 'clock');
  return (other.length ? other : applied)
    .slice(0, CHIPS_MAX)
    .map(row => {
      const word = text(row.line);
      if (row.held === true) return { tone: 'plain', text: word };
      // (a quest or lead line is amber and points on: it is what comes next)
      if (row.glyph === 'quest') return { tone: 'warn', text: `${word} ›` };
      return { tone: /^[−-]/u.test(word) ? 'bad' : 'good', text: word };
    });
}
