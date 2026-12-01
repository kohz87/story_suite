// The Here and now lines for the World tab: the world's conditions in force where you are, read as words.

/** Lines as [{ head, text }]: each condition row's name in words, then what it means. Empty when none. */
export function nowLines(conditions) {
  const rows = Array.isArray(conditions?.rows) ? conditions.rows : [];
  return rows.map(row => ({
    head: String(row.name ?? '').replace(/[-_]+/g, ' ').trim(),
    text: String(row.means || row.ref || '').trim(),
  })).filter(line => line.head);
}
