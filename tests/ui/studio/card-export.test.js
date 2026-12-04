// Rendered check of the greetings and Export card in the Pack Studio with Arsveil-Type0 (its own card text taken out): two greetings added by hand, the card sheet, the
// JSON and PNG downloads (a held WebP portrait and an uploaded picture, redrawn at most 1024 px), the lorebook link off until ticked, the
// off states, and at 390 and 1280, dark and light, nothing runs sideways. Shots: CARD_SHOTS=<folder>.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve } from './serve.js';
import { readCardPng } from '../../../studio/card-png.js';
import { readZip } from '../../../packs/zip.js';
import { writeStoredZip } from '../../../studio/zip-write.js';

const ZIP = path.join(ROOT, 'examples/packs/arsveil-type0.zip');
const SHOTS = process.env.CARD_SHOTS;

// The shipped zip without its card text, so the greetings are added by hand.
async function bareZip() {
  const files = await Promise.all(readZip(new Uint8Array(fs.readFileSync(ZIP))).map(async entry => ({ name: entry.name, bytes: await entry.read() })));
  const pack = files.find(file => file.name === 'pack.json');
  const doc = JSON.parse(new TextDecoder().decode(pack.bytes));
  delete doc.content.start.card;
  delete doc.content.start.greetings;
  pack.bytes = new TextEncoder().encode(JSON.stringify(doc));
  return { name: 'arsveil-type0.zip', mimeType: 'application/zip', buffer: Buffer.from(writeStoredZip(files)) };
}
const MAIN = 'Morning at the Guild branch desk in Bluewatch. The shutters are up and the smell of river damp comes in with every opened door. The desk clerk looks up at {{user}}. "Business with the Guild?"';
const PROLOGUE = 'Years before the frontier. Morning comes to Hulkrow, in Thousand Sails, with tar and fish on the air and masts crowding the sky past the quays. {{user}} steps out into it.';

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

// Anything of the app (or of an open sheet) past its left or right edge.
const sideways = page => page.evaluate(() => ['.st-app', '.sh-panel'].flatMap(root => {
  const frame = document.querySelector(root);
  if (!frame) return [];
  const edge = frame.getBoundingClientRect();
  return [...frame.querySelectorAll('*')].filter(el => { const box = el.getBoundingClientRect(); return box.width > 0 && el.closest('.st-json') === null && (box.right > edge.right + 1 || box.left < edge.left - 1); }).map(el => el.className || el.tagName);
}).slice(0, 5));
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); };
// The page's own scrolling box shows `selector` at its top.
const scrollTo = (page, selector) => page.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: 'start' }), selector);
const commit = async (page, selector, value) => { await page.fill(selector, value); await page.press(selector, 'Tab'); };
const download = async (page, selector) => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
  return { name: file.suggestedFilename(), bytes: new Uint8Array(fs.readFileSync(await file.path())) };
};
const sizeOf = png => { const view = new DataView(png.buffer, png.byteOffset); return [view.getUint32(16), view.getUint32(20)]; };

async function addGreetings(page) {
  await page.click('.st-gadd');
  await commit(page, '[data-greeting="0"] [data-key="greetings.0.text"] textarea', MAIN);
  await page.click('.st-gadd');
  await commit(page, '[data-greeting="1"] [data-key="greetings.1.label"] input', 'Prologue');
  await commit(page, '[data-greeting="1"] [data-key="greetings.1.text"] textarea', PROLOGUE);
  await page.click('[data-greeting="1"] .st-gadddate');
  await commit(page, '[data-key="greetings[1].date.year"] input', '599');
  await page.click('[data-greeting="1"] [data-key="greetings.1.place"] .st-pickbtn');
  await page.fill('.sh-panel .psrch', 'Hulkrow');
  await page.click('.sh-panel .slist button[data-id="thousand-sails-hulkrow"]');
}

