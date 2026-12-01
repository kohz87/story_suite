// Story Suite v2, core: the "not used" lines of one reply, read from its receipts (the reply card's list and the Inspector use it).

import { NOT_USED } from './record.js';

/**
 * The "not used" lines among `receipts` (one reply's receipts, in order): `[{ module, line, reason }]`. A receipt with no usable
 * `data.notUsed` record is left out; `module` is the receipt's owner ('' when it names none).
 */
export function notUsedOf(receipts) {
    const out = [];
    for (const receipt of Array.isArray(receipts) ? receipts : []) {
        const record = receipt?.data?.[NOT_USED];
        if (!record || typeof record !== 'object' || typeof record.reason !== 'string' || record.reason === '') continue;
        out.push({ module: typeof receipt.module === 'string' ? receipt.module : '', line: typeof record.line === 'string' ? record.line : '', reason: record.reason });
    }
    return out;
}
