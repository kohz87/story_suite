// The Here and now lines for the World tab: the world's conditions in force where you are, read as words.

const sentence = words => (words ? words[0].toLocaleUpperCase() + words.slice(1) : words);

/** Lines as [{ head, text }]: each condition row's name in words, in sentence case, then what it means. Empty when none. */
export function nowLines(conditions) {
  const rows = Array.isArray(conditions?.rows) ? conditions.rows : [];
  return rows.map(row => ({
    head: sentence(String(row.name ?? '').replace(/[-_]+/g, ' ').trim()),
    text: String(row.means || row.ref || '').trim(),
  })).filter(line => line.head);
}
