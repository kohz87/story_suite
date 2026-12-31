// Shared string coercion and context query helpers for atlas capture, and whether words tell a way between two of the eight.

import { toldAt, wayOf } from './told-words.js';

export const asText = value => (typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value));
export const queryOf = ctx => (typeof ctx?.query === 'function' ? (name, args) => ctx.query(name, args) : null);

/** Whether a `way:` value or the words of an `at:` tell one of the eight ways between (rule mark `fineWays`: an older reply's line with one was passed over, and stays so). */
export const isFineWay = text => (wayOf(text) ?? toldAt(text)?.way ?? '').length === 3;
