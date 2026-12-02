// Rendered check: a Bag item opens in the shared edit window at 390 and 820, dark and light (its Edit button, the form inside the window, Save and Cancel pinned under it).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SIZES = [[390, 844], [820, 1180]];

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

const BASE = port => `http://127.0.0.1:${port}/ui/dev/harness.html`;
async function open(width, height, url, errors = []) {
  const page = await ctx.browser.newPage({ viewport: { width, height } });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
  await page.goto(url);
  return page;
}

for (const theme of ['dark', 'light']) {
  for (const [width, height] of SIZES) {
    test(`item sheet Edit at ${width}x${height} in ${theme}: a 44px button left of the ×, the form under the header`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const errors = [];
      const page = await open(width, height, `${BASE(ctx.port)}?theme=${theme}&width=${width}&tab=bag`, errors);
      try {
        await page.waitForSelector('#hx-frame .bag-table .bag-row');
        await page.evaluate(() => [...document.querySelectorAll('#hx-frame .bag-row')].find(i => i.textContent.includes('Skinning knife')).querySelector('button').click());
        await page.waitForSelector('.ew-ov .bag-sheet .bhact .edit');
        const head = await page.evaluate(() => {
          const r = s => document.querySelector(s).getBoundingClientRect();
          const e = r('.bhact .edit'); const frame = r('.ew-frame'); const dh = r('.bag-sheet .dh');
          return { eh: e.height, inside: e.right <= dh.right + 0.5, framed: frame.width > 0 && frame.right <= window.innerWidth + 0.5, title: document.querySelector('.ew-title').textContent, save: getComputedStyle(document.querySelector('.ew-save')).display };
        });
        assert.equal(head.eh, 44, 'Edit is a 44px target');
        assert.equal(head.inside, true);
        assert.equal(head.framed, true, 'the window fits the screen');
        assert.equal(head.title, 'Skinning knife');
        assert.equal(head.save, 'none', 'no Save until Edit is pressed');
        await page.screenshot({ path: `/tmp/item-sheet-${theme}-${width}.png` });
        await page.click('.bhact .edit');
        await page.waitForSelector('.ew-ov .iedit');
        const form = await page.evaluate(() => {
          const inp = document.querySelector('.iedit .ew-field input'); const i = getComputedStyle(inp);
          const fr = document.querySelector('.ew-frame').getBoundingClientRect(); const f = document.querySelector('.iedit').getBoundingClientRect();
          const save = document.querySelector('.ew-save').getBoundingClientRect();
          return { input: i.minHeight, selects: document.querySelectorAll('.iedit select').length, fits: f.right <= fr.right + 1, saveShown: save.width > 0, saveInside: save.bottom <= fr.bottom + 1, edit: !!document.querySelector('.bhact .edit') };
        });
        assert.equal(parseFloat(form.input) >= 44, true, 'roomy field input');
        assert.equal(form.selects, 2, 'a hand-made piece with RPG on: Rarity and Slot');
        assert.equal(form.fits, true);
        assert.equal(form.saveShown && form.saveInside, true, 'Save is pinned inside the window');
        assert.equal(form.edit, false, 'no Edit button while editing');
        await page.screenshot({ path: `/tmp/item-edit-${theme}-${width}.png` });
        await page.click('.ew-ov [data-act="cancel"]');
        assert.equal(await page.evaluate(() => !document.querySelector('.ew-ov')), true, 'Cancel closes the window');
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });

    test(`item Edit with RPG off at ${width}x${height} in ${theme}: name, count, description and note only`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await open(width, height, `${BASE(ctx.port)}?theme=${theme}&variant=rpgOff&width=${width}&tab=bag`);
      try {
        await page.waitForSelector('#hx-frame .bag-table .bag-row');
        await page.evaluate(() => document.querySelector('#hx-frame .bag-row button').click());
        await page.waitForSelector('.ew-ov .bag-sheet .bhact .edit');
        await page.click('.bhact .edit');
        await page.waitForSelector('.ew-ov .iedit');
        assert.equal(await page.evaluate(() => [document.querySelectorAll('.iedit .ew-field').length, document.querySelectorAll('.iedit select').length]).then(String), '4,0');
      } finally { await page.close(); }
    });

  }
}
