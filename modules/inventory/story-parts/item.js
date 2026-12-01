// Captures the story's `+ item` / `- item` / `~ item` lines: gains, losses, renames, notes, counts, wear and repair. Containers, things left at
// a place and keepsakes are in ./item-container.js, ./item-place.js and ./item-keepsake.js.

import { labelOf } from '../../scene/domains/common.js';
import { cleanName, trimText, aliasKey, resolveDef } from '../../scene/names.js';
import { isCurrencyName, countedMoney } from '../money.js';
import { GEAR, gearStatKey, slotWordOf, placeOf } from '../gear.js';
import { featureOn, FEATURE, MAX_NOTE, gearOn, MAX_NAME } from '../state.js';
import { itemText, baseSlot } from '../validate.js';
import {
    currencyIn, defineByName, grantInto, knownDef, unbound, stacksOf, shortOf, takeAcross, refuseBound, boundId,
} from '../stacks.js';
import { storyWear, storyRepair } from '../wear.js';
import { carryFits, lineQty, storyItems } from '../lines.js';
import { usedByLine, useInStory } from './used.js';
import { itemAsCoin } from './coin.js';
import { marked } from './shared-marked.js';
import { lenientItemLine } from '../lenient-item.js';
import { descFor } from '../desc.js';
import { containerNameOf } from '../container-label.js';
import { containerForGain, moveIntoContainer } from './item-container.js';
import { linePlace, putDown, pickUpLine } from './item-place.js';
import { giveLine, takeLine } from './item-keepsake.js';

// What the story gives past the carry limit (`story-block.encumbrance`): kept, and the party is
// encumbered (derived from the load: inventory.encumbrance), so `true` comes back; with the feature
// off the line is refused with the module's reason, as F39 has it. No module answering: no limit.
function storyCarry(ctx, def, qty, owner) {
    // (a reply captured before the roster counted has no mark: a Re-read judges its lines as its first run did)
    // A mount's riders are judged by the names held in state, never the live persona name: a rename leaves a Re-read as it was.
    const how = { stored: true, ...(marked(ctx, 'carryRoster') ? {} : { legacy: true }), ...(marked(ctx, 'mountRiders') ? {} : { riders: false }) };
    const fits = carryFits(ctx, [{ defId: def.id, qty }], owner, false, how);
    if (!fits || fits.ok) return false;
    if (!featureOn(ctx, FEATURE.encumbrance)) ctx.fail('REFUSED', fits.message);
    return true;
}

// Gives `def` the description it keeps (desc.js descFor: its own, else the line's `| desc:`); true when that is new.
function describe(def, line) {
    const had = def.desc ?? null;
    const desc = descFor(def, { line });
    if (desc !== null) def.desc = desc;
    return desc !== had;
}

const ENCUMBERED_NOTE = ' The party now carries more than it can and is encumbered until something is put down.';

// The stats a line names (`| DEX: +2 | STR: 1`): { DEX: 2, STR: 1 } for the whole numbers above 0; gearDefine holds them to the rarity's budget.
function statWords(line, written = false) {
    const out = {};
    // `written` (the `gearOrder` rule mark, new replies): the order the line wrote them in, so a line over the budget keeps its first-written stats.
    // (a line that still says LUK, gear's sixth stat before it was WIS, is read as WIS)
    const order = written ? [...new Set(Object.keys(line?.labels ?? {}).map(gearStatKey).filter(stat => GEAR.stats.includes(stat)))] : GEAR.stats;
    const valueOf = said => (said === null ? NaN : Number(/^\s*\+?(\d{1,3})\s*$/.exec(said)?.[1]));
    for (const stat of order) {
        // (WIS and an old LUK on one line add up)
        const parts = [labelOf(line, stat.toLowerCase()), stat === 'WIS' ? labelOf(line, 'luk') : null].map(valueOf).filter(n => Number.isSafeInteger(n) && n > 0);
        if (parts.length) out[stat] = parts.reduce((sum, n) => sum + n, 0);
    }
    return out;
}

// With gear on, a gained item's `equipped: <slot>` puts it on: the slot is the word's (weapon, body, off-hand, head, cloak, feet, accessory),
// one item per slot per owner, so what was in it is put away. Equipment only; a word that is no slot, or one the item does not fit, is passed over.
// (the story's gains go to the party's bag, where nothing is bound: a bound piece is a member's, so it is never the one put away here)
function equipFromLine(inv, def, stackIds, word) {
    if (word === null || def.kind !== 'equipment' || !stackIds?.length) return null;
    const named = slotWordOf(word);
    const own = slotWordOf(def.slot);
    if (!named || (own && baseSlot(named) !== baseSlot(own))) return null;
    const id = [...stackIds].reverse().find(sid => inv.stacks[sid] && inv.stacks[sid].equipped === null);
    if (!id) return null;
    const stack = inv.stacks[id];
    let where = placeOf(named);
    if (named === 'accessory') {
        const taken = key => Object.values(inv.stacks).some(other => other.owner === stack.owner && other.id !== stack.id && other.equipped === key);
        where = ['accessory-1', 'accessory-2'].find(key => !taken(key)) ?? 'accessory-1';
    }
    const occupant = Object.values(inv.stacks).find(other => other.id !== stack.id && other.owner === stack.owner && other.equipped === where);
    if (occupant) occupant.equipped = null;
    stack.equipped = where;
    return `${def.name} is equipped (${where}).`;
}

