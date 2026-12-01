// Rendered check of the game screen in a real browser: a button pressed right after typing in a field still gets its click, although the field's blur writes the
// setting and that write redraws the page (with a quick click, a held press and a touch tap).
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

// The harness page for its styles; its own suite is taken down and one with a recording port is mounted over the whole page, with the game screen on `tab`.
async function gamePage(tab, { touch = false } = {}) {
  const page = await ctx.browser.newPage({ viewport: { width: 1280, height: 900 }, hasTouch: touch });
  await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
  await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?tab=now`);
  await page.waitForSelector('#hx-frame .su-root');
  await page.evaluate(async (open) => {
    globalThis.storySuiteHarness.suite().destroy();
    const { mountSuite } = await import('/ui/mount.js');
    const { createFakePort } = await import('/ui/port/fake-port.js');
    globalThis.port = createFakePort({ variant: { planShown: true } });
    globalThis.suite = mountSuite({ port: globalThis.port, doc: document, host: document.body });
    globalThis.suite.open(open);
  }, tab);
  await page.waitForSelector('.gframe .gpage');
  return page;
}
const sent = page => page.evaluate(() => globalThis.port.recorded.filter(c => c.kind === 'command').map(c => c.type));
const NOTE = '.gframe [data-key="director.note"] textarea';

const PRESSES = {
  'a click': (page, selector) => page.click(selector),
  'a held press': (page, selector) => page.click(selector, { delay: 250 }),
  'a touch tap': (page, selector) => page.tap(selector),
};

for (const [how, press] of Object.entries(PRESSES)) {
  test(`typing in Director's note, then ${how} on Plan arc now, saves the note and asks for the plan`, async (t) => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await gamePage('story', { touch: how === 'a touch tap' });
    await page.fill(NOTE, 'More of the girls learning the frontier.');
    await press(page, '.gframe [data-act="plan-now"]');
    await page.waitForFunction(() => globalThis.port.recorded.some(c => c.type === 'arc.plan'));
    assert.deepEqual(await sent(page), ['settings.set', 'arc.plan']);
    await page.close();
  });
}

test('a number field followed by Accept still accepts the waiting plan', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await gamePage('story');
  await page.fill('.gframe [data-key="director.stallDays"] input', '9');
  await page.click('.gframe .gplan button:has-text("Accept")', { delay: 100 });
  await page.waitForFunction(() => globalThis.port.recorded.some(c => c.type === 'arc.accept'));
  assert.deepEqual(await sent(page), ['settings.set', 'arc.accept']);
  await page.close();
});

test('typing in a field, then Reset, also resets the value just typed', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await gamePage('story');
  await page.fill('.gframe [data-key="director.stallDays"] input', '9');
  await page.click('.gframe [data-act="steer-reset"]');
  await page.waitForFunction(() => globalThis.port.recorded.filter(c => c.type === 'settings.set').length > 1);
  const writes = await page.evaluate(() => globalThis.port.recorded.filter(c => c.payload?.key === 'director.stallDays').map(c => c.payload.value));
  assert.deepEqual(writes, [9, 7]);
  await page.close();
});

test('the redraw held for the press happens after it', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await gamePage('story');
  await page.evaluate(() => { globalThis.before = document.querySelector('.gframe .gpage'); });
  await page.fill(NOTE, 'A rival company.');
  await page.click('.gframe [data-act="plan-now"]');
  await page.waitForFunction(() => document.querySelector('.gframe .gpage') !== globalThis.before);
  await page.close();
});
