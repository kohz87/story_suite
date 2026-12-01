// The mock-match command: shoots each mock view and its built view in the replica at each size and theme, writes a side-by-side
// page per pair and a report table. Run it from a shell that has Playwright (--playwright takes a module name or a path to it).
//   node scripts/ui-mock/cli.mjs --url http://127.0.0.1:8001 --mocks <play-strip folder> --out <folder> [--only ids] [--sizes 390,1280] [--themes dark,light]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { parseArgs, planPairs } from './plan.mjs';
import { checkReplicaUrl, checkOutFolder } from './safety.mjs';
import { shootMockView, shootBuiltView } from './shoot.mjs';
import { sideBySideHtml, reportMarkdown } from './compose.mjs';

async function loadPlaywright(spec) {
  // A folder (the package's own) is loaded by its index.mjs: node cannot import a bare folder.
  const file = path.isAbsolute(spec) && fs.existsSync(spec) && fs.statSync(spec).isDirectory() ? path.join(spec, 'index.mjs') : spec;
  const target = path.isAbsolute(file) ? pathToFileURL(file).href : file;
  const mod = await import(target);
  return mod.chromium ?? mod.default.chromium;
}

// The replica's own light test theme (scratch build-root script writes it): the suite is light only when SillyTavern's theme is.
const ST_THEMES = { light: 'V1 Light' };

/** Runs the whole pass. Returns the report rows; throws on a bad option. */
export async function runMockMatch(argv) {
  const opts = parseArgs(argv);
  if (opts.error) throw new Error(opts.error);
  const replica = checkReplicaUrl(opts.url);
  if (!replica.ok) throw new Error(replica.error);
  const out = checkOutFolder(opts.out);
  if (!out.ok) throw new Error(out.error);
  const pairs = planPairs({ only: opts.only, sizes: opts.sizes, themes: opts.themes });
  const chromium = await loadPlaywright(opts.playwright);
  fs.mkdirSync(out.path, { recursive: true });
  const browser = await chromium.launch();
  const rows = [];
  try {
    const page = await browser.newPage();
    for (const pair of pairs) {
      const { view, size, theme } = pair;
      const mockPath = path.join(out.path, pair.mockName);
      const builtPath = path.join(out.path, pair.builtName);
      const html = fs.readFileSync(path.join(opts.mocks, view.mock.file), 'utf8');
      await page.setViewportSize({ width: size.w, height: size.h });
      const mock = await shootMockView(page, { html, heading: view.mock.heading, out: mockPath, colorScheme: theme, steps: view.mock.steps ?? [], frame: view.mock.frame ?? '' });
      const built = await shootBuiltView(page, { url: replica.origin, steps: view.built.steps, out: builtPath, size, colorScheme: theme, crop: view.built.crop, stTheme: ST_THEMES[theme] ?? '' });
      const result = mock.ok && built.ok ? 'shot' : [mock.error, built.error].filter(Boolean).join('; ');
      if (mock.ok && built.ok) {
        const pairFile = path.join(out.path, `${view.id}-${size.name}-${theme}-pair.html`);
        fs.writeFileSync(pairFile, sideBySideHtml({ mockFile: pair.mockName, builtFile: pair.builtName, title: `${view.id} ${size.name} ${theme}` }));
      }
      rows.push({ view: view.id, size: size.name, theme, mock: pair.mockName, built: pair.builtName, result });
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out.path, 'report.md'), reportMarkdown(rows));
  return rows;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runMockMatch(process.argv.slice(2)).then(rows => {
    const bad = rows.filter(r => r.result !== 'shot');
    console.log(`${rows.length} pairs; ${bad.length} with a problem (see report.md)`);
    if (bad.length) process.exitCode = 1;
  }, err => { console.error(err.message); process.exitCode = 2; });
}
