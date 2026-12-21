// Reads the rolls of one reply (the Checks module's result rows for that reply) into the Rolls section's view-model: who rolled, what for, the
// difficulty, the die, the parts with their amounts, the total and the band (great, success, at a cost, failure). Plain text only.

/** The query the rolls come from (modules/scene/domains/core/reply-rolls.js): `{ index }` → one row per check the reply rolled. */
export const ROLLS_QUERY = 'reply.rolls';

const BAND = Object.freeze({
  great: { tone: 'good', word: 'great' },
  success: { tone: 'good', word: 'success' },
  cost: { tone: 'warn', word: 'at a cost' },
  failure: { tone: 'bad', word: 'failure' },
});
const MAX_ROLLS = 12;
const MAX_PARTS = 8;
const isRec = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, max = 120) => (typeof value === 'string' ? [...value.replace(/\s+/g, ' ').trim()].slice(0, max).join('') : '');
const signed = value => (value < 0 ? `− ${Math.abs(value)}` : `+ ${value}`);
// A bare number reads "vs 15"; words ("hard (14)") read as they are.
const against = value => (/^\d+$/u.test(value) ? `vs ${value}` : value);

// One part: a label and a whole amount ("Rank +1"); a part without either is dropped.
function partOf(raw) {
  if (!isRec(raw)) return null;
  const label = text(raw.label, 40);
  return label && Number.isFinite(raw.amount) ? { label, amount: Math.round(raw.amount) } : null;
}

// One roll row → the view-model, or null when it lacks who, a known band or a total.
function rollOf(raw) {
  if (!isRec(raw)) return null;
  const who = text(raw.who, 40);
  const band = BAND[raw.band] ? raw.band : null;
  if (!who || !band || !Number.isFinite(raw.total)) return null;
  const what = text(raw.skill, 40) || text(raw.what, 40) || 'Check';
  const parts = (Array.isArray(raw.parts) ? raw.parts : []).map(partOf).filter(Boolean).slice(0, MAX_PARTS);
  const difficulty = Number.isFinite(raw.difficulty) ? String(Math.round(raw.difficulty)) : text(raw.difficulty, 32) || null;
  const total = Math.round(raw.total);
  // (a task below the roller's rank passed without a roll: no die, the rank named before the difficulty)
  const unrolled = raw.unrolled === true;
  const die = Number.isFinite(raw.die) && !unrolled ? Math.round(raw.die) : null;
  const sum = [die === null ? null : `d20 ${die}`, ...parts.map(part => `${signed(part.amount)} ${part.label}`)].filter(Boolean).join(' ');
  // (a pre-rolled try the story never got to: its chip says so, uncoloured)
  const unreached = text(raw.note, 120) === 'not reached';
  return {
    who,
    what,
    difficulty,
    die,
    parts,
    total,
    band,
    tone: unreached ? null : BAND[band].tone,
    word: BAND[band].word,
    // the folded chip: "Persuade 12 · success"
    line: unreached ? `${what} · not reached` : unrolled ? `${what} · no roll · ${BAND[band].word}` : `${what} ${total} · ${BAND[band].word}`,
    // the open roll's line, in its parts: "hard (14)", "d20 13 + 3 rank =" (the total and the word follow), then what the roll gave ("practice +5")
    against: [text(raw.rank, 24), difficulty ? against(difficulty) : ''].filter(Boolean).join(' · ') || null,
    sum: unrolled ? 'passes without a roll' : `${sum ? `${sum} ` : ''}=`,
    unrolled,
    note: text(raw.note, 120) || null,
  };
}

/** `rows` (the rolls answer for one reply: an array, or anything else for none) → [{ who, what, difficulty, die, parts, total, band, tone, word, line, against, sum, unrolled, note }] in order. */
export function rollsOf(rows) {
  return (Array.isArray(rows) ? rows : []).map(rollOf).filter(Boolean).slice(0, MAX_ROLLS);
}
