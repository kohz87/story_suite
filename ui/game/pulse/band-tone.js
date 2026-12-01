// The colour bands a check result carries: success (green), at a cost (amber), failure (red), great (blue). A band it does not know is shown as its words, uncoloured.

export const BANDS = Object.freeze({
  success: Object.freeze({ tone: 'good', label: 'success' }),
  'at a cost': Object.freeze({ tone: 'cost', label: 'at a cost' }),
  failure: Object.freeze({ tone: 'bad', label: 'failure' }),
  great: Object.freeze({ tone: 'great', label: 'great' }),
});

/** Returns { tone, label } for a band word; the tone is 'none' for a band not in BANDS. */
export function bandTone(band) {
  const key = String(band ?? '').trim().toLowerCase();
  return BANDS[key] ?? { tone: 'none', label: String(band ?? '') };
}
