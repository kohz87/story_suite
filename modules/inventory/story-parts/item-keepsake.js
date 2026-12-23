// The story lines that give an item to a person and take it back (B2 item 3): `- item Yew bow | to: Sai` and `+ item Yew bow | from: Sai`.
// A person NPC State does not hold keeps no keepsake, so such a line is the ordinary loss or gain it always was.

import { labelOf } from '../../scene/domains/common.js';
import { cleanName, resolveDef } from '../../scene/names.js';
import { keepsakeLineOf } from '../keepsake-line.js';
import { keepsakeNamed, keepsakePeople, personNamed } from '../keepsake-people.js';
import { giveAway, takeBack } from '../edit-parts/keepsake-edit.js';
import { knownDef, unbound, stacksOf, take } from '../stacks.js';
import { itemText } from '../validate.js';
import { notAway } from '../mount-reach.js';
import { toldLoad } from './item-told-load.js';
import { marked } from './shared-marked.js';
import { giftTo, giftWhole, takeFromBag } from './item-gift.js';
import { withYou } from './gift-kind.js';
import { isThere } from './item-absent.js';

const locked = (ctx, person) => {
    if (person.locked) ctx.fail('REFUSED', `${person.name}'s keepsakes are locked by you.`);
};

/**
 * A `- item … | to: Person` line: `{ result }` when it was a gift to a person NPC State holds; `{ notUsed }` when it names someone it does
 * not (the loss then runs as usual, with that reason where NPC State holds anyone); null for any other line. `qty`: the line's count.
 */
export function giveLine(ctx, inv, line, name, qty) {
    const said = keepsakeLineOf(line);
    if (said?.op !== 'give') return null;
    const person = personNamed(ctx, said.person);
    if (!person) {
        const anyone = keepsakePeople({ domains: { people: ctx.read('people') } }).length > 0;
        return anyone ? { notUsed: `NPC State has no one called ${said.person}, so no keepsake was made` } : null;
    }
    const def = knownDef(ctx, inv, name);
    // (mountWhole: given off the mount its `on:` names, wherever that stands)
    const loaded = toldLoad(ctx, inv, line, def.id);
    // (cartLoad: a bag becomes theirs, anything else they do not use goes in a bag of theirs with room; the rest is a keepsake as before)
    if (marked(ctx, 'cartLoad')) {
        const routed = giftTo(ctx, inv, (loaded.length ? loaded : unbound(ctx, inv, notAway(ctx, inv, stacksOf(inv, def.id, 'party')))).map(stack => stack.id), person, qty);
        if (routed) return { result: { summary: routed.said, data: { def: def.id, qty, to: person.name }, narrate: false } };
    }
    if (qty !== 1) {
        // (absentGift: several to someone who is nowhere in the reply stay yours; a line for more than you have is refused for that, as any loss)
        if (marked(ctx, 'absentGift') && !isThere(ctx, person) && stacksOf(inv, def.id, 'party').reduce((sum, stack) => sum + stack.qty, 0) >= qty) {
            ctx.fail('REFUSED', `${person.name} is not here, so the ${qty} ${def.name} stay with you`);
        }
        // (giveMany: more than one to someone not travelling with you leaves your Bag as the ordinary loss, as a gift to someone NPC State does not
        // hold does; a companion with you, whose gift would be theirs, is still refused, so nothing is lost on the way)
        if (marked(ctx, 'giveMany') && !withYou(ctx, person)) return { notUsed: `a keepsake is one item, so the ${qty} ${def.name} left your Bag and ${person.name} keeps none of them as a keepsake` };
        ctx.fail('REFUSED', 'A keepsake is one item: give one at a time.');
    }
    const stack = loaded[0] ?? unbound(ctx, inv, marked(ctx, 'cartLoad') ? notAway(ctx, inv, stacksOf(inv, def.id)) : stacksOf(inv, def.id))[0] ?? ctx.fail('NOT_FOUND', `There is no ${def.name} in the inventory.`);
    locked(ctx, person);
    const data = { def: def.id, qty: 1, to: person.name };
    // (a `~ npc … keepsake:` line told it already: the item leaves your Bag, and their list gains no second one)
    if (keepsakeNamed(person, def.name)) {
        take(inv, stack, 1);
        return { result: { summary: `${person.name} has your ${def.name}.`, data, narrate: false, notUsed: `${person.name} already has a keepsake called ${def.name}, so it was not added twice` } };
    }
    giveAway(ctx, inv, stack, person);
    return { result: { summary: `${person.name} keeps your ${def.name}.`, data, narrate: false } };
}

