// Rendered check: "Same skill as…" in the Skills Edit window at 1280 and 390 px wide, dark and light, by touch: the choice is a 44 px field, choosing reads
// "Joins X when you save.", Undo (tapped) takes it back, and nothing leaves the window's width. Set H9_SHOTS to a folder to keep the pictures.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOTS = process.env.H9_SHOTS || '';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

let ctx = null;
test.before(async () => {
  try {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    ctx = { browser, ...(await serve()) };
  } catch (err) {
    if (process.env.CI === 'true') throw err;
    ctx = { skip: `Playwright browser unavailable: ${String(err.message).split('\n')[0]}` };
  }
});
test.after(async () => {
  if (ctx?.browser) await ctx.browser.close();
  if (ctx?.server) await new Promise(done => ctx.server.close(done));
});

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming?.().iterations !== Infinity).length === 0);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

for (const [width, height, theme] of [[1280, 800, 'dark'], [390, 800, 'dark'], [1280, 800, 'light'], [390, 800, 'light']]) {
  test(`Same skill as… in the Skills Edit window at ${width} px, ${theme}, by touch`, async t => {
    if (ctx.skip) return t.skip(ctx.skip);
    const context = await ctx.browser.newContext({ viewport: { width, height }, hasTouch: true });
    const page = await context.newPage();
    await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
    await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?width=${width}&theme=${theme}&tab=bag`);
    await page.addStyleTag({ content: '.hx-bar{display:none!important} .hx-frame{height:100vh!important}' });
    await page.waitForSelector('#hx-frame .su-root');
    await settle(page);
    try {
      await page.evaluate(async () => {
        const { createTabViews } = await import('/ui/shell/tab-views.js');
        const { selectYou } = await import('/ui/select/you.js');
        const { youAnswers } = await import('/ui/fixtures/you-tab.js');
        const { suite, port } = globalThis.storySuiteHarness;
        const el = createTabViews({ port, doc: document, openWindow: spec => suite().window(spec), refresh: () => {} })('you', selectYou(youAnswers()));
        document.body.appendChild(el);
        el.querySelector('.you-edit').click();
      });
      // (the harness keeps the panel dark in both themes; the game frame's own light palette is switched on here so it is looked at too)
      await page.evaluate(scheme => { for (const root of document.querySelectorAll('.su-root')) root.dataset.scheme = scheme; }, theme);
      await settle(page);
      const rowOf = name => page.locator('.gedit .you-edit-row', { has: page.locator(`input[data-field="name"][value="${name}"]`) });
      const row = rowOf('Swimming');
      await row.scrollIntoViewIfNeeded();
      const field = await row.locator('.you-join-pick select').boundingBox();
      assert.ok(field.height >= 44, `a roomy choice (${field.height}px)`);
      await row.locator('.you-join-pick select').selectOption({ label: 'Tracking' });
      await settle(page);
      assert.equal((await row.locator('.you-joins-text').textContent()).trim(), 'Joins Tracking when you save.');
      assert.equal(await row.locator('.you-join-pick').isHidden(), true);
      const shape = await page.evaluate(() => { const win = document.querySelector('.gedit'); return { wide: win.scrollWidth <= win.clientWidth + 1, rowWide: [...win.querySelectorAll('.you-joins')].every(each => each.scrollWidth <= each.clientWidth + 1) }; });
      assert.deepEqual(shape, { wide: true, rowWide: true });
      if (SHOTS) await row.screenshot({ path: path.join(SHOTS, `skill-merge-${width}-${theme}-joined.png`) });
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `skill-merge-${width}-${theme}-window.png`) });
      await row.locator('.you-join-undo').tap();
      await settle(page);
      assert.equal(await row.locator('.you-joins').isHidden(), true);
      assert.equal(await row.locator('.you-join-pick').isVisible(), true);
    } finally {
      await context.close();
    }
  });
}
