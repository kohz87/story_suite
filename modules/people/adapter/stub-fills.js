/* NPC State: the fill-in of a new person (NSD6), started after the reply's hydrate. A `+ npc` line makes a stub in the people store (the reply's own work); once the
   cache has read it, each stub of that reply that has no background yet is queued for one fill-in (queueFills, reason new-person) and the queue is started: it runs after
   the reply is shown, never before Send. One job: find the stubs and queue them. A stub is a person stamped with the reply's place (createdAt = index + 1; a scan makes
   people stamped with a clock). Each (chat, reply, swipe, person) is queued once a session, so a failed fill is not asked for again on every look; the reply's journal entry keeps the same mark (queueFills), so a reload does not ask again for a fill live dropped. */

const seen = new Set();

/** The stubs of the reply at `index` that still need their fill: [{ id, name }]. */
export function newStubs(npcs, index) {
    // A dossier made from a pack entry by a line (castFrom, SFF4 #1) has its profile from the pack: no fill-in.
    return (Array.isArray(npcs) ? npcs : []).filter(npc => npc && !npc.archived && !npc.castFrom && npc.createdAt === index + 1 && !String(npc.background || '').trim()).map(npc => ({ id: npc.id, name: npc.name }));
}

/** `runtime`: { getState, queueFills, processBackfills, chatKey }; `at`: { index, sid, swipeKey }; `chat`: the chat key. Returns the number of fills queued.
 *  `settled` (the tracking model is on): a function whose promise ends when that reply's tracking call has saved and the cache holds what it wrote. Nothing is queued before that: the save
 *  empties the queue, and a fill asked for earlier is thrown away and asked for twice (31 Dec). Only the stubs still there then, in the same chat, are queued. */
export function queueNewStubFills(runtime, chat, at, { settled = null } = {}) {
    if (!runtime || !Number.isInteger(at?.index)) return 0;
    const keyOf = stub => `${chat}|${at.sid}|${at.swipeKey}|${stub.id}`;
    const stubs = newStubs(runtime.getState?.()?.npcs, at.index).filter(stub => {
        const key = keyOf(stub);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    if (!stubs.length) return 0;
    const stopped = error => console.warn('[NPC State] the fill-in of a new person stopped.', error);
    const start = list => {
        if (!list.length || runtime.queueFills?.(list, at.index) !== true) return false;
        Promise.resolve(runtime.processBackfills?.(at.index, { limit: 0, skipNpcIds: [], admissions: true })).catch(stopped);
        return true;
    };
    if (typeof settled !== 'function') return start(stubs) ? stubs.length : 0;
    Promise.resolve().then(settled).then(() => {
        const here = (runtime.chatKey?.() ?? chat) === chat ? new Set(newStubs(runtime.getState?.()?.npcs, at.index).map(stub => stub.id)) : new Set();
        for (const stub of stubs) if (!here.has(stub.id)) seen.delete(keyOf(stub));   // (another chat or swipe is open: asked when this one is looked at again)
        start(stubs.filter(stub => here.has(stub.id)));
    }).catch(stopped);
    return stubs.length;
}
