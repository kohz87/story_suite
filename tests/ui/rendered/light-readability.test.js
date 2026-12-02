// Readability of the suite's text in light and dark, in the harness with SillyTavern's own glow added (a text-shadow on every element, as ST sets it).
// Every visible text in the card, the tabs, the folds, the Bag table and the game screen has no text-shadow, and in light it meets WCAG AA
// (4.5:1, or 3:1 for large text) against the colour behind it, translucent layers composited. Text over a photo, a gradient or frosted glass is checked
// for the shadow only. Dark is checked for the shadow only (the mock has none).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseColour, composite, contrastRatio } from '../../../ui/theme/contrast.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
// The glow SillyTavern puts on every element (injected here, since the harness has no SillyTavern stylesheet).
const ST_GLOW = '*{text-shadow:0 0 6px rgba(0,0,0,.5)}';

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

let ctx = null;
test.before(async () => {
  try {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    const { server, port } = await serve();
    ctx = { browser, server, port };
  } catch (err) {
    if (process.env.CI === 'true') throw err;
    ctx = { skip: `Playwright browser unavailable: ${String(err.message).split('\n')[0]}` };
  }
});
test.after(async () => {
  if (ctx?.browser) await ctx.browser.close();
  if (ctx?.server) await new Promise(done => ctx.server.close(done));
});

// For each visible text element: its colour, its shadow, its size, and the background colours from itself up to the root.
const collect = () => {
  const visible = el => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !el.closest('[aria-hidden="true"], [disabled], [hidden]');
  };
  const rows = [];
  for (const el of document.querySelectorAll('.su-root *, .su-layer *, .rframe *')) {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!visible(el) || el instanceof SVGElement) continue;   // (SVG text is painted by `fill`, not `color`: the map's labels are not measured here)
    const cs = getComputedStyle(el);
    const chain = [];
    let photo = false;   // an image or gradient is set behind the text: only its shadow is judged (glass is judged on its own colour, over white)
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      chain.push(s.backgroundColor);
      if (s.backgroundImage !== 'none') photo = true;
    }
    rows.push({
      label: `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join('.')} "${el.textContent.trim().slice(0, 28)}"`,
      color: cs.color, shadow: cs.textShadow, size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), chain, photo,
    });
  }
  return rows;
};

// Composites the chain (root first) over the page's base colour, then the text over that; reports the shadow and the ratio.
function judge(row, scheme) {
  const base = [0, 0, 0, 1];   // (the panel is always dark: a translucent layer all the way up is judged over black, a light SillyTavern page behind it only lifts it a little)
  let under = base;
  for (const c of [...row.chain].reverse()) {
    const bg = parseColour(c);
    if (bg && bg[3] > 0) under = composite(bg, under);
  }
  const fg = composite(parseColour(row.color) ?? [0, 0, 0, 1], under);
  const large = row.size >= 24 || (row.size >= 18.66 && row.weight >= 700);
  return { label: row.label, shadow: row.shadow !== 'none', photo: row.photo, ratio: Math.round(contrastRatio(fg, under) * 100) / 100, need: large ? 3 : 4.5 };
}

async function audit(page, scheme) {
  await page.addStyleTag({ content: ST_GLOW });
  const rows = (await page.evaluate(collect)).map(row => judge(row, scheme));
  return {
    shadowed: rows.filter(r => r.shadow).map(r => r.label),
    low: rows.filter(r => !r.photo && r.ratio < r.need).map(r => `${r.label} ${r.ratio}:1 (needs ${r.need})`),
    count: rows.length,
  };
}

async function openPage(browser, port, query) {
  const page = await browser.newPage({ viewport: { width: query.width, height: query.height ?? 900 } });
  await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${port}/`) ? route.continue() : route.abort()));
  await page.goto(`http://127.0.0.1:${port}/ui/dev/harness.html?theme=${query.theme}&width=${query.width}&tab=${query.tab}`);
  await page.waitForSelector('.su-root');
  return page;
}

for (const width of [390, 1280]) {
  for (const theme of ['light', 'dark']) {
    for (const tab of ['bag', 'you', 'here', 'world', 'journal']) {
      test(`the ${tab} tab at ${width} in ${theme}: no text-shadow, and AA contrast (the panel is dark in both)`, async (t) => {
        if (ctx.skip) return t.skip(ctx.skip);
        const page = await openPage(ctx.browser, ctx.port, { theme, width, tab });
        try {
          const result = await audit(page, theme);
          assert.ok(result.count > 0, 'the tab has text to check');
          // (one assertion, so a failure lists the shadows and the low-contrast text together)
          assert.deepEqual({ shadowed: result.shadowed, low: result.low }, { shadowed: [], low: [] }, 'no text-shadow; every text meets its contrast');
        } finally { await page.context().close(); }
      });
    }
  }
}

for (const pageId of ['people', 'calendar', 'story', 'pulse']) {
  test(`the game screen’s ${pageId} page at 1280 in light and dark: no text-shadow, and AA contrast`, async (t) => {
    if (ctx.skip) return t.skip(ctx.skip);
    for (const theme of ['light', 'dark']) {
      const page = await openPage(ctx.browser, ctx.port, { theme, width: 1280, tab: 'bag' });
      try {
        await page.evaluate(id => globalThis.storySuiteHarness.suite().open(id), pageId);
        await page.waitForSelector('.gframe');
        const result = await audit(page, theme);
        assert.deepEqual({ shadowed: result.shadowed, low: result.low }, { shadowed: [], low: [] }, `${theme}: no text-shadow; contrast`);
      } finally { await page.context().close(); }
    }
  });
}

for (const setupId of ['settings', 'diagnostics', 'packs']) {
  test(`the Setup page ${setupId} in the game screen at 1280, light and dark: no text-shadow, and AA contrast`, async (t) => {
    if (ctx.skip) return t.skip(ctx.skip);
    for (const theme of ['light', 'dark']) {
      const page = await openPage(ctx.browser, ctx.port, { theme, width: 1280, tab: 'bag' });
      try {
        await page.evaluate(() => globalThis.storySuiteHarness.suite().open('people'));
        await page.waitForSelector('.gframe');
        await page.click(`.gframe .gnav-item[data-page="${setupId}"]`);
        await page.waitForSelector('.gframe .setup-body');
        const result = await audit(page, theme);
        assert.deepEqual({ shadowed: result.shadowed, low: result.low }, { shadowed: [], low: [] }, `${theme}: no text-shadow; contrast`);
      } finally { await page.context().close(); }
    }
  });
}
