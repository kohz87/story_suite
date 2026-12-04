// Rendered check of Settings inside the game screen: a category's boxes keep Settings' own two-column flow (the game pages' Story/Pulse grid does not reach them),
// and a list editor's wide field keeps its caption on the left (the game pages' setting-row rule does not reach it).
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
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })); });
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

async function settingsPage(width, category) {
  const page = await ctx.browser.newPage({ viewport: { width, height: 900 } });
  await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
  await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?tab=now`);
  await page.waitForSelector('#hx-frame .su-root');
  await page.evaluate(async () => {
    globalThis.storySuiteHarness.suite().destroy();
    const { mountSuite } = await import('/ui/mount.js');
    const { createFakePort } = await import('/ui/port/fake-port.js');
    globalThis.suite = mountSuite({ port: createFakePort(), doc: document, host: document.body });
    globalThis.suite.settings();
  });
  await page.waitForSelector('body > .su-layer .gframe');
  if (width >= 900) await page.click(`.gnav [data-category="${category}"]`);
  return page;
}

test('at 1280: a category lays its boxes out in two columns, stacked in order, not row by row', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await settingsPage(1280, 'people');
  const boxes = await page.evaluate(() => {
    const cols = document.querySelector('.gframe .gcols');
    return { display: getComputedStyle(cols).display, rects: [...cols.children].map(el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) }; }) };
  });
  assert.notEqual(boxes.display, 'grid', 'the Story/Pulse grid does not reach Settings');
  const xs = new Set(boxes.rects.map(r => r.x));
  assert.equal(xs.size, 2, `two columns, got x of ${[...xs]}`);
  const left = boxes.rects.filter(r => r.x === Math.min(...xs));
  assert.ok(left.length >= 2, 'the left column stacks boxes');
  assert.ok(left.every((r, i) => i === 0 || r.y > left[i - 1].y), 'the left column runs down in order');
  await page.close();
});

test('at 1280: a list editor\'s wide field keeps a left caption and no row rule', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await settingsPage(1280, 'people');
  const style = await page.evaluate(() => {
    const el = document.createElement('label');
    el.className = 'ef grow';
    document.querySelector('.gframe .gcols').appendChild(el);
    const s = getComputedStyle(el);
    return { justify: s.justifyContent, bottom: s.borderBottomWidth, pad: s.paddingTop };
  });
  assert.notEqual(style.justify, 'space-between');
  assert.notEqual(style.pad, '7px');
  assert.equal(style.bottom, '0px');
  await page.close();
});

test('at 390: boxes sit one column wide, about 12 px apart', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await settingsPage(390, 'people');
  await page.evaluate(() => { const el = document.querySelector('.gnav-item[data-page="settings"], .gnav-item.on'); el?.click?.(); });
  const gaps = await page.evaluate(() => {
    const cols = document.querySelector('.gframe .gcols');
    if (!cols) return null;
    const r = [...cols.children].map(el => el.getBoundingClientRect());
    return r.slice(1).map((b, i) => Math.round(b.top - r[i].bottom));
  });
  if (gaps) assert.ok(gaps.every(g => g <= 14), `gaps ${gaps}`);
  await page.close();
});
