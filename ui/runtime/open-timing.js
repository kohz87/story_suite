// Times opens from the reply card (the game screen and a person's dossier) in the reader's own browser, for Diagnostics: the click, each step, and the first paint after it.

const last = [];

/** Starts timing one open of `kind` ('dossier' or 'game screen'). Returns { mark(step), paint(win) }: paint records the open after the next frame is drawn. */
export function startOpen(kind, win = globalThis) {
  const now = () => (win?.performance ?? globalThis.performance).now();
  const t0 = now();
  const clickAt = Number(win?.event?.timeStamp);
  const before = Number.isFinite(clickAt) && clickAt > 0 && clickAt <= t0 ? Math.round(t0 - clickAt) : 0;
  const steps = [];
  let at = t0;
  return {
    mark(step) { const t = now(); steps.push([step, Math.round(t - at)]); at = t; },
    paint() {
      const raf = win?.requestAnimationFrame ?? globalThis.requestAnimationFrame;
      const done = () => {
        const t = now();
        steps.push(['paint', Math.round(t - at)]);
        last.unshift({ kind, total: Math.round(t - t0) + before, before, steps, when: new Date().toLocaleTimeString() });
        last.length = Math.min(last.length, 8);
      };
      if (typeof raf === 'function') raf.call(win ?? globalThis, () => setTimeout(done, 0)); else setTimeout(done, 0);
    },
  };
}

/** The last opens, newest first: [{ kind, total, before, steps: [[step, ms]], when }]. */
export function openTimes() { return last.slice(); }
