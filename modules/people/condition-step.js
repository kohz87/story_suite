// The stepped mark of one companion's wound or strain count (`condition/<part>/<id>/<part>` in the people domain): the step asked is stored and
// clamped where replay lands it, as the reader's is (skills/condition-stepped.js). A zero step marks nothing.

import { stepCondition } from '../skills/condition-stepped.js';
import { WOUND_MAX } from '../skills/condition-wounds.js';
import { STRAIN_MAX } from '../skills/condition-strain.js';

/** Marks person `id`'s `part` ('wounds' or 'strain') in `domain` as moved by `steps`. */
export function stepPerson(ctx, domain, id, part, steps) {
    stepCondition(ctx, domain, `/condition/${part}/${id}/${part}`, steps, part === 'wounds' ? WOUND_MAX : STRAIN_MAX);
}
