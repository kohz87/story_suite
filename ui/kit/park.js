// Moves nodes out of their places for a window and puts them back exactly where they were, each with an empty marker kept in its place meanwhile.
import { h } from './dom.js';

/**
 * Parks `nodes` (those in a tree; the others are skipped) and returns { restore() }. Each node leaves its place, and a hidden marker takes that place; restore() puts every node
 * back in front of its marker, in its own parent, and removes the markers. The nodes keep their identity, so their state (a map's zoom) travels with them.
 */
export function park(nodes = []) {
  const slots = nodes.filter(node => node?.parentNode).map(node => {
    const mark = h('span', { class: 'park-mark', hidden: true });
    node.parentNode.insertBefore(mark, node);
    node.remove();
    return { node, mark };
  });
  return {
    restore() {
      for (const { node, mark } of slots) {
        if (!mark.parentNode) continue;
        mark.parentNode.insertBefore(node, mark);
        mark.remove();
      }
    },
  };
}
