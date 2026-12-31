// The latest reply's afterReply runs (Assist and the tracking model), so work that reads or writes the same people can wait until they have saved. Memory only.

const GRACE_MS = 3000;
const MAX_MS = 100000;
// A run noted this long before the asking still belongs to the same reply: both start when it arrives (a swipe of it takes longer to write).
const SAME_REPLY_MS = 15000;
let latest = null;

/** Notes the runs of the reply at `index`; `all` settles when every one has ended. */
export function noteAfterReply(index, all) {
    latest = { index, all: Promise.resolve(all).catch(() => {}), at: Date.now() };
}

/** Resolves when the runs of the reply at `index` have ended. `expected`: they are sure to come, so a short wait for their start first. Never throws, never longer than `maxMs`. */
export async function afterReplyDone(index, { expected = false, graceMs = GRACE_MS, maxMs = MAX_MS } = {}) {
    const asked = Date.now();
    const mine = () => (latest && latest.index === index && latest.at >= asked - SAME_REPLY_MS ? latest : null);
    while (expected && !mine() && Date.now() - asked < graceMs) await new Promise(resolve => { setTimeout(resolve, 100); });
    const run = mine();
    if (!run) return;
    let timer = null;
    await Promise.race([run.all, new Promise(resolve => { timer = setTimeout(resolve, maxMs); })]);
    clearTimeout(timer);
}
