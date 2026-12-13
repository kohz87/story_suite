// Rendered check that the Studio's redraw (studio/redraw.js) leaves typing alone, with Arsveil-Type0: the check of an earlier edit that lands in
// the middle of a word is drawn once the box is left, and a redraw puts the focus and the caret back in a box in no record and in a number box.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, serve } from './serve.js';

const ZIP = path.join(ROOT, 'examples/packs/arsveil-type0.zip');
const LABEL = '[data-greeting="0"] [data-key="greetings.0.label"] input';
const TEXT = '[data-greeting="0"] [data-key="greetings.0.text"]';
const CARD = '[data-key="card.name"] input';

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

async function studio(part) {
  const page = await ctx.browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  // The check after an edit comes when the test asks for it (land), not 300 ms later.
  await page.addInitScript(() => { const real = globalThis.setTimeout; globalThis.setTimeout = (fn, ms, ...rest) => real(fn, ms === 300 ? 600_000 : ms, ...rest); });
  await page.goto(`http://127.0.0.1:${ctx.port}/studio/index.html`);
  await page.waitForSelector('.st-app .st-start');
  await page.setInputFiles('.st-file', ZIP);
  await page.waitForSelector('.st-foot:not([hidden])');
  await page.evaluate(id => globalThis.storySuiteStudio.show(id), part);
  return { page, errors };
}
const land = async page => {
  const waited = await page.evaluate(() => { const pack = globalThis.storySuiteStudio.state.packs.world, { stale } = pack; pack.flush(); return stale; });
  assert.equal(waited, true, 'a check was waiting');
};
const greeting = (page, at) => page.evaluate(n => globalThis.storySuiteStudio.state.packs.world.doc.content.start.greetings[n], at);
const focused = page => page.evaluate(() => { const box = document.activeElement; return [box.closest('[data-key]')?.dataset.key, box.selectionStart]; });

test('a check that lands in the middle of a word waits until the box is left, and then draws what it found', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const { page, errors } = await studio('conditions');
  try {
    // An edit the check refuses, and at once a press into the next box: the check lands half way through the word.
    await page.fill(`${TEXT} textarea`, '');
    await page.click(LABEL, { clickCount: 3 });
    await page.keyboard.type('Prologue ');
    await land(page);
    assert.equal(await page.isVisible('.st-block'), true, 'the note by Export does not wait');
    assert.equal(await page.locator(`${TEXT} .st-problem`).count(), 0, 'the page does');
    // The window loses the focus and has it again: the word is still not finished.
    await page.evaluate(() => document.activeElement.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    await page.waitForTimeout(50);
    await page.keyboard.type('years');
    assert.equal(await page.inputValue(LABEL), 'Prologue years');
    await page.keyboard.press('Tab');
    assert.equal((await greeting(page, 0)).label, 'Prologue years');
    await page.waitForSelector(`${TEXT} .st-problem`);
    // Typing taken back commits nothing: leaving the box draws what waited all the same.
    await page.fill(`${TEXT} textarea`, 'Morning.');
    await page.press(`${TEXT} textarea`, 'Tab');
    await land(page);
    await page.fill(`${TEXT} textarea`, '');
    await page.click(LABEL);
    await page.keyboard.press('End');
    await page.keyboard.type('!');
    await page.keyboard.press('Backspace');
    await land(page);
    assert.equal(await page.locator(`${TEXT} .st-problem`).count(), 0);
    await page.click('.spage h2');
    await page.waitForSelector(`${TEXT} .st-problem`);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('a redraw puts the focus and the caret back in a box in no record, and a number box keeps what was selected in it', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const { page, errors } = await studio('overview');
  try {
    const name = '.spage [data-key="name"] input';
    assert.equal(await page.locator(name).evaluate(box => box.closest('[data-rec]')), null);
    await page.fill(name, 'Arsvel');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    assert.deepEqual(await focused(page), ['name', 5]);
    await page.keyboard.type('i');
    assert.equal(await page.inputValue(name), 'Arsveil');
    await page.keyboard.press('Enter');
    await land(page);
    assert.deepEqual(await focused(page), ['name', 6]);

    await page.evaluate(() => globalThis.storySuiteStudio.show('conditions'));
    const at = await page.evaluate(() => globalThis.storySuiteStudio.state.packs.world.doc.content.start.greetings.findIndex(item => item.date));
    const year = `[data-key="greetings[${at}].date.year"] input`;
    await page.fill(CARD, 'A card');
    await page.press(CARD, 'Tab');
    await page.locator(year).selectText();
    await land(page);
    await page.keyboard.insertText('577');
    await page.press(year, 'Tab');
    assert.equal((await greeting(page, at)).date.year, 577);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
