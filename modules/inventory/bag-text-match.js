// Which line of the edited Bag text is which line of the text the window opened with (H20). The item lines are matched in three passes: the
// lines that read the same, in order (a longest common subsequence, under the same header where it can be: a line whose header changed still matches); then a line gone from one
// place and one of the same name come elsewhere (a move; one that reads the same first); then, between the same two matched lines and under the same header (or the header
// it was edited into: headerMap), the lines left over in order (a rename, a new count or note). What is left is deleted (start) or added
// (edited): a line deleted in one group and a new one written in another stay a delete and an add, so the new thing never takes the old
// one's kind, slot or stats. Pure over parseBagText's items.

const low = text => String(text ?? '').toLowerCase();
const same = item => `${low(item.name)}|${item.qty}|${item.note}`;

// The longest common subsequence of the key lists `keyA` and `keyB`: the index pairs, in order; of two as long, the one with more pairs `near(i, j)` holds for.
const LONG = 4096;
function common(keyA, keyB, near = () => false) {
  const worth = (i, j) => (near(i, j) ? LONG + 1 : LONG);
  const rows = keyA.length + 1;
  const cols = keyB.length + 1;
  const table = new Uint32Array(rows * cols);
  for (let i = keyA.length - 1; i >= 0; i -= 1) {
    for (let j = keyB.length - 1; j >= 0; j -= 1) {
      table[i * cols + j] = Math.max(keyA[i] === keyB[j] ? table[(i + 1) * cols + j + 1] + worth(i, j) : 0, table[(i + 1) * cols + j], table[i * cols + j + 1]);
    }
  }
  const out = [];
  for (let i = 0, j = 0; i < keyA.length && j < keyB.length;) {
    if (keyA[i] === keyB[j] && table[i * cols + j] === table[(i + 1) * cols + j + 1] + worth(i, j)) { out.push([i, j]); i += 1; j += 1; }
    else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) i += 1;
    else j += 1;
  }
  return out;
}

// (how many of `used` come before each index of a list `length` long that is not in `used`)
function stretch(used, length) {
  const out = [];
  let seen = 0;
  for (let n = 0; n < length; n += 1) { if (used.has(n)) seen += 1; else out[n] = seen; }
  return out;
}

const unique = list => [...new Set(list)];

// Which header of the edited text each header of the start text became → Map(start key → edited key). A key in both is itself; a start
// header gone from the text and a new one are the same header edited in place only when the pairing is not a guess: either a line that reads
// the same (`kept`, the first pass) went from one Carried header to one other Carried header, and no other went to that one (never into or out
// of someone's Equipment, a bag or a place left at: that line is a give, a pack or a leave), or else, between the same two kept headers, they
// are the only gone and the only new header of their kind of root (Carried, a carrier or Place: never someone's Equipment, where a new name
// is a give). Anything else stays apart: a delete and an add, so the new thing never takes the old one's kind, slot or stats.
function headerMap(start, edited, kept) {
  const keysA = unique(start.map(item => item.key));
  const keysB = unique(edited.map(item => item.key));
  // (a companion's Inventory is a plain group of theirs, paired only with their own)
  const kinds = new Map([...start, ...edited].map(item => [item.key, item.carrier ? 'carrier' : item.root.kind === 'keep' && item.root.inventory ? `inventory:${item.root.person.id}` : item.root.kind]));
  const map = new Map(keysA.filter(key => keysB.includes(key)).map(key => [key, key]));
  const goneA = keysA.filter(key => !map.has(key));
  const newB = keysB.filter(key => !keysA.includes(key));
  const moved = kept.map(([i, j]) => [start[i].key, edited[j].key]).filter(([a, b]) => goneA.includes(a) && newB.includes(b));
  const joined = new Set();
  for (const [a, b] of moved) {
    if (kinds.get(a) !== 'carried' || kinds.get(b) !== 'carried') continue;
    if (moved.every(([x, y]) => (x === a) === (y === b))) { map.set(a, b); joined.add(b); }
  }
  const same = common(keysA, keysB);
  const hunkA = stretch(new Set(same.map(([i]) => i)), keysA.length);
  const hunkB = stretch(new Set(same.map(([, j]) => j)), keysB.length);
  for (const a of goneA) {
    const kind = kinds.get(a);
    if (map.has(a) || kind === 'keep' || kind === 'worn') continue;
    const hunk = hunkA[keysA.indexOf(a)];
    const rivals = goneA.filter(key => kinds.get(key) === kind && hunkA[keysA.indexOf(key)] === hunk);
    const options = newB.filter(key => kinds.get(key) === kind && hunkB[keysB.indexOf(key)] === hunk);
    if (rivals.length === 1 && options.length === 1 && !joined.has(options[0])) map.set(a, options[0]);
  }
  return map;
}

/**
 * `start` and `edited` are item lists (parseBagText) → `{ pairs: [[startItem, editedItem]], removed: [startItem], added: [editedItem] }`.
 * Each item is in exactly one of them.
 */
export function matchBagLines(start, edited) {
  const kept = common(start.map(same), edited.map(same), (i, j) => start[i].key === edited[j].key);
  const pairs = kept.map(([i, j]) => [start[i], edited[j]]);
  const usedA = new Set(kept.map(([i]) => i));
  const usedB = new Set(kept.map(([, j]) => j));
  const headers = headerMap(start, edited, kept);
  const hunkA = stretch(usedA, start.length);
  const hunkB = stretch(usedB, edited.length);
  let restA = start.map((_, i) => i).filter(i => !usedA.has(i));
  let restB = edited.map((_, j) => j).filter(j => !usedB.has(j));
  const take = (i, j) => {
    pairs.push([start[i], edited[j]]);
    restA = restA.filter(n => n !== i);
    restB = restB.filter(n => n !== j);
  };
  // (one that reads the same before one that only has the name: a line moved past another keeps its own count and note)
  for (const i of [...restA]) {
    const j = restB.find(n => same(edited[n]) === same(start[i]));
    if (j !== undefined) take(i, j);
  }
  for (const i of [...restA]) {
    const j = restB.find(n => low(edited[n].name) === low(start[i].name));
    if (j !== undefined) take(i, j);
  }
  for (const i of [...restA]) {
    const j = restB.find(n => hunkB[n] === hunkA[i] && edited[n].key === headers.get(start[i].key));
    if (j !== undefined) take(i, j);
  }
  pairs.sort((x, y) => x[1].line - y[1].line);
  return { pairs, removed: restA.map(i => start[i]), added: restB.map(j => edited[j]) };
}
