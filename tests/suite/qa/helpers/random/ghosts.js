// Random chats, a place edited out of a reply: after the Re-read it is on the map only while something names it, the texts of the chat or the state
// beside the map, or the reader changed it by hand (modules/atlas/atlas/stale-visit.js). Worked out from the texts, not by that rule.
import { PACK_PLACES } from './world.js';

const PLACE = /^\/domains\/atlas\/places\/(pl_[0-9a-z]{8})$/;
const recordOf = message => message?.extra?.storySuite;
// The state without the map itself and what only notes how a day or a reply went (the diary, the pulse's log).
function beside(state) {
    const { atlas: _map, chronicle: { days: _days, dayFacts: _facts, ...chronicle } = {}, director: { pulse: _log, ...director } = {}, ...rest } = state.domains;
    return JSON.stringify({ ...rest, chronicle, director }).toLowerCase();
}

/** The places the reply at `index`, just edited and read again, still puts on the map though nothing names them, in words, or ''. */
export function ghostsOf(host, index) {
    const { chat } = host.ctx, state = host.head();
    const { ops = [], receipts = [] } = recordOf(chat[index]) ?? {};
    // (the reader's own change of a place may be stored on this very reply, and makes a pack's place the map's own)
    const byHand = new Set(receipts.filter(receipt => receipt.type === 'atlas.edit').map(receipt => receipt.data?.place));
    const made = ops.filter(op => op.op === 'add' && PLACE.test(op.path)).map(op => op.value);
    const told = chat.filter(message => !message.is_user).map(message => message.mes).join('\n').toLowerCase();
    const texts = `${told}\n${beside(state)}`;
    // (a spot is written by its own name: "~ place Deep Cave", told in Sails, is "Sails / Deep Cave" on the map)
    const named = name => texts.includes(name) || told.includes(name.split(' / ').at(-1));
    const others = JSON.stringify(chat.filter((_, at) => at !== index).map(message => recordOf(message)?.ops ?? []));
    // (a visit that made a spot and its town goes or stays whole)
    if (made.some(({ id, name }) => byHand.has(id) || PACK_PLACES.includes(name) || named(name.toLowerCase()) || others.includes(id))) return '';
    return made.filter(({ id }) => state.domains.atlas.places[id]).map(({ name }) => name).join(', ');
}
