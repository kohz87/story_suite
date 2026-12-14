// One Save of the Bag's Edit as the commands it is sent as (owner, 14 Dec: deleting an old reply undid a whole refill because one line of it no longer fitted): what
// changes things you have is one `inventory.bagEdit`, and what is new and stands alone goes after it in ones of its own, by where it goes, so a
// replay that leaves one off keeps the others. Pure.

const NEW = 'new:';
const low = text => String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const full = value => (Array.isArray(value) ? value.length > 0 : value && typeof value === 'object' ? Object.values(value).some(full) : value !== undefined && value !== null);

/** `payload` (planBagText's) → the payloads to send, in order; a Save that is one thing stays the payload given. */
export function splitSave(payload) {
  const rows = payload?.table?.add ?? [];
  const bags = payload?.containers?.add ?? [];
  if (!rows.length && !bags.length) return [payload];
  // Things that must be saved together share a root: a new bag and what goes in it, a bag you have and what is put in it, a person's new things.
  const up = new Map();
  const root = id => { let at = id; while (up.has(at)) at = up.get(at); return at; };
  const join = (a, b) => { const [x, y] = [root(a), root(b)]; if (x !== y) up.set(x, y); };
  const fresh = new Set([...rows, ...bags].map(row => NEW + row.ref));
  const kept = new Set();
  const moves = payload.moves ?? [];
  for (const move of moves) {
    if (!fresh.has(move.stack) || move.to === 'give') kept.add(move.stack);
    if (move.container) join(move.stack, move.container);
    else if (move.mount) join(move.stack, `mount:${move.mount}`);
    else if (move.owner) join(move.stack, `owner:${move.owner}`);
    // (a container made in this Save by another row of it, or taken back: not one to stand alone)
    if (move.container?.startsWith(NEW) && !fresh.has(move.container)) kept.add(move.container);
  }
  for (const row of [...(payload.categories?.set ?? []), ...(payload.carriers?.set ?? []), ...(payload.containers?.rename ?? [])]) kept.add(row.stack);
  for (const id of payload.containers?.remove ?? []) kept.add(id);
  const main = new Set([...kept].map(root));
  const alone = new Set([...fresh].filter(id => !moves.some(move => move.stack === id && (move.container || move.mount || move.owner)) && !moves.some(move => move.container === id)));
  const partOf = id => (main.has(root(id)) ? 'main' : alone.has(id) ? 'loose' : root(id));
  const parts = new Map([['main', { ...payload, containers: { ...payload.containers, add: [] }, table: { ...payload.table, add: [] }, moves: [] }]]);
  const part = name => parts.get(name) ?? parts.set(name, { containers: { add: [] }, table: { add: [] }, moves: [] }).get(name);
  // (a name an earlier part makes is one more of it in a later one)
  const named = new Map();
  for (const bag of bags) part(partOf(NEW + bag.ref)).containers.add.push(bag);
  const order = rows.map(row => [partOf(NEW + row.ref), row]);
  for (const [name] of order) part(name);
  for (const name of parts.keys()) {
    for (const [, row] of order.filter(([at]) => at === name)) {
      const other = named.get(low(row.name));
      parts.get(name).table.add.push(other !== undefined && other !== name ? { ...row, more: true } : row);
      if (other === undefined) named.set(low(row.name), name);
    }
  }
  for (const move of moves) part(partOf(move.stack)).moves.push(move);
  const out = [...parts.values()].map(tidy).filter(full);
  return out.length > 1 ? out : [payload];
}

// A payload without its empty lists, as planBagText writes one.
function tidy(payload) {
  const table = payload.table ? { table: { add: payload.table.add ?? [], edit: payload.table.edit ?? [], delete: payload.table.delete ?? [] } } : {};
  const containers = Object.fromEntries(Object.entries(payload.containers ?? {}).filter(([, list]) => full(list)));
  const { table: _table, containers: _containers, moves, ...rest } = payload;
  return { ...rest, ...(full(containers) ? { containers } : {}), ...(full(table) ? table : {}), ...(full(moves) ? { moves } : {}) };
}
