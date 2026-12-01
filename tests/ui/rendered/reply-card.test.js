// Rendered check of each reply's block (ui/chat/reply-frame.js) as SillyTavern hosts it: at phone and desktop widths nothing overflows, only the newest
// reply has the closed card, the faces sit at the top or beside the weather by the card's width, the five tabs are equal, choices are full width, and
// on the latest reply no part of the block meets SillyTavern's swipe arrows and counter (its default layout, "hide chat avatars" and the Moonlit
// Echoes theme, inlined below as the old row's check measured them in the replica on 18 Nov).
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
const STYLES = ['base', 'shell', 'kit', 'card', 'now', 'chat', 'reply-card', 'reply-folds', 'loot', 'party', 'bag', 'fight', 'people', 'dossier', 'world', 'journal', 'story', 'settings'];
const mes = (id, text, last = false) => `<div class="mes${last ? ' last_mes' : ''}" mesid="${id}"><div class="mesAvatarWrapper"></div>${last ? '<div class="swipe_left">‹</div>' : ''}<div class="mes_block"><div class="mes_text">${text}</div></div>${last ? '<div class="swipeRightBlock"><div class="swipe_right">›</div><div class="swipes-counter">1/1</div></div>' : ''}</div>`;
/** The page: an older reply, the reader's message and the newest reply; `?v=` full (default), empty (nothing known yet), fight, loot, badge; `&open=` a tab on the newest. */
const PAGE = `<!doctype html><meta charset="utf-8"><style>@import url('/suite.css');${ST}</style>${STYLES.map(n => `<link rel="stylesheet" href="/ui/css/${n}.css">`).join('')}
<div id="chat">${mes(1, 'Two hundred paces shy of the weathered mile-marker, dark shapes moved low in the drainage ditch.')}<div class="mes user" mesid="2"><div class="mes_block"><div class="mes_text">I count the ears.</div></div></div>${mes(3, 'Pella counted the ears twice against her thumb before she unlocked the strongbox.', true)}</div>
<script type="module">
import { fixture } from '/ui/fixtures/index.js';
import { createChatSurfaces } from '/ui/chat/chat-surfaces.js';
const q = new URLSearchParams(location.search), v = q.get('v') || 'full';
if (q.get('chat')) document.getElementById('chat').style.width = q.get('chat') + 'vw'; // (SillyTavern's chat column: Chat Width, 50 by default, 60 in the owner's replica)
const chat = fixture(v === 'fight' ? { fightOpen: true, rpg: true } : { rpg: true }).chat;
const newest = chat.replies[1];
const picture = name => name && '/ui/dev/img/' + name.split('/').pop().replace('.webp', '') + '.webp';
newest.closed.you.portrait = picture('astra');
newest.closed.faces = ['torka', 'brann', 'rika'].map(name => ({ personId: name, name, portrait: picture(name) }));
newest.here = newest.here.map(person => ({ ...person, portrait: picture(person.portrait) || null }));
newest.closed.place = 'Bluewatch Village · Guild Office, by the notice board';
newest.closed.tags = [{ tone: 'amber', text: 'tired' }, { tone: 'red', text: 'hound bite' }, { tone: 'blue', text: 'bandaged hound bite on the left forearm, rat bites on both shins' }];
if (v === 'empty') { chat.replies = [{ index: 3, rolls: [], changes: [], chatter: [], here: [], choices: [], closed: { date: '', time: '6:00 am', place: '', weather: null, faces: [], you: { name: 'Astra', portrait: null, rank: null }, purse: null, tags: [] } }]; chat.head.actions = { fight: false, loot: [], points: null, overdue: null, joins: [], offers: 0, unrecorded: false }; }
if (v === 'loot' || v === 'fight') chat.head.actions.loot = [{ sid: 'shot-1', where: 'in the spilled barley', taken: false, items: [{ at: 0, label: 'rat tails ×12' }, { at: 1, label: 'torn grain sack' }, { at: 2, label: 'a brass ring' }] }];
if (v === 'badge') chat.head.actions = { ...chat.head.actions, unrecorded: true, joins: ['Mara'], offers: 1 };
// (the folds as a reader keeps them: every section open with &folds=open)
const kept = new Map(q.get('folds') === 'open' ? [['reply.rolls', false], ['reply.changes', false], ['reply.next', false]] : []);
const prefs = { getFold: (key, fallback) => (kept.has(key) ? kept.get(key) : fallback), setFold: (key, value) => kept.set(key, value) };
const surfaces = createChatSurfaces({ messagesEl: document.getElementById('chat'), prefs, handlers: { onReread: () => {} } });
surfaces.refresh(chat);
const open = q.get('open');
if (open) {
  document.querySelector('.rframe.newest .cc-you').click();
  if (!document.querySelector('.rframe.newest .tb.on[data-tab="' + open + '"]')) document.querySelector('.rframe.newest .tb[data-tab="' + open + '"]').click();
}
if (v === 'loot' || v === 'fight') document.querySelector('.rframe [data-loot]')?.click();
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

async function open(width, query = '') {
  const page = await ctx.browser.newPage({ viewport: { width, height: 900 } });
  await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
  await page.goto(`http://127.0.0.1:${ctx.port}/chat.html${query}`);
  await page.waitForSelector('body[data-ready="1"] .rframe');
  return page;
}

