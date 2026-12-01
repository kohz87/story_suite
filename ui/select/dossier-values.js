// Joins each memory to the meter changes written at the same reply, so the story rows can show their "- value" ("Trust +2 · Affection +1").
// A memory with no reply, or a reply that moved no meter (or only a held-back move), gets no value; nothing is guessed.
const cap = text => (text ? text[0].toUpperCase() + text.slice(1) : '');
const signed = n => (n > 0 ? `+${n}` : String(n));

/**
 * Returns the `past` rows with a `value` string where the reply's counted changes exist. `changes` are the dossier's changes ({ reply, meter, delta, heldBack }).
 * Rows keep their own fields; a row without a value is returned as it came.
 */
export function memoryValues(past = [], changes = []) {
  const counted = (Array.isArray(changes) ? changes : []).filter(c => c && Number.isInteger(c.reply) && !c.heldBack && Number.isFinite(c.delta) && c.delta !== 0);
  return (Array.isArray(past) ? past : []).map((m) => {
    if (!m || !Number.isInteger(m.reply)) return m;
    const moves = counted.filter(c => c.reply === m.reply).map(c => `${cap(c.meter)} ${signed(c.delta)}`);
    return moves.length ? { ...m, value: moves.join(' · ') } : m;
  });
}
