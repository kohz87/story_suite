// The glass in ui/css is drawn with the theme tokens only: no literal blur, no literal see-through neutral fill outside the allowed list below.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CSS_DIR = fileURLToPath(new URL('../../../ui/css/', import.meta.url));

// The see-through neutral fills ui/css may still write as literals, and why (each is a selector in the file named).
const ALLOWED_FILLS = Object.freeze([
  ['shell.css', '.su-dim', 'outside the suite root (its sibling in .su-layer), so the look\'s tokens do not reach it; the root covers it once open'],
  ['shell.css', '.su-back::after', 'shading of the sky picture (the backdrop), not a glass surface'],
  ['shell.css', '.su-root[data-scheme="light"] .su-back::after', 'shading of the sky picture (the backdrop), not a glass surface'],
  ['dossier-sheet.css', '.dsheet .dzoom', 'the full-size mark over the dossier portrait: shading over a picture'],
  ['dossier-sheet.css', '.dsheet .dwho', 'the dark fade under the name on the dossier portrait: shading over a picture'],
  ['dossier-sheet.css', '.dsheet .chip', 'the chips over the dossier portrait: solid pills for legibility over a picture'],
  ['dossier-map.css', '.dlib .lo', 'the dark fade under the name on a library portrait card: shading over a picture'],
  ['here.css', '.here-ov', 'the fade under the name on a Here portrait: shading of a picture'],
  ['here.css', '.su-root[data-scheme="dark"] .here-dots span', 'the Here page dots on a dark ground: the design\'s fixed faint white, a mark and not a glass surface'],
  ['world-view.css', '.world-you', 'the you-are-here label on the map: a solid pill for legibility over a picture'],
  ['dossier-map.css', '.rring .prof', 'the Profile label on the Map tab\'s portrait photo: a solid pill for legibility over a picture'],
  ['reply-card.css', '.rframe .cc-glass', 'the closed card\'s white frost over the (already blurred) portrait art: the same in a dark and a light theme, in the chat, outside the suite root'],
  ['reply-card.css', '.rframe .ctabs .tp', 'the open tab\'s light panel under that card: the same in both themes, in the chat, outside the suite root'],
  ['game-pages.css', '.gframe .pc-star', 'the followed star on a People card\'s portrait: a solid pill for legibility over a picture'],
  ['game-pages.css', '.gframe .pc-cap', 'the shade under a People card\'s name, over the portrait'],
]);

function rules() {
  const out = [];
  for (const file of readdirSync(CSS_DIR).filter(name => name.endsWith('.css')).sort()) {
    const text = readFileSync(CSS_DIR + file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, head, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const decls = body.split(';').map(d => d.trim()).filter(Boolean).map(d => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]);
      out.push({ file, selector: head.trim().replace(/\s+/g, ' '), decls });
    }
  }
  return out;
}

// A see-through neutral (grey, near-black or near-white) rgba(): the look of a glass panel or a scrim.
function neutralSeeThrough(value) {
  return [...value.matchAll(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/g)].some(([, r, g, b, a]) => {
    const c = [r, g, b].map(Number);
    return Number(a) < 1 && Math.max(...c) - Math.min(...c) <= 16 && (Math.max(...c) <= 40 || Math.min(...c) >= 230);
  });
}

test('ui/css: every backdrop blur is a glass blur token', () => {
  const literal = rules().flatMap(r => r.decls.filter(([p, v]) => /backdrop-filter$/.test(p) && v !== 'none' && /blur\(/.test(v) && !/^blur\(var\(--su-blur(-strong|-soft|-desk)?\)\)/.test(v)).map(([p, v]) => `${r.file} ${r.selector} ${p}: ${v}`));
  assert.deepEqual(literal, [], 'a glass blur is var(--su-blur), var(--su-blur-strong), var(--su-blur-soft) or var(--su-blur-desk)');
});

test('ui/css: no glass surface or scrim writes its fill as a literal (a see-through neutral rgba) outside the allowed list', () => {
  const allowed = new Set(ALLOWED_FILLS.map(([file, selector]) => `${file} ${selector}`));
  const found = rules().filter(r => r.decls.some(([p, v]) => /^background(-color|-image)?$/.test(p) && neutralSeeThrough(v))).map(r => `${r.file} ${r.selector}`);
  assert.deepEqual(found.filter(key => !allowed.has(key)), [], 'use --su-panel, --su-panel2 or a --su-scrim token');
  assert.deepEqual([...allowed].filter(key => !found.includes(key)), [], 'the allowed list names only fills that are still there');
  const blurred = rules().filter(r => r.decls.some(([p, v]) => p === 'backdrop-filter' && v !== 'none'));
  const literalUnderBlur = blurred.filter(r => r.decls.some(([p, v]) => /^background(-color)?$/.test(p) && !/var\(--su-/.test(v))).map(r => `${r.file} ${r.selector}`);
  assert.deepEqual(literalUnderBlur, [], 'a blurred surface draws its fill from the tokens');
  const hairlineFills = rules().filter(r => r.decls.some(([p, v]) => /^background/.test(p) && /var\(--su-line2\)/.test(v))).map(r => `${r.file} ${r.selector}`);
  assert.deepEqual(hairlineFills, [], 'a chip or row fill is var(--su-tint); --su-line2 is for lines');
});