// Runs in the page: what the block's layout rules promise, measured.
function measure() {
  const r = e => e.getBoundingClientRect();
  const frame = document.querySelector('.rframe.newest');
  const box = r(frame);
  const inside = [...frame.querySelectorAll('*')].filter(e => r(e).width && getComputedStyle(e).position !== 'absolute' && !e.closest('.cc-art, svg')).filter(e => r(e).right > box.right + 0.5 || r(e).left < box.left - 0.5).map(e => e.getAttribute('class') || e.tagName);
  const shown = sel => { const e = frame.querySelector(sel); return Boolean(e) && getComputedStyle(e).display !== 'none'; };
  const launch = r(frame.querySelector('.cnr'));
  const meet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const under = [...frame.querySelectorAll('.cc-when, .cc-place, .cc-faces.top .ph')].filter(e => r(e).width).some(e => meet(r(e), launch));
  const choices = [...frame.querySelectorAll('.cho')].map(e => Math.round(r(e).width));
  const list = frame.querySelector('.chs');
  const acts = [...frame.querySelectorAll('.ssrc-acts .ab')].map(e => Math.round(r(e).width));
  const row = frame.querySelector('.ssrc-acts .row');
  return {
    // (on a narrow card: the faces on the purse's row, and the purse's words whole)
    sideMiddles: [...frame.querySelectorAll('.cc-side > *')].filter(e => r(e).width).map(e => (r(e).top + r(e).bottom) / 2),
    purseCut: (() => { const e = frame.querySelector('.cc-purse'); return Boolean(e) && e.scrollWidth > e.clientWidth + 1; })(),
    inside, pageOverflow: document.scrollingElement.scrollWidth - innerWidth, column: box.width, card: r(frame.querySelector('.ccard')).width,
    facesTop: shown('.cc-faces.top'), facesLow: shown('.cc-faces.low'), under, choices, listW: list ? Math.round(r(list).width) : 0,
    tabs: [...frame.querySelectorAll('.tb')].map(e => Math.round(r(e).width)),
    acts, actsW: row ? Math.round(r(row).width - parseFloat(getComputedStyle(row).paddingLeft) - parseFloat(getComputedStyle(row).paddingRight)) : 0,
    frames: document.querySelectorAll('.rframe').length, cards: document.querySelectorAll('.ccard').length,
    sections: [...document.querySelectorAll('.rframe')].map(e => [...e.querySelectorAll('.rfold')].map(f => f.dataset.section).join(' ')),
    nameFont: getComputedStyle(frame.querySelector('.cc-name')).fontFamily, fontLoaded: document.fonts.check('700 32px "Cormorant Garamond"'),
  };
}

for (const [width, chat] of [[390, 0], [1143, 0], [1280, 0], [1143, 50], [1280, 60], [1920, 50]]) {
  for (const v of ['full', 'fight', 'badge']) {
    test(`${width}px${chat ? ` (chat column ${chat}%)` : ''} (${v}): the block fits, only the newest has the card, the tabs are equal, the choices full width`, async t => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await open(width, `?v=${v}&open=here&folds=open${chat ? `&chat=${chat}` : ''}`);
      try {
        const g = await page.evaluate(measure);
        assert.deepEqual(g.inside, [], 'nothing past the block\'s edges');
        assert.ok(g.pageOverflow <= 0, `the page does not scroll sideways (${g.pageOverflow})`);
        assert.deepEqual([g.frames, g.cards], [2, 1], 'a block under each reply, one card');
        assert.deepEqual(g.sections, ['rolls changes', 'rolls changes next']);
        assert.deepEqual([g.facesTop, g.facesLow], g.card <= 430 ? [false, true] : [true, false], `the faces move by the card's width (${g.card})`);
        if (g.card <= 430) {
          assert.ok(Math.max(...g.sideMiddles) - Math.min(...g.sideMiddles) <= 6, `purse, weather and faces on one row: ${g.sideMiddles}`);
          assert.equal(g.purseCut, false, 'the purse is not cut');
        }
        assert.equal(g.under, false, 'nothing of the top row under the game-screen button');
        assert.equal(g.tabs.length, 5);
        assert.ok(Math.max(...g.tabs) - Math.min(...g.tabs) <= 1, `equal tabs: ${g.tabs}`);
        assert.ok(g.choices.length > 0 && g.choices.every(w => Math.abs(w - g.listW) <= 1), `a choice is as wide as its list (${g.choices} of ${g.listW})`);
        if (g.column < 480) for (const w of g.acts) assert.ok(Math.abs(w - g.actsW) <= 1, `a phone's action is full width (${w} of ${g.actsW})`);
        assert.match(g.nameFont, /Cormorant Garamond/u);
        assert.equal(g.fontLoaded, true, 'the bundled serif loads');
      } finally { await page.close(); }
    });
  }
}

test('the newest card and its open Pick up clear SillyTavern\'s swipe arrows and counter at every width, in every layout', async t => {
  if (ctx.skip) return t.skip(ctx.skip);
  for (const v of ['empty', 'loot']) for (const width of [390, 1143, 1280, 1920]) {
    const page = await open(width, `?v=${v}`);
    try {
      for (const mode of ['default', 'hideChatAvatars', 'moonlit', 'moonlit narrow']) {
        await page.evaluate(m => { document.body.className = m === 'default' ? '' : m; }, mode);
        for (const count of ['1/1', '123/456']) {
          await page.evaluate(text => { document.querySelector('.swipes-counter').textContent = text; }, count);
          const out = await page.evaluate(() => {
            const last = document.querySelector('#chat .mes.last_mes');
            const rect = e => e.getBoundingClientRect();
            const meet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
            const band = ['.swipe_left', '.swipe_right', '.swipes-counter'].map(s => [s, rect(last.querySelector(s))]);
            const card = rect(last.querySelector('.rframe'));
            return band.filter(([, r]) => meet(card, r)).map(([name]) => name);
          });
          assert.deepEqual(out, [], `${v} ${width} ${mode} ${count}: the card meets ${out.join(', ')}`);
        }
      }
    } finally { await page.close(); }
  }
});
