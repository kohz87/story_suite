// Rendered check: the Here, World and Journal tabs keep the approved mock's fixed values at 390 and 1280, dark and light (violet edge, dark boxes,
// fold bars, travel chips, two and a half cards on a phone, arrows and dots only with something to page to, plain map dots).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const GROUND = 'rgb(23, 23, 23)'; // the panel is always dark: the same ground in both themes
const BAR = 'rgb(21, 18, 38)';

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

async function open(width, theme, tab, ready) {
  const page = await ctx.browser.newPage({ viewport: { width, height: 1000 } });
  await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
  await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?theme=${theme}&width=${width}&tab=${tab}&events=1`);
  await page.waitForSelector(`#hx-frame ${ready}`);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

for (const theme of ['dark', 'light']) {
  for (const width of [390, 1280]) {
    test(`Here at ${width} in ${theme}: violet edge, card widths, arrows and dots as the pages need`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await open(width, theme, 'here', '.here-card');
      try {
        await page.waitForSelector('#hx-frame .here-carousel[data-paged]');
        await page.waitForTimeout(200);
        const m = await page.evaluate(() => {
          const f = document.getElementById('hx-frame');
          const track = f.querySelector('.here-track');
          const arrow = f.querySelector('.here-arr.l');
          return {
            edge: getComputedStyle(f.querySelector('.here-card.travel'), '::after').borderTopColor,
            share: f.querySelector('.here-slot').getBoundingClientRect().width / track.clientWidth,
            cards: f.querySelectorAll('.here-card').length,
            max: track.scrollWidth - track.clientWidth,
            dots: getComputedStyle(f.querySelector('.here-dots')).display === 'none' ? 0 : f.querySelectorAll('.here-dots span').length,
            arrows: getComputedStyle(arrow).display !== 'none',
            bar: getComputedStyle(track).scrollbarWidth,
            ground: getComputedStyle(f.querySelector('.here-card')).backgroundColor,
            heights: [...f.querySelectorAll('.here-card')].map(el => [el.classList.contains('bare'), Math.round(el.getBoundingClientRect().height), Math.round(el.querySelector('.here-ph').getBoundingClientRect().height)]),
          };
        });
        assert.equal(m.edge, 'rgb(143, 123, 255)');
        assert.equal(m.ground, GROUND);
        assert.equal(m.bar, 'none');
        // cards with a thought share one height; a card with none ends at its picture
        const withThought = m.heights.filter(row => !row[0]).map(row => row[1]);
        assert.equal(new Set(withThought).size, 1, `cards with a thought are one height (${withThought})`);
        for (const [bare, height, picture] of m.heights) if (bare) assert.equal(height, picture, 'a card with no thought is as tall as its picture');
        if (width === 390) {
          assert.equal(Math.abs(m.share - 0.4) < 0.005, true, `a card is 40% of the phone track (${m.share})`);
          assert.equal(m.arrows, false);
        }
        if (m.max <= 1) assert.deepEqual([m.dots, m.arrows], [0, false], 'nothing to page to');
        else {
          assert.equal(m.dots > 1 && m.dots <= m.cards, true);
          // the end of the scroll lights the last dot
          await page.evaluate(() => { const track = document.querySelector('#hx-frame .here-track'); track.style.scrollSnapType = 'none'; track.scrollLeft = track.scrollWidth; });
          await page.waitForFunction(() => document.querySelector('#hx-frame .here-dots span:last-child').classList.contains('on'));
        }
      } finally { await page.close(); }
    });

    test(`World at ${width} in ${theme}: dark boxes with tinted fold bars, four travel chips, plain map dots`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await open(width, theme, 'world', '.world-route');
      try {
        const m = await page.evaluate(() => {
          const f = document.getElementById('hx-frame');
          const css = (s, p) => getComputedStyle(f.querySelector(s))[p];
          return {
            box: css('.world-boxes .su-fold', 'backgroundColor'),
            bar: css('.world-boxes .su-fold>summary', 'backgroundColor'),
            order: [...f.querySelectorAll('.world-boxes .su-fold')].map(el => [el.dataset.fold, Math.round(el.getBoundingClientRect().top)]).sort((a, b) => a[1] - b[1]).map(row => row[0]),
            chips: [...f.querySelectorAll('.world-travel button')].map(b => b.textContent),
            chosen: css('.world-travel button[aria-pressed="true"]', 'backgroundColor'),
            glyphs: f.querySelectorAll('.mp .pl svg, .mp .news').length,
            dot: f.querySelector('.mp .pl.at circle.b').getBoundingClientRect().width,
          };
        });
        assert.deepEqual([m.box, m.bar, m.chosen], [GROUND, BAR, GROUND]);
        assert.deepEqual(m.chips, ['On foot', 'Horse', 'Cart', 'Boat']);
        assert.equal(m.glyphs, 0);
        assert.equal(m.dot < 18, true, `where you are is a small dot (${m.dot})`);
        if (width === 390) assert.deepEqual(m.order, ['route', 'now', 'nearby']);
      } finally { await page.close(); }
    });

    test(`Journal at ${width} in ${theme}: dark fold boxes in two columns, Done and Past news folded, Needs you on dark too`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await open(width, theme, 'journal', '.journal-boxes .su-fold');
      try {
        const m = await page.evaluate(() => {
          const f = document.getElementById('hx-frame');
          return {
            folds: [...f.querySelectorAll('.journal-boxes .su-fold')].map(el => [el.dataset.fold, el.open]),
            ys: Object.fromEntries([...f.querySelectorAll('.journal-boxes .su-fold')].map(el => [el.dataset.fold, el.getBoundingClientRect().y])),
            box: getComputedStyle(f.querySelector('.journal-boxes .su-fold')).backgroundColor,
            bar: getComputedStyle(f.querySelector('.journal-boxes .su-fold>summary')).backgroundColor,
            needs: getComputedStyle(f.querySelector('.journal-tab .su-needs')).backgroundColor,
            edge: getComputedStyle(f.querySelector('.jnl-focus')).borderLeftColor,
          };
        });
        // (DOM order is the left column, then the right; the phone's CSS order puts them in one column)
        assert.deepEqual(m.folds, [['quests', true], ['leads', true], ['done', false], ['news', true], ['news-ended', false]]);
        const y = m.ys;
        if (width <= 600) assert.ok(y.quests < y.leads && y.leads < y.news && y.news < y['news-ended'] && y['news-ended'] < y.done, 'phone: one column, Quests, Leads, News, Past news, Done');
        else assert.ok(y.quests < y.leads && y.leads < y.done && y.news < y['news-ended'] && y.news <= y.quests + 1, 'desktop: Quests, Leads, Done left; News, Past news right');
        assert.deepEqual([m.box, m.bar, m.needs, m.edge], [GROUND, BAR, GROUND, 'rgb(240, 160, 48)']);
      } finally { await page.close(); }
    });
  }
}
