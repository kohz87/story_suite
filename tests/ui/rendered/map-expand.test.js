// Rendered check of the World map's ⤢ (owner report 4 Dec: "the map expand button doesn't work"). The suite is mounted on the page as SillyTavern mounts it, and the
// World tab is shown in the reply card's tab panel (the suite shut) and in the suite's own tabs, at 390 and 1280, on a dark and a light page. ⤢ opens a visible map
// window with the places in it; Close, Escape and Back each close it, and the map goes back into the tab, visible again.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
// (the sheets the view loads when it mounts, read from ui/entry/turn-on.js so the page wears the same ones)
const STYLES = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/entry/turn-on.js'), 'utf8').match(/const STYLES = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
const LIGHT = { '--SmartThemeBodyColor': '#222222', '--SmartThemeEmColor': '#666666', '--SmartThemeBorderColor': '#cccccc', '--SmartThemeBlurTintColor': '#f5f5f5' };
const PAGE = `<!doctype html><meta charset="utf-8"><style>@import url('/suite.css');*{box-sizing:border-box}body{margin:0;background:#111;color:#ddd;font:15px sans-serif}</style>
${STYLES.map(n => `<link rel="stylesheet" href="/ui/css/${n}.css">`).join('')}
<div id="chat"><div class="mes last_mes" mesid="3"><div class="mes_block"><div class="mes_text">The road bends toward Bluewatch.</div></div></div></div>
<script type="module">
import { fixture } from '/ui/fixtures/index.js';
import { createFakePort } from '/ui/port/fake-port.js';
import { createChatSurfaces } from '/ui/chat/chat-surfaces.js';
import { createCardPanels } from '/ui/chat/card-panels.js';
import { mountSuite } from '/ui/mount.js';
if (location.search.includes('light')) {
  for (const [name, value] of Object.entries(${JSON.stringify(LIGHT)})) document.documentElement.style.setProperty(name, value);
  document.body.style.background = '#e9e9ec';
  document.body.style.color = '#222222';
}
const views = fixture({ rpg: true });
const port = createFakePort({ views });
// (as ui/entry/turn-on.js: the suite on the body, the card's panels lift their windows into its layer)
const suite = mountSuite({ port, doc: document, host: document.body, theme: 'follow' });
window.suite = suite;
const chat = views.chat;
const newest = chat.replies[1];
newest.index = 3;
chat.replies = [newest];
chat.head.index = 3;
const panels = createCardPanels({ port, backStack: suite.backStack, doc: document, onSuite: page => suite.open(page), openWindow: spec => suite.window(spec), lift: () => suite.lift() });
createChatSurfaces({ messagesEl: document.getElementById('chat'), panels }).refresh(chat);
document.body.dataset.ready = '1';
</script>`;

function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/chat.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
    const file = path.join(ROOT, decodeURIComponent(url.pathname));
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

// Where the World tab is: the card's panel in the chat, or the suite's own tabs.
const SCOPE = { card: '.rframe .tp', suite: 'body > .su-layer .su-root' };
async function showWorld(page, where) {
  if (where === 'card') {
    await page.click('.rframe .cc-you');
    await page.click('.rframe .tb[data-tab="world"]');
  } else {
    await page.evaluate(() => window.suite.open('world'));
  }
  await page.waitForSelector(`${SCOPE[where]} .world-view .world-map [data-pl]`);
}
// The open window: on the page, drawn, on top at its centre, and holding the map with its places.
const windowState = page => page.evaluate(() => {
  const win = document.querySelector('.map-window');
  if (!win) return { open: false };
  const r = win.getBoundingClientRect();
  const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const box = win.querySelector('.mapbox')?.getBoundingClientRect();
  return { open: true, visible: getComputedStyle(win).visibility === 'visible' && r.width > 200 && r.height > 200, onTop: Boolean(top && win.contains(top)),
    places: win.querySelectorAll('.world-map [data-pl]').length, mapBox: Boolean(box && box.width > 150 && box.height > 150) };
});
const mapHome = (page, where) => page.evaluate(scope => {
  const frame = document.querySelector(`${scope} .world-view > .world-map`);
  const r = frame?.getBoundingClientRect();
  return Boolean(frame && r.width > 100 && r.height > 100 && getComputedStyle(frame).visibility === 'visible');
}, SCOPE[where]);

for (const light of [false, true]) for (const where of ['card', 'suite']) for (const [width, height] of [[390, 844], [1280, 800]]) {
  test(`${where} at ${width}${light ? ' (light page)' : ''}: ⤢ opens the map window with the places; Close, Escape and Back close it and the map is back in the tab`, async t => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await ctx.browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
    await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
    try {
      await page.goto(`http://127.0.0.1:${ctx.port}/chat.html${light ? '?light=1' : ''}`);
      await page.waitForSelector('body[data-ready="1"] .rframe');
      await showWorld(page, where);
      const places = await page.locator(`${SCOPE[where]} .world-view .world-map [data-pl]`).count();
      assert.ok(places >= 2, `a few mapped places (${places})`);
      for (const how of ['close', 'escape', 'back']) {
        await page.click(`${SCOPE[where]} .world-view [data-act="expand"]`);
        await page.waitForSelector('.map-window', { state: 'attached', timeout: 5000 });
        // (the suite fades or slides in when the card opens it: the window is measured once that is over)
        await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getTiming?.().iterations === Infinity), null, { timeout: 3000 }).catch(() => null);
        const got = await windowState(page);
        assert.deepEqual(got, { open: true, visible: true, onTop: true, places, mapBox: true }, `the window after ⤢ (${how})`);
        if (process.env.SHOTS && how === 'close') await page.screenshot({ path: `${process.env.SHOTS}/map-window-${where}-${width}-${light ? 'light' : 'dark'}.png` });
        if (how === 'close') await page.click('.map-window [data-act="close"]');
        else if (how === 'escape') await page.keyboard.press('Escape');
        else await page.goBack({ waitUntil: 'commit' }).catch(() => null);
        await page.waitForFunction(() => !document.querySelector('.map-window'));
        await page.waitForFunction(() => history.state?.storySuiteBack === true || !document.querySelector('.su-layer[data-state="open"]'));
        assert.equal(await mapHome(page, where), true, `the map is back in the tab (${how})`);
        assert.equal(await page.evaluate(() => document.querySelector('body > .su-layer').dataset.state), where === 'card' ? 'closed' : 'open', `the suite as it was (${how})`);
      }
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
}
