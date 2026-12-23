// Whether a mount is somebody else's, so that its load is not the party's to change from afar: "Brock's mule" when Brock is someone of the story outside the
// party, or an animal its `where` says was sold or lent.

import { namesMember } from '../scene/mounts-parts/riders.js';
import { partyNames } from './gear/carry-parts/party-names.js';
import { personNamed } from './keepsake-people.js';

const GIVEN = /(?<![\p{L}])(?:sold|traded|gifted|given|lent)\s+to(?![\p{L}])/iu;
const WHOSE = /^(.+?)['’]s?\s/u;

/** Whether the mount `row` is not the party's. */
export function notYours(ctx, row) {
    if (GIVEN.test(String(row.where ?? ''))) return true;
    const whose = WHOSE.exec(String(row.name))?.[1];
    if (whose === undefined || namesMember(whose, partyNames((name, args) => ctx.query(name, args), { persona: false }))) return false;
    const present = (ctx.read('scene').present ?? []).map(person => (typeof person === 'string' ? person : person?.name)).filter(Boolean);
    return personNamed(ctx, whose) !== null || namesMember(whose, present);
}