for (const [width, height] of [[390, 844], [1280, 900]]) for (const theme of ['dark', 'light']) {
  test(`greetings and Export card at ${width} x ${height}, ${theme}`, async (t) => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await ctx.browser.newPage({ viewport: { width, height }, acceptDownloads: true });
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    const name = `${width}-${theme}`;
    try {
      await page.addInitScript(value => localStorage.setItem('storySuite.studio.theme', value), theme);
      await page.goto(`http://127.0.0.1:${ctx.port}/studio/index.html`);
      await page.waitForSelector('.st-app .st-start');
      await page.setInputFiles('.st-file', await bareZip());
      await page.waitForFunction(() => /Arsveil/.test(document.querySelector('.shd .ttl small').textContent));
      assert.equal(await page.isDisabled('.st-card-out'), true, 'no greetings yet');
      assert.match(await page.textContent('.st-card-note'), /add a greeting in Conditions › Start/);
      assert.deepEqual(await sideways(page), []);
      await shot(page, `${name}-0-off`);
      await page.evaluate(() => globalThis.storySuiteStudio.show('conditions'));
      await shot(page, `${name}-11-conditions`);
      await addGreetings(page);
      await page.waitForFunction(() => !document.querySelector('.st-card-out').disabled);
      assert.equal(await page.textContent('[data-greeting="0"] .st-gline code'), '<!-- ~ start CY 611-10-01 07:00 | place: Bluewatch Village / Guild Office -->');
      assert.equal(await page.textContent('[data-greeting="1"] .st-gline code'), '<!-- ~ start CY 599-10-01 07:00 | place: Thousand Sails / Hulkrow -->');
      for (const [part, selector] of [['1-cardtext', '.st-cardtext'], ['2-greeting1', '[data-greeting="0"]'], ['3-greeting2', '[data-greeting="1"]'], ['4-foot', '.st-greetfoot']]) {
        await scrollTo(page, selector);
        assert.deepEqual(await sideways(page), [], part);
        await shot(page, `${name}-${part}`);
      }
      await scrollTo(page, '[data-greeting="1"] .st-gline');
      await shot(page, `${name}-5-line`);

      // A line a chat would refuse (an era no calendar here has) is said under it, and goes when the era does.
      assert.equal(await page.$('.st-grefused'), null);
      await commit(page, '[data-key="greetings[1].date.era"] input', 'AR');
      await page.waitForSelector('[data-greeting="1"] .st-grefused');
      assert.match(await page.textContent('.st-grefused'), /a chat will not use this line: "AR" is not this story's era/);
      await scrollTo(page, '[data-greeting="1"] .st-gline');
      assert.deepEqual(await sideways(page), []);
      await shot(page, `${name}-10-refused`);
      await commit(page, '[data-key="greetings[1].date.era"] input', '');
      await page.waitForFunction(() => !document.querySelector('.st-grefused'));

      // JSON: the lorebook link is off by default.
      await page.click('.st-card-out');
      await page.waitForSelector('.sh-panel .st-card-form');
      assert.equal(await page.isChecked('.st-card-link'), false);
      assert.equal(await page.isDisabled('.st-card-png'), true);
      assert.deepEqual(await sideways(page), []);
      await shot(page, `${name}-6-sheet`);
      const json = await download(page, '.st-card-json');
      assert.equal(json.name, 'arsveil-type0-card.json');
      const card = JSON.parse(new TextDecoder().decode(json.bytes));
      assert.equal(card.spec, 'chara_card_v2');
      assert.ok(card.data.first_mes.endsWith(MAIN));
      assert.equal(card.data.alternate_greetings.length, 1);
      assert.deepEqual(card.data.extensions, {});
      assert.equal(await page.$('.sh-panel'), null, 'the sheet closes after a download');

      // PNG from a held WebP portrait, with the link ticked.
      await page.click('.st-card-out');
      await page.check('.st-card-link');
      await page.selectOption('.st-card-pick', '0');
      await page.waitForFunction(() => !document.querySelector('.st-card-png').disabled);
      await page.waitForFunction(() => document.querySelector('.st-card-thumb').naturalWidth > 0);
      assert.deepEqual(await sideways(page), []);
      await shot(page, `${name}-7-sheet-picture`);
      await page.evaluate(() => document.querySelector('.st-card-png').scrollIntoView({ block: 'end' }));
      await shot(page, `${name}-8-sheet-bottom`);
      const png = await download(page, '.st-card-png');
      assert.equal(png.name, 'arsveil-type0-card.png');
      const inside = JSON.parse(readCardPng(png.bytes));
      assert.deepEqual(inside.data.extensions, { world: 'arsveil-type0-lorebook' });
      assert.equal(inside.data.first_mes, card.data.first_mes);
      assert.ok(Math.max(...sizeOf(png.bytes)) <= 1024);

      // An uploaded picture that is too big is drawn down to 1024; a file that is no picture is refused.
      await page.click('.st-card-out');
      await page.setInputFiles('.st-card-file', { name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not a picture at all') });
      await page.waitForSelector('.sh-panel .st-problem:not([hidden])');
      assert.match(await page.textContent('.sh-panel .st-problem'), /The picture is not a WebP, PNG or JPEG image\./);
      assert.equal(await page.isDisabled('.st-card-png'), true);
      const big = await page.evaluate(() => { const canvas = document.createElement('canvas'); canvas.width = 3000; canvas.height = 1500; canvas.getContext('2d').fillRect(0, 0, 900, 900); return canvas.toDataURL('image/png').split(',')[1]; });
      await page.setInputFiles('.st-card-file', { name: 'a-very-long-picture-file-name-that-must-wrap-or-clip-without-running-sideways.png', mimeType: 'image/png', buffer: Buffer.from(big, 'base64') });
      await page.waitForFunction(() => !document.querySelector('.st-card-png').disabled);
      assert.deepEqual(await sideways(page), []);
      const uploaded = await download(page, '.st-card-png');
      assert.deepEqual(sizeOf(uploaded.bytes), [1024, 512]);
      assert.equal(await page.evaluate(() => globalThis.storySuiteStudio.state.packs.world.portraits.some(file => file.name.startsWith('a-very-long'))), false, 'an upload is not kept in the pack');

      // Escape closes the sheet; an error turns the button off.
      await page.click('.st-card-out');
      await page.keyboard.press('Escape');
      assert.equal(await page.$('.sh-panel'), null);
      await commit(page, '[data-greeting="0"] [data-key="greetings.0.text"] textarea', '');
      await page.waitForFunction(() => document.querySelector('.st-card-out').disabled);
      assert.equal(await page.isVisible('.st-block'), true);
      await page.waitForSelector('[data-greeting="0"] [data-key="greetings.0.text"] .st-problem');
      await scrollTo(page, '[data-greeting="0"]');
      assert.deepEqual(await sideways(page), []);
      await shot(page, `${name}-9-problem`);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
}
