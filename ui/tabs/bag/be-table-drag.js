// Drag and drop for the free-form table (H17, desktop): a row is draggable with its key as the data; a target (a group's header, a destination
// chip) takes the drop and calls onDrop(key, target). The phone uses Move to… (be-table-moveto.js) instead.

/** Makes `el` a drag source for the row `key`. */
export function attachDrag(el, key) {
  el.setAttribute('draggable', 'true');
  el.addEventListener('dragstart', event => {
    event.dataTransfer?.setData('text/plain', key);
    el.classList.add('be-dragging');
  });
  el.addEventListener('dragend', () => el.classList.remove('be-dragging'));
}

/** Makes `el` a drop target for `target` (`{ group }` or `{ where }`): `onDrop(key, target)` gets the dropped row's key. */
export function attachDropZone(el, target, onDrop) {
  el.addEventListener('dragover', event => {
    event.preventDefault();
    el.classList.add('be-over');
  });
  el.addEventListener('dragleave', () => el.classList.remove('be-over'));
  el.addEventListener('drop', event => {
    event.preventDefault();
    el.classList.remove('be-over');
    const key = event.dataTransfer?.getData('text/plain');
    if (key) onDrop(key, target);
  });
}
