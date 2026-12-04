// Drag to reorder the card's fields, with a pointer (mouse or finger) or the arrow keys. The row that is let go moves to where the pointer is.

/** Makes `grip` move the field `id` in `list()` (the element holding one `[data-field]` per field): `move(id, to)` with the new position. */
export function dragToReorder(grip, { id, list, move }) {
  const rows = () => [...(list()?.querySelectorAll('[data-field]') ?? [])];
  let from = null;
  grip.addEventListener('pointerdown', event => {
    if (event.button > 0) return;
    from = event.clientY;
    grip.setPointerCapture?.(event.pointerId);
    grip.closest?.('[data-field]')?.classList.add('pb-dragging');
  });
  const done = () => { from = null; grip.closest?.('[data-field]')?.classList.remove('pb-dragging'); };
  grip.addEventListener('pointercancel', done);
  grip.addEventListener('pointerup', event => {
    if (from === null) return;
    const moved = Math.abs(event.clientY - from) > 6;
    done();
    if (!moved) return;
    const to = rows().filter(row => row.dataset.field !== id).filter(row => { const box = row.getBoundingClientRect(); return box.top + box.height / 2 < event.clientY; }).length;
    move(id, to);
  });
  grip.addEventListener('keydown', event => {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    move(id, rows().findIndex(row => row.dataset.field === id) + step);
  });
  return grip;
}
