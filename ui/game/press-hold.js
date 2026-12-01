// Holds a redraw back while the pointer is down on the game screen: pressing a button blurs the edited field, whose write would redraw the page and replace the button before its click.

/**
 * `el` hears the press start (before the field blurs), `doc` hears it end; `draw()` is the redraw.
 * A mouse blurs on `mousedown`; a touch sends `mousedown` only after `pointerup`, so both starts are heard. The held redraw runs a task after the press ends, after its `click`.
 * Returns { redraw(), stop() }.
 */
export function createPressHold(el, doc, draw) {
  let pressing = false;
  let held = false;
  let stopped = false;
  const flush = () => {
    if (stopped || pressing || !held) return;
    held = false;
    draw();
  };
  const down = () => { pressing = true; };
  const up = () => {
    pressing = false;
    if (held) setTimeout(flush, 0);
  };
  const DOWN = ['pointerdown', 'mousedown'];
  const UP = ['pointerup', 'mouseup', 'pointercancel', 'dragend', 'contextmenu'];
  for (const type of DOWN) el.addEventListener(type, down, true);
  for (const type of UP) doc?.addEventListener?.(type, up, true);
  return {
    redraw() {
      if (pressing) held = true;
      else draw();
    },
    stop() {
      stopped = true;
      for (const type of UP) doc?.removeEventListener?.(type, up, true);
    },
  };
}
