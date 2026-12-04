// The game screen's own settings writes (`settings.set` with a `game.*` key): the two check switches (features), the daily world-events pass and the checks module's numbers.

const FAILED = { ok: false, code: 'FAILED', message: 'That setting was not saved.' };
const FEATURES = { 'game.preroll': 'story-block.preroll', 'game.socialDossier': 'npc-state-delta.social' };
const CHECK_KEY = /^game\.checks\.([A-Za-z]+)$/;

/**
 * Any other command is not the game screen's: returns null. `checksModule()` names the module that holds the checks numbers (null: none).
 * Switching Social checks use the dossier on also puts the checks' own social switch back on.
 */
export function gameCommand(type, payload, writes, checksModule = () => null) {
  const key = String(payload?.key ?? '');
  if (type !== 'settings.set' || !key.startsWith('game.')) return null;
  const value = payload.value;
  const done = saved => (saved === undefined ? FAILED : { ok: true, value });
  if (Object.hasOwn(FEATURES, key)) {
    const answer = done(writes?.features?.set?.(FEATURES[key], value === true));
    if (key === 'game.socialDossier' && value === true) {
      // (the checks module's own switch where it has one, else Story Director's)
      if (checksModule() === 'checks') writes?.settings?.set?.('checks', 'social', true);
      else writes?.settings?.set?.('story-director', 'checks.social', true);
    }
    return answer;
  }
  if (key === 'game.dailyPass') return done(writes?.settings?.set?.('story-director', 'arc.dailyPass', value === true));
  const number = CHECK_KEY.exec(key);
  const module = number ? checksModule() : null;
  return number && module && Number.isSafeInteger(value) ? done(writes?.settings?.set?.(module, number[1], value)) : FAILED;
}
