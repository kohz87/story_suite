// Words a memory's stored meter moves as the story row's "- value" ("Trust +2 · Affection +1"). The moves are the ones NPC State saved on the
// memory's stamp when it wrote the memory; a memory stored without them shows no value, and nothing is worked out here from later records.
const cap = text => (text ? text[0].toUpperCase() + text.slice(1) : '');
const signed = n => (n > 0 ? `+${n}` : String(n));

/** The value text for a stamp's `v` ([{ meter, amount }]), or '' without a counted move. `labels` ({ meterId: label }) names the reader's own meters. */
export function memoryValue(moves, labels = {}) {
  return (Array.isArray(moves) ? moves : [])
    .filter(move => typeof move?.meter === 'string' && move.meter && Number.isFinite(move.amount) && move.amount !== 0)
    .map(move => `${Object.hasOwn(labels, move.meter) ? labels[move.meter] : cap(move.meter)} ${signed(move.amount)}`).join(' · ');
}
