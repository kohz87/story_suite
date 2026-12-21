// Turns the recorded check results (`checks.recent`: who, skill or plain, difficulty, die, the parts added, total, band) into the Recent checks rows the Pulse page shows.
import { bandTone } from '../game/pulse/band-tone.js';

const num = value => (Number.isFinite(value) ? value : null);

// "hard · 17 + 3": the difficulty's word (else "vs" its number), then the die and what was added to it.
function workingOf(row) {
  const word = typeof row.difficulty === 'string' ? row.difficulty.trim() : '';
  const dc = num(row.dc) ?? num(row.difficulty);
  // (a task below the roller's rank passed without a roll: "apprentice · no roll (Adept)")
  if (typeof row.unrolled === 'string' && row.unrolled) return [word || (dc !== null ? `vs ${dc}` : ''), `no roll (${row.unrolled})`].filter(Boolean).join(' · ');
  const die = num(row.die);
  const mod = num(row.mod) ?? (die !== null && num(row.total) !== null ? row.total - die : null);
  return [word || (dc !== null ? `vs ${dc}` : ''), die !== null ? `${die}${mod !== null ? ` ${mod < 0 ? '−' : '+'} ${Math.abs(mod)}` : ''}` : ''].filter(Boolean).join(' · ');
}

/** Returns the rows in the order given; a row without a who or a band keeps its place with empty words. */
export function checkRows(list = []) {
  return (Array.isArray(list) ? list : []).filter(row => row && typeof row === 'object').map(row => {
    const band = bandTone(row.band);
    return { who: String(row.who ?? ''), what: String(row.skill || row.stat || 'plain check'), working: workingOf(row), band: band.label, tone: band.tone };
  });
}
