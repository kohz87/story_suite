// Settings › Look in the new view: the stored host settings (Font, Text size) → the suite root's tokens, scheme and text size. The panel is always the dark glass of the mock.

import { GLASS_DARK, GLASS_LIGHT } from './tokens.js';
import { decideScheme } from './follow-st.js';

const NUNITO = GLASS_DARK['--su-font'];
const THEME_FONT = 'var(--mainFontFamily, system-ui, sans-serif)';
/** Text size → the zoom the suite root is drawn at (ui/css/shell.css `.su-root[data-text]`); Normal adds nothing. */
export const TEXT_ZOOM = Object.freeze({ 100: null, 110: 1.1, 120: 1.2 });

const pick = (value, list, dflt) => (list.includes(String(value)) ? String(value) : dflt);

/**
 * The reader's Look from the host settings: `{ font: 'nunito' | 'theme', textSize: '100' | '110' | '120' }`. Anything unknown is the default.
 * Values stored for the removed Panel style and Glass strength settings are not read: they change nothing.
 */
export function lookOf(settings) {
  const s = settings && typeof settings === 'object' ? settings : {};
  return { font: pick(s.font, ['nunito', 'theme'], 'nunito'), textSize: pick(s.textSize, Object.keys(TEXT_ZOOM), '100') };
}

/**
 * The look's theme: `{ tokens, scheme, zoom }`. The mock's Glass tokens, dark or light by SillyTavern's theme (`readVar(name)` reads its CSS
 * variables) unless the caller forces `{ scheme }` (the suite does: always dark). The Font sets `--su-font`.
 */
export function lookTheme(look, readVar = () => '', { scheme: forced = null } = {}) {
  const read = name => String(readVar(name) ?? '').trim();
  const scheme = forced ?? decideScheme({ body: read('--SmartThemeBodyColor'), tint: read('--SmartThemeBlurTintColor') });
  const tokens = { ...(scheme === 'light' ? GLASS_LIGHT : GLASS_DARK) };
  tokens['--su-font'] = look.font === 'theme' ? THEME_FONT : NUNITO;
  return { tokens, scheme, zoom: TEXT_ZOOM[look.textSize] };
}
