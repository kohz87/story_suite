// Rendered check of the Bag text editor (owner play reports 2 Dec): SillyTavern caps every textarea at 90vh, so a long Bag scrolled inside the
// invisible text box while the coloured copy did not, and a tap landed on the wrong line (tablet width); on a wide touch screen text autosizing
// grew the copy but not the box. The box must stay as tall as the copy under SillyTavern's rule, and neither may be autosized.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const CSS = fs.readFileSync(path.join(ROOT, 'ui/css/bag-text-edit.css'), 'utf8');
// SillyTavern's own rule, loaded before the extension's stylesheet.
const ST_RULE = 'textarea { max-height: 90vh; }';
const LINES = Array.from({ length: 120 }, (_, i) => `Rope coil ${i + 1} | 1 | spare`);
const HTML = `<div class="su-root"><div class="bt-ed" style="height: 420px"><div class="bt-lines">
  <div class="bt-copy" aria-hidden="true">${LINES.map((line, i) => `<div class="bt-ln"><i>${i + 1}</i><span>${line}</span></div>`).join('')}</div>
  <textarea class="bt-box">${LINES.join('\n')}</textarea></div></div></div>`;

let browser = null;
let skip = '';
test.before(async () => {
  try { browser = await (await import('playwright')).chromium.launch(); } catch (err) {
    if (process.env.CI === 'true') throw err;
    skip = `Playwright browser unavailable: ${String(err.message).split('\n')[0]}`;
  }
});
test.after(async () => { await browser?.close(); });

test('at tablet width under SillyTavern\'s textarea cap, the text box is as tall as the coloured copy and never scrolls on its own', async t => {
  if (skip) return t.skip(skip);
  const page = await browser.newPage({ viewport: { width: 1024, height: 600 } });
  try {
    await page.setContent(`<!doctype html><html><head><style>${ST_RULE}</style><style>${CSS}</style></head><body>${HTML}</body></html>`);
    const got = await page.evaluate(() => {
      const box = document.querySelector('.bt-box');
      const copy = document.querySelector('.bt-copy');
      box.scrollTop = 99999;
      return { max: getComputedStyle(box).maxHeight, box: box.getBoundingClientRect().height, copy: copy.getBoundingClientRect().height, scrolled: box.scrollTop };
    });
    assert.equal(got.max, 'none');
    assert.ok(got.copy > 600 * 0.9, `the test Bag is longer than the cap (${got.copy} px)`);
    assert.ok(Math.abs(got.box - got.copy) <= 1, `box ${got.box} px vs copy ${got.copy} px`);
    assert.ok(got.scrolled <= 1, `the box scrolled inside itself by ${got.scrolled} px`);
  } finally { await page.close(); }
});

test('the editor and everything in it are never text-autosized, so the copy and the box keep one size', () => {
  const rule = CSS.match(/\.su-root \.bt-ed, \.su-root \.bt-ed \* \{([^}]*)\}/u);
  assert.ok(rule, 'a rule covers the editor and every node in it');
  for (const name of ['-webkit-text-size-adjust', 'text-size-adjust']) assert.match(rule[1], new RegExp(`(^|[\\s;])${name}: none;`, 'u'), name);
});
