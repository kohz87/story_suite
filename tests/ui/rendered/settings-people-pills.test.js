// Rendered check of Settings › People against the mock (play-strip/admin.html), in the dev harness at 390 and 1280, dark and light: named numbers are small bordered pills (Pacing's
// under their label at the left), a unit reads one space after its number in the same colour, Composition is a short pill cut with an ellipsis, an empty Custom fields is a small button,
// and without field-sizing a five-digit number still fits its box.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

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

async function category(width, scheme, name) {
  const page = await ctx.browser.newPage({ viewport: { width, height: 900 } });
  await page.goto(`http://127.0.0.1:${ctx.port}/ui/dev/harness.html?theme=dark&width=${width}&tab=now`);
  await page.addStyleTag({ content: '.hx-bar{display:none!important} .hx-frame{height:100vh!important}' });
  await page.waitForSelector('#hx-frame .su-root');
  await page.evaluate(() => globalThis.storySuiteHarness.suite().settings());
  await page.waitForSelector('.gframe .setup-body');
  await page.click(width > 600 ? `.gnav [data-category="${name}"]` : `.setup-body [data-category="${name}"]`);
  await page.waitForSelector(`.gframe .setw2[data-category="${name}"] .srow`);
  await page.evaluate(s => { for (const el of document.querySelectorAll('.su-root')) el.dataset.scheme = s; }, scheme);
  return page;
}

const measure = page => page.evaluate(() => {
  const rows = [...document.querySelectorAll('.setw2 .srow')];
  const row = label => rows.find(r => r.querySelector('.lb b')?.textContent.startsWith(label));
  const left = el => el.getBoundingClientRect().left;
  const pacing = row('How far one moment');
  const pill = getComputedStyle(pacing.querySelector('.multi label'));
  const refresh = row('Refresh every');
  const unit = refresh.querySelector('.num > span');
  const input = refresh.querySelector('.num input');
  const text = el => ({ width: Math.round(el.getBoundingClientRect().width), ellipsis: getComputedStyle(el).textOverflow });
  return {
    pill: { border: pill.borderTopWidth, style: pill.borderTopStyle, shown: pill.borderTopColor !== 'rgba(0, 0, 0, 0)' },
    pacingIndent: Math.round(left(pacing.querySelector('.multi label')) - left(pacing.querySelector('.lb'))),
    unitGap: unit.getBoundingClientRect().left - input.getBoundingClientRect().right + parseFloat(getComputedStyle(input).paddingRight) + parseFloat(getComputedStyle(input).borderRightWidth),
    sameColour: getComputedStyle(unit).color === getComputedStyle(input).color,
    composition: text(row('Composition').querySelector('.txt2')),
    custom: text(row('Custom fields').querySelector('.txt2')),
  };
});

for (const width of [390, 1280]) for (const scheme of ['dark', 'light']) {
  test(`Settings › People at ${width} ${scheme}: pills, units and the two text pills`, async t => {
    if (ctx.skip) return t.skip(ctx.skip);
    const page = await category(width, scheme, 'people');
    const m = await measure(page);
    assert.deepEqual(m.pill, { border: '1px', style: 'solid', shown: true });
    assert.ok(Math.abs(m.pacingIndent) <= 1, `Pacing's pills start under the label (${m.pacingIndent}px in)`);
    assert.ok(m.unitGap > 2 && m.unitGap <= 6, `one space before the unit (${m.unitGap}px)`);
    assert.equal(m.sameColour, true);
    assert.ok(m.composition.width <= 220);
    assert.equal(m.composition.ellipsis, 'ellipsis');
    assert.ok(m.custom.width <= 48, `an empty Custom fields is a small button (${m.custom.width}px)`);
    await page.close();
  });
}

test('without field-sizing a five-digit number still fits its box', async t => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await category(1280, 'dark', 'budgets');
  const fits = await page.evaluate(() => {
    for (const sheet of document.styleSheets) for (let i = sheet.cssRules.length - 1; i >= 0; i -= 1) if (sheet.cssRules[i].conditionText?.includes('field-sizing')) sheet.deleteRule(i);
    return [...document.querySelectorAll('.setw2 .srow[data-type="num"] .num input')].map(input => { input.style.fieldSizing = 'fixed'; input.value = '20000'; return input.scrollWidth <= input.clientWidth; });
  });
  assert.ok(fits.length > 0);
  assert.deepEqual(fits.filter(ok => !ok), []);
  await page.close();
});
