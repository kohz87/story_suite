// Rendered check: the Skills Edit window wears the game screen's frame (ui/css/game.css .gframe): it covers the suite window, so it has the game screen's
// size and place on a desktop and on a phone; fields are 44 px tall and the body scrolls without a scrollbar.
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

// The harness fills the window (its control bar hidden), so the suite root is the window, as in SillyTavern's full-width view.
async function open(width, height, theme, tab, clicks, extra = '') {
  const page = await ctx.browser.newPage({ viewport: { width, height } });
  await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
  await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?width=${width}&theme=${theme}&tab=${tab}${extra}`);
  await page.addStyleTag({ content: '.hx-bar{display:none!important} .hx-frame{height:100vh!important}' });
  await page.waitForSelector('#hx-frame .su-root');
  await settle(page);
  for (const sel of clicks) {
    await page.locator(`#hx-frame ${sel}`).first().dispatchEvent('click');
    await settle(page);
  }
  return page;
}


const frameBox = () => {
  const box = e => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const win = document.querySelector('#hx-frame .gframe.gedit');
  return { win: box(win), root: box(document.querySelector('#hx-frame .su-root')), title: win.querySelector('.gtitle').textContent, rows: win.querySelectorAll('.you-edit-row').length,
    field: Math.round(win.querySelector('.you-f input').getBoundingClientRect().height), bar: getComputedStyle(win.querySelector('.gbody')).scrollbarWidth };
};

for (const [width, height, theme] of [[1280, 800, 'dark'], [390, 800, 'dark'], [1280, 800, 'light'], [390, 800, 'light']]) {
  test(`the Skills Edit window has the game screen's frame at ${width} px, ${theme}`, async t => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await open(width, height, theme, 'bag', []);
      // (the You tab is drawn in the chat card, so the page builds it the way the card does and presses its Edit)
      await page.evaluate(async () => {
        const { createTabViews } = await import('/ui/shell/tab-views.js');
        const { selectYou } = await import('/ui/select/you.js');
        const { youAnswers } = await import('/ui/fixtures/you-tab.js');
        const { suite, port } = globalThis.storySuiteHarness;
        const el = createTabViews({ port, doc: document, openWindow: spec => suite().window(spec), refresh: () => {} })('you', selectYou(youAnswers()));
        document.body.appendChild(el);
        el.querySelector('.you-edit').click();
      });
      await settle(page);
    try {
      const got = await page.evaluate(frameBox);
      assert.deepEqual(got.win, got.root, 'the window covers the suite window, as the game screen does');
      assert.equal(got.title, 'Edit skills');
      assert.ok(got.rows >= 1);
      assert.ok(got.field >= 44, `roomy fields (${got.field}px)`);
      assert.equal(got.bar, 'none');
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `skills-edit-${width}-${theme}.png`) });
    } finally {
      await page.close();
    }
  });
}
