// `reply.rolls`: the checks one reply rolled, as the reply's Rolls fold reads them: [{ who, skill, difficulty, die, parts, total, band, note }].
// Built only from the reply's own receipts (and, for a `? check`, the roll history of the state asked on), so replay answers as live does.

const BANDS = Object.freeze({ crit: 'great', success: 'success', fail: 'failure', critfail: 'failure' });

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');

// A story check kept by the reply's check step (`data.v2.checks.results`).
function storyRows(receipt) {
  const results = receipt.data?.v2?.checks?.results;
  if (!Array.isArray(results)) return [];
  return results.filter(isRec).map(row => ({
    who: text(row.who),
    skill: text(row.what),
    difficulty: [text(row.difficulty), Number.isFinite(row.dc) ? `(${row.dc})` : ''].filter(Boolean).join(' '),
    die: row.die,
    parts: Number.isFinite(row.bonus) && row.bonus !== 0 ? [{ label: 'bonus', amount: row.bonus }] : [],
    total: row.total,
    band: row.outcome === 'success' ? (row.decisive === true ? 'great' : 'success') : 'failure',
    note: row.practice && Number.isFinite(row.practiceGained) ? `practice +${row.practiceGained} · ${text(row.practice.skill)}` : '',
  }));
}

// A `? check` rolled once (`data.v2.result` naming its entry in the roll history, which holds the skill and the actor).
function checkRow(result, state) {
  const entry = state?.domains?.checks?.log?.[result.check];
  const actor = state?.domains?.checks?.policy?.actors?.[result.actor];
  return {
    who: text(actor?.name) || 'You',
    skill: text(entry?.skill),
    difficulty: Number.isFinite(result.dc) ? String(result.dc) : '',
    die: result.die,
    parts: (Array.isArray(result.modifiers) ? result.modifiers : []).filter(isRec).map(part => ({ label: text(part.reason), amount: part.amount })),
    total: result.total,
    band: BANDS[result.outcome] ?? null,
    note: '',
  };
}

/** `reply.rolls({ index })` → the rolls of reply `index` in the order they were made; [] when it rolled nothing. */
export function replyRolls(state, args, tools) {
  const index = Number.isInteger(args?.index) ? args.index : tools?.reply?.index;
  let entries = [];
  try { entries = tools?.receipts?.() ?? []; } catch { entries = []; }
  const seen = new Set();
  const rows = [];
  for (const { index: at, receipt } of entries) {
    if (at !== index || !isRec(receipt)) continue;
    rows.push(...storyRows(receipt));
    const result = receipt.data?.v2?.result;
    if (!isRec(result) || typeof result.check !== 'string' || !Number.isFinite(result.die) || seen.has(result.check)) continue;
    seen.add(result.check);
    rows.push(checkRow(result, state));
  }
  return rows;
}
