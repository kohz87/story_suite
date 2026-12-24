// Tells whether the reply being read carries a rule mark, and how long an item description it may keep.
import { DESC_MAX } from '../state-parts/limits.js';

// A rule mark of the reply being read (turn/rule-marks.js): a reply captured before it has none and keeps the old rule.
export const marked = (ctx, name) => Array.isArray(ctx?.carrier?.rules) && ctx.carrier.rules.includes(name);

/** The longest item description `ctx`'s write keeps: 300, but 120 on a reply from before the rule mark `descLong`. */
export const descRoom = ctx => (ctx?.cause === 'story' && !marked(ctx, 'descLong') ? 120 : DESC_MAX);
