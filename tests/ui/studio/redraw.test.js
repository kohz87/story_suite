// Rendered check that the Studio's redraw (studio/redraw.js) leaves typing alone, with Arsveil-Type0: the check of an earlier edit that lands in
// the middle of a word is drawn once the box is left, a picked picture that lands there too, and a redraw puts the focus and the caret back in a box in
// no record, in a number box and in a row that was renamed, never in another row.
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

// The rows of a list whose boxes are labelled by the row's own name: a new name changes the label under the caret.
const ROWS = {
  calendar: { label: 'February: Name', names: () => globalThis.storySuiteStudio.state.packs.game.doc.content.calendar.months.map(month => month.name) },
  money: { label: 'silver: Coin', names: () => Object.values(globalThis.storySuiteStudio.state.packs.game.doc.content.currency.coins).map(coin => coin.name ?? coin.id) },
  map: { label: 'Kind "town"', names: () => Object.keys(globalThis.storySuiteStudio.state.packs.world.doc.content.placeKinds) },
};
for (const [part, { label, names }] of Object.entries(ROWS)) test(`renaming a row with Enter keeps the caret in that row: ${part}`, async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const { page, errors } = await studio(part);
  try {
    const was = await page.evaluate(names);
    const name = /"(.+)"|^(.+):/.exec(label).slice(1).find(Boolean);
    await page.click(`.spage [aria-label='${label}']`);
    await page.keyboard.press('End');
    await page.keyboard.type('zz');
    await page.keyboard.press('Enter');
    await page.keyboard.type('x');
    await page.keyboard.press('Enter');
    assert.ok(was.includes(name), was.join());
    assert.deepEqual(await page.evaluate(names), was.map(one => (one === name ? `${name}zzx` : one)));
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('a row given the name of another one has no sure box: the focus is let go and more typing changes no row', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const { page, errors } = await studio('calendar');
  try {
    const { label, names } = ROWS.calendar;
    const was = await page.evaluate(names);
    await page.click(`.spage [aria-label='${label}']`, { clickCount: 3 });
    await page.keyboard.type(was[0]);
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.closest('.spage input')), null);
    await page.keyboard.type('x');
    await page.keyboard.press('Enter');
    assert.deepEqual(await page.evaluate(names), was.map(one => (one === 'February' ? was[0] : one)));
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('a picked picture that lands in the middle of a word waits until the box is left, and both are kept', async (t) => {
  if (ctx.skip) return t.skip(ctx.skip);
  const { page, errors } = await studio('overview');
  try {
    // Another picture for a person, whose file is read when the test says so.
    await page.evaluate(() => {
      const real = Blob.prototype.arrayBuffer;
      Blob.prototype.arrayBuffer = function arrayBuffer() { return new Promise(done => { globalThis.readPicture = done; }).then(() => real.call(this)); };
      globalThis.storySuiteStudio.show('cast', 'cast.1');
    });
    const person = () => page.evaluate(() => { const { name, portrait } = globalThis.storySuiteStudio.state.packs.world.doc.content.cast[1]; return { name, portrait }; });
    const { name, portrait } = await person();
    const shown = '.spage [data-key="portrait"] .lb b';
    assert.match(portrait, /\.webp$/);
    const box = '.spage [data-key="name"] input';
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    await page.setInputFiles('.spage [data-key="portrait"] .st-picfile', { name: 'new.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await page.click(box);
    await page.keyboard.press('End');
    await page.keyboard.type(' the');
    await page.evaluate(() => globalThis.readPicture());
    await page.waitForFunction(() => globalThis.storySuiteStudio.state.packs.world.doc.content.cast[1].portrait.endsWith('.png'));
    await page.keyboard.type(' Elder');
    assert.equal(await page.inputValue(box), `${name} the Elder`);
    assert.equal(await page.textContent(shown), portrait, 'the page waits');
    await page.keyboard.press('Tab');
    const now = await person();
    assert.equal(now.name, `${name} the Elder`);
    assert.match(now.portrait, /\.png$/);
    assert.equal(await page.textContent(shown), now.portrait);
    // Two steps: undo takes the name back first, then the picture.
    await page.evaluate(() => globalThis.storySuiteStudio.state.packs.world.undo());
    assert.deepEqual(await person(), { name, portrait: now.portrait });
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
