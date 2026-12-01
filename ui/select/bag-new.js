// The stacks the head reply added to the Bag: reply.changes words each item line as "+2 Name", so the lines are matched to the rows of
// inventory.bagGroups by name (any row of any group, container or place).

const named = (node, out) => {
  if (Array.isArray(node)) { for (const x of node) named(x, out); return out; }
  if (node === null || typeof node !== 'object') return out;
  if (typeof node.stack === 'string' && typeof node.name === 'string') out.push(node);
  for (const value of Object.values(node)) if (value && typeof value === 'object') named(value, out);
  return out;
};

/** `changes` = the reply.changes answer; `bags` = the inventory.bagGroups answer → the stacks of the rows that an added-item line names ([] with none). */
export function newStacksOf(changes, bags) {
  const lines = Array.isArray(changes?.lines) ? changes.lines : [];
  const added = new Set(lines.filter(l => l?.glyph === 'item' && typeof l.line === 'string' && l.line.startsWith('+')).map(l => l.line.replace(/^\+\d+\s+/u, '').trim().toLowerCase()));
  if (!added.size) return [];
  return named(bags, []).filter(row => added.has(row.name.trim().toLowerCase())).map(row => row.stack);
}
