// The story date a scan of one reply reads by: Story Director's clock as of that reply, not the head's.

/** The merge options for a read of the reply `target` (`head`: the latest reply's index): `{ storyClock, pastRead }`, or nothing without a host. */
export function replyDateOptions(adapter, target, head) {
    if (typeof adapter?.storyClockAt !== 'function' || !Number.isInteger(target) || target < 0) return {};
    let storyClock = null;
    try { storyClock = adapter.storyClockAt(target) ?? null; } catch { storyClock = null; }
    return { storyClock, pastRead: target < head };
}
