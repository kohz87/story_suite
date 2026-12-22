// The number each carrier of the edited Bag text has once it is saved: the preview's and the Save's alike. A bag of the reader's holds what the skill of
// its name says, by the name and owner the text gives it now; one that no longer is a skill's gives back its own stored carry, unless the reader typed
// another number. A number typed over a skill's is a line error.

import { kindOfNew } from './bag-text-levels.js';
import { skillRooms } from './skill-room.js';

/**
 * Settles `edited` (parseBagText's carriers, their `carry` and `skill` changed in place) by `model` (the Bag Edit model: `skillRooms` the rows of
 * skills.rooms); `startOf(e)` is the start carrier an edited one is (undefined for a new one) → `{ asked, errors }`: `asked` Map key → the number to
 * store, for each carrier whose number the reader gave (a new one's always); `errors` `[{ line, message }]`.
 */
export function settleRooms(edited, startOf, model = null) {
  const roomFor = skillRooms(() => null, model?.skillRooms ?? []);
  const items = new Map((model?.items ?? []).map(item => [item.stack, item]));
  const asked = new Map();
  const errors = [];
  for (const e of edited) {
    const s = startOf(e);
    const item = s ? items.get(s.stack) : null;
    const typed = !s || (e.explicit && e.carry !== s.carry);
    // (a mount or cart is no skill's, nor is a companion's bag: skill-room.js withRoom)
    const mount = s ? item?.madeMount === true || kindOfNew(e.plain) === 'mount' : e.kind === 'mount';
    const found = mount || e.root.person ? null : roomFor(e.plain);
    if (found) {
      if (typed && e.explicit && e.carry !== found.room) errors.push({ line: e.line, message: `Line ${e.line}: ${e.name} holds ${found.room} by your skill ${found.skill}: change the skill's description under You, not the number here.` });
      if (!s) asked.set(e.key, e.carry);
      Object.assign(e, { carry: found.room, skill: found.skill });
      continue;
    }
    delete e.skill;
    if (typed) asked.set(e.key, e.carry);
    else e.carry = item?.carrier?.own ?? s.carry;
  }
  return { asked, errors };
}
