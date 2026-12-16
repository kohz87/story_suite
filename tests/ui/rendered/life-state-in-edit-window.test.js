// Rendered check of the life-state control in the shared edit window (owner play report 16 Dec: "the option isn't available": since the dossier
// editor moved into the edit window on 2 Dec, editor-refine.js only added Alive / Unknown / Deceased to the old SillyTavern popup). The real
// editor-sections.js and editor-refine.js run in a page with a stand-in NPC State API: an editor window marked .ppl-editor-host that says
// people:editor-mounted gets the control on its state line, and Apply marks the person dead and updates the line.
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

// The page: the stand-in API, the two add-ons, then an edit window like the one runtime-editor.js marks and announces.
async function openEditor(page) {
  await page.goto(`http://127.0.0.1:${ctx.port}/`);
  await page.evaluate(async () => {
    const { pageHandles } = await import('/modules/people/runtime/handles.js');
    const npc = { id: 'npc_hessa', name: 'Hessa', lifeState: 'alive', lifeStateCertainty: 'explicit', present: false, worldActive: false };
    globalThis.calls = [];
    globalThis.confirm = () => true;
    pageHandles.deltaApi = {
      getNpc: id => (id === npc.id ? npc : null),
      uiStatus: () => ({ chatKey: 'chat-1' }),
      updateLifeState: async (id, choice) => { globalThis.calls.push([id, choice]); Object.assign(npc, { lifeState: choice, lifeStateCertainty: 'explicit' }); return true; },
      flush: async () => true,
    };
    await import('/modules/people/tools/editor-sections.js');
    await import('/modules/people/tools/editor-refine.js');
    await new Promise(done => setTimeout(done, 0));
    const host = document.createElement('div');
    host.className = 'ew-frame ppl-editor-host';
    host.innerHTML = '<div id="people_editor_content" data-npc-id="npc_hessa"><div class="ppl-editor-lifecycle"><b>Lifecycle</b><span>Active</span></div><div class="ppl-editor-grid ppl-editor-profile"><label>Name<input id="people_edit_name" value="Hessa"></label></div></div>';
    document.body.appendChild(host);
    host.querySelector('#people_editor_content').dispatchEvent(new CustomEvent('people:editor-mounted', { bubbles: true }));
  });
  await page.waitForSelector('.ppl-editor-host .pes-state .delta-editor-life-control', { timeout: 3000 });
}

test('the edit window has the life-state control on its state line, once', async t => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await ctx.browser.newPage();
  try {
    await openEditor(page);
    const got = await page.evaluate(() => ({
      count: document.querySelectorAll('.delta-editor-life-control').length,
      value: document.querySelector('[data-delta-life-state]').value,
      options: [...document.querySelectorAll('[data-delta-life-state] option')].map(option => option.value),
      advanced: document.querySelectorAll('.ppl-editor-host .delta-editor-advanced').length,
    }));
    assert.deepEqual(got, { count: 1, value: 'alive', options: ['unknown', 'alive', 'deceased'], advanced: 0 }, 'the popup\'s own layout is not applied to the window');
  } finally { await page.close(); }
});

test('Apply marks the person dead and the state line says so', async t => {
  if (ctx.skip) return t.skip(ctx.skip);
  const page = await ctx.browser.newPage();
  try {
    await openEditor(page);
    await page.selectOption('[data-delta-life-state]', 'deceased');
    await page.click('[data-delta-apply-life]');
    await page.waitForFunction(() => document.querySelector('.pes-state .pes-pill')?.textContent === 'Confirmed deceased', null, { timeout: 3000 });
    assert.deepEqual(await page.evaluate(() => globalThis.calls), [['npc_hessa', 'deceased']]);
  } finally { await page.close(); }
});
