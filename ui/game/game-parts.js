// Reads the game screen's view-model part by part (the heading, the phone home, one page), each when something first shows it.

/**
 * `gameParts(port, before)` → { has(name), part(name) }: `part('story')` is that part of the port's `game` view, read once and kept as long as this object is
 * (the game host makes a new one after every change, so a page never shows older news than the last event). A part that cannot be read (its selector threw)
 * is the one `before` had, and `has` is false when there is none.
 */
export function gameParts(port, before = null) {
  const kept = new Map();
  const old = before?.known() ?? new Map();
  const read = name => {
    if (kept.has(name)) return;
    const got = port.view('game', { part: name });
    if (got) kept.set(name, got[name] ?? null);
    else if (old.has(name)) kept.set(name, old.get(name));
  };
  return {
    has(name) { read(name); return kept.has(name); },
    part(name) { read(name); return kept.get(name) ?? null; },
    known: () => new Map([...old, ...kept]),
  };
}
