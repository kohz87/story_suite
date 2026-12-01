// Story Suite v2: the base of a prompt override: the hash of the built-in text it was written against, and whether that text has since changed.

import { hash } from '../persist/marks-parts/payload.js';

/** The hash of a block's raw default text (the value an override's `base` must match to be current). */
export const baseOf = block => hash(String(block.text));

/** True when `entry` (an override) was written against a default other than the block's current one. */
export const isStale = (entry, block) => Boolean(entry) && entry.base !== baseOf(block);
