// Rendered check: the reply card's Here, World and Journal tabs are the suite's own views, sitting on the chat as in the design, at 390 and 1280; a tap
// on a face in the card's top row opens Here with that person's card in view.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp' };
const ST = `
:root{--SmartThemeBodyColor:#ddd;--SmartThemeEmColor:#999;--SmartThemeBorderColor:#444;--SmartThemeBlurTintColor:#222;--SmartThemeChatTintColor:#111;--SmartThemeBotMesBlurTintColor:#2a2a2a;--SmartThemeShadowColor:#0006;--SmartThemeUnderlineColor:#c44;--SmartThemeQuoteColor:#a897ff}
*{box-sizing:border-box}body{margin:0;background:#111;color:#ddd;font:15px sans-serif}#chat{margin:0 auto}
.drawer,.card,.tabs,.row,.bar{display:flex;flex-flow:row;width:100%}
.mes{display:flex;align-items:flex-start;padding:10px 10px 0 10px;width:100%;position:relative;--swipeCounterHeight:15px;--swipeCounterMargin:5px}
.mesAvatarWrapper{width:50px;flex:none;height:50px}.mes_block{padding-top:0;padding-left:10px;width:100%;overflow-x:hidden;overflow-y:clip}
.mes_text{padding:5px 30px 5px 0}
.swipe_right,.swipe_left{width:25px;height:25px;font-size:20px;display:flex;align-items:center;justify-content:center}
.swipe_left{position:absolute;bottom:calc(var(--swipeCounterHeight) + var(--swipeCounterMargin));right:auto;left:20px}
.swipeRightBlock{position:absolute;right:0;bottom:0;display:flex;flex-flow:column;align-items:center}
.swipes-counter{font-size:12px;padding:0 5px;min-width:40px;display:flex;justify-content:center;margin-bottom:var(--swipeCounterMargin);height:var(--swipeCounterHeight)}
body.hideChatAvatars .mesAvatarWrapper{display:none}body.hideChatAvatars .last_mes{padding-bottom:20px!important}body.hideChatAvatars .swipe_left{left:7px}
body.moonlit .mes{padding:10px 0}body.moonlit .mes_block{padding:14.7px 14.7px 25px}body.moonlit .mes_text{padding:5px 0 10px}
body.moonlit .swipeRightBlock{flex-direction:row-reverse;justify-content:flex-end;right:14.7px;bottom:20px;height:25px}
body.moonlit .swipes-counter{width:60px;margin:0 10px 2px 0;white-space:nowrap}body.moonlit .swipe_left{left:auto;right:120px;bottom:20px}
body.moonlit.narrow .swipe_left,body.moonlit.narrow .swipeRightBlock{bottom:30px!important}`;
const STYLES = ['base', 'shell', 'kit', 'card', 'now', 'chat', 'reply-card', 'reply-folds', 'party', 'bag', 'here', 'fold', 'people', 'world', 'world-view', 'journal', 'sheet-desk'];
const mes = (id, text, last = false) => `<div class="mes${last ? ' last_mes' : ''}" mesid="${id}"><div class="mesAvatarWrapper"></div>${last ? '<div class="swipe_left">‹</div>' : ''}<div class="mes_block"><div class="mes_text">${text}</div></div>${last ? '<div class="swipeRightBlock"><div class="swipe_right">›</div><div class="swipes-counter">1/1</div></div>' : ''}</div>`;
/** The page: one newest reply whose card draws the suite's tabs from a fake port; its faces are the people the Here view lists, last first. */
const PAGE = `<!doctype html><meta charset="utf-8"><style>@import url('/suite.css');${ST}</style>${STYLES.map(n => `<link rel="stylesheet" href="/ui/css/${n}.css">`).join('')}
<div id="chat">${mes(3, 'Sai is still grinning when Bernd finally sits down.', true)}</div>
<script type="module">
import { fixture } from '/ui/fixtures/index.js';
import { createFakePort } from '/ui/port/fake-port.js';
import { createChatSurfaces } from '/ui/chat/chat-surfaces.js';
import { createCardPanels } from '/ui/chat/card-panels.js';
const views = fixture({ rpg: true });
views.here.people = views.here.people.map(person => ({ ...person, portrait: person.portrait ? '/ui/dev/img/' + person.portrait.split('/').pop().replace('.webp', '') + '.webp' : null }));
// (?light=1: a light SillyTavern theme round the card)
if (location.search.includes('light')) {
  const theme = { '--SmartThemeBodyColor': '#222222', '--SmartThemeEmColor': '#666666', '--SmartThemeBorderColor': '#cccccc', '--SmartThemeBlurTintColor': '#f5f5f5' };
  for (const [name, value] of Object.entries(theme)) document.documentElement.style.setProperty(name, value);
  document.body.style.background = '#e9e9ec';
  document.body.style.color = '#222222';
}
// (&crowd=1: more people than fit, so the wide card has something to page to)
if (location.search.includes('crowd')) views.here.people = [...views.here.people, ...views.here.people.map(person => ({ ...person, personId: person.personId + '-2' }))];
const port = createFakePort({ views });
const chat = views.chat;
const newest = chat.replies[1];
newest.index = 3;
chat.replies = [newest];
chat.head.index = 3;
newest.closed.faces = [...views.here.people].reverse().map(person => ({ personId: person.personId, name: person.name, portrait: person.portrait }));
window.faces = newest.closed.faces.map(face => face.personId);
createChatSurfaces({ messagesEl: document.getElementById('chat'), panels: createCardPanels({ port }) }).refresh(chat);
await document.fonts.ready;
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

for (const light of [false, true]) for (const width of [390, 1280]) {
  test(`the card's tabs at ${width}${light ? ' on a light chat' : ''}: a face opens Here on that person; Here, World and Journal sit on the chat without the light panel`, async (t) => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await ctx.browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
    try {
      await page.goto(`http://127.0.0.1:${ctx.port}/chat.html${light ? '?light=1' : ''}`);
      await page.waitForSelector('body[data-ready="1"] .rframe');
      // the first face is the last person of the Here list
      const target = await page.evaluate(() => window.faces[0]);
      await page.locator('.cc-face:visible').first().click();
      await page.waitForSelector('.tp .here-card');
      await page.waitForFunction(id => {
        const card = document.querySelector(`.tp .here-card[data-person-id="${id}"]`).getBoundingClientRect();
        const track = document.querySelector('.tp .here-track').getBoundingClientRect();
        return card.left >= track.left - 1 && card.right <= track.right + 1;
      }, target);
      const panel = () => page.evaluate(() => { const c = getComputedStyle(document.querySelector('.rframe .ctabs .tp')); return c.backgroundColor; });
      assert.equal(await panel(), 'rgba(0, 0, 0, 0)');
      // arrows (wide, with something to page to) are not cut off by anything round the carousel
      const cut = await page.evaluate(() => [...document.querySelectorAll('.tp .here-arr')].filter(el => el.getBoundingClientRect().width).filter(el => {
        const r = el.getBoundingClientRect();
        return document.elementFromPoint(r.left + 2, r.top + r.height / 2) !== el || document.elementFromPoint(r.right - 2, r.top + r.height / 2) !== el;
      }).length);
      assert.equal(cut, 0);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/card-here-${width}${light ? '-light' : ''}.png` });
      for (const [tab, ready] of [['world', '.world-view'], ['journal', '.journal-boxes']]) {
        await page.click(`.rframe .tb[data-tab="${tab}"]`);
        await page.waitForSelector(`.tp ${ready}`);
        assert.equal(await panel(), 'rgba(0, 0, 0, 0)', tab);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/card-${tab}-${width}${light ? '-light' : ''}.png`, fullPage: true });
      }
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
}

