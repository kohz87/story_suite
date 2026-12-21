// `reply.rolls`: the checks one reply rolled, as the reply's Rolls fold reads them: [{ who, skill, difficulty, die, parts, total, band, unrolled?, rank? }].
// Built only from the reply's own receipts (each `? check` names its row in the Checks module's roll history, read on the state asked on), so
// replay answers as live does. Every receipt read is here.

const BANDS = Object.freeze({ great: 'great', success: 'success', 'at a cost': 'cost', failure: 'failure' });

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');

// What the roll gave, after the result: the receipt's own words (`data.aside`, "Windsense +10 (65/100)"), else what its history entry keeps ("practice +5").
function noteOf(aside, entry) {
  if (text(aside)) return text(aside);
  const practice = entry?.practice;
  return Number.isSafeInteger(practice?.gained) && practice.gained > 0 ? `practice +${practice.gained}${practice.rankUp ? `, reaches ${String(practice.rankUp).slice(0, 24)}` : ''}` : '';
}

// A `? check` rolled once (`data.v2.result` naming its entry in the roll history, which holds the skill, the roller and the difficulty's word).
function checkRow(result, state, aside) {
  const entry = state?.domains?.checks?.log?.[result.check];
  const actor = state?.domains?.checks?.policy?.actors?.[result.actor];
  return {
    who: text(entry?.who) || text(actor?.name) || 'You',
    skill: text(entry?.skill),
    difficulty: [text(entry?.difficulty), text(entry?.difficulty) ? `(${result.dc})` : String(result.dc ?? '')].filter(Boolean).join(' '),
    die: result.die,
    parts: (Array.isArray(result.modifiers) ? result.modifiers : []).filter(isRec).map(part => ({ label: text(part.reason), amount: part.amount })),
    total: result.total,
    band: BANDS[result.band] ?? null,
    // (a pre-rolled try the story never got to shows that instead of its practice)
    note: entry?.reached === false ? 'not reached' : noteOf(aside, entry),
    // (rule mark rankTasks: a task below the roller's rank passed without a roll; `rank` is their rank's name)
    ...(text(result.unrolled) ? { unrolled: true, rank: text(result.unrolled) } : {}),
  };
}

// A check rolled before the reply (the pre-roll's receipt names its entry in the roll history, `data.check`, with no result of its own): the entry is the result.
function fromLog(id, state) {
  const entry = typeof id === 'string' ? state?.domains?.checks?.log?.[id] : null;
  if (!isRec(entry) || !Number.isFinite(entry.die)) return null;
  const band = Object.entries(BANDS).find(([, value]) => value === entry.band)?.[0] ?? entry.band;
  return { check: id, actor: entry.actor ?? null, dc: entry.dc, die: entry.die, total: entry.total, band, modifiers: (Array.isArray(entry.parts) ? entry.parts : []).filter(isRec).map(part => ({ reason: part.reason ?? part.label, amount: part.amount })), ...(text(entry.unrolled) ? { unrolled: entry.unrolled } : {}) };
}

// Reply `index`'s receipts in order, without those of blocks replay skipped (`problems()`: the store's, each naming its skipped receipts).
function standingReceipts(index, tools, problems) {
  let entries = [], found = [];
  try { entries = tools?.receipts?.() ?? []; } catch { entries = []; }
  try { found = problems?.() ?? []; } catch { found = []; }
  const skipped = new Set(found.filter(problem => problem?.index === index).flatMap(problem => (Array.isArray(problem.receipts) ? problem.receipts : [])));
  return entries.filter(entry => entry?.index === index && isRec(entry.receipt) && !skipped.has(entry.receipt.id)).map(entry => entry.receipt);
}

/** `reply.rolls({ index })` → the rolls of reply `index` in the order they were made; [] when it rolled nothing. */
export function replyRolls(state, args, tools, problems) {
  const index = Number.isInteger(args?.index) ? args.index : tools?.reply?.index;
  const receipts = standingReceipts(index, tools, problems);
  const seen = new Set();
  const rows = [];
  for (const receipt of receipts) {
    // (a pre-rolled list holds its rolls in order, `data.rolls`)
    const made = Array.isArray(receipt.data?.rolls) ? receipt.data.rolls.map(roll => [fromLog(roll?.check, state), roll?.aside])
      : [[receipt.data?.v2?.result ?? fromLog(receipt.data?.check, state), receipt.data?.aside]];
    for (const [result, aside] of made) {
      if (!isRec(result) || typeof result.check !== 'string' || !Number.isFinite(result.die) || seen.has(result.check)) continue;
      seen.add(result.check);
      rows.push(checkRow(result, state, aside));
    }
  }
  return rows;
}
