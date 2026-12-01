// The Bag tab's view-model from inventory.bagGroups ({ carried, equipment, left }): folding groups up to three levels deep, each with its count.
// Carried: containers (a folding group with what is inside, nested) and the loose items by kind. Equipment: "You" (your worn items) and each person
// with keepsakes. Left: one group per place. Rows keep stack, name, qty and desc. Pure.

const KIND_NAME = Object.freeze({ quest: 'Quest', equipment: 'Gear', consumable: 'Use', supply: 'Supplies', material: 'Materials', goods: 'Goods', money: 'Money' });

const rowOf = row => ({ stack: String(row.stack), name: String(row.name ?? ''), qty: Number.isSafeInteger(row.qty) ? row.qty : 1, desc: typeof row.desc === 'string' ? row.desc : '' });
const isArray = value => Array.isArray(value);

// How many items a Carried node holds, all the way down (a container's own row is not counted: it is the group's title).
function countNodes(nodes) {
  return nodes.reduce((sum, node) => sum + (node.type === 'box' ? countNodes(node.groups) : node.rows.length), 0);
}

// One Carried node: a container with something inside (type 'box', its own line first, then what it holds) or a kind (type 'kind').
function carriedNode(node) {
  if (node.type === 'container') {
    const groups = node.groups.map(carriedNode);
    return { type: 'box', key: `c-${node.row.stack}`, title: String(node.row.name), count: countNodes(groups), line: rowOf(node.row), groups };
  }
  const rows = (isArray(node.rows) ? node.rows : []).map(rowOf);
  return { type: 'kind', key: `k-${node.kind}`, title: KIND_NAME[node.kind] ?? String(node.kind), count: rows.length, rows };
}

// The Equipment groups: "You" first (worn rows), then the people with keepsakes (type 'people').
function equipmentNode(group) {
  if (group.id === 'you') {
    const rows = (isArray(group.items) ? group.items : []).map(rowOf);
    return { type: 'worn', key: 'you', title: 'You', count: rows.length, rows };
  }
  const keepsakes = (isArray(group.keepsakes) ? group.keepsakes : []).map(entry => ({ name: String(entry.name ?? ''), description: String(entry.description ?? '') }));
  return { type: 'people', key: `p-${group.id}`, title: String(group.name ?? ''), person: String(group.id), count: keepsakes.length, keepsakes };
}

/**
 * The Bag's view-model: `{ carried: { title, count, groups }, equipment: { title, count, groups }, left: [{ type: 'place', key, title, count, rows }] }`.
 * `groups` are the nodes described above; `count` is the number of items (or keepsakes) under each group. `bags` is inventory.bagGroups' answer; null
 * when it did not answer (the three groups are then empty).
 */
export function bagView(bags) {
  const carried = (isArray(bags?.carried) ? bags.carried : []).map(carriedNode);
  const equipment = (isArray(bags?.equipment) ? bags.equipment : []).map(equipmentNode);
  const left = (isArray(bags?.left) ? bags.left : []).map(place => {
    const rows = (isArray(place.items) ? place.items : []).map(rowOf);
    return { type: 'place', key: `l-${place.place}`, title: `Left at ${place.place}`, count: rows.length, rows };
  });
  const equipmentCount = equipment.reduce((sum, node) => sum + node.count, 0);
  return {
    carried: { title: 'Carried', count: countNodes(carried), groups: carried },
    equipment: { title: 'Equipment', count: equipmentCount, groups: equipment },
    left,
  };
}
