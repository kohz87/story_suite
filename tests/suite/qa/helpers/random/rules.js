// Random chats, the rules one state must hold by itself (nothing about how it came to be): the domains' own validators, whole counts, items that
// lie somewhere, one mount in one place, and every told place where its words say.
import { companyOf } from './play.js';
import { PACK_PLACES } from './world.js';

const WAYS = { north: [0, 1], south: [0, -1], east: [1, 0], west: [-1, 0], 'north-east': [1, 1], 'south-east': [1, -1], 'north-west': [-1, 1], 'south-west': [-1, -1] };

/** What a validator says of the state now. */
function validators(host, state) {
    return Object.keys(state.domains).flatMap(name => {
        const validate = host.registry.validator(name);
        return typeof validate === 'function' ? (validate(state.domains[name], state) ?? []).map(error => `${name}: ${error}`) : [];
    });
}

// How often the Bag shows each stack (its tab and its Edit read this one answer): one owned by you or by someone travelling with you.
function shown(host) {
    const times = new Map();
    for (const { stack } of host.sdk.query('inventory.bagEdit', { people: companyOf(host) }).items) times.set(stack, (times.get(stack) ?? 0) + 1);
    return times;
}

/**
 * Counts, containers and mounts. A thing's `in` may outlive its container (lost, given away: container-holder.js), and its `on` its mount once a reply
 * was deleted or read again (`mended`: mount-load.js): it is then carried loose, so what is asked is that the Bag shows it, once.
 */
function things(host, state, mended) {
    const { defs = {}, stacks = {}, wallets = {} } = state.domains.inventory ?? {};
    const mounts = state.domains.scene?.mounts ?? {};
    const out = [];
    for (const [owner, { coin = 0 }] of Object.entries(wallets)) if (!Number.isSafeInteger(coin) || coin < 0) out.push(`the purse of ${owner} holds ${coin}`);
    for (const [id, stack] of Object.entries(stacks)) {
        const name = defs[stack.def]?.name;
        if (!name) { out.push(`stack ${id} has no definition`); continue; }
        if (!Number.isSafeInteger(stack.qty) || stack.qty < 1) out.push(`${name} counts ${stack.qty}`);
        const seen = new Set([id]);
        for (let at = stack.in; at !== undefined && stacks[at]; at = stacks[at].in) {
            if (seen.has(at)) { out.push(`${name} lies in itself`); break; }
            seen.add(at);
        }
        if (stack.on !== undefined && !Object.hasOwn(mounts, stack.on) && !mended) out.push(`${name} is loaded on a mount that is gone`);
        if (stack.on !== undefined && stack.place !== undefined) out.push(`${name} is on a mount and left at ${stack.place}`);
    }
    const times = shown(host), owners = new Set(['party', ...companyOf(host).map(({ id }) => id)]);
    for (const [id, stack] of Object.entries(stacks)) if (owners.has(stack.owner) && times.get(id) !== 1) out.push(`the Bag shows ${defs[stack.def]?.name} ${times.get(id) ?? 0} times`);
    const names = Object.values(mounts).map(mount => mount.name.toLowerCase());
    if (new Set(names).size !== names.length) out.push('one mount is two');
    return out;
}

const parsed = text => {
    const match = /^(?:about )?([\d.]+) (km|m) (north-east|south-east|north-west|south-west|north|south|east|west) of (.+)$/.exec(text ?? '');
    return match && { km: Number(match[1]) / (match[2] === 'm' ? 1000 : 1), step: WAYS[match[3]], of: match[4].toLowerCase().replace(/^the /, '') };
};

/**
 * Every place of a town told from its town or another place of it lies where its words say from where that one is now, unless the one it names is
 * gone (it stays at its saved point: told-from.js); no place is told from itself, however far round; every point is a pair of numbers.
 */
function places(host) {
    const view = host.sdk.query('atlas.view', {});
    if (!view?.places) return [];
    const { north, east } = view.orient ?? {};
    const out = [];
    const townOf = place => (place.name.includes(' / ') ? place.name.split(' / ')[0] : '');
    for (const place of view.places) {
        if ((place.x === null) !== (place.y === null) || (place.x !== null && place.x !== undefined && !(Number.isFinite(place.x) && Number.isFinite(place.y)))) out.push(`${place.name} lies at ${place.x}, ${place.y}`);
        const seen = new Set([place.id]);
        for (let at = view.places.find(other => other.id === place.from); at; at = view.places.find(other => other.id === at.from)) {
            if (seen.has(at.id)) { out.push(`${place.name} is told from itself`); break; }
            seen.add(at.id);
        }
        const said = parsed(place.told), town = townOf(place);
        if (!said || !town || PACK_PLACES.includes(place.name)) continue;
        const named = view.places.filter(other => other.id !== place.id && (other.name.toLowerCase() === said.of || (townOf(other) === town && other.name.toLowerCase().endsWith(` / ${said.of}`)) || (said.of === 'town' && other.name === town)));
        if (named.length !== 1 || !Number.isFinite(named[0].x)) continue;
        const [anchor] = named, length = Math.hypot(...said.step), units = said.km / view.kmPerUnit;
        const x = anchor.x + said.step[0] / length * units * (east === 'left' ? -1 : 1), y = anchor.y + said.step[1] / length * units * (north === 'down' ? -1 : 1);
        if (Math.hypot(place.x - x, place.y - y) > 1e-4) out.push(`${place.name}, told ${place.told}, lies at ${place.x}, ${place.y}, not at ${x}, ${y} (${anchor.name} is at ${anchor.x}, ${anchor.y})`);
    }
    return out;
}

/** The first rule the host's state breaks now: { rule, message } or null (`mended`: see things). */
export function brokenRule(host, { mended = false } = {}) {
    const state = host.head();
    for (const [rule, found] of [['valid', validators(host, state)], ['things', things(host, state, mended)], ['places', places(host)]]) if (found.length) return { rule, message: found[0] };
    const ours = host.turn.problems().find(row => row.code === 'FAILED' || /would not be valid|is not a function|Cannot read|not defined/.test(row.message ?? ''));
    return ours ? { rule: 'problems', message: `${ours.line ?? ''} ${ours.message}` } : null;
}
