// Reads the mock-match command line and builds the list of pairs (one mock and one built shot per view, size and theme).
import { VIEWS, SIZES, THEMES } from './views.mjs';

/** The file name of one shot: side is 'mock' or 'built'. */
export function pairName(view, size, theme, side) {
  return `${view.id}-${size.name}-${theme}-${side}.png`;
}

/** Every pair to shoot. `only` keeps the views with those ids (an unknown id is an error). */
export function planPairs({ views = VIEWS, sizes = SIZES, themes = THEMES, only = [] } = {}) {
  const unknown = only.filter(id => !views.some(v => v.id === id));
  if (unknown.length) throw new Error(`unknown view id: ${unknown.join(', ')}`);
  const chosen = only.length ? views.filter(v => only.includes(v.id)) : views;
  const pairs = [];
  for (const view of chosen) {
    for (const size of sizes) {
      for (const theme of themes) {
        pairs.push({ view, size, theme, mockName: pairName(view, size, theme, 'mock'), builtName: pairName(view, size, theme, 'built') });
      }
    }
  }
  return pairs;
}

const LIST_OPTIONS = ['--only', '--sizes', '--themes'];
const VALUE_OPTIONS = ['--url', '--mocks', '--out', '--playwright', ...LIST_OPTIONS];

/** Parses the options. Returns { error } for a bad one, else the options with the sizes and themes as objects and names. */
export function parseArgs(argv) {
  const raw = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!VALUE_OPTIONS.includes(argv[i]) || argv[i + 1] === undefined) return { error: `Unknown or empty option ${argv[i]}` };
    raw[argv[i]] = argv[i + 1];
    i += 1;
  }
  if (!raw['--url'] || !raw['--mocks'] || !raw['--out']) return { error: 'usage: --url <replica> --mocks <play-strip folder> --out <folder> [--only ids] [--sizes 390,1280] [--themes dark,light] [--playwright module]' };
  const list = key => (raw[key] ? raw[key].split(',').map(s => s.trim()).filter(Boolean) : []);
  const sizeNames = list('--sizes');
  const sizes = sizeNames.length ? SIZES.filter(s => sizeNames.includes(s.name)) : SIZES;
  if (sizeNames.length && sizes.length !== sizeNames.length) return { error: `--sizes takes ${SIZES.map(s => s.name).join(' or ')}` };
  const themes = list('--themes').length ? list('--themes') : THEMES;
  if (themes.some(t => !THEMES.includes(t))) return { error: `--themes takes ${THEMES.join(' or ')}` };
  return {
    url: raw['--url'],
    mocks: raw['--mocks'],
    out: raw['--out'],
    playwright: raw['--playwright'] ?? 'playwright',
    only: list('--only'),
    sizes,
    themes,
  };
}
