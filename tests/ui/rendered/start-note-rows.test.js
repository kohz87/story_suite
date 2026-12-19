// Rendered check: the You tab's "Always" row and the Set start window's message about a field that could not be read, at phone and desktop width:
// the text wraps inside its row, Edit and Clear are 44 px tall, nothing is wider than the page and the window's text box keeps its room.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOTS = process.env.START_SHOTS || '';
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

const NOTE = 'does not age; wounds close by morning; a brand on the left wrist that aches whenever Averyverylongunbrokenwordthatgoesonandonandon is near';

for (const [width, height, theme] of [[390, 800, 'dark'], [1280, 800, 'dark'], [390, 800, 'light']]) {
  test(`the Lasting note row reads well at ${width} px, ${theme}`, async t => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await open(width, height, theme, 'bag', []);
    try {
      const got = await page.evaluate(async note => {
        const { createTabViews } = await import('/ui/shell/tab-views.js');
        const { selectYou } = await import('/ui/select/you.js');
        const { youAnswers } = await import('/ui/fixtures/you-tab.js');
        const el = createTabViews({ port: globalThis.storySuiteHarness.port, doc: document })('you', selectYou({ ...youAnswers(), you: { always: note } }));
        const root = document.querySelector('#hx-frame .su-root');
        root.replaceChildren(el);
        const row = el.querySelector('.you-always');
        const box = row.getBoundingClientRect();
        const inside = [...row.querySelectorAll('*')].filter(node => !node.matches('.you-msg')).every(node => { const r = node.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= box.right + 1; });
        return { inside, wide: row.scrollWidth <= row.clientWidth + 1 && box.right <= innerWidth, tall: [...row.querySelectorAll('button')].map(node => node.getBoundingClientRect().height), text: row.querySelector('.you-al-text').getBoundingClientRect().width };
      }, NOTE);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `always-${width}-${theme}.png`) });
      assert.deepEqual([got.inside, got.wide], [true, true]);
      assert.ok(got.tall.length === 2 && got.tall.every(px => px >= 44), `44 px targets (${got.tall})`);
      assert.ok(got.text >= 220, `the note has room (${got.text}px)`);
    } finally { await page.close(); }
  });

  test(`the Set start window says which field is wrong at ${width} px, ${theme}`, async t => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await open(width, height, theme, 'bag', []);
    try {
      const got = await page.evaluate(async () => {
        const { openSetStart } = await import('/ui/tabs/start/start-window.js');
        const root = document.querySelector('#hx-frame .su-root');
        const { makeCalendar } = await import('/modules/time/calendar.js');
        const ford = { slug: 'ford', id: 'pack.small/ford', pack: 'small', name: 'Ledger Ford', aliases: [], kind: 'town', region: 'march' };
        const inputs = { calendar: makeCalendar({ preset: 'custom', era: 'AR', months: [{ name: 'Frost Moon', days: 30 }] }), start: { era: 'AR', year: 100, month: 1, day: 10, hour: 8, minute: 30 }, world: 'small', places: [ford], regions: [{ id: 'march', name: 'The March' }] };
        const text = 'place: Ledger Ford\ndate: 3 Frost Moon 99\ntime: 07:00';
        const model = { inputs, home: { name: 'Ledger Ford', region: 'The March' }, era: 'AR', you: 'Rav', keep: { you: { always: 'does not age' } }, texts: { current: text, pack: text }, wrong: ['its age must be a whole number from 0 to 999.', 'it does not know the field "look"; a start line has place, age, body, always, outfit and money.'] };
        openSetStart({ doc: document, sheetHost: root }, model, { onSave: () => ({ ok: true }) });
        const win = root.querySelector('.ss-win');
        const rect = sel => { const r = win.querySelector(sel).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height }; };
        return { wrong: rect('.ss-wrong'), split: rect('.bt-split'), box: rect('.bt-box'), width: innerWidth, root: rect('.bt-root') };
      });
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `wrong-${width}-${theme}.png`) });
      assert.ok(got.wrong.height > 30 && got.wrong.left >= 0 && got.wrong.right <= got.width, 'the message is drawn and fits');
      assert.ok(got.wrong.bottom <= got.split.top + 1, 'above the text');
      assert.ok(got.split.height > 300 && got.split.bottom <= got.root.bottom + 1, `the text keeps its room (${got.split.height}px)`);
    } finally { await page.close(); }
  });
}
