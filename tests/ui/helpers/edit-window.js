// Finds the edit window (ui/kit/edit-window.js) in the fake DOM, for the tests of every editor that opens in one.
const hasClass = (node, name) => String(node?.className ?? '').split(/\s+/u).includes(name);

/** → the open edit windows, oldest first (their `.ew-ov` roots). */
export function editWindows(doc = globalThis.document) {
  return [...(doc.body?.querySelectorAll?.('.ew-ov') ?? [])];
}

/** → the newest open edit window's root, or null when none is open. */
export function activeEditWindow(doc = globalThis.document) {
  return editWindows(doc).at(-1) ?? null;
}

/** → the button in the newest window with `data-act` = act ('save', 'cancel', 'close'), or null. */
export function editWindowButton(act, doc = globalThis.document) {
  return activeEditWindow(doc)?.querySelector(`[data-act="${act}"]`) ?? null;
}

/** → true when `node` is drawn inside an edit window's frame (the window's own root is `.ew-ov`). Throws with a readable message when it is not. */
export function assertInEditWindow(node, message = 'expected the control to be inside an edit window') {
  for (let at = node; at; at = at.parentNode) {
    if (hasClass(at, 'ew-ov')) return true;
  }
  throw new Error(message);
}
