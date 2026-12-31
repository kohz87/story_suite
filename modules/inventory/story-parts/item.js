// Captures the story's `+ item` / `- item` / `~ item` lines: gains, losses, renames, notes, counts, wear and repair. Containers, things left at
// a place and keepsakes are in ./item-container.js, ./item-place.js and ./item-keepsake.js.

import { labelOf } from '../../scene/domains/common.js';
import { cleanName, trimText, aliasKey, resolveDef } from '../../scene/names.js';
import { isCurrencyName, countedMoney } from '../money.js';
import { wearPlace, WORN_PLACE } from '../wear-parts/put-on.js';
import { featureOn, FEATURE, MAX_NOTE, MAX_NAME } from '../state.js';
import { itemText } from '../validate.js';
import {
    currencyIn, defineByName, grantInto, knownDef, unbound, stacksOf, shortOf, takeAcross, refuseBound, boundId,
} from '../stacks.js';
import { storyWear, storyRepair } from '../wear.js';
import { carryFits, lineQty, storyItems } from '../lines.js';
import { usedByLine, useInStory } from './used.js';
import { itemAsCoin } from './coin.js';
import { descRoom, marked } from './shared-marked.js';
import { lenientItemLine } from '../lenient-item.js';
import { descFor, lineDesc } from '../desc.js';
import { containerNameOf } from '../container-label.js';
import { containerForGain, moveIntoContainer } from './item-container.js';
import { linePlace, putDown, pickUpLine, alreadyWithYou } from './item-place.js';
import { hereStacks, cartByName, mountHere, cartLeftAt } from './item-here.js';
import { storedPlace } from '../place-resolve.js';
import { giveLine, takeLine, giveOnGain, giftShare } from './item-keepsake.js';
import { mountMark, makeMounts, carrierForGain, loadOnto } from './item-carrier.js';
import { reachable } from '../reach.js';
import { onStabled } from '../mount-reach.js';
import { nearItem } from './item-near.js';
import { saysBag, makeBags } from './item-bag.js';
import { loadOnMount } from './item-load.js';
import { lessNone, takeOut } from './item-taken-out.js';
import { carriedNow, storedFor } from './item-stored.js';
import { isAmmunition, asAmmunition } from '../ammunition.js';
import { toldLoad, offMount, byMount } from './item-told-load.js';
import { townNear, townReach, townFirst } from './item-town.js';
import { mountHolding, takeOff } from './item-off-mount.js';
import { putDownAgain, unloadedAlready } from './item-again.js';
import { putInBag, bagHolding } from './item-bag-move.js';
import { asMountNote } from './item-mount-note.js';
import { countSpot, takenStored } from './item-counted.js';
import { lotsFor, liesThere, lotsMeant, countLots } from './item-lots.js';
import { loseKeepsake } from './item-keepsake-loss.js';
import { asMountLine } from './item-mount.js';
import { wornChange } from './item-worn.js';
import { weighNew, unweighMount } from './item-weight.js';
import { wholeLine } from './item-whole.js';

// A line's own `note:`, or null when it has none or an empty one.
const cleanNote = text => trimText(text ?? '', MAX_NOTE) || null;

// What the story gives past the carry limit (`story-block.encumbrance`): kept, and the party is
// encumbered (derived from the load: inventory.encumbrance), so `true` comes back; with the feature
// off the line is refused with the module's reason, as F39 has it. No module answering: no limit.
function storyCarry(ctx, def, qty, owner) {
    // A mount's riders are judged by the names held in state, never the live persona name: a rename leaves a Re-read as it was.
    const how = { stored: true, ...(marked(ctx, 'mountRiders') ? {} : { riders: false }) };
    const fits = carryFits(ctx, [{ defId: def.id, qty }], owner, how);
    if (!fits || fits.ok) return false;
    if (!featureOn(ctx, FEATURE.encumbrance)) ctx.fail('REFUSED', fits.message);
    return true;
}

