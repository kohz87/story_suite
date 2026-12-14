// Story Director v2, part **arc**: when a beat of an arc last changed or ended, which tells an arc that plays on from one that stands still. Pure.

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** `{ time, turn }`: the latest story minute and reply count at which a beat of `arcId` changed or ended (a dated beat time closes as slipped is only stamped closed), or null when no beat of it says. */
export function arcMoved(director, arcId) {
    const threads = arcId && isRecord(director?.threads) ? Object.values(director.threads) : [];
    let last = null;
    for (const thread of threads) {
        if (thread?.kind !== 'beat' || thread.track?.arc !== arcId) continue;
        for (const at of [thread.track.changed, thread.track.closed]) {
            if (!Number.isSafeInteger(at?.time) || !Number.isSafeInteger(at?.turn)) continue;
            if (!last || at.turn > last.turn || (at.turn === last.turn && at.time > last.time)) last = { time: at.time, turn: at.turn };
        }
    }
    return last;
}
