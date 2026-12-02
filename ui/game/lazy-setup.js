// Puts off making the game screen's Setup controller (Settings, Diagnostics, Packs) until a Setup page is opened: reading the settings costs as much as the rest of the screen.

const METHODS = ['open', 'pick', 'setQuery', 'setExplain', 'back', 'sync', 'nodes'];

/**
 * `make()` returns the controller (ui/game/setup-controller.js). Returns an object with the controller's methods, each making it on first use,
 * except `state()`, which is null until it is made (the frame then leaves Settings' categories out), and `made()`.
 */
export function lazySetup(make) {
  let real = null;
  const get = () => (real ??= make());
  const lazy = { state: () => (real ? real.state() : null), made: () => real !== null };
  for (const name of METHODS) lazy[name] = (...args) => get()[name](...args);
  return lazy;
}
