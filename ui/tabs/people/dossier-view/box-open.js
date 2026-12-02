// Remembers which clamped dossier texts the reader opened ("more"), so a redraw of the same sheet (Follow, the More menu, a new reply) keeps them open. View state only; a key is the section and the box label.
import { setOpen } from './box-clamp.js';

const all = (root, selector) => Array.from(root?.querySelectorAll?.(selector) ?? []);
const sectionOf = sec => sec.dataset?.section ?? sec.getAttribute?.('data-section') ?? '';
const labelOf = box => box.querySelector?.('.bl')?.textContent ?? '';

/** The keys of the texts now open under `root`. */
export function openedBoxes(root) {
  return all(root, '.dsec').flatMap(sec => all(sec, '.db1')
    .filter(box => box.querySelector?.('.dtext.open'))
    .map(box => `${sectionOf(sec)}|${labelOf(box)}`));
}

/** Opens again the texts under `root` whose keys are in `keys`. */
export function reopenBoxes(root, keys) {
  if (!keys?.length) return;
  for (const sec of all(root, '.dsec')) {
    for (const box of all(sec, '.db1')) {
      const wrap = box.querySelector?.('.dtext');
      if (wrap && keys.includes(`${sectionOf(sec)}|${labelOf(box)}`)) setOpen(wrap, true);
    }
  }
}
