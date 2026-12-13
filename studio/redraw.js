// When the page is drawn again after a change, and what that must not cost: the press that is under way, the words being typed and the box
// they are typed in.
//
// A change that lands while a pointer is down (a field committed on blur by that press) is drawn after the press, so its click reaches the
// row it was aimed at instead of the row drawn again under it. A redraw that only shows something new about the same document (its check
// landed) waits while a box holds typing that is not committed yet, and comes once the box is left: drawn at once, it would put the
// document's value back in the box in the middle of a word. Every redraw puts the focus and the caret back in the box it drew again.

const BOXES = 'input, textarea, select';
const TEXTS = 'input:not([type="checkbox"], [type="radio"], [type="file"]), textarea';

/**
 * `root`: the Studio's element; `paint()` draws the page and says whether it drew the same page again; `waiting()` runs when a redraw waits for
 * typing. Returns `{ now(), idle(), stop() }`: draw again now (the document changed), or once nothing is being typed; stop listening.
 */
export function createRedraw({ doc, root, paint, waiting = () => {} }) {
    let pressing = false, pressed = false; // a pointer is down; a redraw waits for it
    let typed = null, late = false; // the box with typing not committed; a redraw waits for it
    const typing = () => Boolean(typed?.isConnected);

    function now() {
        if (pressing) { pressed = true; return; }
        pressed = late = false;
        const box = doc.activeElement?.closest?.('.spage') ? doc.activeElement : null;
        const again = box ? finder(root, box) : null;
        const caret = box && 'selectionStart' in box ? [box.selectionStart, box.selectionEnd] : null;
        // (a number box does not say where its caret is, only, through the page, what of it is selected: after Tab, all of it)
        const whole = caret?.[0] === null && box.value !== '' && String(doc.getSelection?.() ?? '') === box.value;
        if (!paint() || !again) return;
        const found = again();
        if (!found) return;
        found.focus({ preventScroll: true });
        if (whole) found.select?.();
        else if (caret && caret[0] !== null) try { found.setSelectionRange?.(...caret); } catch { /* another kind of box, with no caret to set */ }
    }
    function idle() {
        if (!typing()) { now(); return; }
        late = true;
        waiting();
    }

    const held = () => { if (pressed && !pressing) now(); };
    const press = on => () => { pressing = on; if (!on && pressed) setTimeout(held); };
    const settle = () => { typed = null; if (late) setTimeout(() => { if (late) idle(); }); };
    const heard = {
        pointerdown: press(true), pointerup: press(false), pointercancel: press(false),
        keydown: held, // a key right after the press comes first: the page is drawn before it, so it lands in the box that stays
        input: event => { if (event.target?.closest?.('.spage')) typed = event.target; },
        change: settle,
        // (the window losing the focus leaves the box the page's own, its typing still not committed)
        focusout: event => { if (doc.activeElement !== event.target) settle(); },
    };
    for (const [type, fn] of Object.entries(heard)) doc.addEventListener?.(type, fn, true);
    return { now, idle, stop() { for (const [type, fn] of Object.entries(heard)) doc.removeEventListener?.(type, fn, true); } };
}

// How `box` is found again once the page is drawn: the only one of its kind and label among its record's boxes (a chip box is not the first text
// box); of several with one label, the one at the same place that still holds the same. A box outside every record is looked for in its own row
// or table, else in the whole page. A row's new name changes its box's label: that box is the one at the same place, among as many as before,
// that alone holds the name. When none is sure the focus is let go: the next letters must never land in another row.
function finder(root, box) {
    const rec = box.closest('[data-rec]')?.dataset.rec;
    const cls = box.classList?.[0];
    if (!(rec !== undefined && cls) && !box.matches?.(BOXES)) return null;
    const key = box.closest('[data-key]')?.dataset.key;
    const within = rec !== undefined ? `[data-rec="${CSS.escape(rec)}"] ` : key !== undefined ? `[data-key="${CSS.escape(key)}"] ` : '';
    const label = box.getAttribute?.('aria-label') ?? null;
    const boxes = () => [...root.querySelectorAll(`.spage ${within}${box.tagName.toLowerCase()}${cls ? `.${CSS.escape(cls)}` : ''}`)];
    const alike = list => list.filter(node => node.getAttribute('aria-label') === label);
    const before = boxes();
    const at = before.indexOf(box);
    if (at < 0) return null;
    const twins = alike(before);
    const held = String(box.value ?? '').trim();
    const same = node => node !== undefined && String(node.value ?? '').trim() === held;
    return () => {
        const after = boxes();
        const still = alike(after);
        if (still.length === 1 && twins.length === 1) return still[0];
        const there = after[at];
        if (after.length !== before.length || !same(there)) return null;
        if (still.length) return still.length === twins.length && still.includes(there) ? there : null;
        return held && box.matches?.(TEXTS) && after.filter(same).length === 1 ? there : null;
    };
}
