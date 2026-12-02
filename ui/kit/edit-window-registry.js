// Keeps the list of open edit windows per host (the suite root), so the view's close can shut every one of them and Escape reaches only the newest.
const open = new Map();

/** Records an open window's closer under its host; → a function that forgets it. */
export function trackEditWindow(host, closer) {
  const list = open.get(host) ?? [];
  list.push(closer);
  open.set(host, list);
  return () => {
    const now = open.get(host) ?? [];
    const next = now.filter(item => item !== closer);
    if (next.length) open.set(host, next); else open.delete(host);
  };
}

/** True when `closer` is the newest open window of the host. */
export function isTopEditWindow(host, closer) {
  const list = open.get(host) ?? [];
  return list[list.length - 1] === closer;
}

/** Closes (cancels) every open edit window of the host, the newest first. Safe to call with none open. */
export function closeEditWindows(host) {
  for (const closer of [...(open.get(host) ?? [])].reverse()) closer();
}
