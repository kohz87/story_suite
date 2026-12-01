// The harness's Bag view-model: the mock's sample groups (bagView) plus a Spare dagger, and for each row an item for the Edit sheet (the old Bag fixture's
// piece with that row's name and stack, or the old fixture's own item where it has one).
import { bagFixture } from './bag.js';
import { bagGroupsAnswer } from './bag-groups.js';
import { bagView } from '../select/bag-groups.js';

const rowsOf = node => (Array.isArray(node) ? node.flatMap(rowsOf) : node && typeof node === 'object' ? [...(typeof node.stack === 'string' && typeof node.name === 'string' ? [node] : []), ...Object.values(node).flatMap(rowsOf)] : []);

/** `opts.rpg` as the other fixtures take it → { carried, equipment, left, items, rpg, givees }. */
export function bagTableFixture({ rpg } = {}) {
  const answer = bagGroupsAnswer();
  answer.carried.push({ type: 'kind', kind: 'equipment', rows: [{ stack: 'spare-dagger', name: 'Spare dagger', qty: 1, desc: '' }] });
  const old = bagFixture({ rpg });
  const spare = old.items[0];
  const items = rowsOf(answer).map(r => old.items.find(item => item.stack === r.stack) ?? { ...spare, stack: r.stack, name: r.name, qty: r.qty, pile: undefined });
  return { ...bagView(answer, { newStacks: ['oat'] }), items, rpg: old.rpg, givees: old.givees ?? [] };
}
