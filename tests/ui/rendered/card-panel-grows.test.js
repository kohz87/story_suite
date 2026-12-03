// Rendered check of the reply card's tab panel (owner play report 3 Dec: the card's bottom scrolled on its own inside the chat). The open tab's
// panel has no height cap and no scroll of its own: it grows with what it shows, and the chat scrolls as usual.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const CSS = fs.readFileSync(path.join(ROOT, 'ui/css/reply-card.css'), 'utf8');
const ROWS = Array.from({ length: 80 }, (_, i) => `<p class="cp-none">Change line ${i + 1}: a lantern was lit.</p>`).join('');
const panel = inner => `<div id="chat" style="height: 700px; overflow-y: auto"><div class="rframe"><div class="ctabs open">
  <div class="tr"><button class="tb on">Bag</button></div><div class="tp" role="tabpanel" data-panel="bag">${inner}</div></div></div></div>`;

let browser = null;
let skip = '';
test.before(async () => {
  try { browser = await (await import('playwright')).chromium.launch(); } catch (err) {
    if (process.env.CI === 'true') throw err;
    skip = `Playwright browser unavailable: ${String(err.message).split('\n')[0]}`;
  }
});
test.after(async () => { await browser?.close(); });

for (const width of [390, 1143]) {
  test(`at ${width} px a long tab panel grows with its content and does not scroll inside the chat`, async t => {
    if (skip) return t.skip(skip);
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      await page.setContent(`<!doctype html><html><head><style>${CSS}</style></head><body>${panel(`<div class="rows">${ROWS}</div>`)}</body></html>`);
      const got = await page.evaluate(() => {
        const tp = document.querySelector('.tp');
        const style = getComputedStyle(tp);
        return { max: style.maxHeight, overflowY: style.overflowY, client: tp.clientHeight, scroll: tp.scrollHeight, chat: document.querySelector('#chat').scrollHeight };
      });
      assert.equal(got.max, 'none');
      assert.equal(got.overflowY, 'visible');
      assert.ok(got.scroll <= got.client + 1, `the panel holds ${got.scroll} px in ${got.client} px`);
      assert.ok(got.chat > 800, 'the chat is what scrolls');
    } finally { await page.close(); }
  });
}