/** `+ item Name | qty | note`, `- item Name | qty`, `~ item Name | note | qty | name` (a rename). */
export function captureItem(ctx, line, env) {
    const inv = ctx.draft('inventory');
    // A slightly wrong line is read plainly first (`itemLenient`), unless its name as written is an item's already.
    if (marked(ctx, 'itemLenient') && resolveDef(inv, cleanName(line?.name)).status === 'none') {
        const read = lenientItemLine(line);
        if (!read.ok) ctx.fail('INVALID', `The item line was not understood: ${read.reason}.`);
        line = read.line;
    }
    const name = cleanName(line?.name);
    if (!name) ctx.fail('INVALID', 'An item line needs the item\'s name.');
    const text = String(line.text ?? '').trim();
    // An "item" named as money (the currency, a coin, "Silver Coins", "3 silver coins") goes to the
    // wallet, as the coin lines read the same words (B-a1-7).
    const currency = currencyIn(ctx);
    if (isCurrencyName(name, currency) || countedMoney(name, currency)) return itemAsCoin(ctx, line, env, currency);
    if (line.op === '+') {
        const qty = lineQty(ctx, line, 1);
        if (qty < 1) ctx.fail('INVALID', 'A gained item needs a quantity of at least 1.');
        const back = takeLine(ctx, inv, line, env, name, qty, def => storyCarry(ctx, def, 1, 'party'));
        if (back) return back;
        const note = trimText(labelOf(line, 'note') ?? text, MAX_NOTE);
        const { def, created } = defineByName(ctx, inv, name, env, { note, owner: 'party', supplyKind: marked(ctx, 'supplyKind'), words: { kind: labelOf(line, 'kind'), slot: labelOf(line, 'slot') ?? labelOf(line, 'equipped', 'equip', 'worn'), rarity: labelOf(line, 'rarity', 'quality'), soak: labelOf(line, 'soak'), stats: statWords(line, marked(ctx, 'gearOrder')), ordered: marked(ctx, 'gearOrder'), finesse: marked(ctx, 'gearFinesse') } });
        describe(def, line);
        const held = storyItems(def, qty);
        // Asked before the stacks change: `add` is weight on top of what is carried now.
        const heavy = storyCarry(ctx, def, held.qty, 'party');
        const box = containerForGain(inv, line, def.id);
        const picked = pickUpLine(ctx, inv, line, def, held.qty, box?.id ?? null);
        const fresh = held.qty - (picked?.taken ?? 0);
        // Given by a story line: the story's own whatever its def (B-a2-2), for what it sells for.
        const stacks = [...(picked?.stacks ?? []), ...(fresh > 0 ? grantInto(ctx, inv, def, fresh, 'party', note, false, true, box?.id ?? null) : [])];
        const worn = gearOn(ctx) ? equipFromLine(inv, def, stacks, labelOf(line, 'equipped', 'equip', 'worn')) : null;
        return {
            summary: `${picked && !fresh ? `The party picks up ${itemText(def.name, held.qty)} at ${picked.place}.` : `The party gains ${itemText(def.name, held.qty)}.`}${worn ? ` ${worn}` : ''}${heavy ? ENCUMBERED_NOTE : ''}`,
            data: { def: def.id, qty: held.qty, owner: 'party', stacks, created, from: labelOf(line, 'from') ?? '', ...(heavy ? { encumbered: true } : {}) },
            narrate: false,
            ...(held.problem ? { problem: held.problem } : {}),
            ...(box?.reason ? { notUsed: box.reason } : {}),
        };
    }
    if (line.op === '-') {
        const def = knownDef(ctx, inv, name);
        const qty = lineQty(ctx, line, 1);
        if (qty < 1) ctx.fail('INVALID', 'A lost item needs a quantity of at least 1.');
        const gift = giveLine(ctx, inv, line, name, qty);
        if (gift?.result) return gift.result;
        const place = linePlace(ctx, inv, line);
        if (place === null && def.kind === 'consumable' && usedByLine(line, ctx.chat?.reply)) {
            const used = useInStory(ctx, line, def, qty);
            if (used) return used;
        }
        const held = unbound(ctx, inv, stacksOf(inv, def.id));
        const have = held.reduce((sum, stack) => sum + stack.qty, 0);
        if (!have) ctx.fail('NOT_FOUND', `There is no ${def.name} in the inventory.`);
        if (have < qty) ctx.fail('NOT_ENOUGH', shortOf(def.name, have));
        if (place === null) takeAcross(inv, held, qty);
        else putDown(ctx, inv, held, qty, place);
        return {
            summary: place === null ? `Lost ${itemText(def.name, qty)} (${have - qty} left).` : `${itemText(def.name, qty)} left at ${place} (${have - qty} still carried).`,
            data: { def: def.id, qty, left: have - qty, ...(place === null ? {} : { place }) },
            narrate: false,
            ...(gift?.notUsed ? { notUsed: gift.notUsed } : {}),
        };
    }
    if (line.op === '~') {
        const def = knownDef(ctx, inv, name);
        const changes = [];
        // (the first description stands: a later line never writes over it)
        if (describe(def, line)) changes.push(`${def.name} is described`);
        const worn = labelOf(line, 'wear');
        if (worn !== null) changes.push(storyWear(ctx, inv, def, worn, trimText(text, MAX_NOTE)).replace(/\.$/, ''));
        // With gear on, the story's repair word mends a piece (one condition word up) or restores it (back to Good).
        const mended = gearOn(ctx) ? labelOf(line, 'repair', 'repaired', 'mend') : null;
        if (mended !== null) changes.push(storyRepair(ctx, inv, def, mended).replace(/\.$/, ''));
        const rename = labelOf(line, 'name', 'rename');
        if (rename !== null && cleanName(rename) && cleanName(rename) !== def.name) {
            const lots = stacksOf(inv, def.id);
            if (lots.length) refuseBound(ctx, inv, lots.find(lot => boundId(ctx, lot)) ?? lots[0]);
            const next = cleanName(rename);
            const key = aliasKey(next);
            const taken = (inv.aliases[key] && inv.aliases[key] !== def.id)
                || Object.values(inv.defs).some(other => other.id !== def.id && aliasKey(other.name) === key);
            if (taken) ctx.fail('REFUSED', `"${next}" is already the name of another item.`);
            if (next.length > MAX_NAME) ctx.fail('INVALID', `An item needs a name of 1 to ${MAX_NAME} characters.`);
            const old = def.name;
            inv.aliases[aliasKey(old)] ??= def.id;
            inv.aliases[key] = def.id;
            def.name = next;
            changes.push(`${old} is now called ${next}`);
        }
        const box = containerNameOf(line);
        if (box !== null) changes.push(moveIntoContainer(ctx, inv, def, box));
        const down = linePlace(ctx, inv, line);
        if (down !== null) {
            const held = unbound(ctx, inv, stacksOf(inv, def.id));
            if (!held.length) ctx.fail('NOT_FOUND', `There is no ${def.name} in the inventory.`);
            putDown(ctx, inv, held, held.reduce((sum, stack) => sum + stack.qty, 0), down);
            changes.push(`${def.name} left at ${down}`);
        }
        // With a wear, container or place label the text says how it happened, not a new note.
        const note = labelOf(line, 'note') ?? (worn === null && mended === null && box === null && down === null ? text || null : null);
        const qty = labelOf(line, 'qty', 'quantity', 'count') === null ? null : lineQty(ctx, line, null);
        let problem = null;
        let heavy = false;
        if (note !== null || qty !== null) {
            const held = stacksOf(inv, def.id);
            if (!held.length) ctx.fail('NOT_FOUND', `There is no ${def.name} in the inventory.`);
            if (held.length > 1) ctx.fail('INVALID', `There are several lots of ${def.name}; the line cannot say which one changed.`);
            const stack = held[0];
            if (qty !== null) refuseBound(ctx, inv, stack);
            if (note !== null) {
                stack.note = trimText(note, MAX_NOTE);
                changes.push(`${def.name}: ${stack.note || 'note cleared'}`);
            }
            if (qty !== null) {
                if (qty > 1 && !def.stack) ctx.fail('REFUSED', `${def.name} does not stack.`);
                if (qty === 0) delete inv.stacks[stack.id];
                else if (qty > stack.qty) {
                    // A raised count is a gain (r2-1): held to the carry limit.
                    const held = storyItems(def, qty - stack.qty, true);
                    // Asked before the count moves: `add` is weight on top of what is carried now.
                    if (storyCarry(ctx, def, held.qty, stack.owner)) heavy = true;
                    stack.qty += held.qty;
                    problem = held.problem;
                } else stack.qty = qty;
                changes.push(`${def.name} now ${qty === 0 ? 0 : stack.qty}`);
            }
        }
        if (!changes.length) ctx.fail('INVALID', `The line changes nothing about ${def.name}.`);
        return {
            summary: `${changes.join('; ')}.${heavy ? ENCUMBERED_NOTE : ''}`,
            data: { def: def.id, ...(heavy ? { encumbered: true } : {}) },
            narrate: false,
            ...(problem ? { problem } : {}),
        };
    }
    return ctx.fail('INVALID', `"${line.op} item" is not a change the inventory understands; use +, - or ~.`);
}
