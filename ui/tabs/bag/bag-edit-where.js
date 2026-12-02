// Where an item goes in the Bag Edit window (H10): the choices an item is offered, the one it is in now, and the move each choice means for the
// engine's inventory.bagEdit. Pure over the window's model (bagEditModel) and draft extras (containers made in this Save).

const LOOSE = 'loose';

/** The choice key of a destination: `loose`, `in:<container>`, `worn`, `give:<person>`, `left:<place>`. */
export const keyOf = where => {
  if (where.to === 'carried') return where.container ? `in:${where.container}` : LOOSE;
  if (where.to === 'worn') return 'worn';
  if (where.to === 'give') return `give:${where.person}`;
  return `left:${where.place}`;
};

/** Where the item is now, as a move (`{ to, container? | slot? | place? }`). */
export const whereOf = item => {
  if (item.place !== null) return { to: 'left', place: item.place };
  if (item.worn !== null) return { to: 'worn', slot: item.worn };
  return item.inside ? { to: 'carried', container: item.inside } : { to: 'carried', container: '' };
};

/**
 * The destinations an item is offered, `[{ key, label, where }]`: carried loose, carried inside a container (the item's boxes, and the containers
 * made in this Save), worn (gear only), given to a person travelling with you (one item only, not worn, not holding anything), and left at a
 * place (each place already used, and the one it is left at now).
 */
export function choicesOf(model, item, extraBoxes = []) {
  const out = [{ key: LOOSE, label: 'Carried, loose', where: { to: 'carried', container: '' } }];
  for (const box of [...item.boxes, ...extraBoxes]) {
    if (box.stack === item.stack) continue;
    out.push({ key: `in:${box.stack}`, label: `Carried in ${box.name}`, where: { to: 'carried', container: box.stack } });
  }
  if (item.kind === 'equipment') out.push({ key: 'worn', label: 'Worn (you)', where: { to: 'worn' } });
  if (item.qty === 1 && item.holds === 0 && item.worn === null) {
    for (const person of model.people) out.push({ key: `give:${person.id}`, label: `Give to ${person.name}`, where: { to: 'give', person: person.id } });
  }
  const places = new Set(model.places);
  if (item.place !== null) places.add(item.place);
  for (const place of [...places].sort()) out.push({ key: `left:${place}`, label: `Left at ${place}`, where: { to: 'left', place } });
  return out;
}
