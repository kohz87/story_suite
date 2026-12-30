// `reply.changes`: what one reply changed, for the ✦ reply menu and the inline row under it. Built only from the reply's own receipts
// (tools.receipts) and the state the query is asked on, so a swipe, a middle delete, a rewind, a reload and an edited Re-read answer as a rebuild does.

import { isPartyReceipt, partyLines, readerJoins } from './reply-party-lines.js';

const ITEM = 'capture.item';
const COIN = 'capture.coin';
const PLACE = 'capture.place';
const PRESENT = 'capture.present';
const PERSON = 'capture.npc';
const SHOWN = new Set([ITEM, COIN, PLACE, PRESENT, PERSON]);

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');
const whole = value => Number.isSafeInteger(value) && value > 0;

const headOf = headIndex => {
    try { return typeof headIndex === 'function' ? headIndex() : -1; } catch { return -1; }
};

// A line a module's own receipt asks the card to show: `data.card: { line, detail?, refused? }` (any module's; `refused` for a line it did not apply).
const cardOf = receipt => (isRec(receipt.data?.card) && text(receipt.data.card.line) ? receipt.data.card : null);

// `from`: the module that wrote the line (the Changes list files it under that module).
// A time line's notice is filed with the time (`clock`), a refused one with the lines not used (`warn`).
const glyphOf = receipt => (receipt.type !== 'capture.time' ? 'note' : cardOf(receipt).refused === true ? 'warn' : 'clock');
const ownLines = receipts => receipts.filter(cardOf).map(receipt => ({ glyph: glyphOf(receipt), line: text(cardOf(receipt).line).slice(0, 240), detail: text(cardOf(receipt).detail).slice(0, 240) || null, applied: cardOf(receipt).refused !== true, from: text(receipt.module) }));

// The lines other parts word themselves (the time a reply passed, its quests and leads): each answers [{ glyph, line, detail, applied, receipts }].
const PART_QUERIES = ['time.replyLines', 'quest.replyLines'];
function partLines(tools, index, assisted, since) {
  return PART_QUERIES.flatMap(name => {
    let answer = [];
    try { answer = tools?.hasQuery?.(name) ? tools.query(name, { index, ...(since ? { since } : {}) }) ?? [] : []; } catch { answer = []; }
    return answer.map(({ receipts, ...line }) => ({ ...line, assist: receipts.length > 0 && receipts.every(id => assisted.has(id)) }));
  });
}

function receiptsOf(tools, index) {
  let list = [];
  try { list = typeof tools?.receipts === 'function' ? tools.receipts() ?? [] : []; } catch { list = []; }
  return list.filter(entry => entry?.index === index && isRec(entry.receipt)).map(entry => entry.receipt);
}

// A time line's card is not stored: Story Director words it (`director.timeCards`) from the clock before the reply as it is replayed now
// (`stateBefore`), so a delete of an earlier reply changes it with the story.
function withTimeCards(all, tools, index, stateBefore) {
  if (!all.some(receipt => receipt.type === 'capture.time') || !tools?.hasQuery?.('director.timeCards')) return all;
  try {
    const state = typeof stateBefore === 'function' ? stateBefore(index) : null;
    if (!state) return all;
    const time = state.domains?.director?.time;
    const cards = tools.query('director.timeCards', { clock: { minutes: time?.minutes ?? null, fromDefault: time?.fromDefault === true }, receipts: all });
    return all.map((receipt, at) => (cards?.[at] ? { ...receipt, data: { ...receipt.data, card: cards[at] } } : receipt));
  } catch { return all; }
}

// `all`: every receipt of the reply (the reader's own too: the time cards walk the clock through all of them).
function receiptsAt(all, state) {
    // The reader's own edits are not the reply's changes (a `ui` receipt); every other cause is. The join card's answers are (Add to party, a bench choice, Edit first's
    // Character: readerJoins): the reply offered the companion, so their joining is the reply's.
    const joins = new Set(readerJoins(all, state));
    return all.filter(receipt => ((SHOWN.has(receipt.type) || isPartyReceipt(receipt) || cardOf(receipt)) && receipt.cause !== 'ui') || joins.has(receipt));
}

// A line Assist wrote (the repair's or the safety net's lines; capture marks their receipts `assist`), not the reply's own.
const fromAssist = receipt => receipt.assist === 'now' || receipt.assist === 'late';

