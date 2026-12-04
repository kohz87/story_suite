// The writes the Setup pages send: a device switch goes to the prefs, the panel background and the look are applied here, and everything else goes to the port.
// Used by the game screen's Setup pages (ui/game/setup-controller.js); the same answers the old overlay gave, from one place.
import { SCENE_SPOILERS } from '../select/director-rows.js';
import { PANELBG_KEY } from './panel-bg.js';
import { DEVELOPER_KEY } from './developer.js';

/**
 * Options: `port` (port.command), `prefs` (setFold, setSpoiler), `relook(answer)` (reads the look again after a write), `setPanelBg(value)` (applies the
 * panel background), `openTrackers(where)` (opens the trackers sheet for a tracker), `openPerson({ id, name })` (opens a dossier).
 * Returns { onChange(key, value), onAction(key, value) }: the Setup pages call them with a setting's key and the new value.
 */
export function createSetupActions(options = {}) {
  const {
    port,
    prefs = null,
    relook = answer => answer,
    setPanelBg = () => false,
    openTrackers = () => ({ ok: false }),
    openPerson = () => ({ ok: false }),
  } = options;

  function onChange(key, value) {
    if (key === DEVELOPER_KEY) return prefs?.setFold?.(key, value);
    if (key === PANELBG_KEY) return setPanelBg(value);
    // (Scene spoilers is this chat's view preference, not a module setting)
    if (key === SCENE_SPOILERS.key) return { ok: true, value: !prefs?.setSpoiler?.('scene', value !== true) };
    return relook(port.command('settings.set', { key, value }));
  }

  function onAction(key, value) {
    if (key === 'trackers.open') return openTrackers(value);
    if (key === 'people.open') return openPerson(value);
    if (key === 'people.reread') return port.command('npc.refresh', value);
    if (key === 'packs.offer') return port.command('packs.offer', value);
    return relook(port.command('settings.action', { key, value }));
  }

  return { onChange, onAction };
}
