// Defines the view-model shape of the Bag tab's groups (bagView): Carried and Equipment as folding categories (their nodes are checked by the
// tests that draw them), and one "Left at" group per place with its rows.

import { SHAPE_TYPES as T } from './shapes.js';

const ROW = { stack: T.STRING, name: T.STRING, qty: T.NUMBER, desc: T.STRING, isNew: T.BOOLEAN };

export const BAG_GROUPS_SHAPE = {
  carried: { title: T.STRING, count: T.NUMBER, groups: [T.ANY] },
  equipment: { title: T.STRING, count: T.NUMBER, groups: [T.ANY] },
  left: [{ type: T.STRING, key: T.STRING, title: T.STRING, count: T.NUMBER, rows: [ROW] }],
  // What you wear in the story's words (the greeting's, before the first reply); left out when there are none.
  wearing: { $optional: T.STRING },
};
