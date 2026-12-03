// Diagnostics › Model calls: Copy works where the clipboard API is not there (owner play report 3 Dec: SillyTavern on a LAN http address,
// Copy did nothing). The copy falls back to a text box and the copy command, and the button says whether it copied.
import test from 'node:test';
import assert from 'node:assert/strict';
import { callLog, logCall } from '../../../core/diagnostics-parts/call-log.js';
import { renderModelCalls } from '../../../ui/settings/model-calls.js';
import { copyText } from '../../../ui/tabs/you/skill-files.js';
import { installFakeDom } from '../../helpers/ui-fake-dom.js';

// A page on http: no navigator.clipboard; `copies` holds what the copy command took (the selected text box's value), or it fails when `works` is false.
function httpPage({ works = true } = {}) {
  const doc = installFakeDom();
  const copies = [];
  let selected = null;
  const make = doc.createElement;
  doc.createElement = tag => Object.assign(make(tag), tag === 'textarea' ? { select() { selected = this; } } : {});
  doc.defaultView = { navigator: {} };
  doc.execCommand = command => { if (command !== 'copy' || !works) return false; copies.push(selected?.value); return true; };
  return { doc, copies };
}
const buttons = (nodes, label) => nodes.flatMap(node => [node, ...(node.descendants?.() ?? [])]).filter(node => node.tagName === 'BUTTON' && node.textContent === label);
const flush = () => new Promise(resolve => setImmediate(resolve));

test('copyText on http: the text box and the copy command copy it, and the box is gone afterwards', async () => {
  const { doc, copies } = httpPage();
  assert.equal(await copyText(doc, 'the whole prompt'), true);
  assert.deepEqual(copies, ['the whole prompt']);
  assert.equal(doc.body.querySelectorAll('textarea').length, 0, 'the helper box is removed');
});

test('copyText uses the clipboard API where it is there, and answers false when neither way copies', async () => {
  const written = [];
  const secure = { defaultView: { navigator: { clipboard: { writeText: async text => { written.push(text); } } } } };
  assert.equal(await copyText(secure, 'over https'), true);
  assert.deepEqual(written, ['over https']);
  const { doc } = httpPage({ works: false });
  assert.equal(await copyText(doc, 'nowhere'), false);
});

test('Copy all on http copies every kept call and says Copied, then the label comes back', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { doc, copies } = httpPage();
  callLog({ clear: true });
  logCall({ who: 'Off-screen cast', ms: 900, outcome: 'ok', prompt: 'Who moved today?', answer: 'none' });
  try {
    const nodes = renderModelCalls({ doc, repaint() {} }, { problemsOnly: false });
    const [button] = buttons(nodes, 'Copy all');
    assert.ok(button, 'the Copy all chip is drawn');
    button.click();
    await flush();
    assert.equal(copies.length, 1);
    assert.match(copies[0], /--- prompt ---\nWho moved today\?/);
    assert.match(copies[0], /--- answer ---\nnone/);
    assert.equal(button.textContent, 'Copied');
    t.mock.timers.tick(1500);
    assert.equal(button.textContent, 'Copy all');
  } finally {
    callLog({ clear: true });
  }
});

test('Copy all says "Could not copy" when the page lets nothing be copied', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { doc } = httpPage({ works: false });
  callLog({ clear: true });
  logCall({ who: 'Pre-roll check', ms: 10, outcome: 'ok', prompt: 'Roll?', answer: 'none' });
  try {
    const [button] = buttons(renderModelCalls({ doc, repaint() {} }, { problemsOnly: false }), 'Copy all');
    button.click();
    await flush();
    assert.equal(button.textContent, 'Could not copy');
  } finally {
    callLog({ clear: true });
  }
});
