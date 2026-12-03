// Rendered check of NPC State's Appearance section in the shared edit window (owner play report 3 Dec: "cannot update appearance": since the
// dossier editor moved into the edit window on 2 Dec, the Appearance add-on only looked for the old SillyTavern popup). The real continuity-ui.js
// runs in a page with a stand-in NPC State API: an editor window marked .ppl-editor-host that says people:editor-mounted gets the section, filled,
// after the profile fields, and the window's one Save applies an edit made in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><html><head></head><body></body></html>'); return; }
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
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

// The page: the stand-in API, then the add-on, then an edit window like the one runtime-editor.js marks and announces.
async function openEditor(page) {
  await page.goto(`http://127.0.0.1:${ctx.port}/`);
  await page.evaluate(async () => {
    const { pageHandles } = await import('/modules/people/runtime/handles.js');
    const npc = { id: 'npc_tamsin', name: 'Tamsin Reed', overallAppearance: 'Short copper hair, grey eyes, a thin scar on her chin', appearance: 'Short copper hair, grey eyes, a thin scar on her chin; wearing a patched oilskin coat', appearanceForms: [] };
    globalThis.applied = [];
    pageHandles.deltaApi = {
      getNpc: id => (id === npc.id ? npc : null),
      uiStatus: () => ({ chatKey: 'chat-1' }),
      updateAppearance: async (id, draft) => { globalThis.applied.push({ id, draft }); return true; },
      flush: async () => true,
    };
    await import('/modules/people/tools/continuity-ui.js');
    const host = document.createElement('div');
    host.className = 'ew-frame ppl-editor-host';
    host.innerHTML = '<div id="people_editor_content" data-npc-id="npc_tamsin"><div class="ppl-editor-grid ppl-editor-profile"><label>Name<input></label></div><section class="ppl-editor-later">Notes</section></div>';
    document.body.appendChild(host);
    host.querySelector('#people_editor_content').dispatchEvent(new CustomEvent('people:editor-mounted', { bubbles: true }));
  });
  await page.waitForSelector('.ppl-editor-host .delta-editor-appearance-forms', { timeout: 3000 });
}

test('the edit window gets the Appearance section after the profile fields, filled from the person', async t => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await ctx.browser.newPage();
  try {
    await openEditor(page);
    const got = await page.evaluate(() => {
      const section = document.querySelector('.delta-editor-appearance-forms');
      return {
        after: section.previousElementSibling?.className,
        heading: section.querySelector('h4')?.textContent,
        body: section.querySelector('[data-delta-overall-appearance]').value,
        count: document.querySelectorAll('.delta-editor-appearance-forms').length,
      };
    });
    assert.deepEqual([got.after, got.heading, got.count], ['ppl-editor-grid ppl-editor-profile', 'Appearance', 1]);
    assert.match(got.body, /copper hair/);
  } finally { await page.close(); }
});

test('an edit in the section is applied by the window\'s one Save', async t => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await ctx.browser.newPage();
  try {
    await openEditor(page);
    const applied = await page.evaluate(async () => {
      const content = document.querySelector('#people_editor_content');
      const box = content.querySelector('[data-delta-overall-appearance]');
      box.value = 'Long copper hair in a braid, grey eyes, a thin scar on her chin';
      box.dispatchEvent(new Event('input', { bubbles: true }));
      for (const step of content.pplBeforeSave ?? []) await step();
      return globalThis.applied;
    });
    assert.equal(applied.length, 1, 'Save applied the Appearance edit once');
    assert.equal(applied[0].id, 'npc_tamsin');
    assert.equal(applied[0].draft.overallAppearance, 'Long copper hair in a braid, grey eyes, a thin scar on her chin');
  } finally { await page.close(); }
});
