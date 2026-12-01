// Takes one shot of a mock section (from its heading to the next heading) or of a built view in the replica.
// Both take a page the caller made (a Playwright page, or a fake in tests); neither launches a browser.

/** Wraps a mock fragment (a file with no html, head or body) in a page. */
export function wrapFragment(html) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>${html}</body></html>`;
}

/** Shoots the mock section that starts at the heading `heading`, at the page's current size and colour scheme.
 *  `steps` (optional) are clicks that open the mock's page first: { css, text } (the element with that css and text). */
export async function shootMockView(page, { html, heading, out, colorScheme, steps = [] }) {
  await page.emulateMedia({ colorScheme });
  await page.setContent(wrapFragment(html), { waitUntil: 'load' });
  for (const step of steps) await page.locator(step.css, { hasText: step.text }).first.click();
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
    const bottom = next ? next.getBoundingClientRect().top + window.scrollY : document.documentElement.scrollHeight;
    return { x: 0, y: top, width: document.documentElement.clientWidth, height: bottom - top };
  }, heading);
  if (!box) return { ok: false, error: `no heading "${heading}" in the mock` };
  // A section the mock hides (its page is not shown) has no height; say so rather than shoot nothing.
  if (box.height < 20) return { ok: false, error: `the "${heading}" section is hidden in the mock (add the steps that show its page)` };
  await page.screenshot({ path: out, clip: box, fullPage: true });
  return { ok: true, path: out, box };
}

/** Shoots a built view in the replica: opens `url`, clicks each step's text in turn, then shoots the whole page. */
export async function shootBuiltView(page, { url, steps, out, size, colorScheme }) {
  await page.setViewportSize({ width: size.w, height: size.h });
  await page.emulateMedia({ colorScheme });
  await page.goto(url, { waitUntil: 'networkidle' });
  for (const label of steps) {
    const target = page.getByText(label, { exact: true }).first;
    const found = await target.count();
    if (!found) return { ok: false, error: `no "${label}" on the built page` };
    await target.click();
  }
  await page.screenshot({ path: out, fullPage: true });
  return { ok: true, path: out };
}
