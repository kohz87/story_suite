// The director.arcs query: every arc kept, newest first, each with how far its beats are and the next one to play.

import { arcBeats } from '../plan.js';
import { arcList, threadsWithArc } from './query.js';
import { isRecord } from './shared-records.js';

/** `director.arcs` → `[{ id, key, desc, active, endedWhy, beats: { done, total }, next }]`: the newest arc is `active` unless it was ended; every older one is over. */
export function arcsQuery(state) {
    const slice = state?.domains?.arc;
    const list = arcList(slice);
    const threads = threadsWithArc(state?.domains?.director, state);
    return list.map((arc, index) => {
        const ended = isRecord(slice?.ends?.[arc.id]) ? slice.ends[arc.id] : null;
        const { done, total, active } = arcBeats(threads, arc.id);
        const newest = index === list.length - 1;
        const running = newest && !ended;
        const next = running ? active[0] : null;
        return {
            id: arc.id, key: arc.key, desc: arc.desc, active: running, endedWhy: ended?.reason ?? '',
            beats: { done, total }, next: next ? String(next.summary || next.key || '') : '',
        };
    }).reverse();
}
