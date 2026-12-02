// Which line of the edited Bag text is which line of the text the window opened with (H20). The item lines are matched in three passes: the
// lines that read the same, in order (a longest common subsequence: a line whose header changed still matches); then a line gone from one
// place and one of the same name come elsewhere (a move); then, between the same two matched lines and under the same header, the lines left
// over in order (a rename, a new count or note). What is left is deleted (start) or added (edited): a line deleted in one group and a new
// one written in another stay a delete and an add, so the new thing never takes the old one's kind, slot or stats. Pure over parseBagText's
// items.

const low = text => String(text ?? '').toLowerCase();
const same = item => `${low(item.name)}|${item.qty}|${item.note}`;

// The longest common subsequence of `a` and `b` by `same`: the index pairs, in order.
function common(a, b) {
  const keyA = a.map(same);
  const keyB = b.map(same);
  const rows = a.length + 1;
  const cols = b.length + 1;
  const table = new Uint32Array(rows * cols);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * cols + j] = keyA[i] === keyB[j] ? table[(i + 1) * cols + j + 1] + 1 : Math.max(table[(i + 1) * cols + j], table[i * cols + j + 1]);
    }
  }
  const out = [];
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (keyA[i] === keyB[j]) { out.push([i, j]); i += 1; j += 1; }
    else if (table[(i + 1) * cols + j] >= table[i * cols + j + 1]) i += 1;
    else j += 1;
  }
  return out;
}

/**
 * `start` and `edited` are item lists (parseBagText) → `{ pairs: [[startItem, editedItem]], removed: [startItem], added: [editedItem] }`.
 * Each item is in exactly one of them.
 */
export function matchBagLines(start, edited) {
  const kept = common(start, edited);
  const pairs = kept.map(([i, j]) => [start[i], edited[j]]);
  const usedA = new Set(kept.map(([i]) => i));
  const usedB = new Set(kept.map(([, j]) => j));
  // (the stretch an unmatched line is in: how many matched lines come before it)
  const stretch = (used, length) => {
    const out = [];
    let seen = 0;
    for (let n = 0; n < length; n += 1) { if (used.has(n)) seen += 1; else out[n] = seen; }
    return out;
  };
  const hunkA = stretch(usedA, start.length);
  const hunkB = stretch(usedB, edited.length);
  let restA = start.map((_, i) => i).filter(i => !usedA.has(i));
  let restB = edited.map((_, j) => j).filter(j => !usedB.has(j));
  const take = (i, j) => {
    pairs.push([start[i], edited[j]]);
    restA = restA.filter(n => n !== i);
    restB = restB.filter(n => n !== j);
  };
  for (const i of [...restA]) {
    const j = restB.find(n => low(edited[n].name) === low(start[i].name));
    if (j !== undefined) take(i, j);
  }
  for (const i of [...restA]) {
    const j = restB.find(n => hunkB[n] === hunkA[i] && edited[n].key === start[i].key);
    if (j !== undefined) take(i, j);
  }
  pairs.sort((x, y) => x[1].line - y[1].line);
  return { pairs, removed: restA.map(i => start[i]), added: restB.map(j => edited[j]) };
}
