// Readability of the closed card (the newest reply's status card: date, place, weather, Condition, Purse, faces) in a chat page, light and dark, with
// SillyTavern's glow on every element. Text over a photo or a gradient is checked for the shadow only (its contrast is not measured here).
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseColour, composite, contrastRatio } from '../../../ui/theme/contrast.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const ST_GLOW = '*{text-shadow:0 0 6px rgba(0,0,0,.5)}';
// SillyTavern's theme variables for each scheme (the card reads them through the suite's tokens).
const ST_VARS = {
  light: ':root{--SmartThemeBodyColor:#1d2030;--SmartThemeEmColor:#565a72;--SmartThemeBorderColor:#c9ccd8;--SmartThemeBlurTintColor:#ffffff;--SmartThemeChatTintColor:#f4f5f9;--SmartThemeQuoteColor:#6c4df0;--SmartThemeShadowColor:#0002}body{background:#eef0f5;color:#1d2030}',
  dark: ':root{--SmartThemeBodyColor:#ddd;--SmartThemeEmColor:#999;--SmartThemeBorderColor:#444;--SmartThemeBlurTintColor:#222;--SmartThemeChatTintColor:#111;--SmartThemeQuoteColor:#a897ff;--SmartThemeShadowColor:#0006}body{background:#111;color:#ddd}',
};
const STYLES = ['base', 'shell', 'kit', 'card', 'now', 'chat', 'reply-card', 'reply-folds', 'bag', 'you-tab', 'bag-table', 'here', 'fold', 'people', 'dossier', 'world', 'journal', 'story', 'settings'];
const mes = (id, text, last = false) => `<div class="mes${last ? ' last_mes' : ''}" mesid="${id}"><div class="mesAvatarWrapper"></div><div class="mes_block"><div class="mes_text">${text}</div></div></div>`;
const PAGE = `<!doctype html><meta charset="utf-8"><style>@import url('/suite.css');*{box-sizing:border-box}body{margin:0;font:15px sans-serif}</style>${STYLES.map(n => `<link rel="stylesheet" href="/ui/css/${n}.css">`).join('')}
<div id="chat" style="width:min(720px,100vw);margin:0 auto">${mes(1, 'Two hundred paces shy of the weathered mile-marker, dark shapes moved low in the drainage ditch.')}<div class="mes user" mesid="2"><div class="mes_block"><div class="mes_text">I count the ears.</div></div></div>${mes(3, 'Pella counted the ears twice against her thumb before she unlocked the strongbox.', true)}</div>
<script type="module">
import { fixture } from '/ui/fixtures/index.js';
import { createChatSurfaces } from '/ui/chat/chat-surfaces.js';
const chat = fixture('default').chat;
const newest = chat.replies[1];
const picture = name => name && '/ui/dev/img/' + name.split('/').pop().replace('.webp', '') + '.webp';
newest.closed.you.portrait = picture('astra');
newest.closed.faces = ['torka', 'brann', 'rika'].map(name => ({ personId: name, name, portrait: picture(name) }));
newest.closed.place = 'Bluewatch Village · Guild Office, by the notice board';
const prefs = { getFold: (key, fallback) => fallback, setFold: () => {} };
const surfaces = createChatSurfaces({ messagesEl: document.getElementById('chat'), prefs, handlers: { onReread: () => {} } });
surfaces.refresh(chat);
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
  return new Promise((resolve, reject) => {
    server.once('error', reject);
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

// The closed card's visible text: colour, shadow, size, and whether a photo or gradient is behind it (then only the shadow is judged).
const collect = () => {
  const rows = [];
  for (const el of document.querySelectorAll('.rframe.newest .ccard *')) {
    if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden' || el.closest('[aria-hidden="true"]')) continue;
    const chain = [];
    let photo = false;
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      chain.push(s.backgroundColor);
      if (s.backgroundImage !== 'none') photo = true;
    }
    rows.push({ label: `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 2).join('.')} "${el.textContent.trim().slice(0, 26)}"`, color: cs.color, shadow: cs.textShadow, size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), chain, photo });
  }
  return rows;
};

function judge(row, scheme) {
  const base = scheme === 'light' ? [255, 255, 255, 1] : [0, 0, 0, 1];
  let under = base;
  for (const c of [...row.chain].reverse()) { const bg = parseColour(c); if (bg && bg[3] > 0) under = composite(bg, under); }
  const fg = composite(parseColour(row.color) ?? [0, 0, 0, 1], under);
  const large = row.size >= 24 || (row.size >= 18.66 && row.weight >= 700);
  return { label: row.label, shadow: row.shadow !== 'none', photo: row.photo, ratio: Math.round(contrastRatio(fg, under) * 100) / 100, need: large ? 3 : 4.5 };
}

for (const width of [390, 1280]) {
  for (const scheme of ['light', 'dark']) {
    test(`the closed card at ${width} in ${scheme}: no text-shadow, and AA contrast off photos in light`, async (t) => {
      if (ctx.skip) return t.skip(ctx.skip);
      const page = await ctx.browser.newPage({ viewport: { width, height: 900 } });
      await page.route('**/*', route => (route.request().url().startsWith(`http://127.0.0.1:${ctx.port}/`) ? route.continue() : route.abort()));
      try {
        await page.goto(`http://127.0.0.1:${ctx.port}/chat.html`);
        await page.waitForSelector('body[data-ready="1"] .rframe.newest .ccard');
        await page.addStyleTag({ content: ST_VARS[scheme] });
        await page.addStyleTag({ content: ST_GLOW });
        const rows = (await page.evaluate(collect)).map(row => judge(row, scheme));
        assert.ok(rows.length > 0, 'the closed card has text to check');
        const shadowed = rows.filter(r => r.shadow).map(r => r.label);
        const low = scheme === 'light' ? rows.filter(r => !r.photo && r.ratio < r.need).map(r => `${r.label} ${r.ratio}:1 (needs ${r.need})`) : [];
        // (one assertion, so a failure lists the shadows and the low-contrast text together)
        assert.deepEqual({ shadowed, low }, { shadowed: [], low: [] }, 'no text-shadow on the card; contrast off photos in light');
      } finally { await page.context().close(); }
    });
  }
}
