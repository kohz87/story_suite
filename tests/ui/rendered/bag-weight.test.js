// Rendered check: the Bag's Weight column and the Edit's preview at 390, 1143, 1280 and 1920 px, light and dark, with long names, long descriptions and bags in
// bags: nothing scrolls sideways or is cut, the weight is under the count on a phone and beside it on a wide screen, and the description keeps its width. Set K7_SHOTS to a folder to keep pictures.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHOTS = process.env.K7_SHOTS || '';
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

// Draws the Bag in the harness's own card, with made-up things: long names and notes, a bag in a bag, one over its room, a skill's room.
async function draw(page, theme) {
  await page.evaluate(async scheme => {
    for (const root of document.querySelectorAll('.su-root')) root.dataset.scheme = scheme;
    const { createTabViews } = await import('/ui/shell/tab-views.js');
    const { bagTableFixture } = await import('/ui/fixtures/bag-table.js');
    const { bagTabTree } = await import('/ui/select/bag-tree-view.js');
    const { bagText } = await import('/modules/inventory/bag-text-serialize.js');
    const { parseBagText } = await import('/modules/inventory/bag-text-parse.js');
    const { textLoads } = await import('/modules/inventory/bag-tree-loads.js');
    const { suite } = globalThis.storySuiteHarness;
    const vm = bagTableFixture({ rpg: true });
    const like = vm.edit.items.find(item => item.stack === 'salt');
    const add = (stack, name, more) => vm.edit.items.push({ ...like, stack, def: `sample/${stack}`, defId: `sample/${stack}`, name, ...more });
    add('hollow', 'Hollow', { weight: 0, holds: 2, carrier: { kind: 'bag', carry: 40, skill: 'Hollow', own: 20 } });
    add('tub', 'Tin bathtub with lion feet', { inside: 'hollow', weight: 30, ownWeight: 30, baseWeight: 1, desc: 'dented on one side from the fall down the mill stairs, still holds water well enough for two' });
    add('pouch', 'Oilskin tinder pouch with the worn brass clasp', { inside: 'hollow', weight: 1, holds: 1, carrier: { kind: 'bag', carry: 2 } });
    add('bars', 'Hammered copper trade bars', { inside: 'pouch', qty: 12, weight: 12, ownWeight: 12, baseWeight: 1 });
    vm.edit.skillRooms = [{ name: 'Hollow', skill: 'Hollow', room: 40 }];
    vm.tree = bagTabTree(vm.edit, { reader: 'Rav' });
    vm.loads = textLoads(parseBagText(bagText(vm.edit, { reader: 'Rav' }).text, { reader: 'Rav', people: vm.edit.people }), vm.edit, 'Rav');
    const port = { command: async () => ({ ok: true }), query: async () => null };
    const old = document.querySelector('#hx-frame .bag-table');
    const el = createTabViews({ port, doc: document, openWindow: spec => suite().window(spec), refresh: () => {} })('bag', vm);
    el.id = 'bag-under-test';
    old.replaceWith(el);
  }, theme);
  await settle(page);
}
// (every cell's text inside its cell, no overlap with the next one, nothing past the side)
const faults = (page, root, cells) => page.evaluate(([at, names]) => {
  const box = document.querySelector(at);
  const out = box.scrollWidth > box.clientWidth + 1 ? ['scrolls sideways'] : [];
  if (document.documentElement.scrollWidth > window.innerWidth + 1) out.push('the page scrolls sideways');
  const side = box.getBoundingClientRect();
  for (const node of box.querySelectorAll(names)) {
    const r = node.getBoundingClientRect();
    if (r.width && (node.scrollWidth > node.clientWidth + 1 || r.right > side.right + 1 || r.left < side.left - 1)) out.push(`${node.className}: ${node.textContent}`);
  }
  return out;
}, [root, cells]);