test('with more people than fit, the wide card shows both arrows whole inside the message block, and they page', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await ctx.browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
  try {
    await page.goto(`http://127.0.0.1:${ctx.port}/chat.html?crowd=1`);
    await page.waitForSelector('body[data-ready="1"] .rframe');
    await page.click('.rframe .cc-you');
    if (!(await page.$('.rframe .tb.on[data-tab="here"]'))) await page.click('.rframe .tb[data-tab="here"]');
    await page.waitForSelector('.tp .here-carousel[data-paged="true"]');
    const m = await page.evaluate(() => {
      const block = document.querySelector('.mes_block').getBoundingClientRect();
      const slot = document.querySelector('.tp .here-track').getBoundingClientRect();
      return [...document.querySelectorAll('.tp .here-arr')].map(el => { const r = el.getBoundingClientRect(); return { inside: r.width === 32 && r.left >= block.left && r.right <= block.right, out: Math.round(el.classList.contains('l') ? slot.left - r.left : r.right - slot.right) }; });
    });
    assert.deepEqual(m, [{ inside: true, out: 12 }, { inside: true, out: 12 }], 'both arrows whole, 12 px past the cards');
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/card-here-crowd-1280.png` });
    await page.click('.tp .here-arr.r');
    await page.waitForFunction(() => document.querySelector('.tp .here-track').scrollLeft > 0 && document.querySelectorAll('.tp .here-dots span')[1].classList.contains('on'));
  } finally { await page.close(); }
});
