// Opens the shared edit window: a floating frame over the game screen (near-full-screen on a desktop, full screen on a phone) with a title row, a scrolling body and Save / Cancel pinned at the bottom.
import { tabTrap } from './trap.js';
import { buildEditFrame } from './edit-window-frame.js';
import { trackEditWindow, isTopEditWindow } from './edit-window-registry.js';

let windowSeq = 0;

/**
 * Opens an edit window and returns `{ el, body, close, save, setError, setSaveEnabled }`.
 * ctx = { doc, backStack, sheetHost, lift? } (the same context as kit/sheet.js's openSheet; `lift()` → { host, done() } puts the window in another layer, the suite's, and is told when it closes).
 * Options: `title` (the header text), `label` (aria-label, default the title), `id` (the back-stack id and `data-edit-window`; a unique one is made when none is given),
 * `save` (the Save button's label, default 'Save'; null for a close-only window, whose one button then reads 'Close'), `cancel` (the Cancel button's label, default 'Cancel'),
 * `content` (a node or an array of nodes: the editor's fields, put in the body before the focus goes to the first field), `body` is returned too for later additions.
 * `onSave()` (the edit's commit: it may return true, false, or a promise of either; `false`, or a throw, keeps the window open and shows the message; anything else closes it and calls onClose once),
 * `onCancel()` (Cancel, ✕, Escape and a Browser Back), `onClose()` (once, on every way out), `focus` (false to leave the focus on the window's close button rather than the first field).
 * The backdrop does not close it: a full form does not lose typed work on a stray click. Escape is handled here (preventDefault, so the back-stack does not also pop the game screen beneath);
 * a window hidden under the open suite takes neither Escape nor Back.
 * Focus goes back to the opener when focus was in the window or nowhere (the rule of kit/sheet.js).
 */
