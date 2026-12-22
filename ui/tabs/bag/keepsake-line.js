// One keepsake under a person in the Bag's Equipment group: NPC State holds it (one each). It is a row like any other (bag-line.js): it is
// moved or taken back in the Bag's Edit. ctx = { onOpen(row) }.
import { bagLine } from './bag-line.js';

/** → the row for `entry` ({ name, description }) held by the person `person` (their id); `more` = { rarity?, role?, where?, level? }. It weighs 1 in their load (load-people.js). */
export function keepsakeLine(entry, person, ctx = {}, more = {}) {
  const row = { weight: 1, each: 1, ...more, stack: undefined, name: entry.name, qty: 1, desc: entry.description ?? '', keep: { person, name: entry.name } };
  const el = bagLine(row, ctx);
  el.classList.add('bag-keep');
  el.dataset.person = person;
  el.dataset.keepsake = entry.name;
  return el;
}