// Gives `def` the description it keeps (desc.js descFor: its own, else the line's `| desc:`; `anew`: a story item's is the line's first); true when that is new.
function describe(ctx, def, line, anew = false) {
    const had = def.desc ?? null;
    const desc = (anew && def.id.startsWith('story/') ? lineDesc(line, descRoom(ctx)) : null) ?? descFor(def, { line, max: descRoom(ctx) });
    if (desc !== null) def.desc = desc;
    return desc !== had;
}

const ENCUMBERED_NOTE = ' That is past what you can carry: you are encumbered until something is put down.';

// A gained item's `equipped: <word>` puts it on (H26, no slots: any item, any number, nothing put away; a slot word keeps the place it names).
// (the story's gains go to the party's bag, where nothing is bound)
function equipFromLine(inv, def, stackIds, word) {
    if (word === null || !stackIds?.length) return null;
    const id = [...stackIds].reverse().find(sid => inv.stacks[sid] && inv.stacks[sid].equipped === null);
    if (!id) return null;
    const stack = inv.stacks[id];
    const where = wearPlace(inv, stack, def, word);
    stack.equipped = where;
    return `${def.name} is equipped${where === WORN_PLACE ? '' : ` (${where})`}.`;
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
    line = lessNone(ctx, inv, line);
    const name = cleanName(line?.name);
    if (!name) ctx.fail('INVALID', 'An item line needs the item\'s name.');
    const text = String(line.text ?? '').trim();
    // An "item" named as money (the currency, a coin, "Silver Coins", "3 silver coins") goes to the
    // wallet, as the coin lines read the same words (B-a1-7).
    const currency = currencyIn(ctx);
    if (isCurrencyName(name, currency) || countedMoney(name, currency)) return itemAsCoin(ctx, line, env, currency);
    const mount = asMountLine(ctx, inv, line, name);
    if (mount) return mount;
    const mountNote = asMountNote(ctx, inv, line, name);
    if (mountNote) return mountNote;
    // (owner, 12 Dec: a thing a companion keeps is lost from their keepsakes; only for a reply made with the rule)
    const lotsRule = marked(ctx, 'itemLots');
    if (lotsRule && line.op === '-') {
        const known = resolveDef(inv, name);
        const mine = known.status === 'found' && (reachable(ctx, stacksOf(inv, known.id)).length > 0 || hereStacks(ctx, inv, known.id).length > 0 || lotsFor(ctx, inv, line, known.id, []).length > 0 || toldLoad(ctx, inv, line, known.id).length > 0);
        const lost = loseKeepsake(ctx, line, name, lineQty(ctx, line, 1), !mine);
        if (lost) return lost;
    }
    // (mountTown: nothing in reach, but your own mount in this town holds it: read with that mount in reach)
    const town = townReach(ctx, inv, line, name);
    if (town) return captureItem(town, line, env);
    // (owner, 3 Dec: a `-`/`~` line whose name is no item's is the one near item in its reach; only for a reply made with the rule)
    const near = nearItem(ctx, inv, line.op, name, line) ?? townNear(ctx, inv, line, name);
    if (near) {
        const out = captureItem(ctx, { ...line, name: near.name }, env);
        return { ...out, summary: `${near.from} → ${near.name}: ${out.summary}`, data: { ...out.data, near: near.from } };
    }
    // (bagMoves: "| to: Void", a bag you carry, puts it in there)
    const stowed = putInBag(ctx, inv, line, name, lineQty(ctx, line, 1));
    if (stowed) return stowed;
    // (itemWhole: a thing put down, picked up or given with no number is all of it)
    line = wholeLine(ctx, inv, line, name);
    // Bag v4's item rules (mounts, `on:`, reach) only for a reply made with them: an older reply reads its lines as it did (`bagCarriers`).
    const v4 = marked(ctx, 'bagCarriers');
    if (line.op === '+') {
        // (H22: "| mount" makes a mount or cart, not a note)
        const said = v4 ? mountMark(line) : { mount: false, line };
        // (owner, 3 Dec: a cart's or a mount's name, a handcart or a mule, makes one without "| mount"; only for a reply made with the rule)
        const mountSaid = !said.mount && v4 && marked(ctx, 'itemsHere2') && cartByName(name) ? { ...said, mount: true } : said;
        line = mountSaid.line;
        const asked = lineQty(ctx, line, 1);
        if (asked < 1) ctx.fail('INVALID', 'A gained item needs a quantity of at least 1.');
        // (townLoad: `from:` a mount of yours that has it takes it off there, as many as there are)
        // (bagMoves: `from:` a bag you carry takes it out of there)
        const load = mountHolding(ctx, inv, line, name, asked) ?? bagHolding(ctx, inv, line, name, asked);
        if (load?.already) return load.already;
        const qty = load ? Math.min(asked, load.have) : asked;
        const back = takeLine(ctx, inv, line, env, name, qty, def => storyCarry(ctx, def, 1, 'party'));
        if (back) return back;
        // (owner, 3 Dec: a bare "| equipped" puts the gain on, no slot word needed)
        const bareWorn = marked(ctx, 'giftOnGain') && /^(?:equipped|worn|wearing)$/iu.test(String(line.text ?? '').trim());
        const note = bareWorn ? '' : trimText(labelOf(line, 'note') ?? String(line.text ?? '').trim(), MAX_NOTE);
        const { def, created } = defineByName(ctx, inv, name, env, { note, owner: 'party', supplyKind: marked(ctx, 'supplyKind'), ammo: marked(ctx, 'cartLoad'), words: { kind: labelOf(line, 'kind'), slot: labelOf(line, 'slot') ?? labelOf(line, 'equipped', 'equip', 'worn'), rarity: labelOf(line, 'rarity', 'quality'), soak: labelOf(line, 'soak') } });
        describe(ctx, def, line);
        // (itemWeight: `| weight: 30` on the line that makes a new story item, before the carry check below and a gift's choice of bag; never a mount or cart, which carries, not is carried)
        weighNew(ctx, def, created && !mountSaid.mount, line);
        if (mountSaid.mount && created) def.stack = false;
        // (cartLoad: arrows and bolts are one stacking row, even from a def an older reply made as a weapon; `kind: bag` makes a bag)
        const bagSaid = saysBag(ctx, line);
        if (bagSaid && created) def.stack = false;
        if (!created && marked(ctx, 'cartLoad') && !def.stack && isAmmunition(def.name) && !stacksOf(inv, def.id).some(stack => stack.equipped !== null)) asAmmunition(def);
        const held = storyItems(def, qty);
        const onto = v4 ? carrierForGain(ctx, inv, line, def.id) : null;
        // (cartLoad: a story mount or cart that takes it holds it: its `on`)
        const cart = onto?.mount ?? null;
        const box = cart ? null : onto?.id ? onto : (containerForGain(inv, line, def.id, ctx) ?? onto);
        const owner = onto?.id ? onto.owner : 'party';
        // (owner, 3 Dec: `+ item X | left at: <place>` gains it there, not in the Bag; only for a reply made with the rule)
        const leftWord = marked(ctx, 'itemsHere') && owner === 'party' && (!mountSaid.mount || marked(ctx, 'itemsHere2')) ? cleanName(labelOf(line, 'left at') ?? '') : '';
        const leaveAt = leftWord ? storedPlace(ctx, inv, leftWord) : null;
        // (itemWeight: a story item known already and made a cart here weighs as a mount does from now on, before its load is asked)
        if (mountSaid.mount && !created) unweighMount(ctx, inv, def);
        // Asked before the stacks change: `add` is weight on top of what is carried now (only your own load is held to it).
        // (itemWeight: what a `to:` gives away is not yours to carry: only what stays is held to your limit, what goes to the receiver's, if a carry module gives them one)
        const away = Boolean(leaveAt) || Boolean(cart && !cart.withParty);
        const given = !away && owner === 'party' && marked(ctx, 'itemWeight') ? giftShare(ctx, inv, line, def, held.qty) : null;
        if (given) storyCarry(ctx, def, given.gone, given.person.id);
        const kept = held.qty - (given?.gone ?? 0);
        // (what comes off a mount that is with you is in your load already)
        const heavy = away || load?.withParty || (given && kept < 1) ? false : storyCarry(ctx, def, kept, owner);
        // (owner, 3 Dec: a reply that packs up and moves on takes what was left where it began; a cart or mount you own there, named again, is that one)
        const reach3 = marked(ctx, 'itemsHere3') && !load;
        const cartAt = reach3 && mountSaid.mount && !labelOf(line, 'from') ? cartLeftAt(ctx, inv, def.id) : null;
        if (reach3 && !cartAt && !created && alreadyWithYou(ctx, inv, line, def, held.qty)) return { summary: `${def.name} is already with you.`, data: { def: def.id, qty: held.qty }, narrate: false };
        const picked = load ? takeOff(ctx, inv, load, held.qty, owner === 'party' ? box?.id ?? null : null, !cart && owner === 'party') : pickUpLine(ctx, inv, line, def, held.qty, owner === 'party' ? box?.id ?? null : null, v4, { orStart: reach3, apart: Boolean(cart) || owner !== 'party', ...(cartAt ? { place: cartAt } : {}) });
        const fresh = held.qty - (picked?.taken ?? 0);
        // Given by a story line: the story's own whatever its def (B-a2-2), for what it sells for.
        const stacks = [...(picked?.stacks ?? []), ...(fresh > 0 ? grantInto(ctx, inv, def, fresh, owner, note, false, true, box?.id ?? null, cart?.key ?? null) : [])];
        if (cart) loadOnMount(inv, stacks, cart.key);
        if (owner !== 'party') for (const id of picked?.stacks ?? []) Object.assign(inv.stacks[id], { owner, in: box.id });
        if (mountSaid.mount) makeMounts(inv, stacks, def.name);
        if (bagSaid && !mountSaid.mount) makeBags(inv, stacks, def.name);
        if (leaveAt) {
            putDown(ctx, inv, stacks.map(id => inv.stacks[id]).filter(Boolean), held.qty, leaveAt, v4);
            return {
                summary: `The party gains ${itemText(def.name, held.qty)}, left at ${leaveAt}.`,
                data: { def: def.id, qty: held.qty, owner: 'party', created, place: leaveAt, from: labelOf(line, 'from') ?? '' },
                narrate: false,
                ...(held.problem ? { problem: held.problem } : {}),
                ...(load?.short ? { notUsed: load.short } : {}),
            };
        }
        // (owner, 3 Dec: "| to: Ys" on a gain gives it to Ys (weapons and armour to Equipment, the rest to a bag or Inventory); only for a reply made with the rule)
        const gift = marked(ctx, 'giftOnGain') ? giveOnGain(ctx, inv, line, def, stacks, held.qty) : null;
        const worn = gift?.said ? null : equipFromLine(inv, def, stacks, labelOf(line, 'equipped', 'equip', 'worn') ?? (bareWorn ? '' : null));
        return {
            summary: `${picked && !fresh ? `The party ${load ? 'takes' : 'picks up'} ${itemText(def.name, held.qty)} ${load ? `${load.bag ? 'out of' : 'off'} ${load.name}` : `at ${picked.place}`}.` : `The party gains ${itemText(def.name, held.qty)}.`}${worn ? ` ${worn}` : ''}${cart ? ` It is loaded on ${cart.name}.` : ''}${gift?.said ? ` ${gift.said}` : ''}${heavy ? ENCUMBERED_NOTE : ''}`,
            data: { def: def.id, qty: held.qty, owner: 'party', stacks, created, from: labelOf(line, 'from') ?? '', ...(load?.withParty || (cart && !cart.withParty) ? { stored: held.qty } : {}), ...(heavy ? { encumbered: true } : {}) },
            narrate: false,
            ...(held.problem ? { problem: held.problem } : {}),
            ...(box?.reason || gift?.notUsed || load?.short ? { notUsed: [box?.reason, gift?.notUsed, load?.short].filter(Boolean).join('; ') } : {}),
        };
    }
    if (line.op === '-') {
        const def = knownDef(ctx, inv, name);
        const qty = lineQty(ctx, line, 1);
        if (qty < 1) ctx.fail('INVALID', 'A lost item needs a quantity of at least 1.');
        const gift = giveLine(ctx, inv, line, name, qty);
        if (gift?.result) return gift.result;
        const place = linePlace(ctx, inv, line);
        // (mountWhole: the load of the mount its `on:` names, wherever that stands; mountTown: also to put it down at a place)
        const named = byMount(ctx, inv, line);
        const loaded = place === null || named ? toldLoad(ctx, inv, line, def.id) : [];
        if (place === null && !loaded.length && def.kind === 'consumable' && usedByLine(line, ctx.chat?.reply)) {
            const used = useInStory(ctx, line, def, qty);
            if (used) return used;
        }
        const carried = unbound(ctx, inv, v4 ? reachable(ctx, stacksOf(inv, def.id)) : stacksOf(inv, def.id)).filter(stack => !line.whole || line.whole.includes(stack.id));
        // (owner, 3 Dec: with none carried, what is left where the scene is now is within reach: eaten or used up there)
        // (and a thing already left at the place the line names stays there: nothing to do, for a reply made with the second rule)
        if (!carried.length && loaded.reduce((sum, stack) => sum + stack.qty, 0) < qty && place !== null && marked(ctx, 'itemsHere2') && Object.values(inv.stacks).some(stack => stack.def === def.id && stack.place === place)) {
            return { summary: `${def.name} is already at ${place}.`, data: { def: def.id, place }, narrate: false };
        }
        const within = !carried.length && place === null && marked(ctx, 'itemsHere') ? hereStacks(ctx, inv, def.id) : carried;
        // (owner, 12 Dec: the lots the line names first, what is stored at its `from:` place, a mount's load where the scene is)
        // (downLoose, owner, 30 Dec: put down at a place, the loose ones go before those packed in a bag)
        const down = place !== null && !named && marked(ctx, 'downLoose');
        const near = down || (lotsRule && (place === null || named)) ? lotsFor(ctx, inv, line, def.id, within, { down }) : within;
        // (townLoad: with the town's mounts in reach too, theirs first when it is put down somewhere, else last)
        const held = loaded.length ? [...loaded, ...near.filter(stack => !loaded.includes(stack))] : townFirst(ctx, inv, near, place !== null);
        const have = held.reduce((sum, stack) => sum + stack.qty, 0);
        const again = place === null ? null : putDownAgain(ctx, inv, line, def, { place, qty, have, onMount: loaded.length > 0 });
        if (again) return again;
        if (!have) ctx.fail('NOT_FOUND', `There is no ${def.name} in the inventory.`);
        if (have < qty) ctx.fail('NOT_ENOUGH', shortOf(def.name, have));
        const stored = takenStored(ctx, inv, held, qty);
        if (place === null) takeAcross(inv, held, qty);
        else {
            // (downNote, owner, 30 Dec: a note on the line is what is left there's own)
            const said = marked(ctx, 'downNote') ? cleanNote(labelOf(line, 'note')) : null;
            putDown(ctx, inv, held, qty, place, v4, said);
        }
        return {
            summary: place === null ? `Lost ${itemText(def.name, qty)} (${have - qty} left).` : `${itemText(def.name, qty)} left at ${place} (${have - qty} still carried).`,
            data: { def: def.id, qty, left: have - qty, ...(stored > 0 ? { stored } : {}), ...(place === null ? {} : { place }) },
            narrate: false,
            ...(gift?.notUsed ? { notUsed: gift.notUsed } : {}),
        };
    }
    if (line.op === '~') {
        const def = knownDef(ctx, inv, name);
        const settled = unloadedAlready(ctx, inv, line, def);
        if (settled) return settled;
        const changes = [];
        // (owner, 3 Dec: "| mount" makes a thing you have a mount or cart, for a reply made with the rule; the word is not a note)
        const mountWord = marked(ctx, 'itemsHere2') ? mountMark(line) : { mount: false, line };
        line = mountWord.line;
        const said = mountWord.mount ? String(line.text ?? '').trim() : text;
        if (mountWord.mount) {
            unweighMount(ctx, inv, def);
            changes.push(mountHere(ctx, inv, def));
        }
        // (descNew, owner, 31 Dec: a thing remade is described anew; before it the first description stood)
        if (describe(ctx, def, line, marked(ctx, 'descNew'))) changes.push(`${def.name} is described`);
        const worn = labelOf(line, 'wear');
        if (worn !== null) changes.push(storyWear(ctx, inv, def, worn, trimText(text, MAX_NOTE)).replace(/\.$/, ''));
        // The story's repair word mends a piece (one condition word up) or restores it (back to Good).
        const mended = labelOf(line, 'repair', 'repaired', 'mend');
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
        // (inNone: "| in: none", before it is worn or loaded; one that goes onto a mount leaves its bag there)
        if (line.takenOut && !cleanName(labelOf(line, 'in') ?? '') && !cleanName(labelOf(line, 'on') ?? '')) changes.push(...[takeOut(inv, def, unbound(ctx, inv, reachable(ctx, carriedNow(ctx, inv, def.id))))].filter(Boolean));
        // (wornLine: "| equipped: none" takes a worn thing off, "| equipped: cloak" puts it on, before `in:` looks for a loose one)
        const wornDone = marked(ctx, 'wornLine') ? wornChange(ctx, inv, def, line) : null;
        if (wornDone?.said) changes.push(wornDone.said);
        // (itemLots: with a note or a count, `in:` and `on:` name the lot that lies there already, and nothing moves)
        const noted = labelOf(line, 'note') !== null;
        const counted = labelOf(line, 'qty', 'quantity', 'count') !== null;
        const lies = lotsRule && (noted || counted) && liesThere(ctx, inv, lotsFor(ctx, inv, line, def.id, reachable(ctx, carriedNow(ctx, inv, def.id))), line);
        const box = containerNameOf(line);
        // (mountWhole: or the load of a mount that stands elsewhere, which changes there)
        const told = lies ? [] : toldLoad(ctx, inv, line, def.id);
        // (mountTown: with `left at:`, or `in:` a bag it is not in, that load leaves the mount)
        const off = offMount(ctx, inv, told, linePlace(ctx, inv, line), box);
        const loaded = !off && (noted || counted) ? told : [];
        const there = lies || loaded.length > 0;
        const lotsBefore = stacksOf(inv, def.id).length;
        if (box !== null && !there) changes.push(moveIntoContainer(off ?? ctx, inv, def, box, off ? told : null));
        const onto = v4 ? labelOf(line, 'on') : null;
        if (onto !== null && cleanName(onto) && !there && !off) changes.push(loadOnto(ctx, inv, def, onto));
        const down = linePlace(ctx, inv, line);
        // (cartLoad: with none carried, what is stored at a place or on a stabled mount is the one the line means, and stays where it is)
        const cart3 = marked(ctx, 'cartLoad');
        const stored = () => (cart3 ? storedFor(ctx, inv, def, down) : []);
        if (down !== null) {
            const held = off ? told : unbound(ctx, inv, cart3 ? carriedNow(ctx, inv, def.id) : stacksOf(inv, def.id));
            const away = held.length ? [] : stored();
            if (!held.length && !away.length) ctx.fail('NOT_FOUND', `There is no ${def.name} in the inventory.`);
            if (held.length) {
                putDown(ctx, inv, held, held.reduce((sum, stack) => sum + stack.qty, 0), down, v4);
                changes.push(`${def.name} left at ${down}`);
            } else changes.push(`${def.name} stays where it is stored`);
        }
        // With a wear, container or place label the text says how it happened, not a new note.
        const note = labelOf(line, 'note') ?? (worn === null && mended === null && box === null && onto === null && down === null && !wornDone ? said || null : null);
        const qty = labelOf(line, 'qty', 'quantity', 'count') === null ? null : lineQty(ctx, line, null);
        let problem = null;
        let heavy = false;
        let moved = null;
        const allOf = () => Object.values(inv.stacks).reduce((sum, stack) => sum + (stack.def === def.id ? stack.qty : 0), 0);
        if (note !== null || qty !== null) {
            const carried = cart3 ? carriedNow(ctx, inv, def.id) : stacksOf(inv, def.id);
            // (owner, 3 Dec: with none carried, a thing left where the scene is now can change there: the handcart mended at the cave)
            const here = !carried.length && marked(ctx, 'itemsHere') ? hereStacks(ctx, inv, def.id) : carried;
            // (itemLots: not the lot of a companion who is away, when there is another)
            const near = lotsRule ? reachable(ctx, here) : here;
            const reach = lotsRule ? lotsFor(ctx, inv, line, def.id, near.length ? near : here) : here;
            // (what just left its mount: where it is now)
            const landed = off ? Object.values(inv.stacks).filter(stack => stack.def === def.id && (down === null ? told.includes(stack) : stack.place === down)) : [];
            const held = landed.length ? landed : loaded.length ? loaded : !reach.length && cart3 ? stored() : reach;
            if (!held.length) ctx.fail('NOT_FOUND', `There is no ${def.name} in the inventory.`);
            // (itemLots: several lots just put together by `in:` or `on:` cannot take a count too: how many went in is not said)
            const unsure = qty !== null && lotsBefore > 1 && !there && (box !== null || (onto !== null && cleanName(onto)) || down !== null);
            const lots = held.length === 1 ? held : lotsRule && !unsure ? lotsMeant(ctx, inv, def, held, line) : null;
            if (!lots) ctx.fail('INVALID', `There are several lots of ${def.name}; the line cannot say which one changed.`);
            const [stack] = lots;
            if (qty !== null) refuseBound(ctx, inv, stack);
            if (note !== null) {
                for (const each of lots) each.note = trimText(note, MAX_NOTE);
                changes.push(`${def.name}: ${stack.note || 'note cleared'}`);
            }
            if (qty !== null) {
                if (qty > 1 && !def.stack) ctx.fail('REFUSED', `${def.name} does not stack.`);
                const had = allOf();
                const count = held.length === 1 ? { more: Math.max(0, qty - stack.qty), left: 0 } : countLots(inv, lots, held, qty, there || labelOf(line, 'from') !== null);
                if (!count) ctx.fail('INVALID', `There are several lots of ${def.name}; the line cannot say which one changed.`);
                let now = qty;
                if (count.more > 0) {
                    // A raised count is a gain (r2-1): held to the carry limit.
                    const more = storyItems(def, count.more, true);
                    // Asked before the count moves: `add` is weight on top of what is carried now.
                    if ((stack.place === undefined || !cart3) && !(cart3 && onStabled(ctx, inv, stack)) && storyCarry(ctx, def, more.qty, stack.owner)) heavy = true;
                    stack.qty += more.qty;
                    now = qty - count.more + more.qty;
                    problem = more.problem;
                } else if (held.length === 1) takeAcross(inv, held, stack.qty - qty);
                changes.push(`${def.name} now ${now}${count.left ? ` there (${count.left} more elsewhere)` : ''}`);
                // (for the reply's Changes list: how many more or fewer the line made it, and how many there are, `at` the place or mount they lie at when you do not carry them)
                const at = countSpot(ctx, inv, stack);
                if (allOf() !== had) moved = { changed: allOf() - had, total: at ? now : now + count.left, ...(at ? { at } : {}) };
            }
        }
        if (!changes.length) ctx.fail('INVALID', wornDone?.why ?? `The line changes nothing about ${def.name}.`);
        return {
            summary: `${changes.join('; ')}.${heavy ? ENCUMBERED_NOTE : ''}`,
            data: { def: def.id, ...(moved ?? {}), ...(heavy ? { encumbered: true } : {}) },
            narrate: false,
            ...(problem ? { problem } : {}),
        };
    }
    return ctx.fail('INVALID', `"${line.op} item" is not a change the inventory understands; use +, - or ~.`);
}
