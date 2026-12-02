// The Bag tab's view-model from inventory.bagGroups ({ carried, equipment, left }). Carried: a container is a folding group whose items are its rows
// (only a container inside it folds again); the loose items at the root are grouped by kind. Equipment: "You" (your worn items) and each person with
// keepsakes. Left: one group per place. Rows keep stack, name, qty, desc and `isNew` (the stack the head reply changed). Pure.

const KIND_NAME = Object.freeze({ quest: 'Quest', equipment: 'Gear', consumable: 'Food', supply: 'Supplies', material: 'Materials', goods: 'Goods', money: 'Money' });

const isArray = value => Array.isArray(value);
const rowOf = (row, news) => ({
  stack: String(row.stack), name: String(row.name ?? ''), qty: Number.isSafeInteger(row.qty) ? row.qty : 1,
  desc: typeof row.desc === 'string' ? row.desc : '', isNew: news.has(String(row.stack)),
});

// A Carried node: a container (type 'box': its items as `rows`, the containers inside it as `groups`), a category of loose items (type 'path': its rows, its deeper levels as `groups`) or a kind (type 'kind').
function carriedNode(node, news) {
  if (node.type === 'container') {
    const rows = [];
    const groups = [];
    for (const child of isArray(node.groups) ? node.groups : []) {
      if (child.type === 'container') groups.push(carriedNode(child, news));
      else rows.push(...child.rows.map(row => rowOf(row, news)));
    }
    return { type: 'box', key: `c-${node.row.stack}`, title: String(node.row.name), count: rows.length + countNodes(groups), line: rowOf(node.row, news), rows, groups };
  }
  if (node.type === 'path') {
    const rows = (isArray(node.rows) ? node.rows : []).map(row => rowOf(row, news));
    const groups = (isArray(node.groups) ? node.groups : []).map(child => carriedNode(child, news));
    return { type: 'path', key: `k-${node.key}`, title: String(node.name ?? ''), count: rows.length + countNodes(groups), rows, groups };
  }
  const rows = (isArray(node.rows) ? node.rows : []).map(row => rowOf(row, news));
  return { type: 'kind', key: `k-${node.kind}`, title: KIND_NAME[node.kind] ?? String(node.kind), count: rows.length, rows };
}

// How many items the Carried groups hold, all the way down (a container's own line is its title, not counted).
function countNodes(nodes) {
  return nodes.reduce((sum, node) => sum + node.count, 0);
}

// The Equipment groups: "You" first (worn rows), then the people with keepsakes (type 'people').
function equipmentNode(group, news) {
  if (group.id === 'you') {
    const rows = (isArray(group.items) ? group.items : []).map(row => rowOf(row, news));
    return { type: 'worn', key: 'you', title: 'You', count: rows.length, rows };
  }
  const keepsakes = (isArray(group.keepsakes) ? group.keepsakes : []).map(entry => ({ name: String(entry.name ?? ''), description: String(entry.description ?? '') }));
  return { type: 'people', key: `p-${group.id}`, title: String(group.name ?? ''), person: String(group.id), count: keepsakes.length, keepsakes };
}

/**
 * The Bag's view-model: `{ carried: { title, count, groups }, equipment: { title, count, groups }, left: [{ type: 'place', key, title, count, rows }] }`.
 * `bags` is inventory.bagGroups' answer (null when it did not answer: the groups are empty). `newStacks` are the stacks the head reply added or changed
 * (reply.changes' items), which the rows mark `isNew`.
 */
export function bagView(bags, { newStacks = [] } = {}) {
  const news = new Set((isArray(newStacks) ? newStacks : []).map(String));
  const carried = (isArray(bags?.carried) ? bags.carried : []).map(node => carriedNode(node, news));
  const equipment = (isArray(bags?.equipment) ? bags.equipment : []).map(group => equipmentNode(group, news));
  const left = (isArray(bags?.left) ? bags.left : []).map(place => {
    const rows = (isArray(place.items) ? place.items : []).map(row => rowOf(row, news));
    return { type: 'place', key: `l-${place.place}`, title: `Left at ${place.place}`, count: rows.length, rows };
  });
  return {
    carried: { title: 'Carried', count: countNodes(carried), groups: carried },
    equipment: { title: 'Equipment', count: equipment.reduce((sum, node) => sum + node.count, 0), groups: equipment },
    left,
  };
}
