// Rendered check: an item's details (the Bag's compact card, ui/css/bag-table.css) on a short screen: the body shrinks and scrolls, so the
// whole card and its Edit the Bag button stay in view, and a tap on the button lands on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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


// (a long name, a torn armour piece and a 115-character note: more than fits a phone held on its side)
const fill = () => {
  const f = document.querySelector('.ew-ov[data-edit-window="item-details"] .ew-frame');
  const dd = [...f.querySelectorAll('dd')];
  (dd[1] ?? dd[0]).textContent = 'Strung with gut from the old mill, horn nocks carved by her father, a crack near the grip she keeps waxed before rain.';
  const kv = f.querySelector('dl');
  for (const [a, b] of [['Reads as', 'Armour: a hit lands one wound step lighter'], ['Condition', 'Torn']]) {
    const dt = document.createElement('dt'); dt.textContent = a; const dd2 = document.createElement('dd'); dd2.textContent = b; kv.prepend(dt, dd2);
  }
  f.querySelector('.ew-title').textContent = 'Boiled leather armour with the river-clan sigil';
};
const measure = () => {
  const f = document.querySelector('.ew-ov[data-edit-window="item-details"] .ew-frame');
  const fr = f.getBoundingClientRect();
  const button = [...f.querySelectorAll('.ew-foot button')].find(b => b.getBoundingClientRect().height);
  const bt = button.getBoundingClientRect();
  const hit = document.elementFromPoint(bt.left + bt.width / 2, bt.top + bt.height / 2);
  const body = f.querySelector('.ew-body');
  return { top: fr.top, bottom: fr.bottom, height: innerHeight, btTop: bt.top, btBottom: bt.bottom, label: button.textContent, hit: hit === button || button.contains(hit),
    scrolls: body.scrollHeight > body.clientHeight };
};

for (const [width, height, theme] of [[844, 390, 'dark'], [390, 420, 'light'], [1280, 800, 'dark']]) {
  test(`the item details card keeps Edit the Bag in view at ${width}x${height}, ${theme}`, async t => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await open(width, height, theme, 'bag', []);
    try {
      await page.locator('#hx-frame .bag-row .bag-open').filter({ hasText: 'Horn-nocked' }).first().dispatchEvent('click');
      await settle(page);
      await page.evaluate(fill);
      await settle(page);
      const got = await page.evaluate(measure);
      assert.equal(got.label, 'Edit the Bag');
      assert.ok(got.top >= 0 && got.bottom <= got.height, `the card is on screen (${got.top}..${got.bottom} of ${got.height})`);
      assert.ok(got.btTop >= got.top && got.btBottom <= got.bottom, `the button is inside the card (${got.btTop}..${got.btBottom})`);
      assert.ok(got.hit, 'a tap on the button lands on it');
      if (height < 400) assert.ok(got.scrolls, 'the body scrolls on a short screen');
    } finally {
      await page.close();
    }
  });
}
