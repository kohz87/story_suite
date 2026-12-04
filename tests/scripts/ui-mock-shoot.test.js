import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrapFragment, shootMockView, shootBuiltView } from '../../scripts/ui-mock/shoot.mjs';

// A fake page: records the calls and answers the evaluate with `box`, the count of matches with `found`.
function fakePage({ box = { x: 0, y: 10, width: 390, height: 500 }, found = 1 } = {}) {
  const calls = [];
  return {
    calls,
    emulateMedia: async o => calls.push(['emulateMedia', o.colorScheme]),
    setContent: async (html, o) => calls.push(['setContent', html.slice(0, 15), o.waitUntil]),
    setViewportSize: async s => calls.push(['viewport', s.width, s.height]),
    goto: async (url, o) => calls.push(['goto', url, o.waitUntil]),
    evaluate: async () => box,
    locator: (css, opts) => ({
      filter() { return this; },
      count: async () => found,
      screenshot: async o => calls.push(['frame-shot', css, o.path]),
      getByText: label => ({ filter() { return this; }, first: () => ({ count: async () => found, click: async () => calls.push(['scoped-click', css, label]) }) }),
      first() { return { count: this.count, screenshot: this.screenshot, click: async () => calls.push(['locator-click', css, opts?.hasText]) }; },
    }),
    getByText: label => ({
      filter() { return this; },
      first: () => ({
        count: async () => { calls.push(['count', label]); return found; },
        click: async () => calls.push(['click', label]),
      }),
    }),
    waitForSelector: async css => calls.push(['wait', css]),
    waitForTimeout: async () => {},
    getByLabel: label => ({
      filter() { return this; },
      first: () => ({
        count: async () => { calls.push(['count-label', label]); return found; },
        click: async () => calls.push(['click', label]),
      }),
    }),
    screenshot: async o => calls.push(['shot', o.path, o.clip ? 'clip' : 'full']),
  };
}

test('wrapFragment: wraps a fragment in a page with a doctype and a body', () => {
  const html = wrapFragment('<p>x</p>');
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(html.includes('<body><p>x</p></body>'));
});

test('shootMockView: sets the colour scheme, loads the mock and shoots the clipped section', async () => {
  const page = fakePage();
  const r = await shootMockView(page, { html: '<h2>Here</h2>', heading: 'Here', out: '/o/a.png', colorScheme: 'dark' });
  assert.equal(r.ok, true);
  assert.deepEqual(page.calls[0], ['emulateMedia', 'dark']);
  assert.deepEqual(page.calls[2], ['shot', '/o/a.png', 'clip']);
});

test('shootMockView: a heading the mock does not have is a problem, not a shot', async () => {
  const page = fakePage({ box: null });
  const r = await shootMockView(page, { html: '', heading: 'Gone', out: '/o/a.png', colorScheme: 'light' });
  assert.deepEqual(r, { ok: false, error: 'no heading "Gone" in the mock' });
  assert.equal(page.calls.some(c => c[0] === 'shot'), false);
});

test('shootMockView: opening steps are clicked before the section is shot', async () => {
  const page = fakePage();
  await shootMockView(page, { html: '', heading: 'People', out: '/o/c.png', colorScheme: 'dark', steps: [{ css: '.sn', text: 'People' }] });
  const click = page.calls.findIndex(c => c[0] === 'locator-click');
  assert.deepEqual(page.calls[click], ['locator-click', '.sn', 'People']);
  assert.ok(click < page.calls.findIndex(c => c[0] === 'shot'));
});

test('shootMockView: a section with no height (hidden in the mock) is a problem, not a shot', async () => {
  const page = fakePage({ box: { x: 0, y: 0, width: 390, height: 1 } });
  const r = await shootMockView(page, { html: '', heading: 'People', out: '/o/c.png', colorScheme: 'dark' });
  assert.equal(r.ok, false);
  assert.match(r.error, /hidden in the mock/);
  assert.equal(page.calls.some(c => c[0] === 'shot'), false);
});

test('shootBuiltView: opens the replica, clicks each step in turn, then shoots the page', async () => {
  const page = fakePage();
  const r = await shootBuiltView(page, { url: 'http://127.0.0.1:8001', steps: ['Admin', 'People'], out: '/o/b.png', size: { w: 1280, h: 900 }, colorScheme: 'light' });
  assert.equal(r.ok, true);
  assert.deepEqual(page.calls.filter(c => c[0] === 'locator-click').map(c => c[1]), ['.recentChat']);
  assert.deepEqual(page.calls.filter(c => c[0] === 'click').map(c => c[1]), ['Admin', 'People']);
  assert.deepEqual(page.calls.at(-1), ['shot', '/o/b.png', 'full']);
});

test('shootBuiltView: a step that is not on the page stops the shot with the label named', async () => {
  const page = fakePage({ found: 0 });
  const r = await shootBuiltView(page, { url: 'http://127.0.0.1:8001', steps: ['Missing'], out: '/o/b.png', size: { w: 390, h: 844 }, colorScheme: 'dark' });
  assert.deepEqual(r, { ok: false, error: 'no "Missing" on the built page' });
  assert.equal(page.calls.some(c => c[0] === 'shot'), false);
});

test('shootBuiltView: a step with `within` is found inside that part of the page', async () => {
  const page = fakePage();
  const r = await shootBuiltView(page, { url: 'http://127.0.0.1:8001', steps: [{ label: 'People', within: '.subnav' }], out: '/o/b.png', size: { w: 1280, h: 900 }, colorScheme: 'dark' });
  assert.equal(r.ok, true);
  assert.deepEqual(page.calls.filter(c => c[0] === 'scoped-click'), [['scoped-click', '.subnav', 'People']]);
});

test('shootMockView: a frame shoots that element and skips the section crop', async () => {
  const page = fakePage();
  const r = await shootMockView(page, { html: '<h2>People</h2>', heading: 'People', out: '/o/f.png', colorScheme: 'dark', frame: '.gsw' });
  assert.equal(r.ok, true);
  assert.deepEqual(page.calls.at(-1), ['frame-shot', '.gsw', '/o/f.png']);
});

test('shootMockView: a frame that is not visible at this size is a problem, not a shot', async () => {
  const page = fakePage({ found: 0 });
  const r = await shootMockView(page, { html: '', heading: 'People', out: '/o/f.png', colorScheme: 'dark', frame: '.gsw' });
  assert.equal(r.ok, false);
  assert.match(r.error, /no visible frame/);
});
