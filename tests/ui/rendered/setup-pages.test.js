// Rendered check of the game screen's Setup pages at 390 and 1280, dark and light: Settings' categories (a list on the phone, nested in the left column on the
// desktop), one column of boxes on the phone and two on the desktop, no page wider than the window, and no class or id an ad blocker would hide.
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

// The page's measures: how far anything in the Settings window sticks out sideways, where the category boxes stand, and any class or id an ad blocker hides.
const measure = () => {
  const sheet = document.querySelector('.gframe').getBoundingClientRect();
  const scroller = document.querySelector('.gframe .gbody');
  const boxes = [...document.querySelectorAll('.gframe .gcols>.sgrp, .gframe .gcols>.mods>.mod')].filter(e => e.getBoundingClientRect().height > 0);
  const named = [...document.querySelectorAll('.gframe *')].flatMap(e => [...e.classList, e.id].filter(Boolean)).filter(name => /^(ad|banner|sponsor|promo)/i.test(name));
  return {
    sideways: scroller.scrollWidth - scroller.clientWidth,
    out: [...document.querySelectorAll('.gframe .spage *')].filter(e => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > sheet.right + 1).length,
    columns: new Set(boxes.map(e => Math.round(e.getBoundingClientRect().left))).size,
    named,
  };
};

for (const [width, height] of [[390, 844], [1280, 900]]) {
  for (const theme of ['dark', 'light']) {
    test(`Settings, Diagnostics and Packs at ${width} in ${theme}`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await ctx.browser.newPage({ viewport: { width, height } });
      await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
      const phone = width < 600;
      try {
        await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?theme=${theme}&width=${width}&tab=now`);
        await page.evaluate(() => globalThis.storySuiteHarness.suite().settings());
        await page.waitForSelector('.gframe .setup-body');
        if (phone) {
          // (Settings opens on its category list)
          const rows = await page.locator('.setup-body .si3 >> visible=true').evaluateAll(list => list.map(e => e.getBoundingClientRect().height));
          assert.equal(rows.length, 13);
          assert.ok(rows.every(h => h >= 44), String(rows));
          await page.click('.setup-body [data-category="people"]');
          assert.equal(await page.locator('.sback >> visible=true').textContent(), '‹ Settings');
        } else {
          assert.equal(await page.locator('.gnav .scats .si3 >> visible=true').count(), 13, 'the categories nest under Settings in the left column');
          assert.equal(await page.locator('.sback >> visible=true').count(), 0);
          await page.click('.gnav [data-category="people"]');
        }
        const people = await page.evaluate(measure);
        assert.equal(people.columns, phone ? 1 : 2, 'People’s boxes');
        assert.deepEqual([people.sideways <= 0, people.out, people.named], [true, 0, []]);
        if (phone) { await page.click('.sback'); assert.equal(await page.locator('.setup-body .si3 >> visible=true').count(), 13, '‹ Settings goes back to the list'); }
        for (const top of ['diagnostics', 'packs']) {
          if (phone) for (let i = 0; i < 3 && await page.locator('.ghome-row >> visible=true').count() === 0; i += 1) await page.click('.gback >> visible=true');
          await page.click(phone ? `.ghome-row[data-page="${top}"]` : `.gnav-item[data-page="${top}"]`);
          await page.waitForSelector(`.gframe .setup-body[data-top="${top}"]`);
          const m = await page.evaluate(measure);
          assert.deepEqual([m.sideways <= 0, m.out, m.named], [true, 0, []], top);
        }
      } finally { await page.close(); }
    });
  }
}
