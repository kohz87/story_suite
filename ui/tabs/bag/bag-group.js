// One folding group of the Bag table (a Bag top category, a container, a kind, a person's keepsakes or a place). Folds nest up to three levels
// (Carried › container › container or kind); whatever lies deeper is drawn as plain rows inside the third-level fold. Each fold remembers its open
// state on this device (prefs.getFold/setFold). Draws the nodes ui/select/bag-groups.js gives.
import { foldBlock, savedFold } from '../../kit/fold-block.js';
import { bagLine } from './bag-line.js';
import { keepsakeLine } from './keepsake-line.js';

/** The deepest level that is a folding box; below it, rows only. */
export const MAX_FOLD_LEVEL = 3;

/**
 * → the fold for `node` at `depth` (1 for a top category). ctx = { prefs, onEdit, onDrop, onTakeBack } (the Bag's actions). Groups with no items
 * (count 0) are the caller's to leave out.
 */
export function bagGroup(node, depth = 1, ctx = {}) {
  // ("Left at" folds start closed, as the mock's do; the others start open)
  const fold = foldBlock({
    title: node.title, count: node.count, key: `bag.${node.key}`, body: bodyOf(node, depth, ctx),
    ...savedFold(ctx.prefs, `bag.fold.${node.key}`, node.type !== 'place'),
  });
  fold.classList.add(`bag-l${depth}`);
  return fold;
}

// The fold's body: a top category's groups; a container's own line, then what is inside it; a kind, the place or "You" as its rows; a person's
// keepsakes as their lines.
function bodyOf(node, depth, ctx) {
  if (node.type === 'top') return childrenOf(node.groups, depth, ctx);
  if (node.type === 'box') return [bagLine(node.line, ctx), node.rows.map(row => bagLine(row, ctx)), childrenOf(node.groups, depth, ctx)];
  if (node.type === 'path') return [node.rows.map(row => bagLine(row, ctx)), childrenOf(node.groups, depth, ctx)];
  if (node.type === 'kind' || node.type === 'worn' || node.type === 'place') return node.rows.map(row => bagLine(row, ctx));
  if (node.type === 'people') return node.keepsakes.map(entry => keepsakeLine(entry, node.person, ctx));
  return [];
}

// The children of a fold at `depth`: each non-empty group is a fold of the next level while that is within three levels, else its rows (flat).
function childrenOf(groups, depth, ctx) {
  return groups
    .filter(group => group.count === undefined || group.count > 0)
    .flatMap(group => (depth + 1 <= MAX_FOLD_LEVEL ? bagGroup(group, depth + 1, ctx) : flatRows(group, ctx)));
}

// A group's rows with no folds: a container's own line, its items, then everything in the containers it holds.
function flatRows(node, ctx) {
  if (node.type === 'box') return [bagLine(node.line, ctx), ...node.rows.map(row => bagLine(row, ctx)), ...node.groups.flatMap(group => flatRows(group, ctx))];
  if (node.type === 'path') return [...node.rows.map(row => bagLine(row, ctx)), ...node.groups.flatMap(group => flatRows(group, ctx))];
  if (Array.isArray(node.rows)) return node.rows.map(row => bagLine(row, ctx));
  return [];
}
