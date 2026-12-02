// A write id for one skill command (the same shape the world's writes check: two letters, an underscore and eight lowercase letters or digits).
// A retry of the same write sends the same id; a changed form sends a new one.

/** → a new write id; `random` is Math.random unless a test gives its own. */
export function writeId(random = Math.random) {
  return `wr_${Math.floor(random() * 36 ** 8).toString(36).padStart(8, '0')}`;
}
