// A memo for the page's NPC list: while the token (the dossiers' revision and who the scene lists) is the same, one list answers every read, and what is
// built from that list (its name matcher) is made once. The list is read by each person's queries in turn, so without it a view over N people builds
// it N times over, and each build looks at all N people.

/** `memo.list(token, make)` → the list `make()` gave for that token (an empty list is never kept); `memo.per(list, make)` → `make(list)`, made once for that list. */
export function createListMemo() {
    let held = null;
    let heldToken = null;
    const built = new WeakMap();
    return {
        list(token, make) {
            if (token !== null && held && token === heldToken) return held;
            const next = make();
            held = Array.isArray(next) && next.length && token !== null ? next : null;
            heldToken = token;
            return next;
        },
        per(list, make) {
            if (!Array.isArray(list)) return make(list);
            if (!built.has(list)) built.set(list, make(list));
            return built.get(list);
        },
    };
}