export function openEditWindow(ctx = {}, options = {}) {
  const { title = '', label = null, id = null, save = 'Save', cancel = 'Cancel', content = null, onSave = null, onCancel = null, onClose = null, focus = true } = options;
  // (the Save and Cancel actions can be swapped while the window is open: see setActions)
  let actions = { onSave, onCancel };
  const doc = ctx.doc ?? globalThis.document;
  const opener = doc.activeElement ?? null;
  const entryId = id ?? `edit-window-${++windowSeq}`;
  const parts = buildEditFrame({ title, label: label ?? (title || 'Edit'), id: entryId, save, cancel });
  const { overlay, frame, body, errorLine, saveBtn, cancelBtn, closeBtn } = parts;
  // (a reply card's tab gives `lift`: the window floats in the suite's layer, not inside the card, and the layer goes when the window does)
  const lifted = ctx.lift?.() ?? null;
  const host = lifted?.host ?? ctx.sheetHost ?? doc.querySelector?.('.su-layer .su-root') ?? doc.querySelector?.('.su-root') ?? doc.body;
  // (the editor's fields are given as `content`, so they are in place before the first field takes the focus)
  for (const node of [content].flat().filter(Boolean)) body.appendChild(node);
  let release = null;
  let untrack = null;
  let open = true;
  let pending = false;

  // (one place for every way out: the window leaves the page, the back-stack entry is removed unless the stack asked, focus goes back)
  function finish(fromStack = false) {
    if (!open) return false;
    open = false;
    if (!fromStack) release?.();
    release = null;
    untrack?.();
    doc.removeEventListener?.('keydown', onDocKey, true);
    const active = doc.activeElement ?? null;
    const mine = !active || active === doc.body || overlay.contains?.(active) === true;
    overlay.remove();
    if (mine) opener?.focus?.();
    onClose?.();
    lifted?.done?.();
    return true;
  }

  function cancelNow(fromStack = false) {
    if (!open) return false;
    actions.onCancel?.();
    return finish(fromStack);
  }

  function setError(text) {
    errorLine.textContent = text ? String(text) : '';
    if (text) errorLine.removeAttribute('hidden');
    else errorLine.setAttribute('hidden', '');
  }

  function setSaveEnabled(on) {
    if (saveBtn) saveBtn.disabled = !on || pending;
  }

  // (Save waits for a promise, and a second press while it runs does nothing: an edit's command is sent once)
  function commit(result) {
    if (result === false) return false;
    return finish();
  }

  function runSave() {
    if (!open || pending) return false;
    let result;
    try {
      result = actions.onSave?.({ setError, close: () => finish() });
    } catch (error) {
      setError(error?.message ?? String(error));
      return false;
    }
    if (result && typeof result.then === 'function') {
      pending = true;
      setSaveEnabled(false);
      return result.then(
        value => { pending = false; setSaveEnabled(true); return commit(value); },
        error => { pending = false; setSaveEnabled(true); setError(error?.message ?? String(error)); return false; },
      );
    }
    return commit(result);
  }

  // A window outside the suite's layer while that layer is open (a reply card's, under the suite) is hidden: no key and no Back reaches it.
  const covered = () => [...(doc.querySelectorAll?.('.su-layer') ?? [])].some(layer => layer.getAttribute('data-state') === 'open' && !layer.contains(host));
  // (a key from the page itself, or from nowhere, names no host: it counts as the window's)
  const elsewhere = target => Boolean(target) && target !== doc.body && target !== doc.documentElement && host.contains?.(target) !== true;

  // Escape cancels the newest window only, wherever the focus is in its host (a click on the title leaves it on the root): preventDefault makes the back-stack's own Escape handler ignore the key.
  function onDocKey(event) {
    if (event.key !== 'Escape' || !open || !isTopEditWindow(closeFromView) || covered() || elsewhere(event.target)) return;
    event.preventDefault?.();
    event.stopPropagation?.();
    cancelNow();
  }
  function onKey(event) {
    if (event.key === 'Escape') { onDocKey(event); return; }
    keep(event);
  }
  const closeFromView = () => { cancelNow(); };
  const keep = tabTrap(frame, { doc, isOn: () => open });

  closeBtn.addEventListener('click', () => cancelNow());
  cancelBtn.addEventListener('click', () => cancelNow());
  saveBtn?.addEventListener('click', () => { runSave(); });
  overlay.addEventListener('keydown', onKey);
  host.appendChild(overlay);
  untrack = trackEditWindow(host, closeFromView);
  doc.addEventListener?.('keydown', onDocKey, true);
  release = ctx.backStack?.push({ id: entryId, layer: 'sheet', covered, close: () => { actions.onCancel?.(); finish(true); } }) ?? null;
  const first = focus ? body.querySelector?.('input, select, textarea') : null;
  (first ?? closeBtn).focus?.();

  // Swaps the footer's buttons: `save` is the Save label (null hides Save), `onSave` its commit; `cancel` the Cancel label (Close when Save is hidden) and `onCancel` its action.
  // A window that opens as a choice list and then shows an editor's form uses this to take the form's Save and Cancel.
  function setActions({ save = undefined, onSave: nextSave = undefined, cancel = undefined, onCancel: nextCancel = undefined } = {}) {
    if (nextSave !== undefined) actions.onSave = nextSave;
    if (nextCancel !== undefined) actions.onCancel = nextCancel;
    if (save !== undefined) setSaveLabel(save);
    if (cancel !== undefined) cancelBtn.textContent = cancel;
    else if (save === null) cancelBtn.textContent = 'Close';
  }
  function setSaveLabel(text) {
    if (text === null) { saveBtn.setAttribute('hidden', ''); return; }
    saveBtn.removeAttribute('hidden');
    saveBtn.textContent = text;
  }

  return {
    el: overlay,
    body,
    close: () => cancelNow(),
    save: () => runSave(),
    setError,
    setSaveEnabled,
    setActions,
  };
}
