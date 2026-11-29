// Who an XP gain pays and how far: every member who plays and every companion (the fallen none), each held at the level cap.
import { players } from './members.js';
import { levelOf } from './standing.js';
import { LEVEL, xpOfLevel } from '../rules/levels.js';
import { xpCeiling } from './rules-now.js';
import { DOMAIN } from '../domain/shape.js';

/** The xp `member` holds after a gain of `amount` under the level `cap` (an xp stored past the limit counts as the limit). */
export function xpAfter(member, amount, cap) {
    // (a companion's xp counts from the level they joined at, so the level cap stands where it does for everyone)
    const ceiling = xpCeiling(cap) - (member.companion ? xpOfLevel(member.companion.level) : 0);
    const held = Math.min(LEVEL.xpMax, member.xp);
    return held + Math.max(0, Math.min(amount, ceiling - held));
}

/** Pays `amount` to the whole party and says who levelled: ['Astra reaches level 2']. */
export function payParty(ctx, slice, amount, cap) {
    // (companions earn with the party: those who play, then the companions; the fallen earn nothing. A companion's share is marked
    // within them, so a replay with the reply they joined in deleted passes it over and keeps the rest of the block)
    const companions = Object.values(slice.members).filter(member => member.companion && !member.fallen);
    // (the line pays the whole party whoever it names: the reader's character and every companion)
    const who = [...players(slice).map(p => slice.members[p.id]), ...companions];
    const levels = [];
    for (const member of who) {
        const before = levelOf(member);
        if (member.companion && typeof ctx.ifThere === 'function') ctx.ifThere(DOMAIN, `/members/${member.id}`);
        member.xp = xpAfter(member, amount, cap);
        if (levelOf(member) > before) levels.push(`${member.name} reaches level ${levelOf(member)}`);
    }
    return levels;
}
