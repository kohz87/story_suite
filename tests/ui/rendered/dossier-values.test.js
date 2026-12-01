// Rendered check: the People dossier, tiles and map keep the mocks' fixed values (the dossier's flat surface, violet heads, name size and tie portraits; disc colours).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SIZES = [[390, 844], [820, 1180]];
const FLAT = { dark: 'rgb(22, 23, 29)', light: 'rgb(242, 242, 247)' };
const HEAD = { dark: 'rgb(200, 182, 255)', light: 'rgb(79, 51, 196)' };
const HERE = { dark: 'rgb(79, 211, 154)', light: 'rgb(11, 110, 73)' };
const TILE = { dark: 'rgb(58, 60, 82)', light: 'rgb(220, 220, 234)' };

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  return new Promise(resolve => {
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

const settle = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));


for (const theme of ['dark', 'light']) {
  for (const [width, height] of SIZES) {
    test(`dossier values at ${width}x${height} in ${theme}`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await ctx.browser.newPage({ viewport: { width, height } });
      await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
      try {
        await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?theme=${theme}&width=${width}&tab=people`);
        await page.waitForSelector('#hx-frame .su-host');
        const tile = await page.evaluate(() => getComputedStyle(document.querySelector('#hx-frame .prg .ph')).backgroundColor);
        assert.equal(tile, TILE[theme], 'People tile disc colour');
        await page.evaluate(() => document.querySelector('#hx-frame [data-person-id="temiwa"]').click());
        await page.waitForSelector('#hx-frame .dossier .dsheet');
        // (the dossier is the flat surface always, as the owner asked: no sky, glow or shade, whatever Settings › Look › Panel background says)
        for (const bg of ['on', 'off']) {
          await page.evaluate(x => document.querySelector('#hx-frame .su-root')?.setAttribute('data-panelbg', x), bg);
          const flat = await page.evaluate(() => {
            const d = document.querySelector('#hx-frame .dov'); const dc = getComputedStyle(d);
            return { img: dc.backgroundImage, color: dc.backgroundColor, glow: getComputedStyle(d, '::before').content, shade: getComputedStyle(d, '::after').content };
          });
          assert.equal(flat.img, 'none', `Panel background ${bg}: no sky on a person's page`);
          assert.equal(flat.color, FLAT[theme], `Panel background ${bg}: the flat surface`);
          assert.deepEqual([flat.glow, flat.shade], ['none', 'none'], `Panel background ${bg}: no glow or shade`);
        }
        const v = await page.evaluate(() => {
          const c = (s, p) => getComputedStyle(document.querySelector(`#hx-frame ${s}`))[p];
          return { head: c('.dsh', 'color'), bar: c('.dsh', 'borderLeftWidth'), name: c('.dsheet .dname', 'fontSize'), tie: document.querySelector('#hx-frame .dtie .a').getBoundingClientRect().width };
        });
        assert.deepEqual(v, { head: HEAD[theme], bar: '3px', name: '44px', tie: 36 });
      } finally { await page.close(); }
    });
  }
}

for (const theme of ['dark', 'light']) {
  test(`people map values at 820 in ${theme}`, async (t) => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await ctx.browser.newPage({ viewport: { width: 820, height: 1180 } });
    await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
    try {
      await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?theme=${theme}&width=820&tab=people`);
      await page.waitForSelector('#hx-frame .su-host');
      await page.evaluate(() => [...document.querySelectorAll('#hx-frame .seg2 button')].find(b => b.textContent.trim() === 'Map').click());
      await page.waitForSelector('#hx-frame .castmap');
      const v = await page.evaluate(() => {
        const q = s => document.querySelector(`#hx-frame ${s}`); const c = (s, p) => getComputedStyle(q(s))[p];
        return { gap: c('.castmap', 'rowGap'), fw: c('.castmap .fine', 'fontWeight'), lh: c('.castmap .fine', 'lineHeight'), leg: c('.mleg', 'columnGap'),
          here: c('.hm.here', 'backgroundColor'), hint: c('.mhint', 'fontSize'), hintLh: c('.mhint', 'lineHeight'), legText: q('.mleg').lastElementChild.textContent, filMargin: c('.fil', 'margin') };
      });
      assert.equal(v.gap, '12px'); assert.equal(v.fw, '400'); assert.equal(v.lh, '18px'); assert.equal(v.leg, '14px');
      assert.equal(v.here, HERE[theme]); assert.equal(v.hint, '13px'); assert.equal(v.hintLh, '19.5px');
      assert.equal(v.filMargin, '0px -2px', 'People filter row keeps the mock margin');
      assert.equal(v.legText, '● here\u00a0 ○ away');
    } finally { await page.close(); }
  });
}
