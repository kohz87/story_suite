// Story Suite v2: the steps a Re-read keeps, asked whether they still stand (docs/v2/REPLAY.md "Re-read and reconciling"). What ran between two
// replies is stored on the earlier one and stays when that reply is read again, though the line it followed may have been edited out. The module
// whose step it is may say so in `hooks.outdated(view, { receipt, ops, elsewhere })`: true, and the Re-read takes the step out with its receipt.
// Asked on a Re-read alone: a replay, a swipe and a delete never ask.

import { readRecord } from '../persist.js';
import { makeView } from '../sdk/queries-parts/view.js';
import { blockRegion } from './edit-block.js';

/**
 * createOutdated({ ctx, store, registry, settings }) → `outdatedOn(index, own)`: what store.replaceStory asks of each step kept on reply `index`,
 * `(receipt, ops, state, near) → boolean`. `own`: the reply's change lines as it reads now; `state`: the story before the step; `near`: the
 * reply's other changes. The hook's `elsewhere()` gives `{ lines, changes }`: every reply's change lines as text, and every stored change but the
 * step's own. It is read once, and only when a hook asks. A hook that throws, or gives anything but true, keeps the step.
 */
export function createOutdated({ ctx, store, registry, settings }) {
    return (index, own) => {
        const hooks = new Map((registry.hookEntries?.('outdated') ?? []).map(({ moduleId, fn }) => [moduleId, fn]));
        let others = null;
        const read = () => {
            const found = { lines: [...own], changes: [] };
            for (const [at, message] of (ctx?.chat ?? []).entries()) {
                const record = at === index || message?.is_user ? null : readRecord(message);
                if (!record) continue;
                found.lines.push(blockRegion(message.mes), ...(record.receipts ?? []).map(receipt => receipt?.assistLine).filter(line => typeof line === 'string'));
                found.changes.push(...(record.ops ?? []));
            }
            return found;
        };
        return (receipt, ops, state, near) => {
            const hook = hooks.get(receipt?.module);
            if (!hook) return false;
            const elsewhere = () => { others ??= read(); return { lines: others.lines, changes: [...others.changes, ...near] }; };
            try { return hook(makeView({ store, registry, settings, chat: ctx?.chat, state }), { receipt, ops, elsewhere }) === true; } catch { return false; }
        };
    };
}
