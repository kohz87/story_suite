// A memo for the page's NPC list, kept only while a read scope is open (one view read: the UI reads a view's answers in one go and changes nothing).
// The list is read by each person's queries in turn, so without it a view over N people builds it N times over, and each build looks at all N people.
// Outside a scope nothing is kept: a reply's own steps change the people in place and must read what they changed.

/** `memo.scope(fn)` runs `fn` with the memo on and drops what it kept when the outermost scope ends; `memo.list(make)` → the list `make()` gave (kept while a scope is open; an empty list never); `memo.per(list, make)` → `make(list)`, made once for that list while a scope is open. */
export function createListMemo() {
    let depth = 0;
    let held = null;
    let built = new WeakMap();
    return {
        scope(fn) {
            depth += 1;
            try { return fn(); } finally {
                depth -= 1;
                if (depth === 0) { held = null; built = new WeakMap(); }
            }
        },
        list(make) {
            if (depth > 0 && held) return held;
            const next = make();
            if (depth > 0 && Array.isArray(next) && next.length) held = next;
            return next;
        },
        per(list, make) {
            if (depth === 0 || !Array.isArray(list)) return make(list);
            if (!built.has(list)) built.set(list, make(list));
            return built.get(list);
        },
    };
}