/**
 * A gained item's `| to: Person` (owner, 3 Dec): one of the new pieces goes to that person NPC State holds, as a keepsake (their Equipment); the
 * rest stays yours. → a sentence for the summary, `{ notUsed }` when it could not (no such person, locked, already has one), or null without `to:`.
 */
export function giveOnGain(ctx, inv, line, def, stackIds, qty = null) {
    const to = labelOf(line, 'to');
    if (to === null || !String(to).trim()) return null;
    const person = personNamed(ctx, to);
    if (!person) return { notUsed: `NPC State has no one called ${String(to).trim().slice(0, 40)}, so ${def.name} stays with you` };
    // (cartLoad: a bag given is theirs, anything else they do not use goes in a bag of theirs with room; the rest is a keepsake as before)
    const routed = marked(ctx, 'cartLoad') ? giftTo(ctx, inv, stackIds ?? [], person, qty) : null;
    if (routed) return routed;
    if (person.locked) return { notUsed: `${person.name}'s keepsakes are locked by you, so ${def.name} stays with you` };
    if (keepsakeNamed(person, def.name)) return { notUsed: `${person.name} already has ${def.name}, so this one stays with you` };
    const stack = [...(stackIds ?? [])].map(id => inv.stacks[id]).find(lot => lot && lot.owner === 'party' && lot.qty > 0);
    if (!stack) return null;
    giveAway(ctx, inv, stack, person);
    return { said: `${person.name} keeps the ${def.name}.` };
}

/**
 * How much of a gain of `qty` its `| to:` gives away, as giveOnGain will (rule mark `itemWeight`: only what stays is held to your carry limit):
 * `{ person, gone }`, all of it to a companion with you who takes it whole, one as a keepsake; null when it all stays with you.
 */
export function giftShare(ctx, inv, line, def, qty) {
    if (!marked(ctx, 'giftOnGain')) return null;
    const to = labelOf(line, 'to');
    const person = to === null || !String(to).trim() ? null : personNamed(ctx, to);
    if (!person) return null;
    if (marked(ctx, 'cartLoad') && giftWhole(ctx, inv, def, person)) return { person, gone: qty };
    return person.locked || keepsakeNamed(person, def.name) ? null : { person, gone: 1 };
}

/**
 * A `+ item … | from: Person` line where Person holds a keepsake of that name: the item is yours again (the result), else null. `carry(def)`
 * holds it to what you can carry (it answers whether you are now encumbered) before anything changes.
 */
export function takeLine(ctx, inv, line, env, name, qty, carry) {
    const from = labelOf(line, 'from');
    const person = from === null ? null : personNamed(ctx, from);
    if (!person) return null;
    const found = resolveDef(inv, name);
    const kept = keepsakeNamed(person, name, found.status === 'found' ? inv.defs[found.id].name : cleanName(name));
    // (cartLoad: what Sai has in their bag, or their bag itself, comes back too)
    if (!kept && marked(ctx, 'cartLoad') && found.status === 'found' && keepsakeLineOf(line, [from])?.op === 'take') {
        const def = inv.defs[found.id];
        const have = Object.values(inv.stacks).some(stack => stack.def === def.id && stack.owner === person.id && stack.place === undefined);
        if (have) {
            const heavy = carry(def);
            const back = takeFromBag(ctx, inv, person, def.id, qty);
            if (!back) ctx.fail('NOT_ENOUGH', `${person.name} does not have ${itemText(def.name, qty)}.`);
            return { summary: `You take ${itemText(def.name, qty)} back from ${person.name}.`, data: { def: def.id, qty, owner: 'party', stacks: back.ids, from: person.name, ...(heavy ? { encumbered: true } : {}) }, narrate: false };
        }
    }
    if (!kept || keepsakeLineOf(line, [from])?.op !== 'take') return null;
    if (qty !== 1) ctx.fail('REFUSED', 'A keepsake is one item: take back one at a time.');
    locked(ctx, person);
    let heavy = false;
    const { def, stack } = takeBack(ctx, inv, person, kept, env, { story: true, before: made => { heavy = carry(made); } });
    return {
        summary: `You take ${itemText(def.name, 1)} back from ${person.name}.`,
        data: { def: def.id, qty: 1, owner: 'party', stacks: [stack], from: person.name, ...(heavy ? { encumbered: true } : {}) },
        narrate: false,
    };
}
