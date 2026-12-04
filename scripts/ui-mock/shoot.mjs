// Takes one shot of a mock section (from its heading to the next heading) or of a built view in the replica.
// Both take a page the caller made (a Playwright page, or a fake in tests); neither launches a browser.

/** Wraps a mock fragment (a file with no html, head or body) in a page. */
export function wrapFragment(html) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${html}</body></html>`;
}

/** Shoots the mock section that starts at the heading `heading`, at the page's current size and colour scheme.
 *  `frame` (optional) shoots one frame of the mock instead of the section; `steps` (optional) are clicks that open the mock's page first: { css, text } (the element with that css and text). */
export async function shootMockView(page, { html, heading, out, colorScheme, steps = [], frame = '' }) {
  await page.emulateMedia({ colorScheme });
  await page.setContent(wrapFragment(html), { waitUntil: 'load' });
  for (const step of steps) {
    // (a step whose element is not shown at this size, like the desktop frame's category list on a phone, is a problem for this pair)
    try { await page.locator(step.css, { hasText: step.text }).first().click({ timeout: 3000 }); } catch { return { ok: false, error: `the mock's "${step.text}" is not shown at this size` }; }
  }
  // `frame` (a css selector): shoot the first visible element it selects (a game-screen frame of the mock: the desktop one on a wide page, the phone one on a narrow page).
  if (frame) {
    const el = page.locator(frame).filter({ visible: true }).first();
    if (!(await el.count())) return { ok: false, error: `no visible frame "${frame}" in the mock at this size` };
    await el.screenshot({ path: out });
    return { ok: true, path: out };
  }
  const box = await page.evaluate(text => {
    // Headings are h1-h4 and the mock's .gh group headings; an empty one (a spacer) is skipped.
    const headings = [...document.querySelectorAll('h1, h2, h3, h4, .gh')].filter(h => h.textContent.trim() !== '');
    const i = headings.findIndex(h => h.textContent.replace(/\s+/g, ' ').trim() === text);
    if (i < 0) return null;
    const rect = headings[i].getBoundingClientRect();
    const top = rect.top + window.scrollY;
    // The section ends at the next heading below it in the same column (side-by-side columns do not end it).
    const next = headings.slice(i + 1).find(h => {
      const r = h.getBoundingClientRect();
      return r.top > rect.top + 2 && Math.abs(r.left - rect.left) < 40;
    });
    const end = next ? next.getBoundingClientRect().top + window.scrollY : document.documentElement.scrollHeight;
    // A section can run far below the first screen (a settings category runs to the next one); keep its first 1400px.
    const bottom = Math.min(end, top + 1400);
    return { x: 0, y: top, width: document.documentElement.clientWidth, height: bottom - top };
  }, heading);
  if (!box) return { ok: false, error: `no heading "${heading}" in the mock` };
  // A section the mock hides (its page is not shown) has no height; say so rather than shoot nothing.
  if (box.height < 20) return { ok: false, error: `the "${heading}" section is hidden in the mock (add the steps that show its page)` };
  await page.screenshot({ path: out, clip: box, fullPage: true });
  return { ok: true, path: out, box };
}

/** Opens the replica and its seeded chat: waits for the recent-chats list (SillyTavern keeps polling, so the page never goes idle), opens the first chat and waits for the status card. `stTheme` names a SillyTavern theme to pick first. */
export async function openReplicaChat(page, url, stTheme = '') {
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('.recentChat', { timeout: 60000 });
  // SillyTavern's theme picker: the suite follows the theme's colours, so a light shot needs a light theme picked before the chat opens.
  if (stTheme) {
    await page.evaluate(name => { globalThis.jQuery('#themes').val(name).trigger('change'); }, stTheme);
    await page.waitForTimeout(2500);
  }
  await page.locator('.recentChat').first().click();
  await page.waitForSelector('.ccard', { timeout: 30000 });
  await page.waitForTimeout(800);
}

/** Shoots a built view in the replica: opens the seeded chat at `url`, clicks each step in turn (by its exact text, else its exact aria-label), then shoots the page (or the `crop` element). */
export async function shootBuiltView(page, { url, steps, out, size, colorScheme, crop = '', stTheme = '' }) {
  await page.setViewportSize({ width: size.w, height: size.h });
  await page.emulateMedia({ colorScheme });
  await openReplicaChat(page, url, stTheme);
  for (const step of steps) {
    // A step is a label, or { label, within } (the label inside the part of the page `within` selects: "People" is a Play page and a Settings category).
    const label = typeof step === 'string' ? step : step.label;
    const root = typeof step === 'string' ? page : page.locator(step.within);
    let target = root.getByText(label, { exact: true }).filter({ visible: true }).first();
    if (!(await target.count())) target = root.getByLabel(label, { exact: true }).filter({ visible: true }).first();
    if (!(await target.count())) return { ok: false, error: `no "${label}" on the built page` };
    // A click that cannot land (covered, or slow) is a problem for this pair, not a crash of the whole pass.
    try { await target.click({ timeout: 8000 }); } catch (err) { return { ok: false, error: `click on "${label}" failed: ${String(err.message).split('\n')[0]}` }; }
    await page.waitForTimeout(500);
  }
  // `crop` (a css selector) shoots just that element (the last reply, for the card views); without it, the whole page.
  if (crop) await page.locator(crop).last().screenshot({ path: out });
  else await page.screenshot({ path: out, fullPage: true });
  return { ok: true, path: out };
}
