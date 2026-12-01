// `reply.rolls`: the checks one reply rolled, as the reply's Rolls fold reads them: [{ who, skill, rank, difficulty, die, parts, total, band, note }].
// Built only from the reply's own receipts (and, for a `? check`, the roll history of the state asked on), so replay answers as live does. Every
// receipt read is here. Story checks are read as the Check card reads them (rpg/practice-parts/checks-record.js `checksOf`, lazy RPG code, so its
// rule is repeated): the reply's latest check-step receipt, never one replay skipped.

import { CHECK_STEP } from '../../../rpg/names.js';

const BANDS = Object.freeze({ crit: 'great', success: 'success', fail: 'failure', critfail: 'failure' });

const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => (typeof value === 'string' ? value.trim() : '');

const isStoryStep = receipt => receipt.type === CHECK_STEP && receipt.data?.v2?.checks?.v === 1 && Array.isArray(receipt.data.v2.checks.results);
// A plain stat roll (named by the stat itself) has no skill, so no rank to name.
const rankOf = row => (text(row.what).toLowerCase() === text(row.stat).toLowerCase() ? '' : text(row.rankName));

// The story checks kept by one check-step receipt (`data.v2.checks.results`). The bonus holds stat, level and mastery together, so it stays one part.
function storyRows(receipt) {
  return receipt.data.v2.checks.results.filter(isRec).map(row => ({
    who: text(row.who),
    skill: text(row.what),
    rank: rankOf(row),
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
  const step = receipts.findLast(isStoryStep);
  const seen = new Set();
  const rows = [];
  for (const receipt of receipts) {
    if (receipt === step) rows.push(...storyRows(receipt));
    const result = receipt.data?.v2?.result;
    if (!isRec(result) || typeof result.check !== 'string' || !Number.isFinite(result.die) || seen.has(result.check)) continue;
    seen.add(result.check);
    rows.push(checkRow(result, state));
  }
  return rows;
}
