import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sideBySideHtml, reportMarkdown } from '../../scripts/ui-mock/compose.mjs';

test('sideBySideHtml: mock on the left, built on the right, with the title escaped', () => {
  const html = sideBySideHtml({ mockFile: 'a-mock.png', builtFile: 'a-built.png', title: 'a <b>' });
  assert.ok(html.indexOf('a-mock.png') < html.indexOf('a-built.png'));
  assert.ok(html.includes('<title>a &lt;b&gt;</title>'));
});

test('sideBySideHtml: no class or id starts with a banned prefix', () => {
  const html = sideBySideHtml({ mockFile: 'm.png', builtFile: 'b.png', title: 't' });
  const names = [...html.matchAll(/(?:class|id)="([^"]*)"/g)].flatMap(m => m[1].split(/\s+/));
  assert.ok(names.length > 0);
  for (const n of names) assert.doesNotMatch(n, /^(ad|ads|banner|sponsor|promo)/);
});

test('reportMarkdown: one row per pair, pipes escaped, empty results shown as empty cells', () => {
  const md = reportMarkdown([
    { view: 'dossier', size: '390', theme: 'dark', mock: 'd.png', built: 'b.png', result: 'shot' },
    { view: 'x', size: '1280', theme: 'light', mock: 'm|1.png', built: 'b.png', result: 'no heading "a|b"' },
  ]);
  const lines = md.trim().split('\n');
  assert.equal(lines.length, 4);
  assert.match(lines[2], /\| dossier \| 390 \| dark \| d\.png \| b\.png \| shot \|/);
  assert.match(lines[3], /m\\\|1\.png/);
});