// The name an item definition shows: the state's own, else the id without its pack prefix.
const nameOf = (state, def) => text(state?.domains?.inventory?.defs?.[def]?.name) || text(def).replace(/^[^/]*\//, '');

function itemLines(receipts, state) {
  const net = new Map();
  const totals = new Map();
  for (const receipt of receipts.filter(item => item.type === ITEM)) {
    const data = isRec(receipt.data) ? receipt.data : {};
    if (!text(data.def)) continue;
    // A line that sets a new count ("~ item Rations | qty: 24") says by how many it changed, and how many there are now.
    if (Number.isSafeInteger(data.changed) && Number.isSafeInteger(data.total)) {
      // (`at`: they lie at a place or on a mount away from you, "at Loft": a line of its own, not one with what you carry)
      const key = text(data.at) ? `${data.def}\n${text(data.at)}` : data.def;
      net.set(key, (net.get(key) ?? 0) + data.changed);
      totals.set(key, data.total);
      continue;
    }
    if (!whole(data.qty)) continue;
    // A removal says how many are left (`left`); an add does not.
    const signed = Number.isFinite(data.left) ? -data.qty : data.qty;
    net.set(data.def, (net.get(data.def) ?? 0) + signed);
    // (what was gained at a place, taken from one or from a mount that is away (`stored`: how many), changes nothing of what you carry)
    const stored = signed > 0 && text(data.place) ? data.qty : whole(data.stored) ? data.stored : 0;
    if (totals.has(data.def)) totals.set(data.def, totals.get(data.def) + signed - Math.sign(signed) * stored);
  }
  return [...net].filter(([, qty]) => qty !== 0).map(([key, qty]) => {
    const [def, at] = key.split('\n');
    return { glyph: 'item', line: `${qty > 0 ? '+' : '−'}${Math.abs(qty)} ${nameOf(state, def)}`, detail: totals.has(key) ? `now ${totals.get(key)}${at ? ` ${at}` : ''}` : null, applied: true };
  });
}

function coinLines(receipts) {
  let total = 0;
  const theirs = [];
  for (const receipt of receipts.filter(item => item.type === COIN)) {
    const amount = receipt.data?.amount;
    // (a companion's own purse: its line; and coins that are theirs alone are none of yours)
    if (text(receipt.data?.purse?.said)) theirs.push({ glyph: 'coin', line: text(receipt.data.purse.said), detail: null, applied: true });
    if (receipt.data?.purse && receipt.data.owner !== 'party') continue;
    // `wallet.receive` says "receives"; a payment says "pays" (the money guard reads it the same way).
    if (Number.isSafeInteger(amount)) total += / receives /u.test(text(receipt.summary)) ? amount : -amount;
  }
  return [...(total === 0 ? [] : [{ glyph: 'coin', line: `${total > 0 ? '+' : '−'}${Math.abs(total)}`, detail: null, applied: true }]), ...theirs];
}

function sceneLines(receipts) {
  const lines = [];
  const moved = receipts.filter(item => item.type === PLACE && item.data?.moved === true && text(item.data.name)).pop();
  if (moved) lines.push({ glyph: 'road', line: `To ${text(moved.data.name)}`, detail: null, applied: true });
  const here = new Map();
  for (const receipt of receipts.filter(item => item.type === PRESENT)) {
    for (const name of Array.isArray(receipt.data?.added) ? receipt.data.added : []) if (text(name)) here.set(text(name), 'arrived');
    for (const name of Array.isArray(receipt.data?.removed) ? receipt.data.removed : []) if (text(name)) here.set(text(name), 'left');
  }
  for (const [name, what] of here) lines.push({ glyph: 'people', line: `${name} ${what}`, detail: null, applied: true });
  return lines;
}

// The pacing words NPC State put in a receipt's summary when the day's allowance held a move back (npc-meters pacingNote: "… today's <tier> is
// used on <date>"), after "<name>: nothing changed (" or after the moves it cut ("<name>: trust 1 → 2 (major counted as minor: today's …)").
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function paceOf(receipt, name) {
  const found = new RegExp(`${escape(name)}: [^()]*\\(([^()]*today's[^()]*)\\)`, 'u').exec(text(receipt.summary));
  return found ? text(found[1]) : '';
}

// A moment counted at a part, the day's full ones used or the approach a repeat (NPC State's `data.rest`: { given: { meter: { add, saved } }, full?, again? }): [what it gave, why], or null.
function partOf(data, name) {
  const given = isRec(data.rest?.given) ? Object.entries(data.rest.given).filter(([, each]) => Number.isFinite(each?.add) && Number.isFinite(each?.saved)) : [];
  if (!given.length) return null;
  const { full, again } = data.rest;
  const why = [text(again), Number.isSafeInteger(full) ? `${full} full ${full === 1 ? 'moment' : 'moments'} used today` : ''].filter(Boolean).join('; ');
  const moved = new Set((Array.isArray(data.changes) ? data.changes : []).map(move => move?.meter));
  const waiting = given.filter(([meter]) => !moved.has(meter));
  if (!waiting.length) return { line: '', why };
  const saved = waiting.map(([, each]) => Math.abs(each.saved));
  const kept = saved.every(each => each === saved[0]) ? String(saved[0]) : waiting.map(([meter], at) => `${meter} ${saved[at]}`).join(', ');
  return { line: `${name}: ${waiting.map(([meter, each]) => `${meter} ${each.add > 0 ? '+' : '−'}${Math.abs(each.add)}`).join(', ')} (${kept} saved towards the next point)`, why };
}

// What a `~ npc` line moved, from its receipt (NPC State's `data.changes`: { meter, before, after, held, stop, saved }): "Wenna Coll: trust 0 → 1".
// A move held back is `held: true` with its why as the detail: a cap stopped it ("held at 22, at the <stop>"), or the day's allowance moved nothing.
// One that counted whole with part-points left over says what is `saved`; it is not held back. Nor is one the day counted as a smaller moment (`kept`: the
// part-points then waiting); one stopped on a milestone gate (`gate`: { at, needs }) is, and says what opens it. An older receipt has neither and keeps its words.
function personLines(receipts) {
  const lines = [];
  for (const receipt of receipts.filter(item => item.type === PERSON)) {
    const data = isRec(receipt.data) ? receipt.data : {};
    const name = text(data.name);
    if (!name) continue;
    const moves = (Array.isArray(data.changes) ? data.changes : []).filter(move => isRec(move) && text(move.meter) && Number.isFinite(move.before) && Number.isFinite(move.after));
    const part = partOf(data, name);
    const pace = part ? '' : paceOf(receipt, name);
    const less = /^(\w+) counted as (\w+):/u.exec(pace);
    for (const move of moves) {
      const gate = isRec(move.gate) && move.held === true ? `at the ${move.gate.at} gate: needs ${/^[aeiou]/u.test(text(move.gate.needs)) ? 'an' : 'a'} ${text(move.gate.needs)} moment to go further` : '';
      const eased = !gate && less && Number.isFinite(move.kept) ? `another ${less[1]} moment today, counted as ${less[2]}${move.kept > 0 ? ` · ${move.kept} saved towards the next point` : ''}` : '';
      const capped = move.held === true ? `held at ${move.after}${text(move.stop) ? `, at the ${text(move.stop)}` : ''}` : '';
      const why = gate || (eased ? '' : [pace, capped].filter(Boolean).join('; '));
      const saved = Number.isFinite(move.saved) && move.saved > 0 ? `${move.saved} saved towards the next point` : '';
      lines.push({ glyph: 'people', line: `${name}: ${text(move.meter)} ${move.before} → ${move.after}`, detail: why || eased || part?.why || saved || null, applied: true, ...(why ? { held: true } : {}) });
    }
    if (part?.line) lines.push({ glyph: 'people', line: part.line, detail: part.why, applied: true });
    if (pace && !moves.length) lines.push({ glyph: 'people', line: `${name}: nothing moved`, detail: pace, applied: true, held: true });
  }
  return lines;
}

/**
 * `reply.changes({ index? })` → { lines: [{ glyph, line, detail, applied, assist, held? }], refused: [], stateThen: { place, weather } } for reply `index`
 * (the head reply by default), or null when the reply has no receipts (the card hides). `refused` is [] here: the lines a reply did not use
 * are told by the turn once and kept nowhere a reload can read. `stateThen` is the place and weather of the state the query is asked on
 * (`{ asOf: index }` gives that reply's own).
 */
export function replyChanges(state, args, tools, headIndex, stateBefore) {
  const wanted = isRec(args) && Number.isInteger(args.index) ? args.index : headOf(headIndex);
  if (!Number.isInteger(wanted) || wanted < 0) return null;
  const all = receiptsOf(tools, wanted);
  const receipts = receiptsAt(withTimeCards(all, tools, wanted, stateBefore), state);
  const parts = partLines(tools, wanted, new Set(all.filter(fromAssist).map(receipt => receipt.id)), isRec(args) ? args.since : null);
  if (!receipts.length && !parts.length) return null;
  let weather = null;
  try { weather = tools?.hasQuery?.('scene.weather') ? text(tools.query('scene.weather')?.text) || null : null; } catch { weather = null; }
  // Own lines and Assist's are worked out apart, so a total never mixes them, and each Assist line is marked.
  const linesOf = list => [...itemLines(list, state), ...coinLines(list), ...sceneLines(list), ...personLines(list), ...partyLines(list, state), ...ownLines(list)];
  const own = linesOf(receipts.filter(item => !fromAssist(item))).map(line => ({ ...line, assist: false }));
  const assist = linesOf(receipts.filter(fromAssist)).map(line => ({ ...line, assist: true }));
  // The time leads the list (the time passed, then its notices); quests and leads follow the reply's other lines.
  const lines = [...parts.filter(line => line.glyph === 'clock'), ...own, ...assist, ...parts.filter(line => line.glyph !== 'clock')];
  return {
    lines: [...lines.filter(line => line.glyph === 'clock'), ...lines.filter(line => line.glyph !== 'clock')],
    refused: [],
    stateThen: { place: text(state?.domains?.scene?.place?.name), weather },
  };
}
