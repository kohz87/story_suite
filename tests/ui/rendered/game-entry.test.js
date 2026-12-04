// The game screen is the only one: the card's top-right button and the drawer's Settings open it, and Settings, Diagnostics and Packs are its pages
// (the right column on the desktop, pages on the phone), with no second pop-up. The old tab header ("‹ Chat") does not show over it.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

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

const shown = (page, selector) => page.locator(`${selector} >> visible=true`).count();

for (const [width, phone] of [[1300, false], [390, true]]) {
  for (const theme of ['light', 'dark']) {
    test(`the card's game-screen button opens the game screen at ${width} in ${theme}; Settings is a page of it, with no pop-up`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await ctx.browser.newPage({ viewport: { width, height: 900 } });
      await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
      try {
        await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?theme=${theme}&width=${width}&tab=now`);
        await page.waitForSelector('.su-root');
        // (the open card's ⚙ button; the harness never draws the closed card, so its button is tested where the chat is drawn, see PLAN)
        await page.locator('.ccard [aria-label="Game screen"], .card [aria-label="Game screen"]').first().click();
        await page.waitForSelector('.gframe');
        assert.equal(await page.locator('.gframe').count(), 1, 'one game screen');
        assert.equal(await shown(page, '.su-tab'), 0, 'the old tab row is not on screen');
        assert.equal(await shown(page, '.bk'), 0, 'the old ‹ Chat header is not on screen');

        if (phone) await page.click('.ghome-row[data-page="settings"]');
        else await page.click('.gframe .gnav-item[data-page="settings"]');
        await page.waitForSelector('.gframe .setup-body');
        assert.equal(await page.locator('.sov').count(), 0, 'Settings is not a second window');
        if (phone) {
          assert.equal(await shown(page, '.setup-body .scats .si3'), 13, 'the phone lists the categories');
          await page.click('.setup-body [data-category="people"]');
          assert.equal(await shown(page, '.sback'), 1, '‹ Settings goes back to the list');
        } else {
          assert.equal(await shown(page, '.gnav .scats .si3'), 13, 'the categories are nested under Settings in the left column');
          await page.click('.gnav [data-category="people"]');
          assert.equal(await shown(page, '.sback'), 0, 'no back link on the desktop');
        }

        for (const top of ['diagnostics', 'packs']) {
          // (on the phone ‹ steps page → list → home: step until the home list shows, then pick the row)
          if (phone) for (let i = 0; i < 3 && await shown(page, '.ghome-row') === 0; i++) await page.click('.gback >> visible=true');
          await page.click(phone ? `.ghome-row[data-page="${top}"]` : `.gframe .gnav-item[data-page="${top}"]`);
          await page.waitForSelector(`.gframe .setup-body[data-top="${top}"]`);
          assert.equal(await page.locator('.sov').count(), 0, `${top} is not a pop-up`);
        }
      } finally { await page.context().close(); }
    });
  }
}

test('the drawer’s Settings opens the game screen on Settings, not the old window', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await ctx.browser.newPage({ viewport: { width: 1300, height: 900 } });
  await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
  try {
    await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?theme=light&width=1300&tab=now`);
    await page.waitForSelector('.su-root');
    await page.evaluate(() => globalThis.storySuiteHarness.suite().settings());
    await page.waitForSelector('.gframe .setup-body');
    assert.equal(await page.locator('.sov').count(), 0);
    assert.equal(await page.locator('.gframe').getAttribute('data-page'), 'settings');
  } finally { await page.context().close(); }
});
