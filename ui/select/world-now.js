// The Here and now lines for the World tab: world-state lines when the view-model gives them, else the conditions in force here, read as words.

/** Lines as [{ head, text }]: `lines` when given, else each condition row (its name in words, then what it means). Empty when none. */
export function nowLines(conditions, lines = null) {
  if (Array.isArray(lines)) {
    return lines.filter(line => line && line.head && line.text).map(line => ({ head: String(line.head), text: String(line.text) }));
  }
  const rows = Array.isArray(conditions?.rows) ? conditions.rows : [];
  return rows.map(row => ({
    head: String(row.name ?? '').replace(/[-_]+/g, ' ').trim(),
    text: String(row.means || row.ref || '').trim(),
  })).filter(line => line.head);
}
