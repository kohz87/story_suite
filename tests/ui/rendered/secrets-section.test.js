// Rendered check: the Story page's Secrets section at 1280 and 390 px wide, by touch: while the plan is hidden a lock line and no word of any secret is in the page; shown,
// each secret is blurred (5 px) until tapped, nothing leaves the page's width, and Mark revealed and Set aside send the commands. Set H9_SHOTS to a folder to keep the pictures.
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

const ROWS = [
  { key: 'nb_aaaaaaaa', person: 'np_1', name: 'Mara of the Lower Quay', target: 'Mara', kind: 'made', state: 'live', text: 'Mara sold her late mother\'s ring to pay a debt to the quay master and tells everyone it was stolen from her lodging.', clues: [{ text: 'Mara keeps her left hand in her pocket whenever jewellery comes up.', shown: true }, { text: 'Mara never walks past the pawnbroker\'s window.', shown: false }] },
  { key: 'sec_pack_1', person: 'np_2', name: 'Oren', target: 'Oren', kind: 'pack', state: 'waiting', text: 'Oren keeps the abbey ledger in a hollow beam.', clues: [] },
  { key: 'nb_bbbbbbbb', person: 'np_3', name: 'Tess', target: 'Tess', kind: 'made', state: 'aside', text: 'Tess once left her post.', clues: [] },
];
const WORDS = ['Mara', 'Oren', 'Tess', 'ledger', 'pawnbroker', 'ring'];

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming?.().iterations !== Infinity).length === 0);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

for (const [width, height] of [[1280, 800], [390, 800]]) {
  test(`the Secrets section at ${width} px, by touch: hidden has no words, shown is blurred until tapped, nothing overflows, the actions send`, async t => {
    if (ctx.skip) return t.skip(ctx.skip);
    const context = await ctx.browser.newContext({ viewport: { width, height }, hasTouch: true });
    const page = await context.newPage();
    await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
    await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?width=${width}&theme=dark&tab=bag`);
    await page.addStyleTag({ content: '.hx-bar{display:none!important} .hx-frame{height:100vh!important}' });
    await page.waitForSelector('#hx-frame .su-root');
    await settle(page);
    try {
      await page.evaluate(() => globalThis.storySuiteHarness.suite().open('story'));
      await page.waitForSelector('.gframe .gbody');
      const draw = async shown => {
        await page.evaluate(async ({ rows, shown }) => {
          const { buildStoryPage } = await import('/ui/game/story/story-page.js');
          const { selectGameSecrets } = await import('/ui/select/game-secrets.js');
          globalThis.__sent = [];
          const secrets = selectGameSecrets(name => (name === 'director.notebook.rows' ? rows : null), { planShown: shown });
          const body = document.querySelector('.gframe .gbody');
          body.replaceChildren(buildStoryPage({ plan: { shown }, secrets }, { command: (name, payload) => { globalThis.__sent.push([name, payload]); return { ok: true }; } }));
        }, { rows: ROWS, shown });
        await settle(page);
      };
      await draw(false);
      const hidden = await page.evaluate(() => ({ html: document.querySelector('.gframe').outerHTML, lock: document.querySelector('[data-card="secrets"] [data-locked]')?.textContent ?? '' }));
      assert.match(hidden.lock, /3 items are hidden/);
      for (const word of WORDS) assert.equal(hidden.html.includes(word), false, `"${word}" is not in the page while hidden`);
      if (SHOTS) await page.locator('[data-card="secrets"]').screenshot({ path: path.join(SHOTS, `secrets-${width}-hidden.png`) });

      await draw(true);
      const first = page.locator('.gsecret-text').first();
      assert.match(await first.evaluate(el => getComputedStyle(el).filter), /blur\(5px\)/);
      assert.ok((await first.boundingBox()).height >= 44, 'a roomy tap target');
      if (SHOTS) await page.locator('[data-card="secrets"]').screenshot({ path: path.join(SHOTS, `secrets-${width}-blurred.png`) });
      await first.tap();
      assert.equal(await first.evaluate(el => getComputedStyle(el).filter), 'none');
      if (SHOTS) await page.locator('[data-card="secrets"]').screenshot({ path: path.join(SHOTS, `secrets-${width}-read.png`) });
      const shape = await page.evaluate(() => {
        const body = document.querySelector('.gframe .gbody');
        return { page: body.scrollWidth <= body.clientWidth + 1, rows: [...document.querySelectorAll('.gsecret')].every(row => row.scrollWidth <= row.clientWidth + 1) };
      });
      assert.deepEqual(shape, { page: true, rows: true });
      await page.locator('[data-secret="nb_aaaaaaaa"] [data-act="told"]').tap();
      await page.locator('[data-secret="sec_pack_1"] [data-act="aside"]').tap();
      assert.deepEqual(await page.evaluate(() => globalThis.__sent), [['director.notebook.mark', { key: 'nb_aaaaaaaa', person: 'np_1', s: 'told' }], ['npc.open', { name: 'Oren', close: ['sec_pack_1'] }]]);
    } finally { await context.close(); }
  });
}
