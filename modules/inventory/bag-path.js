// A Bag category path's limits (H17): at most three levels under where an item is, each level a name of at most 40 characters. The Bag
// text (H20, bag-text-roots.js) reads a path from a group header; an empty path means the item's kind group.

export const BAG_PATH_DEPTH = 3;
export const BAG_SEGMENT_MAX = 40;
