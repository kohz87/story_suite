// Story Director v2, part **arc**: when a beat of an arc last changed, which tells an arc that plays on from one that stands still. Pure.

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** `{ time, turn }`: the latest story minute and reply count at which a beat of `arcId` changed (`track.changed`), or null when no beat of it says. */
export function arcMoved(director, arcId) {
    const threads = arcId && isRecord(director?.threads) ? Object.values(director.threads) : [];
    let last = null;
    for (const thread of threads) {
        const changed = thread?.kind === 'beat' && thread.track?.arc === arcId ? thread.track.changed : null;
        if (!Number.isSafeInteger(changed?.time) || !Number.isSafeInteger(changed?.turn)) continue;
        if (!last || changed.turn > last.turn || (changed.turn === last.turn && changed.time > last.time)) last = { time: changed.time, turn: changed.turn };
    }
    return last;
}
