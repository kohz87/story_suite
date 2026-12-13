// What the open game screen keeps (the pages read ahead, the budget bar's figures) never outlives a new reply, a chat switch, a settings change or the screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';
import { createGameHost } from '../../../ui/game/game-host.js';
import { createGameScreen } from '../../../ui/game/game-screen.js';
import { createFakePort } from '../../../ui/port/fake-port.js';
import { mountSuite } from '../../../ui/mount.js';
import { h } from '../../../ui/kit/dom.js';

const until = async (done, ms = 4000) => { for (const end = Date.now() + ms; !done() && Date.now() < end;) await new Promise(resolve => { setTimeout(resolve, 20); }); };

// A fake port whose heading and people tell the story's state, and that counts the parts read.
function storyPort() {
  const base = createFakePort({ variant: { planShown: true } });
  const at = { story: 'reply 1', bar: 1 };
  const parts = [];
  const view = (name, args) => {
    const vm = base.view(name, args);
    if (name === 'game') { if (args?.part) parts.push(args.part); if (vm) vm.head.sub = at.story; }
    if (name === 'budgetBar') { parts.push('bar'); return { items: [{ key: 'notes', label: 'Notes', text: at.story, level: 'ok', words: '', pct: 1 }] }; }
    return vm;
  };
  return { port: { ...base, view }, at, parts };
}

test('the open screen shows the new reply, the other chat and the changed setting at the next redraw', () => {
  const doc = installFakeDom();
  const { port, at } = storyPort();
  const suite = mountSuite({ port, doc });
  suite.open('people');
  for (const now of ['reply 2', 'another chat', 'a changed setting']) {
    at.story = now;
    suite.redraw.markDirty();
    suite.redraw.flush();
    const gframe = doc.body.querySelector('.gframe');
    gframe.querySelector('.gnav-item[data-page="story"]').click();
    assert.ok(gframe.querySelector('.gtop').textContent.includes(now), now);
    gframe.querySelector('.gnav-item[data-page="settings"]').click();
    suite.redraw.markDirty();
    suite.redraw.flush();
    assert.equal(gframe.querySelector('[data-card="budget-bar"] .bb-val').textContent, now, `the bar: ${now}`);
    gframe.querySelector('.gnav-item[data-page="people"]').click();
  }
  suite.destroy();
});

test('a reply that moves nothing on the page on show still makes the bar\'s figures old', () => {
  const doc = installFakeDom();
  const base = createFakePort();
  let notes = '100 / 1,500';
  const suite = mountSuite({ port: { ...base, view: (name, args) => (name === 'budgetBar' ? { items: [{ key: 'notes', label: 'Notes', text: notes, level: 'ok', words: '', pct: 1 }] } : base.view(name, args)) }, doc });
  const tap = page => doc.body.querySelector(`.gframe .gnav-item[data-page="${page}"]`).click();
  const bar = () => doc.body.querySelector('.gframe [data-card="budget-bar"] .bb-val').textContent;
  suite.open('people');
  suite.redraw.markDirty();
  suite.redraw.flush();
  tap('settings');
  assert.equal(bar(), '100 / 1,500');
  tap('people');
  notes = '900 / 1,500';
  suite.redraw.markDirty();
  suite.redraw.flush();
  tap('settings');
  assert.equal(bar(), '900 / 1,500');
  suite.destroy();
});

test('the pages not on show are read ahead while idle, read again after a change, and never for a closed screen', async () => {
  const doc = installFakeDom();
  const { port, parts } = storyPort();
  const host = createGameHost({ doc, host: doc.body, port });
  host.open('people');
  assert.deepEqual([...new Set(parts)].sort(), ['head', 'people'], 'opening reads the page on show alone');
  await until(() => parts.includes('pulse'));
  assert.deepEqual([...new Set(parts)].sort(), ['calendar', 'head', 'people', 'pulse', 'story']);
  parts.length = 0;
  host.update(host.view());
  await until(() => parts.includes('pulse'));
  assert.ok(['head', 'people', 'calendar', 'story', 'pulse'].every(name => parts.includes(name)), 'all of them again after the change');
  host.update(host.view());
  host.close();
  parts.length = 0;
  await new Promise(resolve => { setTimeout(resolve, 600); });
  assert.deepEqual(parts, []);
  assert.equal(host.view(), null);
});

test('the bar reads its figures once for many pages, again after a change, and not at all once the screen is closed', () => {
  const doc = installFakeDom();
  const waiting = [];
  const run = () => { for (const fn of waiting.splice(0)) fn(); };
  let reads = 0;
  const screen = createGameScreen({ pages: { settings: () => h('p', 'settings'), diagnostics: () => h('p', 'diagnostics') }, budget: () => { reads += 1; return null; }, later: fn => waiting.push(fn), initial: 'settings' });
  assert.equal(reads, 0, 'the page is drawn before the figures are read');
  screen.refresh();
  run();
  screen.show('diagnostics');
  screen.show('settings');
  run();
  assert.equal(reads, 1);
  screen.refreshBar();
  run();
  assert.equal(reads, 2, 'a change from the story');
  screen.staleBar();
  screen.refresh();
  run();
  assert.equal(reads, 3, 'a write on the page');
  const { port, parts } = storyPort();
  const host = createGameHost({ doc, host: doc.body, port, later: fn => waiting.push(fn), makeSetup: () => ({ state: () => ({ top: 'settings', categories: [] }), open: () => true, nodes: () => [h('p', 'x')], back: () => true }) });
  host.open('settings');
  host.close();
  run();
  assert.equal(parts.includes('bar'), false);
});

test('the engine\'s first preview after a chat opens is read and dropped once: after the paint for the bar, before Diagnostics draws', () => {
  const doc = installFakeDom();
  const waiting = [];
  const run = () => { for (const fn of waiting.splice(0)) fn(); };
  const { port, parts } = storyPort();
  const bars = () => parts.splice(0).filter(name => name === 'bar').length;
  let drawnAfter = null;
  const makeSetup = () => ({ state: () => ({ top: 'settings', categories: [] }), open: () => true, nodes: () => { drawnAfter = parts.filter(name => name === 'bar').length; return [h('p', 'x')]; }, back: () => true });
  const host = createGameHost({ doc, host: doc.body, port, later: fn => waiting.push(fn), makeSetup });
  host.open('settings');
  assert.equal(bars(), 0);
  run();
  assert.equal(bars(), 1, 'the first one, dropped');
  run();
  assert.equal(bars(), 1, 'the bar\'s own');
  host.close();
  host.warm();            // (the chat changed)
  host.open('diagnostics');
  assert.equal(drawnAfter, 1);
  run();
  assert.equal(bars(), 2);
  host.close();
  host.open('diagnostics');
  run();
  assert.equal(bars(), 1, 'the same chat: none to drop');
  host.close();
});