test.describe('at each width, four pages at a time', { concurrency: 4 }, () => {
  for (const width of [390, 1143, 1280, 1920]) for (const theme of ['dark', 'light']) {
    test(`the Weight column and the Edit at ${width} px, ${theme}`, async t => {
      if (ctx.skip) return t.skip(ctx.skip);
      const context = await ctx.browser.newContext({ viewport: { width, height: 900 }, hasTouch: width === 390 });
      const page = await context.newPage();
      const shot = async name => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-${width}-${theme}.png`) }); };
      await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
      try {
        await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?width=${width}&theme=${theme}&tab=bag`);
        await page.addStyleTag({ content: '.hx-bar{display:none!important} .hx-frame{height:100vh!important}' });
        await page.waitForSelector('#hx-frame .bag-table');
        await draw(page, theme);
      await shot('bag-top');
        const sums = await page.evaluate(() => {
        const mine = document.querySelector('#bag-under-test details.bag-carried');
        const add = (at, read) => [...mine.querySelectorAll(at)].reduce((sum, node) => sum + Number(read(node)), 0);
        return [parseInt(document.querySelector('#bag-under-test .bt-who b').textContent, 10), add('.bag-weight', node => node.firstChild.data) + add('.bag-tag.own', node => node.textContent.replace('weighs ', ''))];
      });
      assert.equal(sums[0], sums[1], 'the rows and bars sum to the load at the top');
      const row = page.locator('#bag-under-test .bag-row[data-stack="bars"]');
        await row.scrollIntoViewIfNeeded();
        const at = async cell => row.locator(cell).boundingBox();
        const [qty, weight, desc, whole] = [await at('.bag-qty'), await at('.bag-weight'), await page.locator('.bag-row[data-stack="tub"] .bag-desc').boundingBox(), await row.boundingBox()];
        if (width === 390) assert.ok(weight.y >= qty.y + qty.height - 1 && Math.abs(weight.x + weight.width - qty.x - qty.width) < 1, 'under the count');
        else assert.ok(weight.x >= qty.x + qty.width && Math.abs(weight.y - qty.y) < 2, 'beside the count');
        assert.ok(desc.width >= whole.width * 0.3, `the description keeps its width: ${desc.width} of ${whole.width}`);
        assert.deepEqual(await faults(page, '#bag-under-test', '.bag-name, .bag-qty, .bag-weight, .bag-desc, .bag-head span, .bag-tag, summary'), []);
        await shot('bag');
        await page.locator('#bag-under-test .bag-edit-btn').click();
        await page.waitForSelector('.bt-win .bt-pv', { state: 'attached' });
        await settle(page);
        assert.equal(await page.evaluate(() => [...document.querySelector('.bt-root').childNodes].some(node => node.nodeType === 3)), false, 'no stray words');
      assert.match(await page.locator('.bt-win .bt-box').inputValue(), /Hammered copper trade bars \| 12 \| \| weight: 12/);
        // (the text's colours are made for a dark ground, whatever the scheme: an item's name on what is behind it)
        const pale = await page.evaluate(() => {
          const light = rgb => { const [r, g, b] = rgb.match(/[\d.]+/g).map(Number).map(v => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const behind = node => { for (let at = node; at; at = at.parentElement) { const color = getComputedStyle(at).backgroundColor; if (!/, 0\)$|transparent/.test(color)) return color; } return 'rgb(255, 255, 255)'; };
          const least = { '.bt-it': 4.5, '.bt-nt': 4.5, '.bt-qt': 4.5, '.bt-how': 4.5, '.bt-ln i': 1.8 };
          return Object.entries(least).filter(([name, ratio]) => {
            const node = document.querySelector(`.bt-win ${name}`);
            const [a, b] = [light(getComputedStyle(node).color), light(behind(node))].sort((x, y) => y - x);
            return (a + 0.05) / (b + 0.05) < ratio || light(behind(node)) > 0.05;
          }).map(([name]) => name);
        });
        assert.deepEqual(pale, [], 'the text is read on its dark ground');
        await shot('edit-text');
        if (width === 390) await page.locator('.bt-seg button[data-show="preview"]').click();
        await page.locator('.bt-rw', { hasText: 'Hammered copper' }).scrollIntoViewIfNeeded();
        assert.deepEqual(await faults(page, '.bt-pv', '.bt-nm, .bt-q, .bag-weight, .bt-d, .bt-sh, .bt-sh small'), []);
        if (width === 390) await shot('edit-preview');
      } finally {
        await context.close();
      }
    });
  }
});
