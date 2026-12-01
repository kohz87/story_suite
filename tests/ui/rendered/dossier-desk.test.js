// Rendered check: the dossier sheet's layout by window width (mock layout 13). From 700 px the whole portrait is the left column and the details scroll on the right,
// with the story rows in straight columns; on a phone the sheet is one column that scrolls inside, the portrait on top and each story value under its reason.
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

const settle = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

async function openDossier(width, height, theme = 'dark') {
  const page = await ctx.browser.newPage({ viewport: { width, height } });
  await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?theme=${theme}&width=${width}&tab=people`);
  await page.waitForSelector('#hx-frame .su-host');
  await page.addStyleTag({ content: '#hx-controls{display:none!important} .hx-frame{height:100vh!important}' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.querySelector('#hx-frame [data-person-id="temiwa"]').click());
  await settle(page);
  return page;
}

/** Runs in the page: the dossier's boxes and the first story row's columns. */
function measure() {
  const q = s => document.querySelector(`#hx-frame ${s}`);
  const box = (s) => { const e = q(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) }; };
  const rows = [...document.querySelectorAll('#hx-frame .dst')].map(row => Object.fromEntries(['dsd', 'dsn', 'dsr', 'dsv'].map((c) => {
    const r = row.querySelector(`.${c}`).getBoundingClientRect();
    return [c, { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width) }];
  })));
  return {
    dov: box('.dov'), root: box('.su-root'), port: box('.dcol-port'), right: box('.dcol-right'), lib: box('.dlib'), rows,
    sheetScrolls: q('.dsheet').scrollHeight > q('.dsheet').clientHeight + 1, rightScrolls: q('.dcol-right').scrollHeight > q('.dcol-right').clientHeight + 1,
  };
}

// (1143 x 821 is the owner's laptop)
for (const [width, height] of [[1143, 821], [1280, 800], [1920, 1080]]) {
  for (const theme of ['dark', 'light']) {
    test(`dossier at ${width} ${theme}: the portrait column left, the details scrolling right, the library folded under both, straight story columns`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await openDossier(width, height, theme);
      try {
        const m = await page.evaluate(measure);
        assert.deepEqual([m.dov.x, m.dov.y, m.dov.w], [m.root.x, m.root.y, m.root.w], 'the dossier covers the suite');
        assert.equal(m.port.x, m.dov.x);
        assert.ok(Math.abs(m.port.w - m.dov.w * 0.4) <= 2, `portrait column 40 % (${m.port.w} of ${m.dov.w})`);
        assert.equal(m.right.x, m.port.x + m.port.w);
        assert.equal(m.port.y, m.right.y);
        assert.deepEqual([m.sheetScrolls, m.rightScrolls], [false, true], 'only the right column scrolls');
        assert.ok(m.lib.h <= 56 && m.lib.w === m.dov.w, 'a slim library bar across the foot');
        for (const col of ['dsd', 'dsn', 'dsr', 'dsv']) assert.equal(new Set(m.rows.map(r => r[col].x)).size, 1, `${col} lines up in every row`);
        assert.ok(m.rows[0].dsv.x >= m.rows[0].dsr.x + m.rows[0].dsr.w, 'the value stands in its own column');
      } finally { await page.close(); }
    });
  }
}

test('dossier at 390: one column that scrolls inside the sheet, portrait on top; each value sits under its reason in the same column', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await openDossier(390, 844);
  try {
    const m = await page.evaluate(measure);
    assert.equal(m.port.w, m.dov.w);
    assert.equal(m.right.y, m.port.b);
    assert.equal(m.sheetScrolls, true);
    const [row] = m.rows;
    assert.equal(row.dsv.x, row.dsr.x);
    assert.ok(row.dsv.y > row.dsr.y);
  } finally { await page.close(); }
});

test('dossier at 1280x800: the More menu opens above its button inside the portrait column and keeps the focus', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await openDossier(1280, 800);
  try {
    await page.focus('#hx-frame .dov [data-act="menu"]');
    await page.keyboard.press('Enter');
    await settle(page);
    const m = await page.evaluate(() => {
      const r = s => document.querySelector(`#hx-frame ${s}`).getBoundingClientRect();
      return { menu: r('.dossier .menu'), btn: r('.dossier [data-act="menu"]'), dov: r('.dov'), focus: document.activeElement?.dataset?.act };
    });
    assert.equal(m.focus, 'menu');
    assert.ok(m.menu.bottom <= m.btn.top && m.menu.right <= m.btn.right + 1, 'above the button, right edges together');
    assert.ok(m.menu.left >= m.dov.left && m.menu.top >= m.dov.top, 'inside the dossier');
  } finally { await page.close(); }
});
