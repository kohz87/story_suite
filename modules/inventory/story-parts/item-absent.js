// Whether the person a gift goes to is there to take it (static rule mark `absentGift`, owner 23 Dec): with the party, in the scene, or met in the reply.

import { foldKey } from '../../../core/text.js';
import { personNamed } from '../keepsake-people.js';
import { withYou } from './gift-kind.js';

const listed = scene => (Array.isArray(scene?.present) ? scene.present : []);
// The people a change line tells of: its own name (`+ present Ann, Bo`) and who comes along (`with:`). News of someone away (`! away`) brings nobody here.
function toldOf(line) {
    if (line?.kind === 'away' && line.op !== '+' && line.op !== '-') return [];
    return [line?.name, line?.labels?.with, line?.labels?.present].filter(text => typeof text === 'string').flatMap(text => text.split(','));
}

// Whether NPC State has them at the very place the scene is at: they need no line to be there.
function atScene(ctx, person) {
    let where = '';
    try { where = foldKey(ctx.read('people')?.npcs?.[person.id]?.location); } catch { where = ''; }
    return where !== '' && [ctx.read('scene'), ctx.carrier?.atStart?.('scene')].some(scene => foldKey(scene?.place?.name) === where);
}

/**
 * Whether `person` (`{ id }`, one NPC State holds) is with the party or in the scene at any point of the reply: as it began, as it stands at this line, by the place
 * NPC State has them at,
 * or by any line of it, before or after this one, that tells of them (`+ present`, `- present`, `~ place … | with:`, `~ npc`). A narrator who has the
 * party meet someone on the way writes no more than the `~ npc` line, with where that person stays behind, so any such line counts. The safety net's own
 * lines do not know the reply's others: there they count as met.
 */
export function isThere(ctx, person) {
    if (withYou(ctx, person) || ctx.carrier?.assist || atScene(ctx, person)) return true;
    const names = [...listed(ctx.read('scene')), ...listed(ctx.carrier?.atStart?.('scene')), ...(ctx.carrier?.lines?.() ?? []).flatMap(toldOf)];
    return [...new Set(names.map(name => String(name).trim()).filter(Boolean))].some(name => personNamed(ctx, name)?.id === person.id);
}
