// Warms the suite up when the page is idle after the chat loads, so the first tap on the card's game button or a person is as quick as a later one:
// each step (reads, a hidden game screen and dossier, the portraits' decoding) runs in its own idle slice and never throws.

const SLICE_MS = 250;

// Runs `fn` when the browser is idle (or soon after); the returned function drops it.
function whenIdle(win, fn) {
  if (typeof win?.requestIdleCallback === 'function') {
    const id = win.requestIdleCallback(fn, { timeout: 2000 });
    return () => win.cancelIdleCallback?.(id);
  }
  const id = setTimeout(fn, SLICE_MS);
  return () => clearTimeout(id);
}

/** Runs `steps` (functions) one at a time, each when idle; returns a function that stops the rest. A step that throws is skipped. */
export function scheduleWarm(win, steps) {
  let stop = null;
  let dead = false;
  const queue = [...steps];
  const next = () => {
    if (dead || !queue.length) return;
    stop = whenIdle(win, () => {
      try { queue.shift()(); } catch { /* a warm-up step is only a head start */ }
      next();
    });
  };
  next();
  return () => { dead = true; stop?.(); };
}

// The last warm-up's decoded portraits, held so the browser keeps their bitmaps until the next warm-up replaces them.
let held = [];

/** Starts the browser loading and decoding each portrait of `urls` (the first `limit`), so a card or dossier shows them at once. */
export function warmPortraits(win, urls, limit = 24) {
  const Img = win?.Image;
  if (typeof Img !== 'function') return;
  const images = [];
  for (const src of [...new Set(urls)].filter(url => typeof url === 'string' && /^(https?:|\/|data:image\/)/.test(url)).slice(0, limit)) {
    const img = new Img();
    img.decoding = 'async';
    img.src = src;
    img.decode?.()?.catch?.(() => {});
    images.push(img);
  }
  held = images;
}
