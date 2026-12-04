// Colour arithmetic for the readability audit: reads a CSS colour, lays a translucent one over another, and gives the WCAG contrast ratio.
// Pure functions only (no DOM), so the node tests and the browser audit share one set of numbers.

const NAMED = Object.freeze({ transparent: [0, 0, 0, 0], black: [0, 0, 0, 1], white: [255, 255, 255, 1] });

/**
 * Reads a computed or written colour: `rgb(...)`, `rgba(...)` (comma or space form), `color(srgb r g b / a)` with 0–1 channels,
 * `#rgb`, `#rrggbb`, `#rrggbbaa`, and the words transparent, black and white. Returns [r, g, b, a] (channels 0–255, alpha 0–1), or null.
 */
export function parseColour(text) {
  const value = String(text ?? '').trim().toLowerCase();
  if (!value) return null;
  if (NAMED[value]) return [...NAMED[value]];
  if (value.startsWith('#')) return parseHex(value.slice(1));
  const fn = /^(rgba?|color)\((.*)\)$/.exec(value);
  if (!fn) return null;
  const parts = fn[2].replace(/^srgb\s+/, '').split(/\s*[\s,/]\s*/).filter(Boolean);
  const num = s => (s.endsWith('%') ? Number(s.slice(0, -1)) / 100 : Number(s));
  const nums = parts.map(num);
  if (nums.length < 3 || nums.slice(0, 3).some(n => !Number.isFinite(n))) return null;
  const scale = fn[1] === 'color' ? 255 : 1;
  const alpha = nums.length >= 4 && Number.isFinite(nums[3]) ? clamp(nums[3], 0, 1) : 1;
  return [nums[0] * scale, nums[1] * scale, nums[2] * scale, alpha].map((n, i) => (i < 3 ? Math.round(n * 1000) / 1000 : n));
}

function parseHex(hex) {
  if (![3, 4, 6, 8].includes(hex.length) || !/^[0-9a-f]+$/.test(hex)) return null;
  const full = hex.length <= 4 ? [...hex].map(c => c + c).join('') : hex;
  const byte = i => parseInt(full.slice(i * 2, i * 2 + 2), 16);
  return [byte(0), byte(1), byte(2), full.length === 8 ? Math.round((byte(3) / 255) * 1000) / 1000 : 1];
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** Lays `top` (with its alpha) over `under`; returns the result with alpha 1 when `under` is opaque. */
export function composite(top, under) {
  const [tr, tg, tb, ta] = top;
  const [ur, ug, ub, ua] = under;
  const a = ta + ua * (1 - ta);
  if (a <= 0) return [0, 0, 0, 0];
  const mix = (t, u) => (t * ta + u * ua * (1 - ta)) / a;
  return [mix(tr, ur), mix(tg, ug), mix(tb, ub), a];
}

/** WCAG relative luminance of an opaque [r, g, b] (0–255 channels). */
export function relativeLuminance([r, g, b]) {
  const lin = v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio (1 to 21) of two opaque colours given as [r, g, b, …]. */
export function contrastRatio(fg, bg) {
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
