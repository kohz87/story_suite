// Turns the recorded check results (one row per check: who, skill or plain, difficulty, die, total, band) into the Recent checks rows the Pulse page shows.
import { bandTone } from '../game/pulse/band-tone.js';

const num = value => (Number.isFinite(value) ? value : null);

/** Returns the rows, newest first as recorded; a row without a band or a who keeps its place with empty words. */
export function checkRows(list = []) {
  return (Array.isArray(list) ? list : []).filter(row => row && typeof row === 'object').map(row => {
    const band = bandTone(row.band);
    return {
      who: String(row.who ?? ''),
      label: String(row.skill ?? 'plain check'),
      dc: num(row.difficulty ?? row.dc),
      die: num(row.die),
      total: num(row.total),
      band: band.label,
      tone: band.tone,
      reply: num(row.reply),
    };
  });
}
