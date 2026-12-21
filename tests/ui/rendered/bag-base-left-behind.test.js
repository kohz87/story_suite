// Rendered check: the Bag tab with a base marked, at 1280 and 390 px wide, dark and light, by touch: the base is open with its Base tag, "Left behind" is shut
// and opens, Remove all and its two answers are 44 px buttons, Remove sends the delete, and nothing leaves the width. Set H9_SHOTS to a folder to keep pictures.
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

const SIZES = [[1280, 800, 'dark'], [390, 800, 'dark'], [1280, 800, 'light'], [390, 800, 'light']];
for (const [width, height, theme] of SIZES) {
  test(`the Bag with a base at ${width} px, ${theme}, by touch`, async t => {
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
        const { bagTableFixture } = await import('/ui/fixtures/bag-table.js');
        const { bagTabTree } = await import('/ui/select/bag-tree-view.js');
        const { suite } = globalThis.storySuiteHarness;
        const sent = [];
        globalThis.__sent = sent;
        const vm = bagTableFixture({ rpg: true });
        vm.tree = bagTabTree({ ...vm.edit, bases: ['North-Mire stable'] }, { reader: 'Rav' });
        const port = { command: async (type, payload) => { sent.push([type, payload]); return { ok: true }; }, query: async () => null };
        const el = createTabViews({ port, doc: document, openWindow: spec => suite().window(spec), refresh: () => {} })('bag', vm);
        el.id = 'bag-under-test';
        for (const old of document.querySelectorAll('.bag-table')) old.remove();
        document.body.appendChild(el);
      });
      await page.evaluate(scheme => { for (const root of document.querySelectorAll('.su-root')) root.dataset.scheme = scheme; }, theme);
      await settle(page);
      const base = page.locator('#bag-under-test details.bag-asset', { hasText: 'North-Mire stable' }).first();
      assert.equal(await base.evaluate(el => el.open), true, 'the base is open');
      assert.equal((await base.locator('summary').first().locator('.bag-tag').first().textContent()).trim(), 'Base');
      const behind = page.locator('#bag-under-test details.bag-left-behind');
      assert.equal(await behind.evaluate(el => el.open), false, 'Left behind is shut');
      await behind.locator('summary').first().tap();
      await settle(page);
      assert.equal(await behind.evaluate(el => el.open), true);
      const tapBase = base.locator('.bag-bt-btn');
      assert.equal((await tapBase.textContent()).trim(), 'Not my base');
      assert.ok((await tapBase.boundingBox()).height >= 44, 'a 44 px Not my base');
      const tapOther = behind.locator('.bag-bt-btn');
      await tapOther.scrollIntoViewIfNeeded();
      assert.equal((await tapOther.textContent()).trim(), 'Make my base');
      assert.ok((await tapOther.boundingBox()).height >= 44, 'a 44 px Make my base');
      await tapOther.tap();
      await settle(page);
      assert.deepEqual(await page.evaluate(() => globalThis.__sent.splice(0)), [['inventory.bagEdit', { bases: [{ place: 'Bluewatch cottage', on: true }] }]]);
      const ask = behind.locator('.bag-removeall');
      await ask.locator('.bag-ra-btn').scrollIntoViewIfNeeded();
      assert.ok((await ask.locator('.bag-ra-btn').boundingBox()).height >= 44, 'a 44 px Remove all');
      await ask.locator('.bag-ra-btn').tap();
      await settle(page);
      for (const name of ['.bag-ra-yes', '.bag-ra-keep']) assert.ok((await ask.locator(name).boundingBox()).height >= 44, `${name} is 44 px`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `bag-base-${width}-${theme}-ask.png`) });
      const shape = await page.evaluate(() => { const table = document.querySelector('.bag-table'); return table.scrollWidth <= table.clientWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1; });
      assert.equal(shape, true, 'nothing leaves the width');
      await ask.locator('.bag-ra-yes').tap();
      await settle(page);
      assert.deepEqual(await page.evaluate(() => globalThis.__sent), [['inventory.bagEdit', { table: { delete: ['strings', 'cloak'] } }]]);
    } finally {
      await context.close();
    }
  });
}
